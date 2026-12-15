/**
 * v56.258 (H3b) — نقاط الشاهد والإلغاء، واستبعاد ما ليس معلّقًا في نسخة الفرع من /open (قرارات المالك 4 و5؛ مدقق صحة العمليات المحاسبية 6).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mountHrSign, memoryHrStore, keysOf, sealOf } from '../server-hrsign.js';
import { slipCanon, declOf } from '../hr-sign.js';

const SECRET = 's'.repeat(48);
const ORG = { hrPii: { on: true, mode: 'dual', slipSrv: true }, employees: [{ id: 'e1', branchId: 'b1', isActive: true }] };
const MEM = { 'hr@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false }, 'hr2@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false },
  'ho@x.sa': { m: { active: true, scope: 'all', role: 'head_office' }, admin: false }, 'cash@x.sa': { m: { active: true, role: 'cashier', branchId: 'b1' }, admin: false } };
const slip = (id, x = {}) => ({ id, branchId: 'b1', employeeId: 'e1', docType: 'payslip', amount: 3500, lines: { net: 3500 }, status: 'pending', issuedBy: 'hr@x.sa', ...x });
async function boot(over = {}) {
  const store = memoryHrStore({ org: ORG, perm: { roles: { finance_department: ['sal'] } }, members: MEM, docs: { 'hr_slips/s1': slip('s1'), 'hr_slips/s2': slip('s2'), 'hr_slips/s3': slip('s3') }, ...over });
  const app = express(); const clock = Date.parse('2026-12-15T09:00:00Z');
  const requireMember = (req, res, next) => { const [email, mfa] = String(req.headers['x-user'] || '').split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountHrSign(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => SECRET, now: () => clock, log: { error() {}, log() {} } });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const post = async (path, user, body) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': user }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };
  return { store, post, close: () => srv.close() };
}
const SIG = { w: 400, h: 160, s: [[1, 2, 3, 4]] };

test('الشاهد: صاحب صلاحية الرواتب بالخطوتين وحده، واسم الشاهد إلزامي، ولا يشهد المُصدِر', async () => {
  const A = await boot();
  assert.equal((await A.post('/api/hr/sign/witness', 'hr2@x.sa', { docId: 's1', witnessName: 'سالم', sig: SIG })).status, 403, 'بلا خطوتين');
  assert.equal((await A.post('/api/hr/sign/witness', 'ho@x.sa|mfa', { docId: 's1', witnessName: 'سالم', sig: SIG })).status, 403, 'دور مركزي بلا صلاحية الرواتب');
  assert.equal((await A.post('/api/hr/sign/witness', 'hr2@x.sa|mfa', { docId: 's1', witnessName: '', sig: SIG })).status, 400, 'بلا اسم');
  assert.match((await A.post('/api/hr/sign/witness', 'hr@x.sa|mfa', { docId: 's1', witnessName: 'سالم', sig: SIG })).j.error, /مُصدِر/, 'المُصدِر لا يشهد');
  const r = await A.post('/api/hr/sign/witness', 'hr2@x.sa|mfa', { docId: 's1', witnessName: 'سالم محمد', sig: SIG }); assert.equal(r.status, 200);
  const d = A.store.D.get('hr_slips/s1'); assert.equal(d.status, 'signed'); assert.equal(d.signedVia, 'central_witness'); assert.equal(d.witnessName, 'سالم محمد'); assert.equal(d.decl, declOf('payslip'));
  assert.equal(d.seal, sealOf(slipCanon({ ...slip('s1') }, { decl: d.decl, sig: JSON.parse(d.sig), signedAt: d.signedAt, nonce: d.nonce }), keysOf(SECRET)));
  assert.equal((await A.post('/api/hr/sign/witness', 'hr2@x.sa|mfa', { docId: 's1', witnessName: 'سالم', sig: SIG })).status, 409, 'لا مرتين');
  A.close();
});

test('الإلغاء: صاحب صلاحية الرواتب بالخطوتين بسبب إلزامي، بلا حذف، ولو موقّعًا؛ ولا يُعرض الملغى للتوقيع', async () => {
  const A = await boot();
  assert.equal((await A.post('/api/hr/sign/void', 'cash@x.sa|mfa', { docId: 's2', reason: 'خطأ في المبلغ' })).status, 403);
  assert.equal((await A.post('/api/hr/sign/void', 'hr@x.sa|mfa', { docId: 's2', reason: '' })).status, 400, 'السبب إلزامي');
  const v = await A.post('/api/hr/sign/void', 'hr@x.sa|mfa', { docId: 's2', reason: 'خطأ في المبلغ' }); assert.equal(v.status, 200); assert.equal(v.j.prev, 'pending');
  const d = A.store.D.get('hr_slips/s2'); assert.equal(d.status, 'void'); assert.equal(d.amount, 3500, 'يبقى ظاهرًا بمحتواه'); assert.equal(d.voidReason, 'خطأ في المبلغ');
  assert.equal((await A.post('/api/hr/sign/void', 'hr@x.sa|mfa', { docId: 's2', reason: 'مرة أخرى' })).status, 409);
  await A.post('/api/hr/sign/witness', 'hr2@x.sa|mfa', { docId: 's1', witnessName: 'سالم محمد', sig: SIG });
  assert.equal((await A.post('/api/hr/sign/void', 'hr@x.sa|mfa', { docId: 's1', reason: 'إعادة إصدار' })).j.prev, 'signed', 'إلغاء الموقّع مسموح بسبب');
  assert.deepEqual(A.store.L.filter(x => x.kind === 'void').map(x => x.prev), ['pending', 'signed']);
  A.close();
});

test('مدقق صحة العمليات المحاسبية 6: /open لا يعرض ما ليس معلّقًا في نسخة الفرع (ملغى أو محذوف أو موقّع هناك)', async () => {
  const A = await boot({ branchPending: { b1: ['s3'] } });
  const c = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' });
  await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' });
  const o = await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' });
  assert.deepEqual(o.j.docs.map(d => d.id), ['s3']);
  A.close();
});

test('مدقق الأمن 3: قائمة الشاهد من السجل المحمي، ولا شهادة على ما أُلغي في الفرع', async () => {
  const A = await boot({ branchPending: { b1: ['s1', 's3'] } });
  assert.equal((await A.post('/api/hr/sign/wlist', 'cash@x.sa|mfa', { employeeId: 'e1' })).status, 403);
  const w = await A.post('/api/hr/sign/wlist', 'hr2@x.sa|mfa', { employeeId: 'e1' });
  assert.deepEqual(w.j.docs.map(d => [d.id, d.amount]), [['s1', 3500], ['s3', 3500]], 'المبلغ الذي يُختم');
  assert.equal((await A.post('/api/hr/sign/witness', 'hr2@x.sa|mfa', { docId: 's2', witnessName: 'سالم محمد', sig: SIG })).status, 409, 'ملغى في الفرع');
  A.close();
});
