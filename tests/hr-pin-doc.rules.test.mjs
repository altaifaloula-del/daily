/**
 * v56.264 — HR-07 (قرار المالك 2026-12-14 «نعم انقلها»): مستند أرقام PIN لكل فرع rms8_pin_<b>
 * الكتابة: hrPinWriters ([ROLES:HRPIN]) في فرعهم + المدير — لا الكاشير ولا المحاسب ولا مراقب التكاليف ولا «للعرض فقط».
 * القراءة: كمستند الفرع تمامًا (canBranch) — الكشك يتحقق في المتصفح.
 * كل البيانات وهمية. يعمل على المحاكي فقط (npm run test:rules)، ومع RULES_FILE=firestore.tenant.rules.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';

let env;
const U = {
  owner: 'owner@test.com', fin: 'fin@test.com', gm: 'gm@test.com', head: 'head@test.com', sys: 'sys@test.com',
  acct: 'acct@test.com', view: 'view@test.com', ctl: 'ctl@test.com',
  cash: 'cash@test.com', bm: 'bm@test.com', bmB: 'bmb@test.com', reg: 'reg@test.com'
};
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const HEAD = (x = {}) => ({ parts: 1, updatedAt: 1, value: JSON.stringify({ b: 'A', hrPins: [{ id: 'p1', employeeId: 'e1', branchId: 'A', pinHash: 'p2$' + '0'.repeat(32) + '$' + 'a'.repeat(64) }] }), cv: 586400, ...x });
const pin = (b) => 'rms8_pin_' + b;

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'hrpin-tenant-test' : 'hrpin-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('fin', { scope: 'all', role: 'finance_department' });
    await m('gm', { scope: 'all', role: 'general_management' });
    await m('head', { scope: 'all', role: 'head_office' });
    await m('sys', { scope: 'all', role: 'system_admin' });
    await m('acct', { scope: 'all', role: 'accountant' });
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('ctl', { scope: 'all', role: 'cost_controller' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' });
    await m('bmB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'branch_manager' });
    await m('reg', { scope: 'branch', branchId: '', branchIds: ['A'], role: 'regional_manager' });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 400000, cutover: '2026-11-13', at: 1, by: U.owner });
    await setDoc(doc(d, 'platform', 'rms8_br_A'), { value: '{}', parts: 1, cv: 400000 });
    await setDoc(doc(d, 'platform', pin('A')), HEAD());
    await setDoc(doc(d, 'platform', pin('B')), HEAD({ value: '{"b":"B","hrPins":[]}' }));
  });
});
after(async () => { if (env) await env.cleanup(); });

test('HRPIN 1-2: الكاشير لا يكتب مستند الأرقام (الرأس، الجزء، الحذف)', async () => {
  await assertFails(setDoc(doc(as('cash'), 'platform', pin('A')), HEAD()), 'رأس');
  await assertFails(setDoc(doc(as('cash'), 'platform', pin('A') + '__abcd_0'), { chunk: 'x' }), 'جزء');
  await assertFails(deleteDoc(doc(as('cash'), 'platform', pin('A'))), 'حذف');
});

test('HRPIN 3-4: مدير الفرع يكتب مستند فرعه فقط', async () => {
  await assertSucceeds(setDoc(doc(as('bm'), 'platform', pin('A')), HEAD()));
  await assertSucceeds(setDoc(doc(as('bm'), 'platform', pin('A') + '__abcd_0'), { chunk: 'x' }), 'جزء مستند فرعه');
  await assertFails(setDoc(doc(as('bm'), 'platform', pin('B')), HEAD()), 'فرع آخر');
  await assertFails(setDoc(doc(as('bmB'), 'platform', pin('A')), HEAD()), 'مدير فرع آخر');
  await assertFails(deleteDoc(doc(as('bm'), 'platform', pin('A'))), 'لا حذف (الشكل)');
});

test('HRPIN 5: المدير الإقليمي يكتب فرعه المُسنَد فقط (قرار المالك)', async () => {
  await assertSucceeds(setDoc(doc(as('reg'), 'platform', pin('A')), HEAD()));
  await assertFails(setDoc(doc(as('reg'), 'platform', pin('B')), HEAD()));
});

test('HRPIN 6: المالية والإدارة العليا والمكتب الرئيسي ومسؤول النظام والمدير يكتبون أي فرع (قرار المالك)', async () => {
  for (const k of ['fin', 'gm', 'head', 'sys', 'owner']) {
    await assertSucceeds(setDoc(doc(as(k), 'platform', pin('A')), HEAD()), k);
    await assertSucceeds(setDoc(doc(as(k), 'platform', pin('B')), HEAD()), k + ' B');
  }
});

test('HRPIN 7-8: المحاسب ومراقب التكاليف و«للعرض فقط» لا يكتبون', async () => {
  for (const k of ['acct', 'ctl', 'view']) await assertFails(setDoc(doc(as(k), 'platform', pin('A')), HEAD()), k);
});

test('HRPIN 9: القراءة كمستند الفرع (الكاشير يقرأ فرعه — لازم للكشك — ولا يقرأ غيره)', async () => {
  for (const k of ['cash', 'bm', 'reg', 'acct', 'view', 'fin']) await assertSucceeds(getDoc(doc(as(k), 'platform', pin('A'))), k);
  for (const k of ['cash', 'bm', 'reg']) await assertFails(getDoc(doc(as(k), 'platform', pin('B'))), k + ' B');
  await assertSucceeds(getDoc(doc(as('bmB'), 'platform', pin('B'))));
});

test('HRPIN 10: شكل طبقة التخزين وحده — حقل زائد، أو parts=0، أو بلا cv تحت حد الإصدار ⇒ رفض', async () => {
  await assertFails(setDoc(doc(as('bm'), 'platform', pin('A')), HEAD({ extra: 1 })), 'حقل زائد');
  await assertFails(setDoc(doc(as('bm'), 'platform', pin('A')), HEAD({ parts: 0 })), 'parts=0');
  const { cv, ...noCv } = HEAD();
  await assertFails(setDoc(doc(as('bm'), 'platform', pin('A')), noCv), 'بلا cv');
  await assertFails(setDoc(doc(as('bm'), 'platform', pin('A')), HEAD({ cv: 300000 })), 'إصدار أقدم من الحد');
});

test('HRPIN 11: أسماء قريبة ليست مستند أرقام (قائمة السماح)', async () => {
  for (const id of ['rms8_pinx_A', 'rms8_pin_', 'rms8_pin_' + 'a'.repeat(81), 'rms8_pin_A.B']) {
    await assertFails(setDoc(doc(as('owner'), 'platform', id), HEAD()), id);
    await assertFails(getDoc(doc(as('owner'), 'platform', id)), 'قراءة ' + id);
  }
});

test('HRPIN 12 (حدّ معروف وموثّق): القواعد لا ترى داخل مستند الفرع — الكاشير ما زال يكتب rms8_br_A بأي محتوى (منه hrPins القديم)؛ المنع في التطبيق: الفرع المنقول يتجاهل الحقل القديم', async () => {
  await assertSucceeds(setDoc(doc(as('cash'), 'platform', 'rms8_br_A'), { value: JSON.stringify({ hrPins: [{ employeeId: 'e1', pinHash: 'x' }] }), parts: 1, cv: 586400 }));
});

test('HRPIN 13: مستند الفرع كما كان (انحدار): الكاشير ومدير الفرع يكتبان فرعهما لا غيره', async () => {
  for (const k of ['cash', 'bm']) {
    await assertSucceeds(setDoc(doc(as(k), 'platform', 'rms8_br_A'), { value: '{}', parts: 1, cv: 586400 }), k);
    await assertFails(setDoc(doc(as(k), 'platform', 'rms8_br_B'), { value: '{}', parts: 1, cv: 586400 }), k + ' B');
  }
  await assertFails(setDoc(doc(as('view'), 'platform', 'rms8_br_A'), { value: '{}', parts: 1, cv: 586400 }), 'للعرض فقط');
});
