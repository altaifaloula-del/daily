# تحليل نسخ سجلات الموارد البشرية عالية الحجم إلى `ops_rec` — المرحلة 3 الأولوية 5
# Phase 3 / Priority 5 — HR high-volume parallel mirror (`opsRecords.hr`) — pre-implementation analysis

- Status: **analysis only, nothing implemented**. Baseline: `main` = v56.82 (`App.jsx:4626`, `package.json:3`).
- Owner approval already given (per orchestrator): the next Phase-3 step is a parallel protected copy, OFF by default, same pattern as v56.76 (inventory, `opsRecords.inv`) and v56.78 (treasury/payroll, `opsRecords.trs`).
- Design reference: `docs/architecture/PHASE3_DATA_FOUNDATION_DESIGN.md` §2.2 (tier B, line 130), §3.3 priority 5 (line 282).
- Tests were **not run** for this note (read-only analysis). All examples are fictional; no tenant data.
- Line numbers are from the v56.82 tree and will move.

---

## 1. The candidate kinds — facts from the code

All six kinds are in `BR_COLS` (`App.jsx:703-706`, `hrSignDocs` `App.jsx:707`). `splitOps` (`App.jsx:751-761`) puts a record in **its branch document** `rms8_br_<id>` when `branchId` is a current branch, otherwise in the **central document** `rms8_core` (legacy records with no or unknown branch). `composeOps` (`App.jsx:855-862`) joins them back. `migrateHrToOps` (`App.jsx:924-951`, v24.0) moved the first ten HR collections from `org` to the branch documents. So, for the mirror: `sc: 'any'` (branch record = branch members write; record with `branchId ''` = central only), exactly like `whMoves` and `posShifts`.

None of the six is read by `buildAccounting` (`App.jsx:3067`; `grep -c` for the four names inside the engine block gives 0). `lockedLedgerChanged` (`App.jsx:685`) only compares the ledger signature, so **no HR kind is blocked by a locked period today**, and no HR screen checks `periodLocked` (grep of Attendance/ShiftEngine/Tasks/PointsLedger/Performance: no hits).

### 1.1 `attendanceEvents` (clock-in / clock-out)

| Item | Finding | Evidence |
|---|---|---|
| Create | Kiosk (PIN or QR badge) on the branch device, one record per punch; `type` alternates in/out | `mods/hr/Attendance.jsx:38-57` |
| Fields | `id` (`att…`), `branchId`, `branchName`, `employeeId`, `employeeName`, `type`, `at` (= `nowISO()`, **UTC ISO**), `via`, `recordedBy/Name`, `lat`, `lng`, `distanceMeters`, `withinGeofence` | `Attendance.jsx:40-43`, `App.jsx:178` |
| Date field | **none** — the day is derived from `at` | — |
| Edit | **no edit path** | grep: only create and filter |
| Delete | Hard delete of a wrong punch, reason mandatory, written to audit only. Allowed for `branch_manager` or any `scope:'all'` role (`canFixLog`) | `Attendance.jsx:188-196` |
| Who writes | cashier (kiosk), branch manager, central roles | `ROLES` tabs `App.jsx:3993-4010` |
| Volume driver | employees × punches/day × days. Fictional example: 25 staff × 2 × 30 ≈ 1,500 records/branch/month. **This is the largest HR kind.** | — |
| Feeds money? | **Indirectly.** (a) The overtime sheet *proposes* hours from punches (`otFromAttendance`, `App.jsx:11398-11420` → `mods/hr/OvertimeSheet.jsx:25`). The amount only becomes money when someone posts it as an `advances` record of type `overtime` (`OvertimeSheet.jsx:42-55`), and that is blocked after the month's salary accrual is posted or the period is locked (`OvertimeSheet.jsx:19-20, 44-45`). (b) The performance score's attendance axis (`hrEmpStats` `App.jsx:11514-11554`, `hrScoreFor` `App.jsx:11556-11576`) can drive tier reward *proposals* (`mods/hr/Rewards.jsx:113-128`), which become `advances` bonuses only after approval (`Rewards.jsx:61-79`). (c) Labour-hours allocation in the profit board (`profitDays` `App.jsx:14850-14851`, management report, no GL). Lateness/absence penalties are **manual** advance types (`App.jsx:12075`), not computed from punches. | as cited |
| Personal data | Contains GPS coordinates and distance from the branch for each punch | `Attendance.jsx:46-50` |

Existing defect found while reading (out of scope, report to the orchestrator): the app takes the attendance day as `at.slice(0,10)`, which is the **UTC** day (`App.jsx:11403-11404, 11529, 11810, 11828`; `Attendance.jsx:26`), while `today()` is the **local** day (`App.jsx:172-173`). A punch between 00:00 and 03:00 Riyadh time counts on the previous day. This affects late/absent counts and proposed overtime near midnight. The mirror must not copy this mistake silently. See question Q-H7.

### 1.2 `shiftAssignments` (weekly roster)

| Item | Finding | Evidence |
|---|---|---|
| Create/update | "Save week" **replaces every record of (branch, week)**. Existing employees keep their `id`, new ones get `uid('shas')`, and an employee no longer on the branch roster loses their record (it disappears, which is a delete) | `mods/hr/ShiftEngine.jsx:65-70` |
| Update | An approved shift swap edits `shiftIds` of two records (upsert) | `ShiftEngine.jsx:128-145` |
| Fields | `id`, `weekStart` (YYYY-MM-DD), `empId` (**not** `employeeId`), `branchId`, `shiftIds[7]` | `ShiftEngine.jsx:67` |
| Date | `weekStart` (fixed for a given `id`) | — |
| Who writes | `canEdit` = `scope:'own'` or `'all'` (in practice branch manager + central, because the cashier has no `shiftengine` tab) | `ShiftEngine.jsx:9`, `App.jsx:3995` |
| Edited after creation | **Yes, routinely** (re-save, swaps), with no time limit, past weeks included | — |
| Volume | ≈ employees × 4.3 records/branch/month, but each re-save can touch every record of the week | — |
| Feeds money? | Indirectly: the planned shift sets late/absent/early in `hrEmpStats`/`hrAttendanceDetail` (`App.jsx:11523-11539, 11803-11826`), which feed the score (→ tier reward proposals) and HR dashboards. Not overtime (that is computed from punches only). | as cited |

### 1.3 `taskCompletions` (recurring task done)

| Item | Finding | Evidence |
|---|---|---|
| Create | Kiosk toggle "done" | `mods/hr/Tasks.jsx:86-88` |
| Delete | Toggle back. This is a hard delete, **only for today's record** (filter `c.date === today()`) | `Tasks.jsx:82-84` |
| Fields | `id` (`tcomp…`), `templateId`, `branchId`, `employeeId`, `employeeName`, `date` (= `today()`), `doneAt`, `doneBy/Name` | `Tasks.jsx:86` |
| Who writes | `canComplete` = branch manager, central roles, **cashier** | `Tasks.jsx:10-11` |
| Edited | No; only the same-day un-toggle | — |
| Volume | templates due × employees × days. Can match attendance volume (fictional: 5 tasks × 25 × 30 ≈ 3,750 per month) | — |
| Feeds money? | Indirectly: the tasks axis plus `rules.taskDone` auto points (`App.jsx:11542-11553`) → score → tier reward proposal | — |

### 1.4 `pointsEntries` (manual discipline points)

| Item | Finding | Evidence |
|---|---|---|
| Create | Manual ±points with a reason and a **user-chosen date** (any date, back-dating allowed) | `mods/hr/PointsLedger.jsx:61-71` |
| Delete | Hard delete at any time with a confirm prompt only. No reason is required and there is no lock or freeze check | `PointsLedger.jsx:72-77, 185` |
| Fields | `id` (`pt…`), `branchId`, `employeeId`, `employeeName`, `date`, `points`, `reason`, `source:'manual'`, `createdBy/Name`, `createdAt` | `PointsLedger.jsx:66` |
| Who writes | `canManage` = branch manager or any `scope:'all'` role | `PointsLedger.jsx:10` |
| Edited | No edit path | — |
| Volume | Low to moderate (manual) | — |
| Feeds money? | Indirectly: the discipline axis (`App.jsx:11570`) → score → tier reward proposal (`Rewards.jsx:113-128`); the money only moves after approval. The balance is shown in the employee file (`mods/hr/EmployeeFile.jsx:25`). | — |

### 1.5 `qualityReviews` and `hrSignDocs`: include or wait?

- **`qualityReviews`**: one record per employee per month (`ym`, no `date`). It is **upserted** (edited in place) and hard-deleted by branch manager or central (`mods/hr/Performance.jsx:9, 41-58`). The volume is low (about the employee count per month), so it is tier B only by classification. The value of mirroring it is low, and it needs its own date rule (`ym-01`). **Recommendation: wait.** It can be added later as a fifth kind with no structural change.
- **`hrSignDocs`**: legal evidence (payslip receipt, reward/penalty notices, leave). It carries **salary amounts** and the drawn signature (`sig`, `sigHash`) (`mods/hr/SignDocsModal.jsx:38-41`). It is issued from payroll (`mods/hr/Payroll.jsx:53, 262`). Its status runs pending → signed → voided (`Rewards.jsx:97`, `Corrective.jsx:134`), and a pending document is hard-deleted by central (`mods/hr/ESign.jsx:10, 43`). It needs its own policy: a signed document is fixed, the signature hash is pinned like `sentH`, and salary data must be readable by fewer roles. **Recommendation: wait. Treat it as a separate step with its own owner decisions.** Do not bundle it with the high-volume operational kinds.

---

## 2. How the v56.78 `trs` mirror plugs in — touchpoints for a new `opsRecords.hr` group

| # | Touchpoint | Where (v56.82) | What an `hr` group needs |
|---|---|---|---|
| 1 | Kind list + policy table + Arabic names | `OPST_KINDS` `App.jsx:18723`, `OPST_POLICY` `App.jsx:18740-18752`, `OPST_AR` `App.jsx:18753` | `OPSH_KINDS = ['attendanceEvents','shiftAssignments','taskCompletions','pointsEntries']`, `OPSH_POLICY`, `OPSH_AR` |
| 2 | Unified policy lookup | `opsPolOf` `App.jsx:18756` | `… \|\| OPSH_POLICY[k]` |
| 3 | Switch | `opstOn` `App.jsx:18757` | `opshOn(org)` = `org.opsRecords.hr.on` |
| 4 | Business date | `opsrDate` + `OPST_DATE` `App.jsx:18781-18786` | `OPSH_DATE`: attendance = day of `at` (see Q-H7), shifts = `weekStart`, tasks/points = `date` |
| 5 | Status | `opsrStatus` `App.jsx:18768-18777` | Works unchanged if every HR policy has `st: ['active','void']` (rule at `App.jsx:18774`) |
| 6 | Record key | `opsrSrcOf` `App.jsx:18809-18812` (date-suffixed key only for `OPST_KINDS`) | Plain `<kind>_<src>` like inventory: the date of an HR record never changes for the same `id` |
| 7 | Specs | `OPST_SPECS` `App.jsx:18839`, `opsSpecOf` `App.jsx:18840` | `OPSH_SPECS` built with the same `opsrSpec(kind)` (`App.jsx:18831-18837`) and `opsSpecOf` extended |
| 8 | Hook / plan / queue / state / audit log | `opstHook`, `opstPlan`, `opstMirror`, `opstMirrorLog`, `opstQueue`, `opstState` `App.jsx:19015-19040, 19292` | `opsh*` copies (separate queue and counters, as v56.78 did so the groups do not delay each other) |
| 9 | Save path capture | `commit` → `writeOps` `App.jsx:5683, 5688-5689` (`otB/otA`) | `ohB/ohA` capture of `OPSH_KINDS`, then after `ok` call `if (ok && opshHook(...)) opshQueue(ohB, ohA)` next to `App.jsx:5697` |
| 10 | Save-path void guard | `opsrVoidBlock` `App.jsx:5598`, `opstVoidBlock` `App.jsx:5600, 19042-19052` | **Not needed** if each `vo` equals the roles the app already lets delete (recommendation in §3). Needed only if the owner narrows who may void. |
| 11 | Directory switches for branch devices | `dirRecSwitches` `App.jsx:867-868` (used `App.jsx:897`) | **Critical**: add `hr: { on }`. Attendance and tasks are written by **branch devices**; without this the switch never reaches them (the v56.77 bug pattern, `DECISION_LOG.md:162`) |
| 12 | Inventory card row | `opsRecMirrorOf` `App.jsx:18662` (tiers `OPS_TIER.B` `App.jsx:18651` already list the kinds) | `if (OPSH_KINDS.includes(col)) return { to:'ops_rec', on: opshOn(org), read:'none', flag:'opsRecords.hr' }` |
| 13 | Load for reconciliation | `opstLoad` `App.jsx:19318-19327` (`kind in K` + incremental `upd`) | `opshLoad`: same query, `K = OPSH_KINDS` (4 ≤ 30 `in` limit) |
| 14 | Compare / seed | `opstCompareAll` `App.jsx:19294-19299`, `opsrSeed` `App.jsx:19002-19008` (open period only via `opsrLockDay > lt`) | Reuse as-is. Decide seed window (Q-H6) |
| 15 | Settings card | `TrsRecordsCard` `mods/admin/SystemMaintenance.jsx:1437-1500`, mounted at `:350`; imports `:31` | `HrRecordsCard` (admin only, toggle/check/seed/Excel), mounted under the treasury card. No `finImmut` prerequisite (not financial) |
| 16 | Exports for tests | `tests/build-engine.mjs:78` `ENGINE_EXPORTS` | add `OPSH_*`, `opsh*` |
| 17 | i18n | last batches `i18n-en/b47-trsrecords.js`, `b48-*.js` | new `i18n-en/b49-hrrecords.js` |
| 18 | Rules: policy table | `opsPol(k)` `firestore.rules:948-955` → `opsPolT(t)` `:967-977` (ends `null`) | New `opsPolH(h)` table, reached by replacing the final `null` of `opsPolT` with `opsPolH(t)` |
| 19 | Rules: read | `orRead` `firestore.rules:1110-1115` | **No change** if reads stay at parity with the branch document (recommended, Q-H5) |
| 20 | Rules: create/update/void | `orCreate`/`orUpdate` `firestore.rules:1079-1108`, `orScope` `:1057`, `orApr` shortcut `:1065-1069` | No change: HR kinds use the generic path (`apr ''`, `sod false`, `fin false`, `ev false`, `sh []`) |
| 21 | Tenant rules | `firestore.tenant.rules` generated by `scripts/tenant-rules.mjs` (`--check` in `test:rules`, `package.json:16`) | Regenerate |
| 22 | Indexes | `firestore.indexes.json:20-60` (`kind+upd`, `branchId+upd`, `kind+branchId+upd`, `kind+branchId+date`, `kind+date`) | **None new** |
| 23 | Tests | `tests/phase3-78.test.mjs` (drift: parses `t == '<kind>' ? {…} :` lines, `:20-23, 62-79`), `tests/ops-rec-78.rules.test.mjs`, `tests/ops-rec-limit.rules.test.mjs`, `tests/ops-rec-headroom.rules.test.mjs` | `tests/phase3-83.test.mjs` (drift `OPSH_POLICY = opsPolH` in both rules files), `tests/ops-rec-83.rules.test.mjs`, plus HR rows in limit and headroom |
| 24 | Version / notes | `APP_VER` `App.jsx:4626`, `package.json:3`, `PROJECT_AUDIT/RELEASE_NOTES.md` | v56.83 |

### 2.1 The 1000-evaluation limit: risk and how v56.78 avoided it

How v56.78 stayed under the limit (`DECISION_LOG.md:177`, `firestore.rules:947, 1023-1061`):
1. **Per-kind evaluation.** The policy lookup is a ternary chain, so only the requested kind's map literal is built (`firestore.rules:947`).
2. **Disbursement split.** The heaviest kind (`disbursements`) is dispatched at the `match` level **before** any policy table, into its own `orCreDs`/`orUpdDs` (`firestore.rules:1120-1121`).
3. **Shared reads done once.** `finLockedTo()` and `relOf()` are read once per request (`let lt`, `orBase(…, rel)`) and passed down (`:1077-1095`).
4. **Early exit in `orApr`.** It returns immediately for `apr '' && !sod` (`:1066`).
5. **Permanent probes.** `ops-rec-limit` covers the legitimate path matrix with both platform documents. `ops-rec-headroom` requires +20 injected comparisons to still pass on the three heaviest paths: a disbursement refund, a whTransfer received in the open period, and voiding a fixed cash advance (`tests/ops-rec-headroom.rules.test.mjs:1-5, 45-50`).

Estimate for four HR kinds:
- **No cost for existing kinds.** If `opsPolH` is reached only through the final `null` of `opsPolT`, the 15 existing kinds evaluate exactly as today.
- **HR kinds pay for the chain.** They pay about 6 (`opsPol`) + 9 (`opsPolT`) + up to 4 (`opsPolH`) equality tests, so ≤ 19 comparisons more than `stockMoves`.
- **Their paths are much lighter than the measured worst cases.** There is no `eff`, `sentH`, `amtH`/`cH`/`hd`/`rd` or approver logic, the `orApr` early exit applies, and with `fin false` there is no lock comparison.
- **Conclusion: low risk.** The headroom margin (≥ 20 on the heaviest paths) should not be affected, because the HR path is not one of the heaviest paths.
- **Still required: prove it, do not assume it.** Add an `'hr'` case to `ops-rec-headroom`: update or void of the **last** kind in `opsPolH`, with the security policy on and a 2-step session. Add create/update/void rows for every HR kind to `ops-rec-limit` (both rules files).
- **Fallback if headroom fails.** Put the HR table first in a dispatch that tests `kind in [the four]` once (one `in` op instead of 15 equality tests). Do not merge HR into `opsPol`.
- **Avoid narrower reads.** A narrower read rule (Q-H5) would add an `in` test and `roleIn` to `orRead`. Reads are separate requests, far from the limit, but every legacy read pays for it, so do not add it unless the owner asks.

---

## 3. Business-rule questions the owner must answer (with recommended answers)

The recommendations stay as close as possible to what the app enforces **today**. The goal is that switching the mirror ON never rejects a save that works now, and never needs a new save-path guard.

| # | Question | Recommended answer | Reasoning (code today) |
|---|---|---|---|
| **Q-H1** | Are HR records **financial** (server-side period lock on `ops_rec`)? | **No, `fin: false` for all four.** | They do not enter `buildAccounting`. No HR screen or `lockedLedgerChanged` blocks them in a locked month today, so locking only the copy would make the server reject copies the file accepts, and the two would diverge. The money they influence is protected where it is posted (`advances` + O1 fixedness + lock). Same logic as owner decision 6 (v56.76): non-financial is not locked. |
| **Q-H2** | **Attendance punch**: fixed after creation (only void), or editable? | **Fixed after creation** (`st ['active','void']`, `fz ['active']`, `tr {active: []}`, like `OPST_FIX`). | The app has no edit path. Making it fixed costs nothing and gives "a punch is never silently rewritten" at server level. |
| **Q-H3** | **Who may void a punch** (today: delete with reason)? | **`branch_manager` + every `scope:'all'` writer** (`system_admin`, `head_office`, `general_management`, `finance_department`, `accountant`, `cost_controller`). The server's `orScope` still confines a branch manager to their own branch. `regional_manager` and `cashier` cannot void. | This matches `canFixLog` (`Attendance.jsx:189`), so no new save-path guard is needed. Narrowing it (for example, central only) would need a guard like `opstVoidBlock` and would change today's behaviour when the mirror is ON. That is a separate decision (Q-H4). |
| **Q-H4** | Should a punch (or points) be **blocked from void/back-dating once the month's salary accrual is posted** or the performance month is frozen (`hrScoreSnapshots`)? | **Not in v56.83 (copy only).** Record it as a follow-up option, enforced in the app like `fiBlock`, not in the rules (the rules cannot see "payroll posted" without an extra read). | Today a punch can be deleted after payroll and the paid overtime stays as posted. The protected copy plus `voidData` makes this visible (detective control). A preventive block is a behaviour change. |
| **Q-H5** | **Who may read** the mirrored HR records? | **Parity with the branch document now**: admin + every `scope:'all'` member + members of that branch (existing `orRead`, no change). No HR-only role exists in `ROLES` (`App.jsx:3990-4050`, same remark as O3 in `App.jsx:18731-18733`). | The same data is already readable in `rms8_br_*` by exactly these accounts. Narrowing only the copy protects nothing while the file is the source. Narrower reads belong to the later **read-switch** step. |
| **Q-H5b** | Attendance holds **GPS coordinates**. Under PDPL, should they be kept, minimised, or read only by HR-tab roles? | **Owner/legal decision. Do not assume.** Recommended direction: keep coordinates in the copy at parity for now (the copy must equal the file). Open a separate item: (a) minimise (keep only `withinGeofence`/`distanceMeters`) or (b) narrow reads, applied to the file and the copy together. | The copy cannot be narrower than its source without breaking reconciliation. |
| **Q-H6** | **Seeding history** ("copy existing"): open period only, or full history? | **Open period only** (after `lockedTo`), the same as `opsrSeed` today. | Attendance is the largest kind. Full history costs writes on the Spark plan and has no reader yet. |
| **Q-H7** | **Business day of a punch**: local day of `at` (Riyadh) or the UTC day the app uses today? | **Local day (`opsrLocalDay(at)`, as `whTransfers` uses).** Separately, approve fixing the app's UTC-day bug (§1.1). | The mirror date only drives windows and indexes here (non-financial), but it should be the correct business day. The app bug changes late/absent/overtime proposals near midnight. It is an HR calculation change, so it needs its own approval. |
| **Q-H8** | **Shift roster**: editable at any time (including past weeks), or fixed after the week ends / payroll is posted? | **Editable** (`st ['active','void']`, `fz []`, `tr {active:['active']}`). An employee dropped from the week's roster is voided in the copy. | Re-save and swaps rewrite records with no time limit today (`ShiftEngine.jsx:65-70, 128-145`). Freezing past weeks is a behaviour change (it would also change late/absent history), so it is a possible follow-up. |
| **Q-H9** | **Task completion**: editable or fixed? Who may void? | **Active, no fixedness** (`fz []`); any branch writer may void (same-day un-toggle by the cashier, as today). | It matches `Tasks.jsx:82-84`, where only today's record can be un-toggled. |
| **Q-H10** | **Points entry**: fixed after creation? Who may void? Must a reason be recorded on void? | **Fixed after creation; void by `branch_manager` + `scope:'all'` writers** (= `canManage`). Recording a void reason would need a UI change (today there is a confirm prompt only), so **list it as a follow-up**. | There is no edit path. Deletion today is by `canManage` (`PointsLedger.jsx:10, 72-77`). |
| **Q-H11** | Should **back-dated points** (a date in a locked month or a frozen performance month) be refused? | **Not in v56.83**, follow-up option. | The app allows any date today (`PointsLedger.jsx:66`). Points change the score, which can change a tier reward proposal. |
| **Q-H12** | `qualityReviews` and `hrSignDocs`: join now or later? | **Later.** `qualityReviews` is low volume and upserted. `hrSignDocs` is legal evidence with salary amounts and signatures, so it needs its own policy and read decision. | §1.5. |
| **Q-H13** | One switch for the four kinds (`opsRecords.hr.on`), or one per kind? | **One switch**, OFF by default, admin card only, with no `finImmut` prerequisite. | The same as `inv`/`trs`. |

Proposed policy table, pending answers to Q-H2/3/8/9/10. Fictional role lists come from `ROLES`; the void list is a new constant `OPSH_VOID_ROLES`:

```
OPSH_VOID_ROLES = ['system_admin','head_office','general_management','finance_department','accountant','cost_controller','branch_manager']
attendanceEvents: { sc:'any', fin:false, ev:false, st:['active','void'], fz:['active'], tr:{active:[]},         sh:[], apr:'', sod:false, vo: OPSH_VOID_ROLES }
shiftAssignments: { sc:'any', fin:false, ev:false, st:['active','void'], fz:[],         tr:{active:['active']}, sh:[], apr:'', sod:false, vo: OPSH_VOID_ROLES }
taskCompletions:  { sc:'any', fin:false, ev:false, st:['active','void'], fz:[],         tr:{active:['active']}, sh:[], apr:'', sod:false, vo: OPSH_VOID_ROLES }
pointsEntries:    { sc:'any', fin:false, ev:false, st:['active','void'], fz:['active'], tr:{active:[]},         sh:[], apr:'', sod:false, vo: OPSH_VOID_ROLES }
```

For `fz []` kinds, `vo` is not enforced (`firestore.rules:1102`), so the cashier's same-day task un-toggle and roster changes keep working. `accountant_view` is excluded from all writes by `orWriter` (`firestore.rules:1058`). Note that `accountant` and `cost_controller` have no HR tabs. They are in `vo` only because they are `scope:'all'` and therefore pass `canFixLog`/`canManage` in code. The owner may prefer to drop them (Q-H3), which is harmless because they cannot reach the screens.

---

## 4. Implementation plan (v56.83) and risks

**Prerequisite:** the owner answers Q-H1–Q-H13 (or accepts the recommendations). Implementation then goes to a development branch, never `main`.

1. **Engine (`App.jsx`)**:
   - Add `OPSH_KINDS/OPSH_POLICY/OPSH_AR/OPSH_DATE/OPSH_VOID_ROLES/OPSH_SPECS` and `opshOn/opshHook/opshPlan/opshMirror/opshQueue/opshState/opshCompareAll/opshLoad`, reusing `opsrSpec`/`opsrPlan`/`opsrExec`/`opsrSeed`/`opsrCompare` with no copied logic.
   - Extend `opsPolOf`/`opsSpecOf`/`opsrDate`, the `writeOps` capture and hook, `dirRecSwitches` (`hr.on`), and `opsRecMirrorOf`.
   - When the switch is OFF there are no reads and no writes, so behaviour is unchanged.
2. **Admin card**: `HrRecordsCard` in `mods/admin/SystemMaintenance.jsx` (toggle, reconcile, seed open period, Excel diagnostics).
3. **Rules**: `opsPolH(h)` in `firestore.rules` (reached from the end of `opsPolT`), then regenerate `firestore.tenant.rules` with `node scripts/tenant-rules.mjs`. No index changes.
4. **Tests**:
   - `tests/phase3-83.test.mjs`: drift `OPSH_POLICY` = `opsPolH` (both rule files); scope from `BR_COLS`; OFF means no plan; punch delete means void; roster re-save means upd, and a dropped employee means void; task un-toggle means void; fixed points with content change means skip `content`; `dirRecSwitches` carries `hr.on` only; local-day date for `at` near midnight.
   - `tests/ops-rec-83.rules.test.mjs`: cashier creates a punch in their own branch (allowed) and in another branch (denied); `accountant_view` denied; content update of a fixed punch denied; void by branch manager allowed and by cashier/regional denied; delete always denied; a non-financial create in a locked month allowed.
   - Extend `ops-rec-limit` (HR rows) and `ops-rec-headroom` (`'hr'` case on the last `opsPolH` kind).
   - Add `phase3-83` to `npm test` (needs approval per the skill).
5. **i18n** `i18n-en/b49-hrrecords.js`; `APP_VER` + `package.json` → v56.83; `RELEASE_NOTES.md`; a `DECISION_LOG.md` entry recording the owner's answers.
6. **Gates**: `npm run build`, `npm test`, `npm run test:rules` (emulator), `node --test tests/validation/*.test.mjs tests/ai-team/*.test.mjs`, `node scripts/quality-gate.mjs`, and a Playwright shot of the card. After that come independent reviews by `security-auditor` (rules, limit, PDPL) and `accounting-validation-agent` (confirm non-financial classification and no effect on payroll/overtime numbers).

**Risks**

| Risk | Severity | Mitigation |
|---|---|---|
| `dirRecSwitches` not extended, so branch devices never copy punches/tasks (the v56.77 bug pattern) | High | Unit test on `dirOf(org).opsRecords.hr.on` |
| Write volume on Spark: +1 write per punch or task tick; a roster re-save writes only the changed records | Medium | OFF by default; `recPlan` diff writes only changes; batches of `OPSR_BATCH = 50`; seed the open period only |
| A void role list narrower than the app means silent copy failures (counted in the audit log, not shown to the user) | Medium | Set `vo` = the app's current delete roles (Q-H3/Q-H10), or add a save-path guard if the owner narrows it |
| 1000-eval limit | Low | Appended table; the HR path is light; permanent headroom/limit probes extended |
| GPS personal data copied to a second collection | Medium (compliance) | Q-H5b owner decision; the copy stays at parity with the file and minimisation is applied to both |
| UTC-day bug in the app makes copy and app disagree on "day" | Low for the mirror (non-financial), medium for HR numbers | Mirror uses the local day; fix the app bug as a separate approved item |
| Orphan or legacy HR records with no or unknown branch (stored in `rms8_core`) become central records `branchId ''` that only central can write | Low | Same as existing kinds; the seed is run from the admin (central) device |

**Rollback:** turn `opsRecords.hr.on` OFF. The file stays the source of truth, and `ops_rec` HR records stay unread and can be ignored. The rules addition is additive (unknown kinds were already `null` and rejected).
