/**
 * v56.65 — قرار المالك (2026-11-28): ذمم الكاشير لمدير الفرع (اطلاع فقط، مفتاح posCfg.brArView معطّل افتراضيًا).
 * الأرقام وهمية ومحسوبة يدويًا:
 *  فرع 1: o1 آجل 460 (10/01، استحقاق 09/02) حُصّل منه 100 بسند قبض ⇒ المتبقي 360؛ o4 آجل 50 حُصّل كله ⇒ لا يظهر؛
 *          o3 آجل 200 يومه (15/01) بلا إغلاق ⇒ لا يظهر. فرع 2: o2 آجل 300 ⇒ لا يظهر لفرع 1.
 *  كما في 20/02: o1 عمرها 41 يومًا ومتأخرة 11 يومًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildEngine } from './build-engine.mjs';
import { mountPosCredit, brArCfgOn, brArMemberOk, brArPack, BR_AR_TTL } from '../server-poscredit.js';
import { loadTenants } from '../tenants.js';

let E;
before(async () => { E = await buildEngine(); });
const CK = 'cust:c1', CK2 = 'cust:c2';
const org = (pc = { credit: true, brArView: true }) => ({ branches: [{ id: 'b1', name: 'فرع 1' }, { id: 'b2', name: 'فرع 2' }], posCfg: { branches: ['b1', 'b2'], ...pc },
  partners: [{ id: 'c1', key: CK, name: 'عميل أ', type: 'customer', posCredit: true, creditLimit: 5000, terms: 30 }, { id: 'c2', key: CK2, name: 'عميل ب', type: 'customer', posCredit: true, creditLimit: 5000, terms: 30 }] });
const sale = (id, br, date, amt, key = CK, name = 'عميل أ', due = '') => ({ id, no: 'N-' + id, branchId: br, date, status: 'paid', total: amt, payments: [{ m: 'credit', amount: amt, custKey: key, custName: name }], ar: { key, name, dueDate: due || date } });
const clo = (id, br, date) => ({ id, branchId: br, date, status: 'submitted', creditSales: 1, expenses: [], deliverySales: [] });
const rv = (id, key, docId, amt) => ({ id, no: 'RV-' + id, kind: 'rv', date: '2026-01-20', amount: amt, fund: '1101', party: { t: 'cust', key }, alloc: [{ id: docId, amount: amt }] });
const ops = () => ({
  posOrders: [sale('o1', 'b1', '2026-01-10', 460, CK, 'عميل أ', '2026-02-09'), sale('o2', 'b2', '2026-01-10', 300, CK2, 'عميل ب'), sale('o3', 'b1', '2026-01-15', 200), sale('o4', 'b1', '2026-01-10', 50)],
  closings: [clo('k1', 'b1', '2026-01-10'), clo('k2', 'b2', '2026-01-10')],
  cashVouchers: [rv('v1', CK, 'pos:o1', 100), rv('v2', CK, 'pos:o4', 50)], salesInvoices: [] });

test('المحرك: ذمم الكاشير المفتوحة لفرع واحد فقط — المتبقي بعد التحصيل، وعمر الفاتورة وأيام التأخر من الاستحقاق', () => {
  const R = E.posArBranchRows(ops(), org(), 'b1', '2026-02-20');
  assert.deepEqual(R, [{ no: 'N-o1', date: '2026-01-10', dueDate: '2026-02-09', customer: 'عميل أ', total: 460, rem: 360, age: 41, late: 11 }]);
  assert.deepEqual(E.posArBranchRows(ops(), org(), 'b2', '2026-02-20').map(r => [r.no, r.rem, r.late]), [['N-o2', 300, 41]], 'فرع 2 وحده');
  assert.deepEqual(E.posArBranchRows(ops(), org(), 'b9', '2026-02-20'), [], 'فرع بلا ذمم');
  assert.deepEqual(E.posArBranchRows(ops(), org(), '', '2026-02-20'), [], 'بلا فرع لا شيء');
  assert.equal(E.posArBranchRows(ops(), org(), 'b1', '2026-02-01')[0].late, 0, 'قبل الاستحقاق: لا تأخر');
  assert.deepEqual(E.posArBranchRows({ posOrders: [], closings: [], salesInvoices: [] }, org(), 'b1', '2026-02-20'), [], 'بلا آجل');
  // ما يحسبه جهاز الفرع وحده (بلا سندات القبض المركزية) يبالغ في المتبقي ⇒ لذلك يُحسب في الخادم
  const { cashVouchers, ...brOnly } = ops(); assert.deepEqual(E.posArBranchRows(brOnly, org(), 'b1', '2026-02-20').map(r => [r.no, r.rem]), [['N-o4', 50], ['N-o1', 460]]);
});

test('المفتاح: معطّل افتراضيًا، ولمدير الفرع وحده، ولا أثر له بلا البيع الآجل', () => {
  assert.equal(E.posArBrViewOn(org({ credit: true }), 'branch_manager'), false, 'الافتراضي مطفأ');
  assert.equal(E.posArBrViewOn(org({ brArView: true }), 'branch_manager'), false, 'بلا البيع الآجل');
  assert.equal(E.posArBrViewOn({}, 'branch_manager'), false, 'بيانات قديمة بلا posCfg');
  assert.equal(E.posArBrViewOn(org(), 'branch_manager'), true);
  for (const r of ['regional_manager', 'cashier', 'system_admin', 'finance_department', 'head_office', 'accountant_view', undefined]) assert.equal(E.posArBrViewOn(org(), r), false, String(r));
  assert.equal(brArCfgOn(org()), true); assert.equal(brArCfgOn(org({ credit: true })), false); assert.equal(brArCfgOn(null), false);
  assert.equal(brArMemberOk({ active: true, role: 'branch_manager', branchId: 'b1' }, 'b1'), true);
  assert.equal(brArMemberOk({ active: true, role: 'branch_manager', branchId: 'b1', branchIds: ['b2'] }, 'b2'), true, 'فرع مسند');
  assert.equal(brArMemberOk({ active: true, role: 'branch_manager', branchId: 'b1' }, 'b2'), false, 'فرع آخر');
  assert.equal(brArMemberOk({ active: false, role: 'branch_manager', branchId: 'b1' }, 'b1'), false, 'موقوف');
  assert.equal(brArMemberOk({ active: true, role: 'regional_manager', branchId: 'b1' }, 'b1'), false, 'الإقليمي');
  assert.equal(brArMemberOk({ active: true, role: 'cashier', branchId: 'b1' }, 'b1'), false, 'الكاشير');
  assert.equal(brArMemberOk({ active: true, role: 'finance_department', scope: 'all' }, 'b1'), false, 'المركز له شاشته');
});

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const SA = JSON.stringify({ client_email: 'ops@test-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'test-prod' });
const ENV = { FIREBASE_API_KEY: 'AIzaSy' + 'a'.repeat(33), FIREBASE_PROJECT_ID: 'test-prod', FIREBASE_SERVICE_ACCOUNT: SA };
function harness(D, { slow = 0 } = {}) {
  let loads = 0, parsed = 0, T0 = Date.parse('2026-02-20T10:00:00Z'); const keys = []; const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) };
  const users = { bm: 'bm@test.sa', bm2: 'bm2@test.sa', rm: 'rm@test.sa', cs: 'cs@test.sa', fin: 'fin@test.sa' };
  const requireMember = (req, res, next) => { const e = users[req.who]; if (!e) return res.status(401).json({ error: 'يلزم تسجيل الدخول' }); req.user = { email: e, tenant: 'default' }; next(); };
  // محلل JSON بديل: يرفض الجسم الكبير بـ 413 ويعدّ مرات التشغيل — كي نثبت أنه بعد التحقق من الهوية
  const json = () => (q, r, n) => { parsed++; if (String(q.raw || '').length > 8192) return r.status(413).json({ error: 'كبير' }); n(); };
  const rateLimit = ({ keyFn }) => (q, r, n) => { keys.push(keyFn(q)); n(); };
  const F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(x => ({ stringValue: x })) } } : { stringValue: String(v) }])) });
  const db = { 'members/bm@test.sa': F({ active: true, role: 'branch_manager', branchId: 'b1' }), 'members/bm2@test.sa': F({ active: true, role: 'branch_manager', branchId: 'b2' }),
    'members/rm@test.sa': F({ active: true, role: 'regional_manager', branchId: 'b1' }), 'members/cs@test.sa': F({ active: true, role: 'cashier', branchId: 'b1' }),
    'members/fin@test.sa': F({ active: true, role: 'finance_department', scope: 'all' }), 'platform/admins': F({ emails: [] }) };
  const fetchImpl = async (u) => { const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    const k = decodeURIComponent((u.split('/documents/')[1] || '').split('?')[0]); return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) }; };
  mountPosCredit(app, { express: { json }, requireMember, rateLimit, T: loadTenants(ENV), fetchImpl, log: { log() {}, error() {} }, engine: E,
    loader: async () => { loads++; if (slow) await new Promise(r => setTimeout(r, slow)); return D; }, orgLoader: async () => D.org, now: () => T0 });
  const call = async (who, body, route = '/api/pos/branch-ar', raw = '') => { const req = { who, body, raw }; const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes[route]) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  return { call, loads: () => loads, parsed: () => parsed, keys, tick: (ms) => { T0 += ms; } };
}

test('المسار /api/pos/branch-ar: 401 بلا هوية، 400 لمدخل خاطئ، 403 لغير مدير الفرع أو لفرع آخر، 409 والمفتاح مطفأ (قبل التحميل)، 200 لفرعه وحده', async () => {
  const H = harness({ org: org(), ops: ops() });
  assert.equal((await H.call('nobody', { branchId: 'b1' })).status, 401);
  assert.equal((await H.call('bm', {})).status, 400); assert.equal((await H.call('bm', { branchId: 'b1', x: 1 })).status, 400, 'حقل غير متوقع');
  assert.equal((await H.call('bm', { branchId: '../x' })).status, 400);
  for (const w of ['rm', 'cs', 'fin']) assert.equal((await H.call(w, { branchId: 'b1' })).status, 403, w);
  assert.equal((await H.call('bm', { branchId: 'b2' })).status, 403, 'فرع غير فرعه');
  const r = await H.call('bm', { branchId: 'b1' }); assert.equal(r.status, 200);
  assert.deepEqual(r.json, { asOf: '2026-02-20', branchId: 'b1', rows: [{ no: 'N-o1', date: '2026-01-10', dueDate: '2026-02-09', customer: 'عميل أ', total: 460, rem: 360, age: 41, late: 11 }],
    sums: { count: 1, totalRem: 360, lateCount: 1, lateRem: 360 }, total: 1 });
  assert.deepEqual((await H.call('bm2', { branchId: 'b2' })).json.rows.map(x => x.no), ['N-o2']);
  const Hoff = harness({ org: org({ credit: true }), ops: ops() });
  assert.equal((await Hoff.call('bm', { branchId: 'b1' })).status, 409, 'المفتاح مطفأ'); assert.equal(Hoff.loads(), 0, 'الرفض قبل التحميل الثقيل');
});

test('المجلس (1): ذاكرة مؤقتة لكل منشأة 60 ثانية وتحميل واحد للطلبات المتزامنة، ثم إعادة التحميل بعد انقضائها', async () => {
  const H = harness({ org: org(), ops: ops() }, { slow: 20 });
  const [a, b] = await Promise.all([H.call('bm', { branchId: 'b1' }), H.call('bm2', { branchId: 'b2' })]);
  assert.deepEqual([a.status, b.status], [200, 200]); assert.equal(H.loads(), 1, 'المتزامنان يتشاركان تحميلًا واحدًا');
  H.tick(BR_AR_TTL - 1000); assert.equal((await H.call('bm', { branchId: 'b1' })).status, 200); assert.equal(H.loads(), 1, 'داخل النافذة');
  H.tick(2000); assert.equal((await H.call('bm', { branchId: 'b1' })).status, 200); assert.equal(H.loads(), 2, 'بعد انقضاء النافذة يُعاد التحميل');
});

test('المجلس (2): الإجماليات على كل الصفوف قبل القطع، والأشد تأخرًا أولًا، ووسم القطع', () => {
  const rows = Array.from({ length: 503 }, (_, i) => ({ no: 'N' + String(i).padStart(3, '0'), rem: 10, total: 10, age: i, late: i >= 500 ? 5 + i - 500 : 0 }));
  const P = brArPack(rows);
  assert.equal(P.rows.length, 500); assert.equal(P.total, 503); assert.equal(P.truncated, true);
  assert.deepEqual(P.sums, { count: 503, totalRem: 5030, lateCount: 3, lateRem: 30 });
  assert.deepEqual(P.rows.slice(0, 4).map(r => r.no), ['N502', 'N501', 'N500', 'N499'], 'المتأخر أولًا ثم الأقدم عمرًا');
  assert.ok(!P.rows.some(r => ['N000', 'N001', 'N002'].includes(r.no)), 'يسقط الأحدث غير المتأخر');
  const Q = brArPack(rows.slice(0, 3)); assert.equal('truncated' in Q, false); assert.equal(Q.total, 3);
});

test('المجلس (3، 4): محلل الجسم بعد الهوية وحد الطلبات في المسارات الثلاثة (جسم كبير بلا هوية ⇒ 401)، ومفتاح الحد يشمل المنشأة', async () => {
  const H = harness({ org: org(), ops: ops() }); const big = 'x'.repeat(100000);
  for (const rt of ['/api/pos/branch-ar', '/api/pos/credit-auth', '/api/pos/credit-exceptions']) assert.equal((await H.call('nobody', {}, rt, big)).status, 401, rt);
  assert.equal(H.parsed(), 0, 'لم يُحلَّل أي جسم قبل التحقق من الهوية'); assert.deepEqual(H.keys, [], 'ولا حد قبل الهوية');
  assert.equal((await H.call('bm', {}, '/api/pos/branch-ar', big)).status, 413, 'بعد الهوية يُرفض الكبير');
  assert.equal((await H.call('bm', { branchId: 'b1' })).status, 200);
  assert.ok(H.keys.length >= 2 && H.keys.every(k => k === 'pcx:default:bm@test.sa'), H.keys.join(','));
  await H.call('bm', { orderId: 'po1', branchId: 'b1', customerKey: CK, amount: 1, date: '2026-02-20' }, '/api/pos/credit-auth');
  assert.equal(H.keys.at(-1), 'pc:default:bm@test.sa');
});
