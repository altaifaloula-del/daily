/**
 * v56.261 (H3c) — أداة نقل المستندات القائمة على محاكي Firestore الحقيقي: التشغيل الجاف لا يكتب، والنقل يكتب المطابق وحده
 * ويختم الموقَّع ولا يكرر الموجود، والنتيجة قابلة لقراءة مخزن الخادم. يتخطى نفسه بلا محاكٍ.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firestoreHrStore, keysOf, sealOf } from '../server-hrsign.js';
import { slipCanon } from '../hr-sign.js';

const H = process.env.FIRESTORE_EMULATOR_HOST; const skip = H ? false : 'لم يُشغَّل: يتطلب محاكي Firestore';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PID = 'hrmig-test', R = 'projects/' + PID + '/databases/(default)', api = 'http://' + H + '/v1/' + R + '/documents';
const put = (p, f) => fetch(api + '/' + p, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: f }) });
const head = (v) => ({ parts: { integerValue: '1' }, updatedAt: { integerValue: '1' }, value: { stringValue: JSON.stringify(v) } });
const run = (args) => execFileSync(process.execPath, [path.join(root, 'scripts/hr-slips-migrate.mjs'), ...args], { env: { ...process.env, PROJECT_ID: PID, HR_SIGN_KEY: 'k'.repeat(40) }, encoding: 'utf8' });

test('H3c الأداة على المحاكي: جاف بلا كتابة، ثم نقل المطابق وختمه، ولا تكرار', { skip }, async () => {
  await put('platform/rms8_core', head({ ledgerEntries: [{ kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 4000 }], advances: [{ rewardId: 'rw1', employeeId: 'e1', amount: 200 }] }));
  await put('platform/rms8_br_b1', head({ hrSignDocs: [
    { id: 'p1', branchId: 'b1', employeeId: 'e1', docType: 'payslip', month: '2026-11', amount: 4000, lines: { net: 4000 }, status: 'signed', sig: { w: 1, s: [[1, 2]] }, signedAt: '2026-12-02T10:00:00Z', issuedAt: '2026-12-01T09:00:00Z', issuedBy: 'u1' },
    { id: 'p2', branchId: 'b1', employeeId: 'e2', docType: 'payslip', month: '2026-11', amount: 10, status: 'pending' },
    { id: 'r1', branchId: 'b1', employeeId: 'e1', docType: 'reward', refId: 'rw1', amount: 200, status: 'pending' }] }));
  const dry = run([]); assert.match(dry, /تشغيل جاف/); assert.match(dry, /p2/); assert.doesNotMatch(dry, /4000|4,000/, 'لا مبالغ في المخرجات');
  assert.equal((await (await fetch(api + '/hr_slips', { headers: { authorization: 'Bearer owner' } })).json()).documents, undefined, 'الجاف لا يكتب');
  assert.throws(() => run(['--apply']), /confirm/, 'النقل يتطلب تأكيد اسم المشروع');
  const out = run(['--apply', '--confirm=' + PID]); assert.match(out, /نُقل 2/); assert.match(out, /كل المنقول موجود/);
  const S = firestoreHrStore({ api: 'http://' + H + '/v1/' + R, root: R, token: async () => 'owner' });
  const p1 = await S.get('hr_slips/p1'); assert.equal(p1.status, 'signed'); assert.equal(p1.legacy, true); assert.match(p1.seal, /^[0-9a-f]{8}:[0-9a-f]{64}$/); assert.equal(p1.amount, 4000);
  assert.equal(p1.seal, sealOf(slipCanon(p1, { decl: p1.decl, sig: JSON.parse(p1.sig), signedAt: p1.signedAt, nonce: p1.nonce }), keysOf('k'.repeat(40) + '|default')), 'الختم يُتحقق منه من المستند المحفوظ');
  assert.equal(await S.get('hr_slips/p2'), null, 'الفرق لا يُنقل');
  assert.deepEqual((await S.pending('e1', 'b1')).map(d => d.id), ['r1']);
  const again = run(['--apply', '--confirm=' + PID]); assert.match(again, /للنقل: 0/, 'لا تكرار');
});

test('v56.325 التشغيل التجريبي من GitHub (--report): بلا مفتاح الخادم، ولا معرّفات في المخرجات، والتقرير في السجل المحمي', { skip }, async () => {
  const P2 = 'hrmig-dry', R2 = 'projects/' + P2 + '/databases/(default)', api2 = 'http://' + H + '/v1/' + R2 + '/documents';
  const put2 = (p, f) => fetch(api2 + '/' + p, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: f }) });
  await put2('platform/rms8_core', head({ ledgerEntries: [{ kind: 'salary_payout', partnerKey: 'emp:e1', month: '2026-11', debit: 4000 }], advances: [] }));
  await put2('platform/rms8_br_b1', head({ hrSignDocs: [
    { id: 'p1', branchId: 'b1', employeeId: 'e1', docType: 'payslip', month: '2026-11', amount: 4000, status: 'pending' },
    { id: 'pX9', branchId: 'b1', employeeId: 'e2', docType: 'payslip', month: '2026-11', amount: 10, status: 'pending' }] }));
  const env = { ...process.env, PROJECT_ID: P2 }; delete env.HR_SIGN_KEY;
  const out = execFileSync(process.execPath, [path.join(root, 'scripts/hr-slips-migrate.mjs'), '--report'], { env, encoding: 'utf8' });
  assert.match(out, /تشغيل جاف/); assert.doesNotMatch(out, /pX9|p1\b/, 'لا معرّفات في سجل عام'); assert.match(out, /كُتب التقرير/);
  const S = firestoreHrStore({ api: 'http://' + H + '/v1/' + R2, root: R2, token: async () => 'owner' });
  const rep = await S.get('hr_slip_log/dryrun_last');
  assert.equal(rep.kind, 'dryrun'); assert.equal(rep.total, 2); assert.equal(rep.toMove, 1); assert.deepEqual(rep.mismatches.map(m => [m.id, m.why]), [['pX9', 'no-payout']]);
  assert.ok(!JSON.stringify(rep).includes('4000'), 'بلا مبالغ');
  assert.equal(await S.get('hr_slips/p1'), null, 'التجريبي لا ينقل');
  assert.throws(() => execFileSync(process.execPath, [path.join(root, 'scripts/hr-slips-migrate.mjs'), '--apply', '--confirm=' + P2], { env, encoding: 'utf8', stdio: 'pipe' }), /HR_SIGN_KEY/, 'النقل الفعلي يتطلب المفتاح');
});
