# HR-07 (remaining item): Move attendance PIN hashes into a manager-only document

- Status: **IMPLEMENTED in v56.256 (branch `claude/hr-pin-doc`, steps 1–5 of §9), awaiting independent review. Off by default. Live migration NOT approved yet: run only on test data. No live data touched.** Owner decisions of §8: items 1–2 approved (regional_manager and finance_department are writers); items 3–4 implemented as defaults (keep existing hashes; orphans not moved and left in place; leftover `attendancePinHash` listed only); item 5 pending; item 6 recorded in `DECISION_LOG.md`. Deviation from §5 B2: when the branch is not switched on, the legacy field is the sole source and a stale pin doc (left after a rollback) is replaced, not merged.
- Author: database-architect (design only)
- Date: 2026-12-14
- Source: the owner decision of 2026-12-14 as relayed by the orchestrator. It is **not yet recorded** in `PROJECT_AUDIT/ERP_V48/DECISION_LOG.md` and should be recorded there. Background: `PROJECT_AUDIT/RELEASE_NOTES.md` v56.255, "remaining from HR-07".
- Scope: **who may write** `ops.hrPins`. Read access stays as it is today: the kiosk verifies the PIN in the browser, and any branch member can still read the hashes. Restricting reads, or verifying on the server, is out of scope.
- All IDs and values in this document are synthetic.

---

## 0. What the code does today (evidence)

| Fact | Evidence |
|---|---|
| `hrPins` is a per-branch collection inside the branch document `platform/rms8_br_<b>` | `App.jsx:886-888` (BR_COLS), split `App.jsx:936-946`, merge `App.jsx:1040-1048` |
| The branch doc is written by **any active, non-read-only member of the branch** | `firestore.rules:757-770` (`canBranch(branchIdOf)` + `!readOnlyRole()`); helpers `firestore.rules:44-47` |
| The rules **cannot see inside a branch doc**. The stored value is an opaque JSON string, possibly split into `__ver_N` chunks | `validShape` `firestore.rules:166-176`; storage writes `{parts, updatedAt, value: JSON-string, cv}` `storage.js:527,550`; `docId()` `storage.js:39` |
| `cv` (client version) is a number the client sends itself, so it is not a security control | `storage.js:604-605`, `cvOk` `firestore.rules:213-214` |
| All branch-doc I/O already goes through 3 edge functions: `brRead`, `brCompose`, `brWrite` (the same seam used by the POS month split) | `App.jsx:997-1019`; callers: boot `App.jsx:6062,6122`, refresh `6351`, listener `6405`, writer `6667,6737` |
| Writers of hrPins | `mods/hr/Attendance.jsx:163-171` savePin, `173-178` clearPin, `180-190` issueBadge; `mods/hr/HrMaster.jsx:159` delete when an employee is removed; `App.jsx:1123` one-time v24 migration from `org.employees[].attendancePinHash` |
| Readers | `mods/hr/Attendance.jsx:13-15`, `mods/hr/SignDocsModal.jsx:8`, `mods/hr/PointsLedger.jsx:113`, `mods/acct/AlertsCenter.jsx:140` |
| In the UI, only the cashier is kept off the PIN screen (`view==='pin' && !isCashier`) | `mods/hr/Attendance.jsx:286` |
| Roles that have the `attendance` tab: cashier, branch_manager, regional_manager, head_office, finance_department, plus system_admin and general_management (ALL_TABS) | `App.jsx:4757-4797` (ROLES) |
| Precedent for a per-purpose doc with its own write rule | `rms8_hrp_*`: `firestore.rules:150-158,753,766`; `rms8_pos_<b>_<ym>`: `firestore.rules:74,80-85` and `App.jsx:957-1036` |
| Tenant rules are **generated** from `firestore.rules` and checked for equality | `firestore.tenant.rules:1`, `tests/plans.test.mjs:47`, `package.json:16` (`tenant-rules.mjs --check`) |
| A drift test compares role lists in the rules against ROLES | `tests/accounting.test.mjs:679-694` (`[ROLES:TAG]` markers) |
| Backups rebuild `ops` by concatenating `rms8_br_*` arrays | `scripts/backup-lib.mjs:53-66` |
| Forced update: a newer admin session raises `platform/release.minCv`, and older clients then see `UpdateGate` | `App.jsx:5939-5940,22634-22640,7138` |

**What this means.** The rules can never stop a cashier from putting an `hrPins` array inside the branch doc. The owner's goal therefore needs two parts: (a) a new document with its own write rule, and (b) clients that, once a branch has migrated, **ignore** any `hrPins` in the branch doc. The on/off switch for (b) must sit somewhere the cashier cannot write.

---

## 1. Document ID scheme

**Recommendation: one document per branch, `platform/rms8_pin_<branchId>`** (storage key `rms8:pin_<branchId>`).

- Payload (the decoded JSON value): `{ b: "<branchId>", hrPins: [ {id, branchId, employeeId, pinHash, badgeHash, badgeIssuedAt?, updatedAt} ], rev, wtag, movedAt?, movedBy? }`
- It is written through the existing storage layer, so the Firestore header shape is unchanged (`{parts, updatedAt, value, ver?, cv}`). `validShape` applies as it is. Chunk documents `rms8_pin_<b>__<ver>_<n>` are covered because every rule test uses `baseId()`.
- Size: about 350 bytes per employee (a p2 hash is about 101 characters and a badge hash 64). Even 500 employees in one branch is about 175 KB, so the doc stays a single part, far below the 1 MiB limit. It does not grow without bound, because there is at most one record per employee.
- Why per branch and not one central doc: reads stay branch-isolated exactly as today (`canBranch`), and a branch device reads only its own pins. This matches how `rms8_br_*`, `rms8_lyb_*` and `rms8_pos_*` work.
- Naming: the new prefix `rms8_pin_` does not collide with `rms8_br_`, `rms8_bf_`, `rms8_pos_` or `rms8_lyb_`. It must **not** be added to `isBranchDoc()`, because that would inherit the "any branch member writes" rule. Client name: use `hrPinKey` and not `pinKey`. `pinKey` is already a local function at `App.jsx:8192` and a property at `App.jsx:22507`.

### How it fits the rules helpers (`firestore.rules`)
```
// near line 82 (after isArchDoc)
function isPinDoc(id)    { return baseId(id).matches('^rms8_pin_[A-Za-z0-9_-]{1,80}$'); }
function pinBranchOf(id) { return baseId(id).split('rms8_pin_')[1]; }

// knownDoc (line 145-148): append   || isPinDoc(id)
```
`branchIdOf()` stays unchanged on purpose, because `isPinDoc` is not a branch doc. The pin doc gets its own clauses (section 2).

---

## 2. Rules: who may write (read unchanged)

```
// near line 202, beside brPurchasers()
// [ROLES:HRPIN] — HR-07 (owner decision 2026-12-14): who may set/clear attendance PINs and QR badges
function hrPinWriters() { return ['branch_manager', 'regional_manager', 'head_office', 'general_management', 'finance_department', 'system_admin']; }
function pinWrite(id) { return isAdmin() || (canBranch(pinBranchOf(id)) && myRoleIn(hrPinWriters())); }
```
In `match /platform/{docId}` (lines 745-771), add:
```
  read:   && (!isPinDoc(docId) || canBranch(pinBranchOf(docId)))      // same as a branch doc today
  write:  && (!isPinDoc(docId) || pinWrite(docId))
```
The existing `mfaOk()`, `knownDoc`, `validShape`, `cvOk` and `!readOnlyRole()` clauses still apply.

Write matrix (✓ = allowed, ✗ = denied):

| Role | Own / assigned branch | Other branch | Source of the role list |
|---|---|---|---|
| cashier | ✗ | ✗ | excluded by the owner decision |
| branch_manager | ✓ | ✗ (`canBranch`) | owner decision |
| regional_manager | ✓ (assigned branches) | ✗ | **owner must confirm** (today's UI lets this role set PINs: `Attendance.jsx:286`) |
| head_office, general_management | ✓ all | ✓ | central HR (attendance + hrmaster tabs) |
| finance_department | ✓ all | ✓ | **owner must confirm** (has the attendance + hrmaster tabs; `HrMaster.jsx:159` delete path) |
| system_admin / platform admin (`isAdmin()`) | ✓ all | ✓ | admin |
| accountant, cost_controller | ✗ | ✗ | central, but no attendance tab |
| accountant_view | ✗ | ✗ | read-only (`readOnlyRole`) |

Read access is unchanged: any member with `canBranch(b)` can read, including the cashier, because the kiosk needs the hashes.

Code side: add `export const HR_PIN_WRITERS = [...]` in `App.jsx` (beside `BR_PURCHASERS`). Use it in `Attendance.jsx:286` in place of `!isCashier`. Today the result is the same set of roles; the check becomes explicit and is covered by the drift test. Add to the drift test (`tests/accounting.test.mjs:693`):
`assert.deepEqual(listOf('HRPIN'), [...E.HR_PIN_WRITERS].sort())`. Optionally also assert that it equals the attendance-tab roles minus the cashier.

The tenant rules are regenerated with `node scripts/tenant-rules.mjs`. Never edit `firestore.tenant.rules` by hand.

Rules evaluation cost: `myRoleIn` reuses `members/<email>`, which the clause already reads, so no new `get()` targets.

---

## 3. Client plumbing (minimal diff)

**Main point:** `hrPins` **stays in `BR_COLS`**. `splitOps`, `composeOps`, `outOfScopeRecords` (`App.jsx:4883-4888`), `emptyOps` (`5670`) and every screen keep working on the merged `ops.hrPins`. The separation happens only at the storage edge (`brRead` / `brCompose` / `brWrite`), the same way the POS month split was done in v52.7. A `PIN_COLS = ['hrPins']` constant names what moves, so a future collection can reuse the mechanism.

### 3.1 The switch (off by default, admin-only, cashier-proof)
- `org.hrPinDoc = { branches: ['<bId>', ...], at, by }`. It is absent by default, so there are **zero extra reads and zero behaviour change**.
- It is mirrored into the public directory by `dirOf()` (`App.jsx:~1062`) as `hrPinDoc: { branches: [...] }`. That is only branch IDs, no secrets. `rms8_org` and `rms8_dir` are writable **only by admin** (`firestore.rules:763,769`), so a cashier cannot turn the switch off to bring legacy pins back.
- Module state: `const PIN_ON = new Set(); function pinModeSet(o)`. It is called wherever org or dir arrives: boot on the branch path after the dir read (`App.jsx:6050-6055`, before `brRead` at 6062), boot on the central path before the parallel read (`~6118`), `refresh` (`6347`, after `o` resolves), and the org/dir listener (`6400`). It bumps a `pinVer` state so that subscriptions get rebuilt (like `brSetVer`, `6408`).

### 3.2 Functions
| Where | Change |
|---|---|
| `storage.js:23` | `export const hrPinKey = (b) => 'rms8:pin_' + b;` |
| `App.jsx:~886` | `const PIN_COLS = ['hrPins'];` plus pure helpers `pinJoin(brVal, pinVal)` and `pinStrip(doc, prev)` (exported for tests) |
| `brRead` `App.jsx:998-1003` | If `PIN_ON.has(b)`: read `hrPinKey(b)` (`tryGet` in tryMode, otherwise `get`). On the write path, first try `cloud.peek(hrPinKey(b))` (v56.69 pattern, no read when the listener stamp is fresh). Return `pinJoin(...)`: `hrPins = pinDoc.hrPins \|\| []` (**legacy ignored**), plus markers `_pinSrc` (pins as read) and `_pinLegacy` (whatever the branch doc holds). A denied pin read is reported as `denied`. |
| `brCompose` `App.jsx:1004` | Same join, using the module cache `PIN_MC` (filled by brRead, brWrite and the pin listener), with no extra read |
| `brWrite` `App.jsx:1006-1019` | If `prev._pinSrc !== undefined` (branch is in pin mode): (1) if `doc.hrPins` ≠ `prev._pinSrc`, write the pin doc with `cloud.setIfUnchanged(hrPinKey(b), {b, hrPins, rev, wtag})` and return any non-`ok` result unchanged; (2) set `doc.hrPins = prev._pinLegacy` (**pass-through: ordinary saves never touch the legacy field; only the migration and rollback do**); (3) if no other BR_COLS field changed, **skip** the branch-doc write and return `ok`, so a PIN-only change writes only the pin doc. Then continue with the existing POS split logic. |
| `writeOpsRaw` `App.jsx:6659-6752` | No logic change. The retry and conflict loop already covers the extra `setIfUnchanged`. A `permission` error on the pin doc maps to `'denied'` (line 6738). `docsCache.br[b] = wroteBrDocs[b]` still holds the merged pins. |
| Listener `App.jsx:6405` | For each `b` in `PIN_ON ∩ myBrIds`: `cloud.subscribe(hrPinKey(b), v => { PIN_MC.set(b, v); if (docsCache.current.br[b]) { docsCache.current.br[b] = {...docsCache.current.br[b], hrPins: (v && v.hrPins) \|\| []}; cacheRecompose(); } })`. Add `pinVer` to the deps. |
| `dirOf` `App.jsx:~1062` | Add `hrPinDoc` (IDs only) |
| `resetAll` `App.jsx:6937` | For each branch in `PIN_ON`, also write `{b, hrPins: []}` to the pin doc, so a stale pin doc cannot come back if the branch is migrated again later |
| `Attendance.jsx:286` | `HR_PIN_WRITERS.includes(me.role)` in place of `!isCashier` |
| `HrMaster.jsx:159` | No change (goes through `commit`, and the central roles are writers) |
| `App.jsx:1123` (`migrateHrToOps`) | No change. It runs only when `!o.hrMigratedV24` (`App.jsx:6098`). See risk R8. |
| `SystemPanel.jsx:311` restore (currently disabled by `RESTORE_OFF`) | When it is re-enabled, delete `o2.hrPinDoc` next to `migratedV9`, so that restored pins land in the legacy field and the admin migrates again |
| `scripts/backup-lib.mjs:56` | After merging `rms8_br_*`, for each `rms8_pin_<b>`: drop the `hrPins` that came from `rms8_br_<b>` and use the pin doc's list (pin doc wins, one record per employee). Also keep the raw docs as `pin: {rms8_pin_<b>: …}`, like `hrp`. |
| Migration API (section 5) | `pinSplitPlan(b)`, `pinSplitBranch(b, me)` and `pinUnsplitBranch(b, me)`, exported and used from an admin card in `mods/admin/SystemMaintenance.jsx` next to the POS split (`:2069`) |

The read cost applies only to migrated branches: one listener plus one read per branch at boot and on refresh. On the write path, `peek` usually avoids the read.

---

## 4. Backward compatibility

| Situation | Behaviour |
|---|---|
| Rules deployed, nothing migrated (default) | No `rms8_pin_*` doc exists and `hrPinDoc` is absent, so the code behaves byte-for-byte as today. The new rule only affects a document nobody writes. |
| New client, branch **not** in the switch | Reads and writes legacy `hrPins` in the branch doc, exactly as today. A manager's save never creates a pin doc. |
| New client, branch migrated | Reads pins **only** from `rms8_pin_<b>`. Legacy `hrPins` in the branch doc is **ignored** (not merged), and ordinary saves leave it untouched. |
| Why "merge both, new wins" is **not** used after migration | The legacy field stays writable by the cashier, and the rules can never block that. With a merge, a cashier could add a record for an employee who has **no** record in the new doc (cleared PIN, new hire), and it would be accepted. That re-opens HR-07. Merging is used **only inside the migration** (section 5), under admin control and after review. |
| Branch in the switch but its pin doc is missing (read succeeded, value is `undefined`) | Fail closed: `hrPins = []`, and an AlertsCenter-style warning is shown ("PIN document missing, run the move again"). No fallback to legacy. |
| Pin doc read failed (network) | The storage layer returns the last local copy. Any write to the key is blocked by `failedReads` (`storage.js:730`), so nothing is lost. |
| Old client (below `PIN_MIN_CV`) after migration | It still reads the legacy field. After the migration strips it, that client shows "no PIN" (fail closed, not a bypass) until it updates. The migration is gated on `platform/release.minCv ≥ PIN_MIN_CV` (the same pattern as `braReleasePlan`, `App.jsx:3511-3512`), so `UpdateGate` forces those devices to reload. |

---

## 5. Migration plan (runs only after explicit owner approval)

It is admin-triggered, per branch, idempotent, with a dry run first, modelled on `posSplitBranch`/`posUnsplitBranch` (`App.jsx:1021-1037`).

**Pre-conditions (each one checked in code, the run refuses otherwise):**
1. The user is the platform admin (`isAdmin`) with a two-factor session when the policy is armed.
2. `platform/release.minCv ≥ PIN_MIN_CV` (the release that ships this code). If not, the UI offers "raise" through `raiseRelease`.
3. A fresh backup exists: the nightly encrypted backup (`scripts/nightly-backup.mjs`) from the same day, **plus** an in-app snapshot `snapPut('pre-pin-move-<date>', {org, ops})` taken automatically by the button. A failure aborts the run.

**Step A, dry run `pinSplitPlan(b)` (no writes).** It returns and displays:
- the number of `hrPins` records in `rms8_br_<b>`, and whether `rms8_pin_<b>` already exists (with its count);
- duplicates per `employeeId` (kept: latest `updatedAt`);
- records whose `employeeId` is not an active employee of `b` (orphans: listed and **not** moved by default);
- employees with `org.employees[].attendancePinHash` but no `hrPins` record (left over from the v24 path); listed so the owner can decide;
- per-record `updatedAt` and `pinHash` format (`p2$` versus legacy SHA). **No hash values are displayed.**
- An Excel export of this list (owner rule 7), with synthetic-safe columns only: employee ID, name, has PIN, has badge, format, updatedAt.

**Step B, apply `pinSplitBranch(b)`:**
1. `tryGet` the raw branch doc and the pin doc (not joined). If the pin doc exists, `b ∈ hrPinDoc.branches`, and the legacy field is empty, return `{already:true}`.
2. Build the target list: existing pin doc records win; legacy records fill only the employees that are missing; one record per employee.
3. `setIfUnchanged(hrPinKey(b), {b, hrPins, rev:1, movedAt, movedBy})`. Expected stamp is null for a new doc (`storage.js:556`), so a concurrent creator causes a conflict and the run aborts cleanly.
4. **Verify** by re-reading the pin doc: count and per-employee `(pinHash, badgeHash)` equality with the target. On a mismatch, stop. The switch is not set and the branch doc is not touched.
5. Set the switch: add `b` to `org.hrPinDoc.branches`, write org, then write `dir` (`dirOf`). From this moment clients use the pin doc.
6. Strip the legacy field: `setIfUnchanged(brKey(b), {...raw, hrPins: []})` with up to 5 retries on conflict (re-read each time). If it still fails, that is harmless: the legacy data is ignored, and the strip is reported as "pending, retry".
7. Write an audit entry (`appendAudit` / `audit_log`): branch, number of records moved, and who ran it. No hashes.

**Rollback `pinUnsplitBranch(b)`:**
1. Read the pin doc and write its `hrPins` back into the branch doc's legacy field (`setIfUnchanged`; ordinary saves pass the field through, so it is not overwritten).
2. Remove `b` from `org.hrPinDoc.branches`, then write org and dir.
3. **Do not delete** the pin doc (same policy as the POS months). It becomes inert. Write an audit entry.
4. Rollback is tested in CI (below) before the owner is asked to approve.

**Order across branches:** pilot one branch, observe for one business day (the kiosk records attendance, managers set a PIN), then do the rest one at a time.

**Testing on the synthetic fixture (no live data):**
- Unit (node, memory backend, the same style as `tests/possplit.test.mjs:20-50`): new `tests/hr-pin-doc.test.mjs`
  1. Legacy mode: `brRead` and `brWrite` produce exactly today's output (snapshot).
  2. Dry run makes zero writes (spy on `mem`), and the counts are correct with duplicates and orphans.
  3. Apply: the pin doc equals the target, the switch is set, the legacy field is `[]`, and re-running returns `already`.
  4. Verify failure (simulated by corrupting the re-read): the switch is not set and the branch doc is unchanged.
  5. Pin mode: a cashier-style save (closing) writes no pin doc. A manager PIN change writes **only** the pin doc. A legacy record injected afterwards is **ignored** by `brRead`.
  6. Rollback restores the legacy pins, clears the switch, and keeps the pin doc.
  7. `composeLogical` with a pin doc plus leftover legacy records has no duplicates.
- Fixture: extend `tests/fixtures/scale-data.mjs` with an opt-in `o.hrPins` that generates one record per employee, with obviously fake hashes (`'p2$' + '0'.repeat(32) + '$' + 'a'.repeat(64)`). Then run the dry run and apply on 20 branches × 25 employees and assert the counts.
- Emulator (`npm run test:rules`): `tests/hr-pin-doc.emu.test.mjs`. Seed the branch doc as a header plus value, and run apply as the admin context. Show that `bm` can then save a PIN while `cash` is denied, and run the rollback.

---

## 6. Rules tests to add

New file `tests/hr-pin-doc.rules.test.mjs`. Add it to **both** runs in `package.json:16` (main and `RULES_FILE=firestore.tenant.rules`). Users as in `tests/security.rules.test.mjs:12-50` (cash, bm, bmB, reg, fin, gm, acct, ctl, view, owner).

| # | Case | Expect |
|---|---|---|
| 1 | `cash` sets `rms8_pin_A` (head) | Fail |
| 2 | `cash` sets chunk `rms8_pin_A__abcd_0` / deletes `rms8_pin_A` | Fail / Fail |
| 3 | `bm` sets `rms8_pin_A` | Succeed |
| 4 | `bm` sets `rms8_pin_B`; `bmB` sets `rms8_pin_A` | Fail / Fail |
| 5 | `reg` (assigned A) sets `rms8_pin_A`; sets `rms8_pin_B` | Succeed* / Fail (*per owner decision) |
| 6 | `fin`, `gm`, `owner` set `rms8_pin_A` | Succeed (fin per owner decision) |
| 7 | `acct`, `ctl` set `rms8_pin_A` | Fail |
| 8 | `view` sets `rms8_pin_A` | Fail |
| 9 | Reads: `cash` and `bm` read `rms8_pin_A`; `cash` reads `rms8_pin_B`; `acct` reads `rms8_pin_A` | Succeed / Fail / Succeed (unchanged branch semantics) |
| 10 | Shape: extra key, `parts:0`, missing `cv` under minCv | Fail |
| 11 | `rms8_pinx_A`, `rms8_pin_` (empty), `rms8_pin_<81 chars>` | Fail (knownDoc) |
| 12 | **Documented limitation:** `cash` can still set `rms8_br_A` (any content) | Succeed. The test name states that the rules cannot inspect hrPins inside the branch doc, and that enforcement is the client ignoring legacy pins after migration. |
| 13 | `rms8_br_A` behaviour is unchanged for cash/bm (regression) | as before |

Plus the drift assertion `[ROLES:HRPIN]` (section 2) and the tenant-rules equality (`tests/plans.test.mjs:47`).

### Decision: block hrPins in branch-doc writes now, or only after migration?
- **Blocking with rules is impossible at any time.** The branch doc's `value` is an opaque JSON string, often chunked (`firestore.rules:166-176`, `storage.js:527-550`). A regex on `value` would fail on chunked docs, can be bypassed by re-ordering keys or escaping, and would break all legacy writes (closings and POS) for any branch doc that legitimately holds `hrPins`.
- **Enforcement point = the client ignores legacy, per branch, only after that branch is migrated** (section 4), and the switch is admin-only.
  - Ignoring legacy *before* migration would wipe every kiosk's PINs immediately. That is unacceptable.
  - Never ignoring it, and merging instead, leaves the HR-07 hole open (see section 4).
- Risk of the chosen approach: a window per branch between deploy and that branch's migration in which today's weakness remains. There are also residual paths, listed in section 7.

---

## 7. Risks

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| R1 | Rules cannot see inside the branch doc. A cashier with direct SDK access can still write legacy `hrPins` (ignored after migration) **and can write `attendanceEvents` directly without any PIN**. Moving the PINs stops "reset a colleague's PIN in the app and clock in as them". It does not stop a technically capable insider from forging attendance events. | High (residual, out of scope) | Report to security-auditor. The protected HR records (`ops_rec` HR, v56.83) attribute writes to the account and server time. Server-side kiosk verification is a later decision. |
| R2 | Hashes stay readable by every branch member (read is out of scope), so offline brute force is possible: instant for legacy SHA hashes, slower for `p2$`. | High (accepted by scope) | Recommend the owner consider "re-issue all PINs after migration", which also upgrades them to `p2$`. Owner decision. |
| R3 | Compromise that already happened before migration is carried over: the migration copies whatever is in the legacy field, including PINs a cashier may already have changed. | Medium | The dry-run list shows `updatedAt` and format per employee. Optional owner decision: clear and re-issue. |
| R4 | Old clients after the legacy field is stripped show "no PIN" until they update. | Medium (availability) | Raise `minCv` first (gate), migrate outside shift change, pilot one branch. QR badges keep working only on updated clients. |
| R5 | Partial failure between steps B3 and B6 | Low | Each step is conditional and verified. The switch is set only after verification. Re-running is idempotent. A strip failure is harmless. |
| R6 | Extra reads (Spark quota sensitivity, v56.71.1/v56.78.1) | Low | Off by default. One small doc plus a listener per migrated branch. `peek` on the write path. |
| R7 | The switch mirror in `dir` lags `org` (the dir write fails after the org write) | Low | The migration writes org then dir and reports a dir failure. A branch device without the flag keeps reading legacy, which still holds the data until step B6. B6 runs only after the dir write succeeds. |
| R8 | `migrateHrToOps` (`App.jsx:1123`) would put pins into the legacy field of a migrated branch | Low | It runs once only on platforms without `hrMigratedV24` (assumed already done on live data; the dry run reports any `attendancePinHash` left over). |
| R9 | Backup/restore duplicates or loses pins | Medium | Change `composeLogical`. Strip `hrPinDoc` on the (currently disabled) in-app restore. The restore drill must include `rms8_pin_*` raw docs (`scripts/restore-lib.mjs` copies `rms8_*` generically, to be verified in the emulator test). |
| R10 | Role list drift between the rules, `HR_PIN_WRITERS` and the UI | Low | `[ROLES:HRPIN]` drift test. The UI uses the same constant. |
| R11 | Employee transfer: a PIN record stays in the old branch's pin doc, and the new branch manager cannot delete it there | Low | Same visibility as today: a branch device only sees its own branch. Central HR can clean it up. Lookups match by `employeeId` within the device's composed data. |
| R12 | A name clash with the existing `pinKey` identifiers (`App.jsx:8192,22507`) | Low | Use `hrPinKey`. |

---

## 8. Owner decisions needed before implementation
1. Is **regional_manager** a PIN writer for assigned branches (today's UI allows it)? If not, `Attendance.jsx:286` must also hide the screen for that role.
2. Is **finance_department** a PIN writer (it has the attendance and hrmaster tabs today)?
3. After migration, should all PINs and badges be cleared and re-issued (closes R2/R3, operational cost), or should the existing hashes be kept?
4. Orphan records and leftover `org.employees[].attendancePinHash`: move them or drop them?
5. Approval of the live migration itself (G-gate), per branch, after the pilot. Preparing this design is not approval.
6. Record the 2026-12-14 decision in `DECISION_LOG.md`, and the proposal in `DATABASE_CHANGELOG.md`. This agent was limited to a single design file.

## 9. Implementation order (on a dev branch, after approval of the design)
1. `node scripts/reserve-version.mjs "HR-07 PIN doc"`, then bump `APP_VER` and `package.json`, and set `PIN_MIN_CV`.
2. Rules + `scripts/tenant-rules.mjs` regeneration + rules tests (sections 2 and 6).
3. Pure helpers + `brRead`/`brCompose`/`brWrite` + switch plumbing + unit tests (section 5).
4. Migration API + admin card + dry-run Excel + emulator test.
5. Backup-lib change + backup tests.
6. Independent review: security-auditor (rules, R1/R2), qa, then the quality gate `node scripts/quality-gate.mjs`.
7. Deploy (owner approval), then raise minCv, pilot one branch, and run the rest one at a time with owner approval.
