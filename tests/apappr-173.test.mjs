// v56.173 — الموردون الدفعة ب (SP-02): فاتورة المورد المباشرة مسودة حتى يعتمدها غير المسجّل
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const rec = { id: 'inv1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'A-9', date: '2026-11-20', amount: 1150, vatAmt: 150, taxable: true, paidAmount: 0, lines: [{ itemId: 'it1', qty: 10, unitCost: 100, net: 1000, stock: true }] };
const mv = { id: 'sm1', date: '2026-11-20', itemId: 'it1', kind: 'purchase', qty: 10, unitCost: 100, invoiceId: 'inv1' };
const dr = { id: 'd1', kind: 'stock', rec, brMoves: [], mainMoves: [mv], amount: 1150, by: prep.name, byId: prep.id, status: 'pending' };
const org = { branches: [], company: {}, suppliers: [{ id: 's1', name: 'مورد أ' }], apApprV: { on: true } };
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('الحد: صفر = كل فاتورة، وحد محدد = ما فوقه، والمطفأ لا شيء', () => {
  assert.equal(E.apNeedsAppr(org, 1), true); assert.equal(E.apNeedsAppr({ apApprV: { on: true, limit: 5000 } }, 5000), false);
  assert.equal(E.apNeedsAppr({ apApprV: { on: true, limit: 5000 } }, 5000.5), true); assert.equal(E.apNeedsAppr({}, 1e6), false);
});

test('المسودة لا تدخل الدفاتر ولا المخزون ولا كشف المورد', () => {
  const ops = { apDrafts: [dr] }; const A = E.buildAccounting(org, ops);
  assert.equal(bal(A, '2101'), 0); assert.equal((E.buildPartners(org, ops).find(p => p.key === 'sup:s1') || { txns: [] }).txns.length, 0);
});

test('الاعتماد من غير المسجّل ينقل الفاتورة وحركاتها، والمسجّل لا يعتمد، والمكرر يُرفض', () => {
  assert.match(E.apDraftApprove(org, { apDrafts: [dr] }, 'd1', prep).err, /من سجّلها/);
  const r = E.apDraftApprove(org, { apDrafts: [dr], invoices: [], stockMoves: [] }, 'd1', appr); assert.ok(r.next);
  assert.equal(r.next.invoices.length, 1); assert.equal(r.next.invoices[0].apprBy, 'معتمد'); assert.equal(r.next.stockMoves.length, 1); assert.equal(r.next.apDrafts[0].status, 'approved');
  const A = E.buildAccounting(org, r.next); assert.equal(bal(A, '2101'), -1150);
  assert.match(E.apDraftApprove(org, { apDrafts: [dr], invoices: [{ ...rec, id: 'x' }] }, 'd1', appr).err, /مسجّل/);
  assert.match(E.apDraftApprove({ ...org, periodLocks: { lockedThrough: '2026-11' } }, { apDrafts: [dr] }, 'd1', appr).err, /مقفل/);
  assert.equal(E.apDraftDup({ apDrafts: [dr], invoices: [] }, { supplierId: 's1', invoiceNo: 'A-9' }), true);
});
