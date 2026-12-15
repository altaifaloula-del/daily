/**
 * v56.29x (H4 المرحلة الثانية، قرار المالك 2026-12-16) — قواعد platform/hrmode: مسؤول النظام بخطوتين دائمًا، وانتقال خطوة واحدة،
 * والفصل يشترط الحد الأدنى للإصدار، ولا يُخفض الحد في الفصل.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', cash: 'cash@test.com' };
const MFA = { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } };
const as = (k, mfa = true) => env.authenticatedContext('u-' + k, { email: U[k], ...(mfa ? MFA : {}) }).firestore();
const M = (k, mode, x = {}) => ({ mode, at: serverTimestamp(), by: U[k], ...x });
const rd = async () => (await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), 'platform', 'hrmode')); r = s.data(); }), r); let r;

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'hm-tenant-test' : 'hm-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => { const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {}); await m('fin', { scope: 'all', role: 'finance_department' }); await m('cash', { scope: 'branch', branchId: 'b1', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 586000, cutover: '2026-01-01', at: 1, by: U.owner }); });
});
after(async () => { if (env) await env.cleanup(); });

test('HM-1 الإنشاء: مسؤول النظام بخطوتين إلى «مزدوج» وحده، بوقت الخادم وباسمه', async () => {
  await assertFails(setDoc(doc(as('owner', false), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp() })), 'بلا خطوتين');
  await assertFails(setDoc(doc(as('fin'), 'platform', 'hrmode'), M('fin', 'dual', { dualAt: serverTimestamp() })), 'غير المسؤول');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'split', { dualAt: serverTimestamp(), splitAt: serverTimestamp() })), 'قفز إلى الفصل');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: 5 })), 'تاريخ من الجهاز');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp(), by: U.fin })), 'باسم غيره');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp(), x: 1 })), 'حقل زائد');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp(), splitAt: serverTimestamp() })), 'splitAt خارج الفصل');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp() })));
  for (const k of ['fin', 'cash']) await assertSucceeds(getDoc(doc(as(k, false), 'platform', 'hrmode')), 'يقرؤه كل عضو: ' + k);
});

test('HM-2 الفصل يشترط الحد الأدنى للإصدار، وdualAt ثابت، ولا يُخفض الحد في الفصل', async () => {
  const dualAt = (await rd()).dualAt;
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'split', { dualAt, splitAt: serverTimestamp() })), 'الحد الأدنى أقدم من v56.262');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'release'), { minCv: 586200, cutover: '2026-01-01', at: 2, by: U.owner }));
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'split', { dualAt: serverTimestamp(), splitAt: serverTimestamp() })), 'تغيير dualAt');
  await assertFails(setDoc(doc(as('owner', false), 'platform', 'hrmode'), M('owner', 'split', { dualAt, splitAt: serverTimestamp() })), 'بلا خطوتين');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'split', { dualAt, splitAt: serverTimestamp() })));
  await assertFails(setDoc(doc(as('owner'), 'platform', 'release'), { minCv: 586000, cutover: '2026-01-01', at: 3, by: U.owner }), 'لا خفض في الفصل');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'release'), { minCv: 590000, cutover: '2026-01-01', at: 3, by: U.owner }), 'الرفع مسموح');
});

test('HM-3 الرجوع خطوة واحدة، ولا قفز ولا حذف', async () => {
  const dualAt = (await rd()).dualAt;
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'off')), 'من الفصل إلى الإيقاف مباشرة');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt })), 'فصل ⇒ مزدوج');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'release'), { minCv: 586000, cutover: '2026-01-01', at: 4, by: U.owner }), 'خارج الفصل يُخفض كما كان');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'off')), 'مزدوج ⇒ إيقاف');
  await assertFails(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'off')), 'إيقاف ⇒ إيقاف');
  await assertFails(deleteDoc(doc(as('owner'), 'platform', 'hrmode')), 'لا حذف');
  await assertSucceeds(setDoc(doc(as('owner'), 'platform', 'hrmode'), M('owner', 'dual', { dualAt: serverTimestamp() })), 'إعادة التشغيل بتاريخ جديد');
});
