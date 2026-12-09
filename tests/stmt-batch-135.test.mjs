/**
 * v56.135 — ضوابط التجهيز الجماعي لقيود كشف البنك (مُطفأة افتراضيًا): الإعداد، خطة الدفعة، التعلّم باعتماد مستقل، تقرير الدفعات. كل البيانات وهمية.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

test('الإعداد: مُطفأ افتراضيًا، وقيم غير صالحة تُهمَل', () => {
  assert.deepEqual(E.stmtBatchCfg({}), { pendingAlways: false, maxAmount: 0, maxCount: 0, learnIndependent: false });
  assert.deepEqual(E.stmtBatchCfg(null), { pendingAlways: false, maxAmount: 0, maxCount: 0, learnIndependent: false });
  assert.deepEqual(E.stmtBatchCfg({ stmtBatchCfg: { pendingAlways: true, maxAmount: '5000.456', maxCount: '50.9', learnIndependent: true } }), { pendingAlways: true, maxAmount: 5000.46, maxCount: 50, learnIndependent: true });
  assert.deepEqual(E.stmtBatchCfg({ stmtBatchCfg: { pendingAlways: 'yes', maxAmount: -5, maxCount: 'x', learnIndependent: 1 } }), { pendingAlways: false, maxAmount: 0, maxCount: 0, learnIndependent: false }, 'غير المنطقي صراحةً ⇒ مُطفأ');
});

test('خطة الدفعة: بلا إعداد = السلوك القديم؛ السقف لغير المالك فقط؛ فوق الحد أو «دائمًا» ⇒ معلّقة قسرًا', () => {
  const cfg0 = E.stmtBatchCfg({}), A = [100, -200, 300, 400];
  assert.deepEqual(E.stmtBatchPlan(cfg0, true, 200, A), { n: 4, total: 1000, capN: 200, forcePending: false, why: '' });
  assert.deepEqual(E.stmtBatchPlan(cfg0, false, 200, A), { n: 4, total: 1000, capN: 200, forcePending: false, why: '' });
  const cfg = E.stmtBatchCfg({ stmtBatchCfg: { maxCount: 2, maxAmount: 500 } });
  const nonOwner = E.stmtBatchPlan(cfg, false, 200, A); assert.equal(nonOwner.n, 2); assert.equal(nonOwner.capN, 2); assert.equal(nonOwner.total, 300); assert.equal(nonOwner.forcePending, false, '300 ≤ 500');
  const owner = E.stmtBatchPlan(cfg, true, 200, A); assert.equal(owner.n, 4, 'المالك بلا سقف عدد'); assert.equal(owner.total, 1000); assert.deepEqual([owner.forcePending, owner.why], [true, 'amount']);
  const always = E.stmtBatchPlan(E.stmtBatchCfg({ stmtBatchCfg: { pendingAlways: true } }), true, 200, [1]); assert.deepEqual([always.forcePending, always.why], [true, 'always']);
  assert.equal(E.stmtBatchPlan(cfg, true, 3, A).n, 3, 'السقف العام الأدنى يغلب');
  assert.deepEqual(E.stmtBatchPlan(cfg0, true, 200, []), { n: 0, total: 0, capN: 200, forcePending: false, why: '' });
});

const je = (id, desc, acc, by, extra = {}) => ({ id, src: 'bank-stmt', createdAt: '2026-10-0' + (1 + (+id.slice(1) % 3)) + 'T10:00:00', by, status: 'posted', title: 'من كشف بنك: ' + desc, lines: [{ code: '1201', debit: 10, credit: 0 }, { code: acc, debit: 0, credit: 10 }], ...extra });
test('التعلّم باعتماد مستقل: يتجاهل ما رحّله منشئه بنفسه حين يُفعَّل الخيار، ولا يغيّر الافتراضي', () => {
  const J = [je('e1', 'تحويل 5551', '4101', 'سارة', { approvedBy: 'سارة' }), je('e2', 'تحويل 5552', '4101', 'سارة', { approvedBy: 'سارة' }), je('e3', 'تحويل 5553', '4101', 'سارة', { approvedBy: 'سارة' })];
  assert.deepEqual(E.stmtLearn(J, '1201'), { 'in|تحويل #': { acc: '4101', n: 3 } }, 'الافتراضي كما كان');
  assert.deepEqual(E.stmtLearn(J, '1201', 3, 2, true), {}, 'اعتمدها منشئها بنفسه ⇒ لا تعلّم');
  const K = J.map(j => ({ ...j, approvedBy: 'منى' }));
  assert.deepEqual(E.stmtLearn(K, '1201', 3, 2, true), { 'in|تحويل #': { acc: '4101', n: 3 } }, 'اعتماد مستقل ⇒ يُتعلَّم');
  assert.deepEqual(E.stmtLearn(J.map(j => ({ ...j, approvedBy: '' })), '1201', 3, 2, true), {}, 'بلا معتمد ⇒ لا تعلّم');
});

test('تقرير الدفعات: يجمع بـbatchId، ويعلّم ما رحّله منشئه بنفسه، ويتجاهل غير الدفعات', () => {
  const J = [
    { id: 'a1', batchId: 'bt1', src: 'bank-stmt', date: '2026-10-03', by: 'سارة', status: 'posted', approvedBy: 'سارة', bank: '1201', lines: [{ code: '5901', debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] },
    { id: 'a2', batchId: 'bt1', src: 'bank-stmt', date: '2026-10-09', by: 'سارة', status: 'posted', approvedBy: 'سارة', bank: '1201', lines: [{ code: '5901', debit: 15.5, credit: 0 }, { code: '1201', debit: 0, credit: 15.5 }] },
    { id: 'b1', batchId: 'bt2', src: 'bank-stmt', date: '2026-11-01', by: 'منى', status: 'pending', bank: '1201', lines: [{ code: '1201', debit: 40, credit: 0 }, { code: '4101', debit: 0, credit: 40 }] },
    { id: 'c1', src: 'bank-stmt', date: '2026-11-01', by: 'x', lines: [] }, { id: 'd1', batchId: 'zz', src: 'manual', lines: [] }, null];
  const R = E.stmtBatchReport(J); assert.equal(R.length, 2);
  const b1 = R.find(r => r.batchId === 'bt1'), b2 = R.find(r => r.batchId === 'bt2');
  assert.deepEqual([b1.n, b1.total, b1.from, b1.to, b1.acc, b1.selfPosted], [2, 25.5, '2026-10-03', '2026-10-09', '5901', true]);
  assert.deepEqual([b2.n, b2.total, b2.acc, b2.selfPosted, b2.statuses], [1, 40, '4101', false, 'pending ×1']);
  assert.equal(R[0].batchId, 'bt2', 'الأحدث أولًا'); assert.deepEqual(E.stmtBatchReport(null), []);
});

import fs from 'node:fs';
test('حراسة المصدر: الضوابط تعدّل حالة القيد فقط (pending)، والمالك وحده يحفظ الإعداد، ولا مسار ترحيل جديد', () => {
  const a = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'), r = fs.readFileSync('mods/acct/StmtRules.jsx', 'utf8');
  assert.match(a, /\.\.\.\(plan\.forcePending \? \{ status: 'pending', byId: me\?\.id \|\| '' \} : jeAutoSt\(me\)\)/);
  assert.match(r, /disabled=\{!isOwner\}/); assert.doesNotMatch(r, /status: 'posted'/);
});
