/**
 * v56.233 — حماية جوالات الولاء، المرحلة م1: قواعد loy_mem/{k} وloy_pii/{k} على محاكي Firestore (إضافية فقط؛ لا يستعملها التطبيق بعد).
 * تصميم مهندس قواعد البيانات «ج» بقرار المالك 2026-12-13: الكاشير يجلب عميلًا واحدًا برقمه ويرى آخر 4 أرقام، ولا يسرد؛ والجوال الكامل للمركز وحده؛
 * والرصيد لا يتغير إلا مع حركة loy_tx جديدة في المعاملة نفسها، ولا رصيد سالب.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';

let env;
const U = { owner: 'owner@test.com', view: 'view@test.com', cash: 'cash@test.com', cashB: 'cashb@test.com', acct: 'acct@test.com' };
const as = (k) => env.authenticatedContext('u-' + k, { email: U[k] }).firestore();
const CV = 561700;
const K = (ph) => 'm_' + crypto.createHash('sha256').update(ph).digest('hex').slice(0, 40);
const PH = '500000123', k1 = K(PH);
const tx = (who, x = {}) => ({ phone: PH, pts: 10, ord: 'ف1-0001', br: 'A', k: k1, by: U[who], at: serverTimestamp(), cv: CV, ...x });
const mem = (who, x = {}) => ({ l4: '0123', bal: 10, since: '2026-12-13T10:00:00Z', last: '2026-12-13T10:00:00Z', rev: 1, tx: 'po-1:e', by: U[who], at: serverTimestamp(), cv: CV, ...x });
const seedPo = (oid, br, earned) => env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'pos_orders', oid), { branchId: br, kind: 'sale', status: 'paid', data: JSON.stringify({ id: oid, loyalty: { phone: PH, earned } }), at: Timestamp.now() }));
const pair = async (who, txId, t, m) => { const db = as(who); const b = writeBatch(db); b.set(doc(db, 'loy_tx', txId), t); b.set(doc(db, 'loy_mem', k1), m); return b.commit(); };

before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'lm-tenant-test' : 'lm-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => setDoc(doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {});
    await m('view', { scope: 'all', role: 'accountant_view' });
    await m('acct', { scope: 'all', role: 'head_office' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('cashB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'cashier' });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 400000, cutover: '2026-01-01', at: 1, by: U.owner });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('LM-1 الإنشاء مع حركة مطابقة في المعاملة نفسها، وأي اختلاف يُرفض', async () => {
  await seedPo('po-1', 'A', 10);
  await assertFails(setDoc(doc(as('cash'), 'loy_mem', k1), mem('cash')), 'بلا حركة loy_tx في المعاملة');
  await assertFails(pair('cash', 'po-1:e', tx('cash'), mem('cash', { bal: 15 })), 'فرق الرصيد ≠ نقاط الحركة');
  await assertFails(pair('cash', 'po-1:e', tx('cash', { k: K('500000999') }), mem('cash')), 'حركة ببصمة عميل آخر');
  await assertFails(pair('cash', 'po-1:e', tx('cash'), mem('cash', { l4: '9999' })), 'آخر 4 أرقام لا تطابق الجوال');
  await assertFails(pair('view', 'po-1:e', tx('view'), mem('view')), 'دور العرض لا يكتب');
  await assertSucceeds(pair('cash', 'po-1:e', tx('cash'), mem('cash')), 'كسب أول: إنشاء العميل مع حركته');
});

test('LM-2 الجلب برقم من أي فرع، ولا سرد إلا للمركز، ولا جوال كامل في المستند', async () => {
  const g = await assertSucceeds(getDoc(doc(as('cashB'), 'loy_mem', k1))); 
  if (g.data().l4 !== '0123' || 'phone' in g.data()) throw new Error('المستند يجب ألا يحمل الجوال الكامل');
  await assertFails(getDocs(collection(as('cashB'), 'loy_mem')), 'كاشير لا يسرد');
  await assertFails(getDocs(collection(as('cash'), 'loy_mem')), 'كاشير الفرع نفسه لا يسرد');
  await assertSucceeds(getDocs(collection(as('acct'), 'loy_mem')), 'المركز يسرد');
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'loy_mem', k1)), 'زائر');
  await assertFails(getDoc(doc(as('cash'), 'loy_mem', 'm_nothex')), 'مفتاح لا يطابق الصيغة');
});

test('LM-3 التحديث: rev يزيد واحدًا، وحركة جديدة لا قديمة، ولا رصيد سالب', async () => {
  const up = (who, txId, t, m) => pair(who, txId, t, m);
  await assertFails(setDoc(doc(as('cash'), 'loy_mem', k1), mem('cash', { bal: 500, rev: 2, tx: 'po-1:e' })), 'تغيير الرصيد بلا حركة');
  await assertFails(up('cash', 'po-1:e', tx('cash'), mem('cash', { bal: 20, rev: 2 })), 'حركة موجودة سابقًا لا تُعاد');
  await assertFails(up('cashB', 'po-9:r', tx('cashB', { pts: -4, br: 'B' }), mem('cashB', { bal: 6, rev: 3, tx: 'po-9:r' })), 'rev يقفز');
  await assertFails(up('cashB', 'po-9:r', tx('cashB', { pts: -40, br: 'B' }), mem('cashB', { bal: -30, rev: 2, tx: 'po-9:r' })), 'رصيد سالب');
  await assertSucceeds(up('cashB', 'po-9:r', tx('cashB', { pts: -4, br: 'B' }), mem('cashB', { bal: 6, rev: 2, tx: 'po-9:r' })), 'استبدال من فرع آخر');
  await assertFails(setDoc(doc(as('owner'), 'loy_mem', k1), mem('owner', { since: '2020-01-01', bal: 6, rev: 3, tx: 'po-9:r' })), 'since ثابت');
});

test('LM-4 loy_pii: الجوال الكامل للمركز وحده، والبصمة يجب أن تطابق الجوال', async () => {
  const pii = (who, ph = PH) => ({ phone: ph, name: 'عميل', by: U[who], at: serverTimestamp(), cv: CV });
  await assertFails(setDoc(doc(as('cash'), 'loy_pii', k1), pii('cash', '500000999')), 'جوال لا يطابق البصمة');
  await assertSucceeds(setDoc(doc(as('cash'), 'loy_pii', k1), pii('cash')), 'الكاشير يسجّل عميلًا جديدًا');
  await assertFails(getDoc(doc(as('cash'), 'loy_pii', k1)), 'الكاشير لا يقرأ الجوال الكامل');
  await assertSucceeds(getDoc(doc(as('acct'), 'loy_pii', k1)), 'المركز يقرأ');
  await assertFails(setDoc(doc(as('acct'), 'loy_pii', k1), pii('acct', '500000999')), 'الجوال ثابت');
});
