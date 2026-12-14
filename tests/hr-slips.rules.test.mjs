/**
 * v56.252 (H3a) — قواعد hr_slips وhr_slip_log والمجموعات الخادمية على المحاكي (قرارات المالك 2026-12-14). إضافية؛ لا يستعملها التطبيق بعد.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@test.com', fin: 'fin@test.com', view: 'view@test.com', cash: 'cash@test.com' };
const MFA = { firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } };
const as = (k, mfa = true) => env.authenticatedContext('u-' + k, { email: U[k], ...(mfa ? MFA : {}) }).firestore();
const slip = (who, x = {}) => ({ id: 's1', branchId: 'b1', employeeId: 'e1', employeeName: 'م', docType: 'payslip', month: '2026-11', title: 'إقرار', amount: 3500, lines: { net: 3500 }, status: 'pending', issuedAt: serverTimestamp(), issuedBy: U[who], ...x });

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'hs-tenant-test' : 'hs-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => { const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {}); await m('fin', { scope: 'all', role: 'finance_department' }); await m('view', { scope: 'all', role: 'accountant_view' });
    await m('cash', { scope: 'branch', branchId: 'b1', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'platform', 'hrperm'), { roles: { finance_department: ['sal'] }, at: 1, by: U.owner });
    await setDoc(doc(d, 'hr_slip_log', 'l1'), { v: '{}' }); await setDoc(doc(d, 'hr_sign_pins', 'k1'), { v: '{}' }); await setDoc(doc(d, 'hr_pin_tries', 'k1'), { v: '{}' }); });
});
after(async () => { if (env) await env.cleanup(); });

test('HS-1 الإنشاء لصاحب صلاحية الرواتب بالخطوتين وبالشكل الصحيح فقط', async () => {
  await assertFails(setDoc(doc(as('cash'), 'hr_slips', 's1'), slip('cash')), 'الكاشير');
  await assertFails(setDoc(doc(as('view'), 'hr_slips', 's1'), slip('view')), 'بلا منح');
  await assertFails(setDoc(doc(as('fin', false), 'hr_slips', 's1'), slip('fin')), 'بلا خطوتين');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin', { status: 'signed' })), 'موقّع عند الإنشاء');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin', { seal: 'x' })), 'ختم من العميل');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin', { issuedBy: U.owner })), 'باسم غيره');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin', { issuedAt: 5 })), 'وقت من الجهاز');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's9'), slip('fin')), 'المعرّف لا يطابق');
  await assertFails(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin', { amount: -5 })), 'مبلغ سالب');
  await assertSucceeds(setDoc(doc(as('fin'), 'hr_slips', 's1'), slip('fin')));
  await assertSucceeds(setDoc(doc(as('owner'), 'hr_slips', 's2'), slip('owner', { id: 's2', docType: 'reward' })), 'مسؤول النظام');
});

test('HS-2 القراءة لصاحب صلاحية الرواتب بالخطوتين؛ لا تعديل ولا حذف من أي عميل', async () => {
  await assertSucceeds(getDoc(doc(as('fin'), 'hr_slips', 's1'))); await assertSucceeds(getDocs(collection(as('fin'), 'hr_slips')));
  for (const k of ['cash', 'view']) await assertFails(getDoc(doc(as(k), 'hr_slips', 's1')), k);
  await assertFails(getDoc(doc(as('fin', false), 'hr_slips', 's1')), 'بلا خطوتين');
  await assertFails(updateDoc(doc(as('fin'), 'hr_slips', 's1'), { status: 'signed' }), 'التوقيع للخادم وحده');
  await assertFails(updateDoc(doc(as('owner'), 'hr_slips', 's1'), { amount: 1 }), 'ولا المسؤول');
  await assertFails(deleteDoc(doc(as('owner'), 'hr_slips', 's1')), 'لا حذف');
});

test('HS-3 سجل الاطلاع لأصحاب صلاحية الرواتب بالخطوتين قراءةً فقط، والمجموعات الخادمية مغلقة على الجميع', async () => {
  await assertSucceeds(getDoc(doc(as('fin'), 'hr_slip_log', 'l1'))); await assertSucceeds(getDoc(doc(as('owner'), 'hr_slip_log', 'l1')));
  await assertFails(getDoc(doc(as('cash'), 'hr_slip_log', 'l1'))); await assertFails(setDoc(doc(as('owner'), 'hr_slip_log', 'l2'), { v: '{}' }), 'إضافة من الخادم فقط');
  for (const c of ['hr_sign_pins', 'hr_pin_tries']) { await assertFails(getDoc(doc(as('owner'), c, 'k1')), c); await assertFails(setDoc(doc(as('owner'), c, 'k2'), { v: '1' }), c); }
});
