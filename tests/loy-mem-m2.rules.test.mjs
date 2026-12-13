/**
 * v56.235 — حماية جوالات الولاء، المرحلة م2: دالة الكتابة المزدوجة الحقيقية lmPutOne (App.jsx) على محاكي Firestore بالقواعد المنشورة.
 * تثبت أن ما يكتبه التطبيق تقبله القواعد: كسب أول (loy_tx + loy_mem + loy_pii)، استبدال من فرع آخر، إعادة المحاولة لا تكرر، ولا رصيد سالب،
 * وكسب بلا سجل فاتورة محمي يُرفض (يبقى في الطابور).
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import { buildEngine } from './build-engine.mjs';

let env, E;
const U = { owner: 'owner@test.com', acct: 'acct@test.com', cash: 'cash@test.com', cashB: 'cashb@test.com' };
const ctx = (k) => ({ email: U[k], f: { ...sdk, db: env.authenticatedContext('u-' + k, { email: U[k] }).firestore() } });
const PH = '0500000777', PHn = '0500000777';
const K = 'm_' + crypto.createHash('sha256').update(PHn).digest('hex').slice(0, 40);
const admin = async (fn) => { let r; await env.withSecurityRulesDisabled(async (c) => { r = await fn(c.firestore()); }); return r; };
const seedPo = (oid, br, earned) => admin(d => sdk.setDoc(sdk.doc(d, 'pos_orders', oid), { branchId: br, kind: 'sale', status: 'paid', data: JSON.stringify({ id: oid, loyalty: { phone: PHn, earned } }), at: sdk.Timestamp.now() }));
const memOf = () => admin(async d => { const s = await sdk.getDoc(sdk.doc(d, 'loy_mem', K)); return s.exists() ? s.data() : null; });

before(async () => {
  E = await buildEngine();
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'lm2-tenant-test' : 'lm2-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await admin(async (d) => {
    await sdk.setDoc(sdk.doc(d, 'platform', 'admins'), { emails: [U.owner] });
    const m = (k, x) => sdk.setDoc(sdk.doc(d, 'members', U[k]), { email: U[k], active: true, ...x });
    await m('owner', {}); await m('acct', { scope: 'all', role: 'head_office' });
    await m('cash', { scope: 'branch', branchId: 'A', branchIds: [], role: 'cashier' });
    await m('cashB', { scope: 'branch', branchId: 'B', branchIds: [], role: 'cashier' });
    await sdk.setDoc(sdk.doc(d, 'platform', 'release'), { minCv: 400000, cutover: '2026-01-01', at: 1, by: U.owner });
  });
});
after(async () => { if (env) await env.cleanup(); });

test('M2: المفتاح والبصمة', () => {
  assert.equal(E.lmOn({}), false); assert.equal(E.lmOn({ loyMem: { on: 'true' } }), false); assert.equal(E.lmOn({ loyMem: { on: true } }), true);
  assert.equal(E.lmKeyOf(PH), K, 'نفس بصمة القاعدة (SHA-256 للجوال)');
});
test('M2: كسب بلا سجل فاتورة محمي يُرفض، ثم يُقبل بعد وصوله', async () => {
  const t = { id: 'po-7:e', phone: PH, pts: 30, br: 'A', ord: 'ف-7', name: 'عميل تجريبي', _nm: 'عميل تجريبي', at: '2026-12-13T10:00:00Z' };
  await assert.rejects(E.lmPutOne(ctx('cash'), t), 'لا سجل فاتورة بعد');
  assert.equal(await memOf(), null, 'لا أثر جزئي');
  await seedPo('po-7', 'A', 30);
  assert.equal(await E.lmPutOne(ctx('cash'), t), 'ok');
  const m = await memOf(); assert.deepEqual([m.bal, m.l4, m.rev, m.tx, 'phone' in m], [30, '0777', 1, 'po-7:e', false]);
  const pii = await admin(async d => (await sdk.getDoc(sdk.doc(d, 'loy_pii', K))).data()); assert.deepEqual([pii.phone, pii.name], [PHn, 'عميل تجريبي']);
  const tx = await admin(async d => (await sdk.getDoc(sdk.doc(d, 'loy_tx', 'po-7:e'))).data()); assert.equal(tx.k, K);
  assert.equal(await E.lmPutOne(ctx('cash'), t), 'dup', 'إعادة المحاولة لا تكرر');
});
test('M2: استبدال من فرع آخر يخفض الرصيد، ولا رصيد سالب', async () => {
  assert.equal(await E.lmPutOne(ctx('cashB'), { id: 'pb-1:r', phone: PH, pts: -12, br: 'B', ord: 'ب-1', at: '2026-12-13T11:00:00Z' }), 'ok');
  let m = await memOf(); assert.deepEqual([m.bal, m.rev], [18, 2]);
  await assert.rejects(E.lmPutOne(ctx('cashB'), { id: 'pb-2:r', phone: PH, pts: -50, br: 'B', ord: 'ب-2', at: '2026-12-13T12:00:00Z' }), /negative/);
  m = await memOf(); assert.deepEqual([m.bal, m.rev], [18, 2], 'لم يتغير');
});
