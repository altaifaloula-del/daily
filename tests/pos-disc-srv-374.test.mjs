/**
 * v56.374 — اعتماد خصم نقطة البيع برمز الإدارة على الخادم (المراجعة الأمنية: أجهزة الفروع لا تقرأ تجزئات الرموز).
 * POST /api/pos/disc-approve — خادم Firestore وهمي. الرموز والأسماء وهمية.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { discApproveInput, discApprover, pinVerify, discLock, mountPosDisc, DISC_MAX_TRIES } from '../server-posdisc.js';
import { loadTenants } from '../tenants.js';

const legacy = (pin) => crypto.createHash('sha256').update('pin:' + pin + '::rms8').digest('hex');
const p2 = (pin, salt = 'ab12') => 'p2$' + salt + '$' + crypto.pbkdf2Sync(pin, Buffer.from(salt, 'utf8'), 600000, 32, 'sha256').toString('hex');
const SIG = 'a'.repeat(64);
const ORG = (x = {}) => ({ posCfg: { discCtl: { on: true, amt: 50 } }, users: [
  { id: 'u1', name: 'المالك', role: 'system_admin', isActive: true, pinHash: legacy('123456') },
  { id: 'u2', name: 'المدير العام', role: 'general_management', isActive: true, pinHash: p2('654321') },
  { id: 'u3', name: 'مدير فرع', role: 'branch_manager', isActive: true, pinHash: legacy('111111') },
  { id: 'u4', name: 'موقوف', role: 'system_admin', isActive: false, pinHash: legacy('123456') },
  { id: 'u5', name: 'بلا رمز', role: 'general_management', isActive: true }], ...x });

test('دوال نقية: المدخل، المعتمِد، الرمز (القديم وPBKDF2)، والقفل', async () => {
  assert.ok(discApproveInput({ branchId: 'b1', approverId: 'u1', pin: '123456', sig: SIG }).v);
  for (const b of [{ branchId: 'b1', approverId: 'u1', pin: '12', sig: SIG }, { branchId: 'b1', approverId: 'u1', pin: '123456', sig: 'x' }, { branchId: 'b/1', approverId: 'u1', pin: '123456', sig: SIG }, { branchId: 'b1', approverId: 'u1', pin: '123456', sig: SIG, x: 1 }, { branchId: 'b1', approverId: 'u1', pin: 123456, sig: SIG }])
    assert.ok(discApproveInput(b).err, JSON.stringify(b));
  assert.ok(discApprover(ORG(), 'u1', true).u); assert.ok(discApprover(ORG(), 'u2', false).u);
  assert.match(discApprover(ORG(), 'u2', true).err, /للمالك/); assert.match(discApprover(ORG(), 'u3', false).err, /ليس من الإدارة/);
  assert.match(discApprover(ORG(), 'u4', false).err, /موقوف/); assert.match(discApprover(ORG(), 'u5', false).err, /لا رمز/); assert.ok(discApprover(ORG(), 'zz', false).err);
  assert.equal(await pinVerify('123456', legacy('123456')), true); assert.equal(await pinVerify('123457', legacy('123456')), false);
  assert.equal(await pinVerify('654321', p2('654321')), true); assert.equal(await pinVerify('654320', p2('654321')), false); assert.equal(await pinVerify('1', ''), false);
  let t = 0; const L = discLock(() => t);
  for (let i = 1; i < DISC_MAX_TRIES; i++) assert.equal(L.fail('k'), 0); assert.equal(L.fail('k'), 15); assert.equal(L.left('k'), 15);
  t += 15 * 60000 + 1; assert.equal(L.left('k'), 0);
});

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const SA = JSON.stringify({ client_email: 'ops@test-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'test-prod' });
const ENV = { FIREBASE_API_KEY: 'AIzaSy' + 'a'.repeat(33), FIREBASE_PROJECT_ID: 'test-prod', FIREBASE_SERVICE_ACCOUNT: SA };
function harness(org = ORG()) {
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) };
  const users = { cash: { email: 'c@test.sa', tenant: 'default' }, cash2: { email: 'c2@test.sa', tenant: 'default' }, other: { email: 'o@test.sa', tenant: 'default' } };
  const requireMember = (req, res, next) => { const u = users[req.who]; if (!u) return res.status(401).json({}); req.user = u; next(); };
  const F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(x => ({ stringValue: x })) } } : { stringValue: String(v) }])) });
  const db = { 'members/c@test.sa': F({ active: true, branchId: 'b1', role: 'cashier' }), 'members/c2@test.sa': F({ active: true, branchId: 'b1', role: 'cashier' }), 'members/o@test.sa': F({ active: true, branchId: 'b2', role: 'cashier' }), 'platform/admins': F({ emails: [] }) };
  const fetchImpl = async (u, i = {}) => { const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    if (u.endsWith(':commit')) { for (const w of JSON.parse(i.body).writes) { const k = w.update.name.split('/documents/')[1]; if (db[k]) return { ok: false, status: 409, json: async () => ({}) }; db[k] = { fields: w.update.fields }; } return ok({}); }
    const k = decodeURIComponent((u.split('/documents/')[1] || '').split('?')[0]); return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) }; };
  let n = 0; mountPosDisc(app, { express: { json: () => (q, r, nx) => nx() }, requireMember, rateLimit: () => (q, r, nx) => nx(), T: loadTenants(ENV), fetchImpl, log: { log() {}, error() {} }, orgLoader: async () => org, idOf: () => 'da_' + (++n) });
  const call = async (who, body) => { const req = { who, body }; const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/pos/disc-approve']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  return { call, db };
}
const B = (x = {}) => ({ branchId: 'b1', approverId: 'u1', pin: '123456', sig: SIG, ...x });

test('المسار: الهوية والفرع والمفتاح والمعتمِد والرمز والقفل، وسجل دائم لكل اعتماد بلا الرمز', async () => {
  const H = harness();
  assert.equal((await H.call('nobody', B())).status, 401);
  assert.equal((await H.call('cash', B({ pin: 'x' }))).status, 400);
  assert.equal((await H.call('other', B())).status, 403, 'عضو فرع آخر');
  assert.equal((await harness(ORG({ posCfg: {} })).call('cash', B())).status, 409, 'المفتاح مطفأ');
  assert.equal((await H.call('cash', B({ approverId: 'u3', pin: '111111' }))).status, 422, 'مدير الفرع ليس معتمِدًا');
  assert.equal((await H.call('cash', B({ approverId: 'u2', pin: '654321', owner: true }))).status, 422, 'فوق السقف للمالك وحده');
  let r = await H.call('cash', B()); assert.equal(r.status, 200); assert.deepEqual([r.json.ok, r.json.name, r.json.apprId], [true, 'المالك', 'da_1']);
  const L = H.db['pos_disc_log/da_1'].fields; assert.deepEqual([L.branchId.stringValue, L.approverId.stringValue, L.sig.stringValue, L.by.stringValue], ['b1', 'u1', SIG, 'c@test.sa']);
  assert.ok(!JSON.stringify(L).includes('123456'), 'الرمز لا يُسجَّل');
  r = await H.call('cash', B({ approverId: 'u2', pin: '654321' })); assert.equal(r.status, 200, 'PBKDF2');
  for (let i = 1; i < 5; i++) assert.match((await H.call('cash', B({ pin: '000000' }))).json.error, /غير صحيح/);
  assert.match((await H.call('cash', B({ pin: '000000' }))).json.error, /أُوقف/);
  r = await H.call('cash', B()); assert.equal(r.status, 429, 'مقفل حتى مع الرمز الصحيح');
  r = await H.call('cash2', B()); assert.equal(r.status, 200, 'قفل الطالب لا يقفل المالك عن غيره');
});
