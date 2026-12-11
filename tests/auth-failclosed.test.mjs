/* v56.102 — D2-02: المصادقة Fail-Closed (P2-TEN-03). بيانات اصطناعية فقط؛ لا شبكة ولا رموز حقيقية ولا أسرار.
   الفكرة: «Google» هنا مُحاكاة. وفي الحالة الأسوأ تُحاكى قبولها لأي رمز (lenient) لإثبات أن الخادم نفسه يرفض مشروعًا أجنبيًا. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { loadTenants } from '../tenants.js';
import { createVerifier, tenantForToken } from '../server-auth.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
const sa = (project) => JSON.stringify({ client_email: 'ops@' + project + '.iam.gserviceaccount.com', private_key: PEM, project_id: project });
const K = (n) => 'AIzaSy' + n.padEnd(33, 'x');
const KEY = K('demo');
const tok = (aud, email, extra = {}) => ['h', Buffer.from(JSON.stringify({ aud, email, ...extra })).toString('base64url'), 's'].join('.');
const MEMBERS = { 'demo-prod': { 'a@example.sa': 'system_admin', 'c@example.sa': 'cashier' }, 'mithqal-client2': { 'b@c2.sa': 'branch_manager' }, 'evil-project': { 'a@example.sa': 'system_admin' } };

// lookup: mode 'strict' (Google ترفض رمز مشروع آخر بمفتاح مختلف)، 'lenient' (أسوأ حالة: تقبل أي رمز)، 'expired'، 'badsig'
function mk({ mode = 'strict', policy = null, keyProject = { [KEY]: 'demo-prod', [K('c2')]: 'mithqal-client2' }, memberStatus = null } = {}) {
  const calls = [];
  const f = async (url, init) => {
    calls.push(url);
    if (url.includes('accounts:lookup')) {
      const key = decodeURIComponent(url.split('key=')[1]); const { idToken } = JSON.parse(init.body);
      const p = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url'));
      if (mode === 'expired') return { ok: false, status: 400, json: async () => ({ error: { message: 'TOKEN_EXPIRED' } }) };
      if (mode === 'badsig') return { ok: false, status: 400, json: async () => ({ error: { message: 'INVALID_ID_TOKEN' } }) };
      const ok = mode === 'lenient' || keyProject[key] === p.aud;
      return { ok, status: ok ? 200 : 400, json: async () => ok ? { users: [{ email: p.email }] } : { error: { message: 'INVALID_ID_TOKEN' } } };
    }
    if (/\/documents\/platform\/security$/.test(url)) {
      if (!policy) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ fields: { roles: { arrayValue: { values: policy.map(r => ({ stringValue: r })) } }, admins: { booleanValue: false } } }) };
    }
    const m = url.match(/projects\/([^/]+)\/databases\/\(default\)\/documents\/members\/(.+)$/);
    if (memberStatus) return { ok: false, status: memberStatus, json: async () => ({}) };
    const role = m && (MEMBERS[decodeURIComponent(m[1])] || {})[decodeURIComponent(m[2])];
    return role ? { ok: true, status: 200, json: async () => ({ fields: { active: { booleanValue: true }, role: { stringValue: role } } }) } : { ok: false, status: 404, json: async () => ({}) };
  };
  f.calls = calls; return f;
}
const run = async (T, token, fetchImpl) => { const info = {}; const u = await createVerifier({ T, fetchImpl })(token, info); return { u, why: info.why }; };
const BASE = { FIREBASE_API_KEY: KEY, ZATCA_ENC_KEY: 'z'.repeat(40) };
const ENV_ONLY = { ...BASE, FIREBASE_PROJECT_ID: 'demo-prod' };
const SA_ONLY = { ...BASE, FIREBASE_SERVICE_ACCOUNT: sa('demo-prod') };
const BOTH = { ...BASE, FIREBASE_PROJECT_ID: 'demo-prod', FIREBASE_SERVICE_ACCOUNT: sa('demo-prod') };

test('مشروع صحيح ومستخدم مصرّح: يمر بكل مصادر المشروع المقبولة (المتغير الصريح فقط، أو مع حساب خدمة متطابق)', async () => {
  for (const env of [ENV_ONLY, BOTH]) {
    const T = loadTenants(env); assert.equal(T.def.authProject, 'demo-prod'); assert.equal(T.errors.length, 0);
    const { u } = await run(T, tok('demo-prod', 'a@example.sa'), mk());
    assert.deepEqual(u, { email: 'a@example.sa', role: 'system_admin', tenant: 'default', mfa: false });
  }
});

test('مشروع غير مسجَّل: يُرفض قبل أي نداء لـGoogle أو Firestore، حتى لو قبلت Google الرمز (أسوأ حالة)', async () => {
  for (const env of [ENV_ONLY, SA_ONLY, BOTH, BASE]) {
    const f = mk({ mode: 'lenient' }); const T = loadTenants(env);
    const { u, why } = await run(T, tok('evil-project', 'a@example.sa'), f);
    assert.equal(u, null); assert.equal(why, 'tenant'); assert.equal(f.calls.length, 0, 'لا نداءات خارجية لمشروع مجهول');
  }
});

test('منع الرجوع الصامت إلى default: tenantForToken لا تُرجع المنشأة الرئيسية لأي مشروع مجهول في أي إعداد', () => {
  for (const env of [ENV_ONLY, SA_ONLY, BOTH, BASE, { ...BASE, FIREBASE_SERVICE_ACCOUNT: '{bad' }]) {
    const T = loadTenants(env);
    assert.equal(tenantForToken(T, tok('evil-project', 'x')), null);
    assert.equal(tenantForToken(T, tok('', 'x')), null);
    assert.equal(tenantForToken(T, 'not-a-jwt'), null);
  }
});

test('رمز منتهي الصلاحية وتوقيع/مصدر غير صالح: يُرفضان برمز session ولا يُقرأ شيء من Firestore', async () => {
  for (const mode of ['expired', 'badsig']) {
    const f = mk({ mode }); const { u, why } = await run(loadTenants(BOTH), tok('demo-prod', 'a@example.sa'), f);
    assert.equal(u, null); assert.equal(why, 'session'); assert.ok(!f.calls.some(c => c.includes('firestore.googleapis.com')));
  }
});

test('مشروع الرمز الأجنبي حتى لو قبلته Google: لا تُقرأ عضويته ولا يُستعمل معرّفه في أي رابط', async () => {
  // اختلاف aud عن مشروع المنشأة بعد نجاح lookup (لا يمر إلا لو سُجّل المشروع كمنشأة — هنا غير مسجَّل ⇒ يُحجب قبل lookup أصلًا)
  const f = mk({ mode: 'lenient' }); const T = loadTenants(ENV_ONLY);
  const { u } = await run(T, tok('evil-project', 'a@example.sa'), f);
  assert.equal(u, null); assert.ok(!f.calls.some(c => c.includes('evil-project')));
});

test('عدم تطابق المشروع مع حساب الخدمة: تعطيل حساب الخدمة وتسجيل تنبيه بلا أسرار، والمصادقة تتبع المتغير الصريح', async () => {
  const T = loadTenants({ ...BASE, FIREBASE_PROJECT_ID: 'demo-prod', FIREBASE_SERVICE_ACCOUNT: sa('other-proj') });
  assert.equal(T.def.sa, null); assert.equal(T.def.authProject, 'demo-prod');
  assert.match(T.errors.join(), /يختلف عن مشروع حساب الخدمة/);
  const f = mk(); const { u, why } = await run(T, tok('evil-project', 'a@example.sa'), f);
  assert.equal(u, null); assert.equal(why, 'tenant'); assert.equal(f.calls.length, 0);
});

test('غياب FIREBASE_PROJECT_ID (حتى مع حساب خدمة صالح — لا استنتاج منه): رفض شامل للمنشأة الرئيسية مع تنبيه، لا رجوع قديم', async () => {
  const bad = [BASE, SA_ONLY, { ...BASE, FIREBASE_SERVICE_ACCOUNT: '{bad' }, { ...BASE, FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'x@y', project_id: 'demo-prod' }) } /* بلا private_key */];
  for (const env of bad) {
    const T = loadTenants(env); assert.equal(T.def.authProject, ''); assert.match(T.errors.join(), /fail-closed/);
    const f = mk(); const { u } = await run(T, tok('demo-prod', 'a@example.sa'), f);
    assert.equal(u, null); assert.equal(f.calls.length, 0);
  }
});

test('عضو غير مسجَّل وعضوية غير نشطة وصلاحية غير كافية: تُنقل كما هي ولا تُرفع', async () => {
  const T = loadTenants(BOTH);
  assert.equal((await run(T, tok('demo-prod', 'nobody@example.sa'), mk())).why, 'no-member');
  assert.equal((await run(T, tok('demo-prod', 'a@example.sa'), mk({ memberStatus: 403 }))).why, 'member-read-403');
  const c = (await run(T, tok('demo-prod', 'c@example.sa'), mk())).u; assert.equal(c.role, 'cashier', 'الدور من مستند العضوية كما هو ولا يُرفع');
  // الدور لا يأتي من مشروع الرمز الأجنبي حتى لو كان صاحبه «system_admin» هناك
  assert.equal((await run(T, tok('evil-project', 'a@example.sa'), mk({ mode: 'lenient' }))).u, null);
});

test('التحقق بخطوتين محفوظ: السياسة تُقرأ من مشروع المنشأة الموثوق، ومن تلزمه السياسة بلا خطوة ثانية يُحجب', async () => {
  const T = loadTenants(BOTH); const f = mk({ policy: ['system_admin'] });
  assert.deepEqual((await run(T, tok('demo-prod', 'a@example.sa'), f)).u, { blocked: 'mfa', email: 'a@example.sa', tenant: 'default' });
  assert.ok(f.calls.filter(c => c.includes('/documents/')).every(c => c.includes('projects/demo-prod/')), 'كل قراءات Firestore من مشروع المنشأة');
  const ok = (await run(T, tok('demo-prod', 'a@example.sa', { firebase: { sign_in_second_factor: 'totp' } }), mk({ policy: ['system_admin'] }))).u;
  assert.equal(ok.mfa, true); assert.equal(ok.role, 'system_admin');
});

test('مستأجر واحد ومستأجرون متعددون: كل رمز لمنشأته، والمجهول مرفوض، ومشروع مكرر مع الرئيسية يُرفض في السجل', async () => {
  const one = loadTenants(BOTH); assert.deepEqual(one.list.map(t => t.id), ['default']);
  const multi = { ...BOTH, FB_C2: K('c2'), MQ_TENANTS_JSON: JSON.stringify([{ id: 'client2', projectId: 'mithqal-client2', apiKeyEnv: 'FB_C2' }]) };
  const T = loadTenants(multi); assert.deepEqual(T.list.map(t => t.id), ['default', 'client2']); assert.equal(T.errors.length, 0);
  assert.equal((await run(T, tok('demo-prod', 'a@example.sa'), mk())).u.tenant, 'default');
  assert.equal((await run(T, tok('mithqal-client2', 'b@c2.sa'), mk())).u.tenant, 'client2');
  assert.equal((await run(T, tok('mithqal-client2', 'a@example.sa'), mk())).u, null, 'مدير الرئيسية ليس عضوًا في منشأة أخرى');
  assert.equal((await run(T, tok('evil-project', 'a@example.sa'), mk({ mode: 'lenient' }))).u, null);
  const dup = loadTenants({ ...BOTH, FB_C2: K('c2'), MQ_TENANTS_JSON: JSON.stringify([{ id: 'client2', projectId: 'demo-prod', apiKeyEnv: 'FB_C2' }]) });
  assert.deepEqual(dup.list.map(t => t.id), ['default']); assert.match(dup.errors.join(), /مكرر/);
});

test('لا تسريب أسرار: الأخطاء ورموز الرفض والسجل لا تحوي مفتاحًا ولا بريد حساب الخدمة ولا المفتاح الخاص', async () => {
  const logs = []; const orig = console.error; console.error = (...a) => logs.push(a.join(' '));
  try {
    const confs = [loadTenants({ ...BASE, FIREBASE_PROJECT_ID: 'demo-prod', FIREBASE_SERVICE_ACCOUNT: sa('other-proj') }), loadTenants(BASE), loadTenants(BOTH)];
    const out = [];
    for (const T of confs) { out.push(JSON.stringify(T.errors)); const r = await run(T, tok('demo-prod', 'a@example.sa'), mk({ mode: 'badsig' })); out.push(String(r.why)); }
    const all = out.concat(logs).join('\n');
    for (const secret of [KEY, 'PRIVATE KEY', 'iam.gserviceaccount.com', PEM.split('\n')[1]]) assert.ok(!all.includes(secret), 'تسريب: ' + secret.slice(0, 8));
  } finally { console.error = orig; }
});
