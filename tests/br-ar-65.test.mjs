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
import { mountPosCredit, brArCfgOn, brArMemberOk } from '../server-poscredit.js';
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
function harness(D) {
  let loads = 0; const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) };
  const users = { bm: 'bm@test.sa', bm2: 'bm2@test.sa', rm: 'rm@test.sa', cs: 'cs@test.sa', fin: 'fin@test.sa' };
  const requireMember = (req, res, next) => { const e = users[req.who]; if (!e) return res.status(401).json({ error: 'يلزم تسجيل الدخول' }); req.user = { email: e, tenant: 'default' }; next(); };
  const F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(x => ({ stringValue: x })) } } : { stringValue: String(v) }])) });
  const db = { 'members/bm@test.sa': F({ active: true, role: 'branch_manager', branchId: 'b1' }), 'members/bm2@test.sa': F({ active: true, role: 'branch_manager', branchId: 'b2' }),
    'members/rm@test.sa': F({ active: true, role: 'regional_manager', branchId: 'b1' }), 'members/cs@test.sa': F({ active: true, role: 'cashier', branchId: 'b1' }),
    'members/fin@test.sa': F({ active: true, role: 'finance_department', scope: 'all' }), 'platform/admins': F({ emails: [] }) };
  const fetchImpl = async (u) => { const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    const k = decodeURIComponent((u.split('/documents/')[1] || '').split('?')[0]); return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) }; };
  mountPosCredit(app, { express: { json: () => (q, r, n) => n() }, requireMember, rateLimit: () => (q, r, n) => n(), T: loadTenants(ENV), fetchImpl, log: { log() {}, error() {} }, engine: E,
    loader: async () => { loads++; return D; }, orgLoader: async () => D.org, now: () => Date.parse('2026-02-20T10:00:00Z') });
  const call = async (who, body) => { const req = { who, body }; const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/pos/branch-ar']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  return { call, loads: () => loads };
}

test('المسار /api/pos/branch-ar: 401 بلا هوية، 400 لمدخل خاطئ، 403 لغير مدير الفرع أو لفرع آخر، 409 والمفتاح مطفأ (قبل التحميل)، 200 لفرعه وحده', async () => {
  const H = harness({ org: org(), ops: ops() });
  assert.equal((await H.call('nobody', { branchId: 'b1' })).status, 401);
  assert.equal((await H.call('bm', {})).status, 400); assert.equal((await H.call('bm', { branchId: 'b1', x: 1 })).status, 400, 'حقل غير متوقع');
  assert.equal((await H.call('bm', { branchId: '../x' })).status, 400);
  for (const w of ['rm', 'cs', 'fin']) assert.equal((await H.call(w, { branchId: 'b1' })).status, 403, w);
  assert.equal((await H.call('bm', { branchId: 'b2' })).status, 403, 'فرع غير فرعه');
  const r = await H.call('bm', { branchId: 'b1' }); assert.equal(r.status, 200);
  assert.deepEqual(r.json, { asOf: '2026-02-20', branchId: 'b1', rows: [{ no: 'N-o1', date: '2026-01-10', dueDate: '2026-02-09', customer: 'عميل أ', total: 460, rem: 360, age: 41, late: 11 }] });
  assert.deepEqual((await H.call('bm2', { branchId: 'b2' })).json.rows.map(x => x.no), ['N-o2']);
  const Hoff = harness({ org: org({ credit: true }), ops: ops() });
  assert.equal((await Hoff.call('bm', { branchId: 'b1' })).status, 409, 'المفتاح مطفأ'); assert.equal(Hoff.loads(), 0, 'الرفض قبل التحميل الثقيل');
});
