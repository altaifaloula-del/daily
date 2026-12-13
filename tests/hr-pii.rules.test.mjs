/**
 * v56.236 — حجب بيانات الموظفين الحساسة H1 (قرار المالك 2026-12-13): قواعد platform/rms8_hrp_<عنصر> وplatform/hrperm على المحاكي.
 * إضافية فقط: لا يستعملها التطبيق بعد (الميزة مطفأة). اختبارات القبول من مراجعة مدقق الأمن المستقلة.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc } from 'firebase/firestore';

let env;
const U = { brfin: 'brfin@test.com', owner: 'owner@test.com', fin: 'fin@test.com', view: 'view@test.com', cost: 'cost@test.com', acct: 'acct@test.com', cash: 'cash@test.com', off: 'off@test.com' };
const MFA = { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } };
const as = (k, mfa = true) => env.authenticatedContext('u-' + k, { email: U[k], ...(mfa ? MFA : {}) }).firestore();
const CV = 562360;
const head = (v = '{}') => ({ parts: 1, updatedAt: 1, value: v, cv: CV });
const EL = ['id', 'iban', 'sal', 'mob', 'nat'];

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'hrp-tenant-test' : 'hrp-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('fin', { scope: 'all', role: 'finance_department' });
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('cost', { scope: 'all', role: 'cost_controller' });
    await m('acct', { scope: 'all', role: 'accountant' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('brfin', { scope: 'branch', branchId: 'A', branchIds: [], role: 'finance_department' });
    await m('off', { scope: 'all', role: 'finance_department', active: false });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 400000, cutover: '2026-01-01', at: 1, by: U.owner });
    for (const e of EL) { await setDoc(doc(d, 'platform', 'rms8_hrp_' + e), head()); await setDoc(doc(d, 'platform', 'rms8_hrp_' + e + '__ab12_0'), { chunk: 'x' }); }
  });
});
after(async () => { if (env) await env.cleanup(); });

test('HRP-1 بلا مستند صلاحيات: لا يقرأ إلا مسؤول النظام بخطوتين (فشل مغلق)', async () => {
  await assertSucceeds(getDoc(doc(as('owner'), 'platform', 'rms8_hrp_sal')));
  await assertFails(getDoc(doc(as('owner', false), 'platform', 'rms8_hrp_sal')), 'المسؤول بلا خطوتين');
  for (const k of ['fin', 'view', 'cost', 'acct', 'cash']) await assertFails(getDoc(doc(as(k), 'platform', 'rms8_hrp_sal')), k);
});

test('HRP-2 مستند الصلاحيات: المسؤول بخطوتين وبشكل صحيح فقط', async () => {
  const P = (roles, x = {}) => ({ roles, at: 1, by: U.owner, ...x });
  await assertFails(setDoc(doc(as('fin'), 'platform', 'hrperm'), P({ finance_department: ['sal'] })), 'غير المسؤول');
  await assertFails(setDoc(doc(as('owner', false), 'platform', 'hrperm'), P({ finance_department: ['sal'] })), 'المسؤول بلا خطوتين');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ cashier: ['sal'] })), 'دور فرعي');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ finance_department: ['sal', 'pw'] })), 'عنصر مجهول');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ finance_department: ['sal'] }, { x: 1 })), 'حقل زائد');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), head()), 'شكل طبقة التخزين {parts,value}');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ finance_department: ['sal'] }, { by: U.fin })), 'by لغير الكاتب');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), { roles: { finance_department: ['sal'] }, at: 1 }), 'بلا by');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), { roles: { finance_department: ['sal'] }, by: U.owner }), 'بلا at');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ finance_department: ['sal'] }, { at: 'x' })), 'at ليس رقمًا');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrperm'), P({ finance_department: ['sal', 'nat', 'iban', 'id', 'mob'], accountant_view: ['iban'] })));
  await assertSucceeds(getDoc(doc(as('cash', false), 'platform', 'hrperm')), 'يقرؤه كل عضو');
  await assertFails(deleteDoc(doc(as('owner'), 'platform', 'hrperm')), 'لا حذف');
});

test('HRP-3 القراءة بالعنصر الممنوح وحده، والرأس والجزء سواء', async () => {
  for (const e of EL) {
    await assertSucceeds(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_' + e)), 'المالية ' + e);
    await assertSucceeds(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_' + e + '__ab12_0')), 'جزء ' + e);
    await assertFails(getDoc(doc(as('fin', false), 'platform', 'rms8_hrp_' + e)), 'المالية بلا خطوتين ' + e);
  }
  await assertSucceeds(getDoc(doc(as('view'), 'platform', 'rms8_hrp_iban')), 'المراجع: الآيبان الممنوح');
  for (const e of ['id', 'sal', 'mob', 'nat']) {
    await assertFails(getDoc(doc(as('view'), 'platform', 'rms8_hrp_' + e)), 'الآيبان لا يفتح ' + e);
    await assertFails(getDoc(doc(as('view'), 'platform', 'rms8_hrp_' + e + '__ab12_0')), 'جزء ' + e);
  }
  for (const k of ['cost', 'acct']) for (const e of EL) await assertFails(getDoc(doc(as(k), 'platform', 'rms8_hrp_' + e)), k + ' ' + e);
  await assertFails(getDoc(doc(as('off'), 'platform', 'rms8_hrp_sal')), 'عضو موقوف يحمل دورًا ممنوحًا');
  await assertFails(getDocs(collection(as('fin'), 'platform')), 'لا سرد');
  await assertFails(getDoc(doc(as('brfin'), 'platform', 'rms8_hrp_sal')), 'دور ممنوح بنطاق فرع');
  await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'platform', 'security'), { roles: ['finance_department'], admins: true, at: 1 }));
  await assertSucceeds(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_sal')), 'سياسة الخطوتين مفعّلة: لا تعارض');
  await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'platform', 'security'), { roles: [], admins: false, at: 1 }));
});

test('HRP-3b سحب الصلاحية فوري، ومستند صلاحيات تالف يفشل مغلقًا', async () => {
  const put = (v) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'platform', 'hrperm'), v));
  await put({ roles: { finance_department: ['iban'] }, at: 2, by: U.owner });
  await assertFails(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_sal')), 'بعد السحب: الرأس');
  await assertFails(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_sal__ab12_0')), 'بعد السحب: الجزء');
  await assertSucceeds(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_iban')), 'الباقي يعمل');
  await put({ roles: 'finance_department', at: 3, by: U.owner });
  await assertFails(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_iban')), 'roles ليست map');
  await put({ roles: { finance_department: 'iban' }, at: 4, by: U.owner });
  await assertFails(getDoc(doc(as('fin'), 'platform', 'rms8_hrp_iban')), 'قيمة نصية بدل قائمة');
  await assertSucceeds(getDoc(doc(as('owner'), 'platform', 'rms8_hrp_iban')), 'المسؤول لا يتأثر');
});

test('HRP-4 الكتابة لمسؤول النظام بخطوتين وحده، ولا حذف، ولا إصدار قديم', async () => {
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'rms8_hrp_sal'), head('{"e1":{}}')));
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'rms8_hrp_sal__ab13_0'), { chunk: 'y' }));
  await assertFails(setDoc(doc(as('owner', false), 'platform', 'rms8_hrp_sal'), head()), 'المسؤول بلا خطوتين');
  await assertFails(setDoc(doc(as('fin'), 'platform', 'rms8_hrp_sal'), head()), 'المالية تقرأ ولا تكتب');
  await assertFails(setDoc(doc(as('view'), 'platform', 'rms8_hrp_iban'), head()), 'دور العرض');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'rms8_hrp_sal'), { ...head(), cv: 1 }), 'إصدار أقل من الحد الأدنى');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'rms8_hrp_xx'), head()), 'عنصر غير معروف');
  await assertFails(deleteDoc(doc(as('owner'), 'platform', 'rms8_hrp_sal')), 'لا حذف');
});

test('HRP-5 لا يتغير شيء لمستند المنشأة: المراجع ومراقب التكاليف يقرآنه كما كان', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'platform', 'rms8_org'), head()));
  for (const k of ['view', 'cost', 'fin']) await assertSucceeds(getDoc(doc(as(k, false), 'platform', 'rms8_org')), k);
});
