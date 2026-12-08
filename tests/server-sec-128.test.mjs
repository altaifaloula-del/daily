/* v56.128 — تقوية أمان الخادم (S-01..S-09، L4). بيانات اصطناعية فقط؛ لا شبكة ولا رموز حقيقية ولا أسرار — كل نداء خارجي مُحاكى.
   لكل بند: الهجوم يفشل، والاستعمال المشروع يعمل. (S-04 في tests/mcp.test.mjs لأنه يحتاج محرك الموصل.) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { loadTenants } from '../tenants.js';
import { createVerifier, NEG_CACHE_WHY } from '../server-auth.js';
import { createRateLimiter, apiIpLimiter, trustProxyValue, listenHost } from '../server-ratelimit.js';
import { mountRefs, mwPasses, REF_JOB_TTL_MS } from '../server-refs.js';
import { mountAiRoutes } from '../server-ai.js';
import { mountLedger, ledgerIsMirror } from '../server-ledger.js';
import { mountHealthConfig } from '../server-health.js';
import { firestoreStore, SIGNUP_MAX_PAGES } from '../server-billing.js';
import { mountUserAdmin, passwordAuditFields } from '../server-users.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
const SA = JSON.stringify({ client_email: 'ops@demo-prod.iam.gserviceaccount.com', private_key: PEM, project_id: 'demo-prod' });
const KEY = 'AIzaSy' + 'a'.repeat(33);
const ENV = { FIREBASE_API_KEY: KEY, FIREBASE_PROJECT_ID: 'demo-prod', FIREBASE_SERVICE_ACCOUNT: SA };
const SRC = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/** مُشغّل مسارات بلا شبكة: يسجّل المعالجات ويمررها بالترتيب */
function fakeApp() {
  const routes = {}; const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h; };
  const app = { get: reg('GET'), post: reg('POST'), delete: reg('DELETE'), use() {} };
  const call = async (key, req) => {
    const o = { status: 200, headers: {} };
    const res = { status(c) { o.status = c; return this; }, json(j) { o.json = j; return this; }, setHeader(k, v) { o.headers[k] = v; }, end() { return this; } };
    req = { headers: {}, params: {}, ip: '10.0.0.1', ...req };
    for (const h of routes[key]) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; }
    return o;
  };
  return { app, routes, call };
}

/* ===================== S-01 ===================== */
const forged = (aud = 'demo-prod', n = 0) => ['eyJhbGciOiJub25lIn0', Buffer.from(JSON.stringify({ aud, n })).toString('base64url'), 'x'].join('.');

test('S-01: رمز مزوّر يُحفظ رفضه 30 ثانية — 50 طلبًا بالرمز نفسه ⇒ نداء خارجي واحد، وبعد انتهاء المدة نداء جديد', async () => {
  let n = 0, clock = 1_000_000;
  const fetchImpl = async () => { n++; return { ok: false, status: 400, json: async () => ({ error: { message: 'INVALID_ID_TOKEN' } }) }; };
  const v = createVerifier({ T: loadTenants(ENV), fetchImpl, now: () => clock });
  for (let i = 0; i < 50; i++) { const info = {}; assert.equal(await v(forged(), info), null); assert.equal(info.why, 'session', 'السبب محفوظ مع الرفض'); }
  assert.equal(n, 1, 'نداء accounts:lookup واحد فقط');
  clock += 29_000; await v(forged()); assert.equal(n, 1);
  clock += 2_000; await v(forged()); assert.equal(n, 2, 'بعد 30 ثانية يُعاد التحقق');
  assert.ok(NEG_CACHE_WHY.has('session') && !NEG_CACHE_WHY.has('lookup'));
});

test('S-01: الحفظ السلبي محدود الحجم ولا يحفظ الأعطال العابرة — والمستخدم الشرعي يمر', async () => {
  let n = 0;
  const bad = async () => { n++; return { ok: false, status: 400, json: async () => ({ error: { message: 'INVALID_ID_TOKEN' } }) }; };
  const v = createVerifier({ T: loadTenants(ENV), fetchImpl: bad, negMax: 2 });
  await v(forged('demo-prod', 1)); await v(forged('demo-prod', 2)); await v(forged('demo-prod', 3));   // الأول أُخرج من الحفظ (حد 2)
  n = 0; await v(forged('demo-prod', 3)); assert.equal(n, 0); await v(forged('demo-prod', 1)); assert.equal(n, 1, 'الأقدم أُخرج — الحجم محدود');
  // عطل عابر لدى Google (5xx ⇒ lookup) لا يُحفظ: المحاولة التالية تنادي من جديد
  let m = 0; const flaky = async () => { m++; return { ok: false, status: 503, json: async () => ({ error: { message: 'BACKEND_ERROR' } }) }; };
  const origErr = console.error; console.error = () => {};
  try { const w = createVerifier({ T: loadTenants(ENV), fetchImpl: flaky }); await w(forged()); await w(forged()); assert.equal(m, 2); }
  finally { console.error = origErr; }
  // الشرعي
  const tok = ['h', Buffer.from(JSON.stringify({ aud: 'demo-prod', email: 'a@example.sa' })).toString('base64url'), 's'].join('.');
  const good = async (url) => {
    if (url.includes('accounts:lookup')) return { ok: true, status: 200, json: async () => ({ users: [{ email: 'a@example.sa' }] }) };
    if (url.includes('/members/')) return { ok: true, status: 200, json: async () => ({ fields: { active: { booleanValue: true }, role: { stringValue: 'accountant' } } }) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const u = await createVerifier({ T: loadTenants(ENV), fetchImpl: good })(tok);
  assert.equal(u.email, 'a@example.sa'); assert.equal(u.role, 'accountant');
  // لا تُخزَّن الرموز الخام في الحفظ السلبي: المفتاح بصمة SHA-256
  assert.match(SRC('server-auth.js'), /createHash\('sha256'\)\.update\(String\(tok\)\)/);
});

test('S-01: حد عام لكل IP على /api قبل الهوية (افتراضيًا 300/دقيقة، قابل للضبط) — الصحة وإشعار الدفع مستثنيان', () => {
  let clock = 0; const RL = createRateLimiter({ now: () => clock });
  const lim = apiIpLimiter(RL.rateLimit, { API_IP_PER_MIN: '3' });
  const R = () => { const o = { s: 200 }; o.res = { status(c) { o.s = c; return this; }, json() { return this; }, setHeader() {} }; return o; };
  const hit = (path, ip = '1.2.3.4') => { const o = R(); let passed = false; lim({ path, ip }, o.res, () => { passed = true; }); return passed ? 200 : o.s; };
  assert.deepEqual([1, 2, 3].map(() => hit('/ledger/post')), [200, 200, 200]);
  assert.equal(hit('/refs/search'), 429, 'الطلب الرابع من العنوان نفسه في الدقيقة');
  assert.equal(hit('/refs/search', '5.6.7.8'), 200, 'عنوان آخر غير متأثر');
  for (let i = 0; i < 20; i++) { assert.equal(hit('/health'), 200, 'فحص الصحة لا يُحدّ'); assert.equal(hit('/billing/webhook'), 200, 'إشعار الدفع لا يُحدّ'); }
  clock += 61_000; assert.equal(hit('/ledger/post'), 200, 'نافذة جديدة');
  // الافتراضي 300
  const D = apiIpLimiter(createRateLimiter().rateLimit, {}); let ok = 0; const r = R().res;
  for (let i = 0; i < 301; i++) D({ path: '/x', ip: '9.9.9.9' }, r, () => ok++);
  assert.equal(ok, 300);
  const srv = SRC('server.js');
  assert.match(srv, /app\.use\('\/api', apiIpLimiter\(rateLimit, process\.env\)\);\n\napp\.get\('\/api\/health'/, 'قبل كل المسارات وقبل التحقق من الهوية');
});

/* ===================== S-02 + S-05 ===================== */
const PAGES = [{ page: 31, text: 'الفقرة 31: تعترف المنشأة بالإيراد عندما تفي بالتزام أداء بتحويل سلعة أو خدمة إلى العميل.\n\nالفقرة 32: لكل التزام أداء تحدد المنشأة الإيراد على مدى زمني.' },
  { page: 12, text: 'نطاق المعيار: ينطبق على جميع العقود مع العملاء ويعترف بالإيراد منها.' }];
const USERS = { a: { email: 'a@x.sa', role: 'accountant', tenant: 'default' }, b: { email: 'b@x.sa', role: 'accountant', tenant: 'default' },
  adm: { email: 'o@x.sa', role: 'system_admin', tenant: 'default' }, cash: { email: 'c@x.sa', role: 'cashier', tenant: 'default' },
  other: { email: 'z@other.sa', role: 'system_admin', tenant: 'c2' } };

function refsHarness({ plan = 'pro', tenantCap = 100, clock = { t: 5_000_000 } } = {}) {
  const store = { ref_docs: {}, ref_chunks: {} };
  const enc = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: String(v) }]));
  const dec = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? Number(v.integerValue) : v.stringValue]));
  const fetchImpl = async (u, i = {}) => { const J = (s, j) => ({ ok: s < 300, status: s, json: async () => j }); if (u.includes('oauth2')) return J(200, { access_token: 'AT', expires_in: 3600 });
    if (u.endsWith(':commit')) { JSON.parse(i.body).writes.forEach(w => { const [col, id] = w.update.name.split('/').slice(-2); store[col][id] = dec(w.update.fields); }); return J(200, {}); }
    const m = /\/documents\/([^?]+)/.exec(u); const [col, id] = decodeURIComponent(m[1]).split('/');
    if (!id) return J(200, { documents: Object.entries(store[col]).map(([k, f]) => ({ name: 'x/' + col + '/' + k, fields: enc(f) })) });
    return store[col][id] ? J(200, { fields: enc(store[col][id]) }) : J(404, {}); };
  const requireMember = (req, res, next) => { const u = USERS[req.who]; if (!u) return res.status(401).json({}); req.user = u; next(); };
  // requireFeature كما في server.js: الخطة بلا ai ⇒ 402
  const requireFeature = (f) => (req, res, next) => (f === 'ai' && plan !== 'pro') ? res.status(402).json({ error: 'غير مشمول', feature: f }) : next();
  const RL = createRateLimiter({ now: () => clock.t });
  const aiCap = RL.rateLimit({ windowMs: 3600000, max: tenantCap, keyFn: (r) => r.user && ('ait:' + r.user.tenant), name: 'ai-tenant' });
  let aiCalls = 0;
  const aiClient = () => ({ messages: { create: async (p) => { aiCalls++; const c = p.messages[0].content;
    return { content: [{ type: 'text', text: typeof c === 'string' && c.includes('مراجع محاسبي') ? JSON.stringify({ analysis: 'x', basis: 'ai', citations: [], confidence: 'low' }) : '{"order":[1,0]}' }] }; } } });
  const F = fakeApp();
  const env = { ...ENV };
  const M = mountRefs(F.app, { express: { json: () => (q, r, n) => n() }, requireMember, requireFeature, aiCap, rateLimit: RL.rateLimit, T: loadTenants(env), fetchImpl, aiClient, log: { log() {}, error() {} }, now: () => clock.t });
  mountAiRoutes(F.app, { express: { json: () => (q, r, n) => n() }, requireMember, requireFeature, rateLimit: RL.rateLimit, tenantOf: (r) => ({ id: r.user.tenant }), ai: async () => { aiCalls++; return { results: [] }; }, env: {}, limT: aiCap });
  const call = (key, who, body, params) => F.call(key, { who, body, params: params || {} });
  const upload = async () => { const up = await call('POST /api/refs/upload', 'adm', { meta: { title: 'IFRS 15', cat: 'ifrs', authority: 'official' }, pages: PAGES }); await new Promise(r => setTimeout(r, 20)); return up.json.job; };
  return { call, upload, M, store, ai: () => aiCalls, clock };
}

test('S-02: خطة بلا ai — البحث النصي يعمل، والترتيب بـ Claude لا يُنفَّذ (السبب في rerankError)، ووكيل المراجعة 402', async () => {
  const H = refsHarness({ plan: 'basic' }); await H.upload();
  const plain = await H.call('POST /api/refs/search', 'a', { q: 'الإيراد' });
  assert.equal(plain.status, 200); assert.ok(plain.json.hits.length > 1); assert.equal(plain.json.ranked, false);
  const rr = await H.call('POST /api/refs/search', 'a', { q: 'الإيراد', rerank: true });
  assert.equal(rr.status, 200); assert.ok(rr.json.hits.length > 1, 'النتائج النصية تعود'); assert.equal(rr.json.ranked, false); assert.equal(rr.json.rerankCode, 'plan'); assert.match(rr.json.rerankError, /خطة/);
  assert.equal(H.ai(), 0, 'لا نداء لمزوّد الذكاء الاصطناعي');
  const rv = await H.call('POST /api/refs/review', 'a', { cases: [{ no: '1', title: 'الإيراد' }] });
  assert.equal(rv.status, 402); assert.equal(H.ai(), 0);
});

test('S-02: خطة ai — الترتيب والمراجعة يعملان ويُحتسبان في حد المنشأة نفسه المشترك مع /api/ai/*', async () => {
  const H = refsHarness({ tenantCap: 3 }); await H.upload();
  const rr = await H.call('POST /api/refs/search', 'a', { q: 'الإيراد', rerank: true }); assert.equal(rr.json.ranked, true);   // 1
  assert.equal((await H.call('POST /api/ai/feedback', 'b', { items: [{ id: '1', comment: 'ممتاز' }] })).status, 200);   // 2 (مستخدم آخر، المنشأة نفسها)
  assert.equal((await H.call('POST /api/refs/review', 'a', { cases: [{ no: '1', title: 'الإيراد' }] })).status, 200);   // 3
  assert.equal((await H.call('POST /api/ai/feedback', 'a', { items: [{ id: '1', comment: 'x' }] })).status, 429, 'الحد مشترك: نفدت حصة المنشأة');
  assert.equal((await H.call('POST /api/refs/review', 'b', { cases: [{ no: '1', title: 'الإيراد' }] })).status, 429);
  const after = H.ai();
  const r2 = await H.call('POST /api/refs/search', 'b', { q: 'الإيراد', rerank: true });
  assert.equal(r2.status, 200); assert.equal(r2.json.ranked, false); assert.equal(r2.json.rerankCode, 'ai-cap'); assert.ok(r2.json.hits.length > 1, 'البحث النصي يبقى');
  assert.equal(H.ai(), after, 'لا نداء بعد بلوغ الحد');
  // رفض الدور (الكاشير) يسبق حد المنشأة ولا يستهلكه
  const H2 = refsHarness({ tenantCap: 1 }); await H2.upload();
  for (let i = 0; i < 3; i++) assert.equal((await H2.call('POST /api/refs/review', 'cash', { cases: [{ no: '1' }] })).status, 403);
  assert.equal((await H2.call('POST /api/refs/review', 'a', { cases: [{ no: '1', title: 'الإيراد' }] })).status, 200, 'الحصة كاملة للمخوَّل');
  // mwPasses: لا يُرسل ردًّا ولا يرمي
  assert.equal(await mwPasses((q, r, n) => n(), {}), true); assert.equal(await mwPasses((q, r) => r.status(402).json({}), {}), false);
  assert.equal(await mwPasses(() => { throw new Error('x'); }, {}), false);
});

test('S-02: حد المراجع لكل مستخدم في منشأته لا لعنوان IP — مستخدم يستنفد حده لا يحجب زميله على العنوان نفسه', async () => {
  const H = refsHarness();
  for (let i = 0; i < 60; i++) assert.equal((await H.call('POST /api/refs/search', 'a', { q: 'الإيراد' })).status, 200);
  assert.equal((await H.call('POST /api/refs/search', 'a', { q: 'الإيراد' })).status, 429, 'الطلب 61 للمستخدم نفسه');
  assert.equal((await H.call('POST /api/refs/search', 'b', { q: 'الإيراد' })).status, 200, 'زميله على العنوان نفسه غير متأثر');
});

test('S-05: مهمة الرفع لمنشأتها — منشأة أخرى ⇒ 404، ولا تظهر المنشأة في الرد، وتُحذف بعد ساعة، وبحد معدل', async () => {
  const H = refsHarness(); const id = await H.upload();
  const own = await H.call('GET /api/refs/job/:id', 'a', null, { id }); assert.equal(own.status, 200); assert.equal(own.json.state, 'done'); assert.ok(!('tenant' in own.json));
  assert.equal(JSON.stringify(own.json).includes('default'), false);
  const other = await H.call('GET /api/refs/job/:id', 'other', null, { id }); assert.equal(other.status, 404, 'منشأة أخرى لا ترى المهمة'); assert.equal(other.json.error, 'غير موجود');
  H.clock.t += REF_JOB_TTL_MS + 1;
  assert.equal((await H.call('GET /api/refs/job/:id', 'a', null, { id })).status, 404, 'حُذفت بعد ساعة');
  assert.equal(H.M.jobs.size, 0);
  const id2 = await H.upload(); let last = 0;
  for (let i = 0; i < 61; i++) last = (await H.call('GET /api/refs/job/:id', 'b', null, { id: id2 })).status;
  assert.equal(last, 429, 'الاستعلام عن المهمة محدود');
});

/* ===================== S-03 ===================== */
const LINES = [['1101', 115000, 0, 'b1'], ['4101', 0, 100000, 'b1'], ['2301', 0, 15000, 'b1']];
const MIRROR = LINES.map(l => [l[0], l[2], l[1], l[3]]);
function ledgerHarness() {
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) };
  const requireMember = (req, res, next) => { req.user = { email: 'acc@example.sa', role: 'accountant', tenant: 'default' }; next(); };
  const db = { 'fin_periods/locks': { fields: { lockedTo: { stringValue: '2026-10-31' } } } }; const commits = []; let rollbacks = 0;
  const fetchImpl = async (u, i = {}) => {
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    if (u.endsWith(':beginTransaction')) return ok({ transaction: 'TX' });
    if (u.endsWith(':rollback')) { rollbacks++; return ok({}); }
    if (u.endsWith(':commit')) { const b = JSON.parse(i.body); commits.push(b);
      for (const w of b.writes) { const k = w.update.name.split('/documents/')[1]; db[k] = w.updateMask ? { fields: { ...(db[k] || {}).fields, ...w.update.fields } } : { fields: { ...w.update.fields } }; }
      return ok({}); }
    const k = decodeURIComponent(u.split('/documents/')[1] || '').split('?')[0];
    return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) };
  };
  mountLedger(app, { express: { json: () => (q, r, n) => n() }, requireMember, rateLimit: () => (q, r, n) => n(), T: loadTenants(ENV), cv: 1, fetchImpl, log: { log() {}, error() {} } });
  const post = async (items) => { const req = { body: { items } }; const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/ledger/post']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  const st = (k) => db[k] && db[k].fields.status && db[k].fields.status.stringValue;
  return { post, db, commits, st, rb: () => rollbacks };
}
const item = (key, lines, x = {}) => ({ key, rec: { date: '2026-11-20', src: 'rev:a', title: 't', lines: JSON.stringify(lines), ver: 1, ...(x.rec || {}) }, ...(x.reverseId ? { reverseId: x.reverseId } : {}) });

test('S-03: العكس يجب أن يكون مرآة الأصل — سطور مختلفة (حتى لو متوازنة) تُرفض ويُلغى العمل ولا يُعلَّم الأصل معكوسًا', async () => {
  const H = ledgerHarness(); assert.equal((await H.post([item('a_v1', LINES)])).json.results[0].no, 'JV-2026-000001');
  const n0 = H.commits.length, rb0 = H.rb();
  const fake = [['1101', 0, 1, 'b1'], ['4101', 1, 0, 'b1']];   // متوازن لكنه ليس عكس الأصل — يُفرغ أثر الأصل بقيد تافه
  let r = await H.post([item('a_v1r', fake, { reverseId: 'a_v1', rec: { reversalOf: 'a_v1' } })]);
  assert.equal(r.json.results[0].code, 'not-mirror'); assert.match(r.json.results[0].err, /لا يطابق/);
  assert.equal(H.commits.length, n0, 'لا كتابة'); assert.equal(H.rb(), rb0 + 1, 'المعاملة أُلغيت'); assert.equal(H.st('fin_ledger/a_v1'), 'posted');
  // فرع مختلف أو ترتيب حسابات مختلف ⇒ رفض كذلك
  r = await H.post([item('a_v1r', MIRROR.map(l => [l[0], l[1], l[2], 'b2']), { reverseId: 'a_v1', rec: { reversalOf: 'a_v1' } })]); assert.equal(r.json.results[0].code, 'not-mirror');
  r = await H.post([item('a_v1r', MIRROR, { reverseId: 'a_v1', rec: { reversalOf: 'a_v1', br: 'b1' } })]); assert.equal(r.json.results[0].code, 'not-mirror', 'فرع القيد br يجب أن يطابق الأصل');
  // المشروع: المرآة الصحيحة تُرحَّل وتعكس الأصل
  r = await H.post([item('a_v1r', MIRROR, { reverseId: 'a_v1', rec: { reversalOf: 'a_v1' } })]);
  assert.equal(r.json.results[0].no, 'JV-2026-000002'); assert.equal(H.st('fin_ledger/a_v1'), 'reversed');
  // الدالة النقية
  assert.equal(ledgerIsMirror({ lines: JSON.stringify(LINES) }, { lines: JSON.stringify(MIRROR) }), true);
  assert.equal(ledgerIsMirror({ lines: JSON.stringify(LINES) }, { lines: JSON.stringify(LINES) }), false, 'نسخة لا عكس');
  assert.equal(ledgerIsMirror({ lines: JSON.stringify(LINES), br: 'b1' }, { lines: JSON.stringify(MIRROR), br: 'b1' }), true);
  assert.equal(ledgerIsMirror({ lines: 'xx' }, { lines: JSON.stringify(MIRROR) }), false);
  assert.equal(ledgerIsMirror({ lines: JSON.stringify(LINES) }, { lines: JSON.stringify(MIRROR.slice(0, 2)) }), false);
});

test('S-03: مفتاح موجود ببصمة مختلفة ⇒ خطأ لا «موجود»؛ والإعادة بالمحتوى نفسه تبقى skip', async () => {
  const H = ledgerHarness(); await H.post([item('k_v1', LINES)]);
  const same = await H.post([item('k_v1', LINES)]); assert.equal(same.json.results[0].skip, 'exists');
  const other = [['1101', 5000, 0, 'b1'], ['4101', 0, 5000, 'b1']];
  const r = await H.post([item('k_v1', other)]);
  assert.equal(r.json.results[0].skip, undefined); assert.equal(r.json.results[0].code, 'digest-mismatch'); assert.ok(r.json.results[0].err);
  assert.equal(H.db['fin_ledger/k_v1'].fields.drH.integerValue, '115000', 'الأصل كما هو');
  // ولا يمر «after» بعده: إصدار تالٍ معلّق على عكس فشل لا يُرحَّل
  const r2 = await H.post([item('k_v1', other), { ...item('k_v2', other), after: 'k_v1' }]);
  assert.match(r2.json.results[1].err, /لم يُرحَّل العكس/);
});

/* ===================== S-06 ===================== */
test('S-06: /api/health/config — المجهول يتلقى { ok } وحده بلا فحوص خارجية؛ مدير المنصة الموثّق يتلقى التشخيص', async () => {
  const F = fakeApp(); let probes = 0; let admin = false;
  mountHealthConfig(F.app, { rateLimit: () => (q, r, n) => n(), isAdmin: async () => admin, configured: () => true,
    details: async () => { probes++; return { ok: true, model: 'm', tenants: { count: 3 }, firebase: { configured: true, valid: false, error: 'API key not valid' }, billing: { enabled: true } }; } });
  let r = await F.call('GET /api/health/config', {});
  assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true }); assert.equal(probes, 0, 'لا فحوص للمجهول');
  r = await F.call('GET /api/health/config', { query: { deep: '1' }, headers: { authorization: 'Bearer forged' } }); assert.deepEqual(r.json, { ok: true }); assert.equal(probes, 0);
  admin = true; r = await F.call('GET /api/health/config', {}); assert.equal(r.json.model, 'm'); assert.equal(probes, 1);
  // خطأ في التحقق ⇒ مخرج المجهول
  const G = fakeApp(); mountHealthConfig(G.app, { rateLimit: () => (q, r, n) => n(), isAdmin: async () => { throw new Error('x'); }, configured: () => false, details: async () => { throw new Error('لا يُنادى'); } });
  assert.deepEqual((await G.call('GET /api/health/config', {})).json, { ok: false });
  // server.js: فحص /api/health البسيط لم يتغير (healthCheckPath في render.yaml)، والتفاصيل عبر healthAdmin
  const srv = SRC('server.js');
  assert.match(srv, /app\.get\('\/api\/health', \(_req, res\) => res\.json\(\{ ok: true, at: new Date\(\)\.toISOString\(\) \}\)\);/);
  assert.match(SRC('render.yaml'), /healthCheckPath: \/api\/health\n/);
  assert.match(srv, /mountHealthConfig\(app, \{ rateLimit, isAdmin: \(req\) => healthAdmin\(req, \{ verify: verifyMember, adminCheck: tenantAdminCheck \}\)/);
  assert.doesNotMatch(srv, /app\.get\('\/api\/health\/config'/, 'لا مسار تفصيلي مباشر');
});

/* ===================== S-07 ===================== */
test('S-07: قائمة طلبات التسجيل تتبع nextPageToken (حتى 20 صفحة) — فحص التكرار يرى ما بعد أول 300', async () => {
  const doc = (seq, email) => ({ fields: { json: { stringValue: JSON.stringify({ id: 'S' + seq, seq, email, status: 'new' }) } } });
  const pages = [{ documents: [doc(1, 'a@x.sa')], nextPageToken: 'p2' }, { documents: [doc(2, 'b@x.sa')], nextPageToken: 'p3' }, { documents: [doc(3, 'late@x.sa')] }];
  const urls = []; const fetchImpl = async (u) => { urls.push(u); const m = /pageToken=([^&]+)/.exec(u); const i = m ? Number(m[1].slice(1)) - 1 : 0; return { ok: true, status: 200, json: async () => pages[i] }; };
  const S = firestoreStore({ project: 'ctl', token: async () => 'AT', fetchImpl });
  const L = await S.listSignups();
  assert.deepEqual(L.map(x => x.seq), [3, 2, 1]); assert.ok(L.some(x => x.email === 'late@x.sa'), 'طلب في الصفحة الثالثة مرئي');
  assert.equal(urls.length, 3);
  // محدود: رمز صفحة لا ينتهي ⇒ 20 صفحة فقط
  let n = 0; const loop = firestoreStore({ project: 'ctl', token: async () => 'AT', fetchImpl: async () => { n++; return { ok: true, status: 200, json: async () => ({ documents: [doc(n, n + '@x.sa')], nextPageToken: 'again' }) }; } });
  assert.equal((await loop.listSignups()).length, SIGNUP_MAX_PAGES); assert.equal(n, 20);
});

/* ===================== S-08 / S-09 ===================== */
test('S-08: trust proxy من TRUST_PROXY والافتراضي 1 كما كان', () => {
  assert.equal(trustProxyValue(undefined), 1); assert.equal(trustProxyValue(''), 1);
  assert.equal(trustProxyValue('2'), 2); assert.equal(trustProxyValue('0'), 0);
  assert.equal(trustProxyValue('false'), false); assert.equal(trustProxyValue('TRUE'), true);
  assert.equal(trustProxyValue('loopback, 10.0.0.0/8'), 'loopback, 10.0.0.0/8');
  assert.match(SRC('server.js'), /app\.set\('trust proxy', trustProxyValue\(process\.env\.TRUST_PROXY\)\);/);
  assert.match(SRC('.env.example'), /# TRUST_PROXY=1/);
});

test('S-09: التطوير يستمع على 127.0.0.1 (ما لم يُضبط HOST)، والإنتاج بلا تغيير', () => {
  assert.equal(listenHost({}, false), '127.0.0.1');
  assert.equal(listenHost({ HOST: '0.0.0.0' }, false), '0.0.0.0');
  assert.equal(listenHost({}, true), undefined, 'الإنتاج: كل الواجهات كما كان');
  assert.equal(listenHost({ HOST: '127.0.0.1' }, true), undefined, 'الإنتاج يتجاهل HOST');
  assert.equal(listenHost({ NODE_ENV: 'production' }), undefined);
  const srv = SRC('server.js');
  assert.match(srv, /const HOST = listenHost\(process\.env, IS_PROD\);\nif \(HOST\) app\.listen\(PORT, HOST, /);
});

/* ===================== L4 ===================== */
const AUDIT_KEYS = ['at', 'email', 'role', 'userName', 'branchId', 'actionType', 'targetType', 'targetId', 'title', 'details', 'cv', 'legacy', 'origAt'];
function usersHarness({ auditFail = false } = {}) {
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) };
  const requireMember = (req, res, next) => { req.user = { email: 'o@example.sa', role: 'system_admin', tenant: 'default' }; next(); };
  const sent = [];
  const fetchImpl = async (u, i = {}) => { let b = null; try { b = i.body ? JSON.parse(i.body) : null; } catch { b = i.body; } sent.push({ u, body: b });
    if (u.includes('oauth2')) return { ok: true, json: async () => ({ access_token: 'AT', expires_in: 3600 }) };
    if (u.includes('/documents/members/')) return { ok: true, status: 200, json: async () => ({ fields: { role: { stringValue: 'accountant' }, active: { booleanValue: true } } }) };
    if (u.endsWith('/documents/platform/admins')) return { ok: false, status: 404, json: async () => ({}) };
    if (u.endsWith('/documents:commit')) return auditFail ? { ok: false, status: 503, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({}) };
    if (u.endsWith('/accounts:lookup')) return { ok: true, json: async () => ({ users: [{ localId: 'L1', email: 'acc@example.sa' }] }) };
    return { ok: true, json: async () => ({}) }; };
  mountUserAdmin(app, { express: { json: () => (q, r, n) => n() }, requireMember, rateLimit: () => (q, r, n) => n(), T: loadTenants(ENV), env: ENV, fetchImpl, cv: 56128, log: { log() {}, error() {} } });
  const call = async (body) => { const req = { body }; const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/users/password']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  return { call, sent };
}

test('L4: تعيين كلمة السر يكتب audit_log بشكل القواعد (من عيّن، لمن) بلا كلمة السر — وتعذّر التدقيق يمنع التغيير', async () => {
  const H = usersHarness();
  const r = await H.call({ email: 'acc@example.sa', password: 'Secret2026x', enable: true });
  assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true, created: false });
  const ci = H.sent.findIndex(s => s.u.endsWith('/documents:commit')), ui = H.sent.findIndex(s => s.u.endsWith('/accounts:update'));
  assert.ok(ci >= 0 && ui > ci, 'التدقيق قبل التغيير');
  const w = H.sent[ci].body.writes[0];
  assert.match(w.update.name, /^projects\/demo-prod\/databases\/\(default\)\/documents\/audit_log\/[A-Za-z0-9_-]{20}$/);
  assert.deepEqual(w.currentDocument, { exists: false }); assert.deepEqual(w.updateTransforms, [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }]);
  const f = w.update.fields;
  ['email', 'role', 'title', 'cv'].forEach(k => assert.ok(k in f, k));
  assert.ok(Object.keys(f).every(k => AUDIT_KEYS.includes(k)), 'حقول auditFields وحدها');
  assert.equal(f.email.stringValue, 'o@example.sa'); assert.equal(f.role.stringValue, 'system_admin'); assert.equal(f.targetType.stringValue, 'user_account'); assert.equal(f.targetId.stringValue, 'acc@example.sa');
  assert.equal(f.cv.integerValue, '56128'); assert.ok(f.title.stringValue.length <= 200 && f.role.stringValue.length <= 40 && f.details.stringValue.length <= 1000);
  assert.ok(!JSON.stringify(H.sent[ci].body).includes('Secret2026x'), 'لا كلمة سر في السجل');
  // فشل مغلق
  const F = usersHarness({ auditFail: true });
  const x = await F.call({ email: 'acc@example.sa', password: 'Secret2026x' });
  assert.equal(x.status, 502); assert.ok(!F.sent.some(s => s.u.endsWith('/accounts:update') || s.u.endsWith('/accounts')), 'لا تغيير بلا تدقيق');
  assert.equal(passwordAuditFields({ actorEmail: 'A@x.sa', actorRole: 'system_admin', target: 'n@x.sa', created: true, cv: 1 }).actionType.stringValue, 'create');
  assert.match(SRC('server.js'), /mountUserAdmin\(app, \{ express, requireMember, rateLimit, T: TENANTS, cv: SERVER_CV \}\);/);
});
