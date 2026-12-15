/**
 * v56.294 — فاتورة م2 (G2): مجموعتا سلسلة جهاز الإصدار (zatca_chain وzatca_chain_docs) للخادم وحده.
 * المتصفح — حتى مسؤول النظام — لا يقرأ ولا يكتب ولا يحذف: العدّاد لا يُصفَّر ولا يُفرَّع من جهاز.
 */
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';

let env;
const OWNER = 'owner@test.com';
const as = () => env.authenticatedContext('u-owner', { email: OWNER }).firestore();
before(async () => {
  env = await initializeTestEnvironment({ projectId: process.env.RULES_FILE ? 'zc-tenant-test' : 'zc-test', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: [OWNER] });
    await setDoc(doc(d, 'members', OWNER), { email: OWNER, active: true });
    await setDoc(doc(d, 'zatca_chain', 'br1'), { egsId: 'br1', icv: 5, pih: 'x', open: '' });
    await setDoc(doc(d, 'zatca_chain_docs', 'br1_u1'), { egsId: 'br1', uuid: 'u1', icv: 5, state: 'queued' });
  });
});
after(async () => { await env.cleanup(); });

test('المدير لا يقرأ رأس السلسلة ولا مستنداتها من المتصفح', async () => {
  await assertFails(getDoc(doc(as(), 'zatca_chain', 'br1')));
  await assertFails(getDoc(doc(as(), 'zatca_chain_docs', 'br1_u1')));
});
test('لا تصفير ولا تعديل ولا إنشاء ولا حذف من المتصفح', async () => {
  await assertFails(updateDoc(doc(as(), 'zatca_chain', 'br1'), { icv: 0 }));
  await assertFails(setDoc(doc(as(), 'zatca_chain', 'br2'), { egsId: 'br2', icv: 0, pih: 'x', open: '' }));
  await assertFails(updateDoc(doc(as(), 'zatca_chain_docs', 'br1_u1'), { state: 'reported' }));
  await assertFails(deleteDoc(doc(as(), 'zatca_chain_docs', 'br1_u1')));
});
