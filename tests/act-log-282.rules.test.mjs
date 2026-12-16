/**
 * v56.316 — سجل النشاط لكل مستند: الاستعلام نفسه الذي ترسله اللوحة (where targetId in [...] orderBy at desc limit 50)
 * ينجح للمدير والأدوار الأربعة قارئة السجل، ويُرفض لـ cashier وbranch_manager وaccountant ولعضوية غير نشطة —
 * أي أن الخيار (أ) لا يوسّع القراءة (القواعد لم تتغير). يُشغَّل على القاعدتين (الرئيسية والمستأجر). كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDocs, collection, query, where, orderBy, limit, startAfter, Timestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@al.test', ho: 'ho@al.test', sa: 'sa@al.test', gm: 'gm@al.test', fin: 'fin@al.test', cash: 'cash@al.test', bm: 'bm@al.test', acct: 'acct@al.test', off: 'off@al.test' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const q = (k, ids, after) => query(collection(as(k), 'audit_log'), where('targetId', 'in', ids), orderBy('at', 'desc'), ...(after ? [startAfter(after)] : []), limit(50));
const IDS = ['si_a1', 'si_a2', 'sq_a1'];

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'actlog-tenant-test' : 'actlog-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('ho', { scope: 'all', role: 'head_office' });
    await m('sa', { scope: 'all', role: 'system_admin' });
    await m('gm', { scope: 'all', role: 'general_management' });
    await m('fin', { scope: 'all', role: 'finance_department' });
    await m('acct', { scope: 'all', role: 'accountant' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('bm', { scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' });
    await m('off', { scope: 'all', role: 'finance_department', active: false });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 400000, cutover: '2026-11-13', at: 1, by: U.owner });
    for (let i = 0; i < 4; i++) await setDoc(doc(d, 'audit_log', 'e' + i), { at: Timestamp.fromMillis(Date.parse('2026-12-01T10:00:00Z') + i * 1000), email: U.fin, role: 'finance_department', title: 'عملية ' + i, cv: 400000, targetId: IDS[i % 3] });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('الاستعلام ينجح للمدير والأدوار الأربعة قارئة السجل (مع الصفحة التالية)', async () => {
  for (const k of ['owner', 'ho', 'sa', 'gm', 'fin']) {
    const s = await assertSucceeds(getDocs(q(k, IDS)), k);
    if (s.docs.length !== 4) throw new Error(k + ': ' + s.docs.length);
    await assertSucceeds(getDocs(q(k, IDS, s.docs[1])), k + ' startAfter');
  }
});
test('الاستعلام يُرفض لـ cashier وbranch_manager وaccountant ولعضوية غير نشطة — لا توسيع للقراءة', async () => {
  for (const k of ['cash', 'bm', 'acct', 'off']) await assertFails(getDocs(q(k, IDS)), k);
});
