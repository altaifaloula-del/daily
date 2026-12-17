/**
 * v56.341 — R1 المرحلة 2 (قرارات المالك 2026-12-16/17): قواعد الحضور المتحقق منه في الخادم.
 * • att_ev / att_pre: لا كتابة من أي عميل (ولا المسؤول بالخطوتين)؛ القراءة للمسؤول والمركز وأعضاء الفرع — لا فرع آخر ولا الكشك.
 * • platform/attmode: يكتبه الخادم وحده؛ يقرؤه الأعضاء وحساب الكشك.
 * • دور الكشك (kiosk): لا يقرأ ولا يكتب أي مستند آخر (ملف الفرع، الدليل، مستند الأرقام، ops_rec، audit_log…).
 * • الفرع المفعّل: مستند الأرقام القديم rms8_pin_<b> لا يُقرأ ولا يُكتب (التجزئات لا تصل أي عميل)؛ غير المفعّل كما كان.
 * • المجموعات الخادمية (att_pins/att_tries/att_caps/att_idem/att_last/att_log) ممنوعة على كل العملاء.
 * • ملف الفرع: القواعد لا ترى داخل النص المخزّن — قفل إضافة أحداث الحضور يتحقق في طبقة القراءة (tests/att-srv-341.test.mjs ش6)، وهنا يُثبت أن الكشك لا يكتبه.
 * كل البيانات وهمية. يعمل على المحاكي فقط (npm run test:rules)، ومع RULES_FILE=firestore.tenant.rules.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import assert from 'node:assert/strict';
import { createVerifier } from '../server-auth.js';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, addDoc, serverTimestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@test.com', head: 'head@test.com', view: 'view@test.com', cash: 'cash@test.com', bm: 'bm@test.com', bmB: 'bmb@test.com', kio: 'kio@test.com', kioOff: 'kiooff@test.com', kioAdm: 'kioadm@test.com' };
const MFA = { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } };
const as = (k, mfa = false) => env.authenticatedContext('u-' + k, { email: U[k], ...(mfa ? MFA : {}) }).firestore();
const EV = (x = {}) => ({ id: 'av_00000000000000000001', branchId: 'A', employeeId: 'e1', employeeName: 'موظف', type: 'in', at: '2026-12-17T05:00:00.000Z', atMs: 1, via: 'pin', by: 'k@x', status: 'active', seal: 'k:x', ...x });
const PINH = { parts: 1, updatedAt: 1, value: '{"b":"A","hrPins":[]}', cv: 594100 };

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'attsrv-tenant-test' : 'attsrv-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner, U.kioAdm] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('head', { scope: 'all', role: 'head_office' });
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' });
    await m('bmB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'branch_manager' });
    await m('kio', { scope: 'branch', branchId: 'A', branchIds: [], role: 'kiosk' });
    await setDoc(doc(d, 'members', U.kioOff), { email: U.kioOff, active: false, scope: 'branch', branchId: 'A', role: 'kiosk' });
    await m('kioAdm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'kiosk' });   // ش11: بريد كشك أُدرج في قائمة المدراء (بيانات قديمة)
    await setDoc(doc(d, 'platform', 'release'), { minCv: 594100, cutover: '2026-11-13', at: 1, by: U.owner });
    await setDoc(doc(d, 'platform', 'attmode'), { on: ['A'], br: { A: { at: 1, by: U.owner } }, at: 1, by: U.owner });
    await setDoc(doc(d, 'platform', 'rms8_br_A'), { value: '{}', parts: 1, cv: 594100 });
    await setDoc(doc(d, 'platform', 'rms8_br_B'), { value: '{}', parts: 1, cv: 594100 });
    await setDoc(doc(d, 'platform', 'rms8_dir'), { value: '{}', parts: 1, cv: 594100 });
    await setDoc(doc(d, 'platform', 'rms8_pin_A'), PINH);
    await setDoc(doc(d, 'platform', 'rms8_pin_B'), { ...PINH, value: '{"b":"B","hrPins":[]}' });
    await setDoc(doc(d, 'att_ev', 'av_00000000000000000001'), EV());
    await setDoc(doc(d, 'att_ev', 'av_00000000000000000002'), EV({ id: 'av_00000000000000000002', branchId: 'B', employeeId: 'e9' }));
    await setDoc(doc(d, 'att_pre', 'A'), { b: 'A', n: 0, fp: '', at: 1, by: U.owner });
    await setDoc(doc(d, 'att_pins', 'k1'), { v: '{"h":"x"}' });
    await setDoc(doc(d, 'att_log', 'l1'), { kind: 'fail', br: 'A' });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('ATT 1: لا يكتب أي عميل att_ev — ولا المسؤول بالخطوتين ولا مدير الفرع ولا الكاشير ولا الكشك', async () => {
  for (const [k, mfa] of [['owner', true], ['head', false], ['bm', false], ['cash', false], ['kio', false]]) {
    const db = as(k, mfa);
    await assertFails(setDoc(doc(db, 'att_ev', 'av_00000000000000000009'), EV({ id: 'av_00000000000000000009' })), k + ' إنشاء');
    await assertFails(updateDoc(doc(db, 'att_ev', 'av_00000000000000000001'), { status: 'void' }), k + ' تعديل');
    await assertFails(deleteDoc(doc(db, 'att_ev', 'av_00000000000000000001')), k + ' حذف');
    await assertFails(addDoc(collection(db, 'att_ev'), EV()), k + ' إضافة');
  }
});

test('ATT 2: قراءة att_ev للمسؤول والمركز وأعضاء الفرع (بالاستعلام على الفرع) — لا فرع آخر ولا الكشك', async () => {
  await assertSucceeds(getDoc(doc(as('owner'), 'att_ev', 'av_00000000000000000001')));
  await assertSucceeds(getDoc(doc(as('head'), 'att_ev', 'av_00000000000000000002')));
  await assertSucceeds(getDoc(doc(as('view'), 'att_ev', 'av_00000000000000000001')), 'للعرض فقط يقرأ');
  await assertSucceeds(getDoc(doc(as('cash'), 'att_ev', 'av_00000000000000000001')));
  await assertSucceeds(getDocs(query(collection(as('bm'), 'att_ev'), where('branchId', '==', 'A'), where('atMs', '>=', 0))));
  await assertFails(getDoc(doc(as('bm'), 'att_ev', 'av_00000000000000000002')), 'فرع آخر');
  await assertFails(getDocs(query(collection(as('bmB'), 'att_ev'), where('branchId', '==', 'A'))), 'استعلام فرع آخر');
  await assertFails(getDocs(collection(as('cash'), 'att_ev')), 'كل المجموعة لعضو فرع');
  await assertFails(getDoc(doc(as('kio'), 'att_ev', 'av_00000000000000000001')), 'الكشك لا يقرأ');
  await assertSucceeds(getDoc(doc(as('bm'), 'att_pre', 'A')));
  await assertFails(getDoc(doc(as('bmB'), 'att_pre', 'A')));
  await assertFails(getDoc(doc(as('kio'), 'att_pre', 'A')));
  await assertFails(setDoc(doc(as('owner', true), 'att_pre', 'A'), { b: 'A', n: 0, fp: '', at: 2, by: U.owner }), 'اللقطة يكتبها الخادم وحده');
});

test('ATT 3: platform/attmode — يقرؤه الأعضاء والكشك، ولا يكتبه أي عميل (ولا المسؤول بالخطوتين)', async () => {
  await assertSucceeds(getDoc(doc(as('cash'), 'platform', 'attmode')));
  await assertSucceeds(getDoc(doc(as('kio'), 'platform', 'attmode')));
  await assertFails(getDoc(doc(as('kioOff'), 'platform', 'attmode')), 'كشك موقوف');
  await assertFails(setDoc(doc(as('owner', true), 'platform', 'attmode'), { on: ['A', 'B'], br: {}, at: 2, by: U.owner }));
  await assertFails(updateDoc(doc(as('owner', true), 'platform', 'attmode'), { on: [] }));
  await assertFails(deleteDoc(doc(as('owner', true), 'platform', 'attmode')));
  await assertFails(setDoc(doc(as('bm'), 'platform', 'attmode'), { on: [] }));
});

test('ATT 4: الكشك لا يقرأ ولا يكتب ملف الفرع ولا الدليل ولا مستند الأرقام ولا السجلات', async () => {
  const k = as('kio');
  await assertFails(getDoc(doc(k, 'platform', 'rms8_br_A')), 'قراءة ملف فرعه');
  await assertFails(setDoc(doc(k, 'platform', 'rms8_br_A'), { value: '{"attendanceEvents":[{"id":"x"}]}', parts: 1, cv: 594100 }), 'كتابة ملف فرعه');
  await assertFails(setDoc(doc(k, 'platform', 'rms8_br_A__abcd_0'), { chunk: 'x' }), 'جزء ملف فرعه');
  await assertFails(getDoc(doc(k, 'platform', 'rms8_dir')), 'الدليل');
  await assertFails(getDoc(doc(k, 'platform', 'rms8_pulse')), 'النبض');
  await assertFails(setDoc(doc(k, 'platform', 'rms8_pulse'), { value: '{}', parts: 1, cv: 594100 }), 'كتابة النبض');
  await assertFails(getDoc(doc(k, 'platform', 'rms8_pin_A')), 'مستند الأرقام');
  await assertFails(addDoc(collection(k, 'audit_log'), { email: U.kio, role: 'kiosk', title: 'x', at: serverTimestamp() }), 'سجل التدقيق');
  await assertFails(getDocs(query(collection(k, 'ops_rec'), where('branchId', '==', 'A'))), 'ops_rec');
  await assertFails(getDoc(doc(k, 'members', U.cash)), 'عضوية غيره');
  await assertSucceeds(getDoc(doc(k, 'members', U.kio)), 'عضويته نفسها (لتعرف الواجهة أنه كشك)');
  // الضبط: الكاشير يكتب ملف فرعه كما اليوم (السلوك القديم بلا تغيير — القواعد لا ترى داخل النص)
  await assertSucceeds(setDoc(doc(as('cash'), 'platform', 'rms8_br_A'), { value: '{}', parts: 1, cv: 594100 }));
});

test('ATT 5: الفرع المفعّل — مستند الأرقام القديم لا يُقرأ ولا يُكتب لأي عميل؛ الفرع غير المفعّل كما كان', async () => {
  await assertFails(getDoc(doc(as('bm'), 'platform', 'rms8_pin_A')), 'مدير الفرع لا يقرأ التجزئات');
  await assertFails(getDoc(doc(as('cash'), 'platform', 'rms8_pin_A')));
  await assertFails(getDoc(doc(as('owner'), 'platform', 'rms8_pin_A')), 'ولا المسؤول');
  await assertFails(setDoc(doc(as('bm'), 'platform', 'rms8_pin_A'), PINH), 'ولا يُكتب');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'rms8_pin_A'), PINH));
  await assertSucceeds(getDoc(doc(as('bmB'), 'platform', 'rms8_pin_B')), 'غير المفعّل كما كان');
  await assertSucceeds(setDoc(doc(as('bmB'), 'platform', 'rms8_pin_B'), { ...PINH, value: '{"b":"B","hrPins":[]}' }));
});

test('ATT 6: المجموعات الخادمية (الأرقام والمحاولات والسجل) ممنوعة على كل العملاء', async () => {
  for (const c of ['att_pins', 'att_tries', 'att_caps', 'att_idem', 'att_last', 'att_log']) {
    await assertFails(getDoc(doc(as('owner', true), c, 'k1')), c + ' قراءة');
    await assertFails(getDocs(collection(as('head'), c)), c + ' استعلام');
    await assertFails(setDoc(doc(as('owner', true), c, 'k2'), { v: '{}' }), c + ' كتابة');
  }
});

/* ===== الجولة 2 ===== */
// ش1: سياسة الخطوتين قائمة (تلزم المدراء ودورًا) — كانت تمنع الكشك من قراءتها فيرفضه verifyMember (policy-read-403). تُنشأ لهذين الاختبارين ثم تُحذف
const secOn = (on) => env.withSecurityRulesDisabled(async (ctx) => { const r = doc(ctx.firestore(), 'platform', 'security'); if (on) await setDoc(r, { roles: ['system_admin'], admins: true, at: 1 }); else await deleteDoc(r); });
test('ATT 7 (ش1): الكشك يقرأ سياسة الخطوتين ولا يقرأ قائمة المدراء؛ والموقوف لا يقرأ شيئًا', async () => {
  await secOn(true);
  await assertSucceeds(getDoc(doc(as('kio'), 'platform', 'security')));
  await assertFails(getDoc(doc(as('kio'), 'platform', 'admins')), 'قائمة المدراء لا تُكشف للكشك');
  await assertFails(getDoc(doc(as('kioOff'), 'platform', 'security')));
});

test('ATT 8 (ش1): verifyMember الحقيقي على المحاكي برمز حساب كشك — يمر (كان policy-read-403) بلا قراءة قائمة المدراء', async () => {
  const host = process.env.FIRESTORE_EMULATOR_HOST; assert.ok(host, 'يعمل على المحاكي');
  const pid = process.env.RULES_FILE ? 'attsrv-tenant-test' : 'attsrv-test';
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const tok = (email) => { const now = Math.floor(Date.now() / 1000);
    return [b64({ alg: 'none', type: 'JWT' }), b64({ iss: 'https://securetoken.google.com/' + pid, aud: pid, iat: now, exp: now + 3600, auth_time: now, sub: 'u-' + email, user_id: 'u-' + email, email, email_verified: true, firebase: { sign_in_provider: 'password', identities: {} } }), ''].join('.'); };
  const T = { byProject: (aud) => (aud === pid ? { id: 'default', apiKey: 'k', authProject: pid } : null) };
  const seen = [];
  const fetchImpl = async (url, init) => {
    if (url.includes('accounts:lookup')) { const p = JSON.parse(Buffer.from(JSON.parse(init.body).idToken.split('.')[1], 'base64url')); return { ok: true, status: 200, json: async () => ({ users: [{ email: p.email }] }) }; }
    seen.push(url); return fetch(url.replace('https://firestore.googleapis.com', 'http://' + host), init);
  };
  const v = createVerifier({ T, fetchImpl });
  const info = {}; const u = await v(tok(U.kio), info);
  assert.deepEqual(u, { email: U.kio, role: 'kiosk', tenant: 'default', mfa: false }, 'رمز: ' + info.why);
  assert.ok(seen.some(x => /platform\/security$/.test(x)) && !seen.some(x => /platform\/admins$/.test(x)), 'قُرئت السياسة ولم تُقرأ قائمة المدراء');
  // الضبط: الكاشير يمر كما كان، والكشك الموقوف يُرفض
  assert.equal((await v(tok(U.cash))).role, 'cashier');
  const i2 = {}; assert.equal(await v(tok(U.kioOff), i2), null); assert.equal(i2.why, 'inactive');
  await secOn(false);
});

test('ATT 9 (ش11): بريد كشك في قائمة المدراء ليس مديرًا، ولا يُسند دور الكشك إلى بريد في القائمة', async () => {
  const k = as('kioAdm');
  await assertFails(getDoc(doc(k, 'platform', 'rms8_dir')), 'ليس مديرًا ولا عضوًا');
  await assertFails(setDoc(doc(k, 'members', U.cash), { email: U.cash, active: true, role: 'system_admin' }), 'لا يكتب العضويات');
  await assertFails(getDoc(doc(k, 'att_ev', 'av_00000000000000000001')));
  const o = as('owner', true);
  await assertFails(setDoc(doc(o, 'members', U.owner), { email: U.owner, active: true, role: 'kiosk', branchId: 'A' }), 'بريد مدير ⇒ لا دور كشك');
  await assertSucceeds(setDoc(doc(o, 'members', 'newkio@test.com'), { email: 'newkio@test.com', active: true, role: 'kiosk', branchId: 'A', scope: 'branch' }), 'بريد عادي ⇒ يُنشأ حساب كشك');
});
