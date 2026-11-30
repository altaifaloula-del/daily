/**
 * v56.78 (مراجعة أمنية): مسبار تكلفة دائم لحد 1000 عملية تقييم — يحقن في قاعدة التعديل 20 مقارنة زائدة (وحدتان cp) في أثقل حالتين
 * مشروعتين (أمر صرف مرفوض يومُ إنشائه مقفل مع استرداد، وتحويل مخزني يُستلم في المفتوح بعد صرف في مقفل) مع وثيقتي الإصدار والسياسة المفعّلة
 * وجلسة بخطوتين — ويجب أن تمرا: هامش لا يقل عمّا في الإنتاج قبل v56.78 (قيس: يمر بوحدتين ويُرفض بثلاث في الإصدارين).
 * v56.83: + إلغاء حركة نقاط ثابتة (آخر نوع في opsPolH — أطول سلسلة مقارنات للجدول) بعضوية مدير فرع وجلسة بخطوتين.
 * أي إضافة تأكل الهامش تُفشل هذا الاختبار قبل أن تُفشل كتابات الإنتاج. كل البيانات وهمية.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, serverTimestamp, Timestamp, increment } from 'firebase/firestore';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const dA = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
const base = fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8');
async function tryK(K, kind) {
  // وحدة = 10 مقارنات؛ costProbe يستدعيها K/10 مرة عبر cpx (10 استدعاءات لكل منها)
  const units = Math.round(K / 10), tens = Math.floor(units / 10), rest = units % 10;
  const probe = '    function cp(x) { return (x > -6) && (x > -7) && (x > -8) && (x > -9) && (x > -10) && (x > -1) && (x > -2) && (x > -3) && (x > -4) && (x > -5); }\n'
    + '    function cpx(x) { return cp(x) && cp(x) && cp(x) && cp(x) && cp(x) && cp(x) && cp(x) && cp(x) && cp(x) && cp(x); }\n'
    + '    function costProbe(x) { return true' + ' && cpx(x)'.repeat(tens) + ' && cp(x)'.repeat(rest) + '; }\n';
  let R = base.replace('    function orUpdDs(id, d, o) {', probe + '    function orUpdDs(id, d, o) {').replace("      return orWriter(m, adm) && orShapeDs(d, id, relOf()) && (adm || centralOf(m))\n        && d.kind == o.kind", "      return costProbe(1) && orWriter(m, adm) && orShapeDs(d, id, relOf()) && (adm || centralOf(m))\n        && d.kind == o.kind");
  if (kind !== 'ds') { const i = base.indexOf('    function orUpdate(id, d, o) {'), j = base.indexOf('      return ', i); R = base.slice(0, i) + probe + base.slice(i, j) + '      return costProbe(1) && ' + base.slice(j + 13); }
  const env = await initializeTestEnvironment({ projectId: 'probe-' + kind + K, firestore: { rules: R } });
  const LK = dA(6), DL = dA(8), O3 = dA(2), U = 'acc@test.com';
  await env.withSecurityRulesDisabled(async (ctx) => { const d = ctx.firestore();
    await setDoc(doc(d, 'platform', 'admins'), { emails: ['owner@test.com'] });
    await setDoc(doc(d, 'members', U), kind === 'hr' ? { email: U, active: true, scope: 'branch', branchId: 'A', branchIds: [], role: 'branch_manager' }   // v56.83: إلغاء حركة نقاط ثابتة — آخر نوع في opsPolH، بعضوية فرع
      : { email: U, active: true, scope: 'all', role: kind === 'inv' ? 'head_office' : kind === 'fz' ? 'finance_department' : 'accountant' });
    await setDoc(doc(d, 'fin_periods', 'locks'), { lockedTo: LK, by: 'o', at: Timestamp.now() });
    await setDoc(doc(d, 'platform', 'release'), { minCv: 560000, cutover: '2026-01-01', at: 1, by: 'o' });
    await setDoc(doc(d, 'platform', 'security'), { roles: ['accountant', 'head_office', 'finance_department', ...(kind === 'hr' ? ['branch_manager'] : [])], admins: true, at: 1 });
    const D = '{"a":1}', r = kind === 'hr'   // v56.83: أثقل مسار للموارد البشرية — آخر نوع في opsPolH (أطول سلسلة مقارنات) ثابت، والإلغاء بأدوار vo وبنطاق الفرع
      ? { kind: 'pointsEntries', src: 'x', branchId: 'A', date: O3, ym: O3.slice(0, 7), status: 'active', digest: sha(D), data: D, rev: 1, by: 'o', at: Timestamp.now(), updBy: 'o', upd: Timestamp.now(), cv: 567800 }
      : kind === 'fz'   // v56.79 (O1): إلغاء سلفة نقدية ثابتة — مسار الإلغاء لأدوار vo
      ? { kind: 'advances', src: 'x', branchId: '', date: O3, ym: O3.slice(0, 7), status: 'fixed', digest: sha(D), data: D, rev: 1, by: 'o', at: Timestamp.now(), updBy: 'o', upd: Timestamp.now(), cv: 567800 }
      : kind === 'inv'
      ? { kind: 'whTransfers', src: 'x', branchId: 'A', date: DL, ym: DL.slice(0, 7), eff: DL, status: 'sent', sentH: sha('s'), digest: sha(D), data: D, rev: 1, by: 'o', at: Timestamp.now(), updBy: 'o', upd: Timestamp.now(), cv: 567800 }
      : { kind: 'disbursements', src: 'x', branchId: '', date: DL, ym: DL.slice(0, 7), eff: DL, status: 'rejected', amtH: 1, cH: sha('p'), hd: DL, digest: sha(D), data: D, rev: 1, by: 'o', at: Timestamp.now(), updBy: 'o', upd: Timestamp.now(), cv: 567800 };
    await setDoc(doc(d, 'ops_rec', r.kind + '_x'), r); });
  const db = env.authenticatedContext('u', { email: U, firebase: { sign_in_provider: 'password', sign_in_second_factor: 'totp' } }).firestore();
  const D2 = '{"a":2}';
  const x = kind === 'fz' || kind === 'hr' ? { status: 'void', voidData: '{"why":"void"}' } : kind === 'inv' ? { status: 'received', eff: O3, data: D2, digest: sha(D2) } : { eff: O3, rd: O3, data: D2, digest: sha(D2) };
  let ok = true; try { await updateDoc(doc(db, 'ops_rec', (kind === 'inv' ? 'whTransfers' : kind === 'fz' ? 'advances' : kind === 'hr' ? 'pointsEntries' : 'disbursements') + '_x'), { rev: increment(1), updBy: U, upd: serverTimestamp(), cv: 567800, ...x }); } catch (e) { ok = false; }
  await env.cleanup(); return ok;
}
test('هامش حد التقييم: أثقل تعديل لأمر الصرف وللتحويل المخزني يمر مع 20 مقارنة زائدة (وحدتان) — والأساس بلا زيادة يمر', async () => {
  for (const kind of ['ds', 'inv', 'fz', 'hr']) {   // v56.83: + الموارد البشرية (آخر نوع في opsPolH)
    assert.equal(await tryK(0, kind), true, kind + ' بلا زيادة');
    assert.equal(await tryK(20, kind), true, kind + ' — الهامش أقل من 20 مقارنة (≈ 60–80 عملية): راجع كلفة القواعد قبل الدمج');
  }
});
