/** v56.107 (ت4) — جولة سداد الموردين: معطّلة افتراضيًا، الاقتراح بالمستحق، خصم المعلّق، سندات pending دائمًا بلا أثر، واستثناء غير المقيم. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const me = { id: 'u1', name: 'المحاسب', role: 'accountant' };
const org = (x = {}) => ({ company: { name: 'ت' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  suppliers: [{ id: 's1', name: 'أ' }, { id: 's2', name: 'ب' }, { id: 's3', name: 'ج', nonResident: true }], ...x });
const inv = [
  { id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 1150, taxable: true, date: '2026-03-01', dueDate: '2026-03-10', paidAmount: 150, pm: 'bank', payments: [{ id: 'p1', amount: 150, date: '2026-03-02', fund: '1201', pm: 'bank' }] },
  { id: 'i2', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-2', amount: 460, vatAmt: 60, taxable: true, date: '2026-03-05', dueDate: '2026-05-01', paidAmount: 0 },
  { id: 'i3', supplierId: 's2', supplierName: 'ب', invoiceNo: 'B-1', amount: 690, taxable: true, date: '2026-03-03', dueDate: '2026-03-05', paidAmount: 0 },
  { id: 'i4', supplierId: 's3', supplierName: 'ج', invoiceNo: 'C-1', amount: 575, taxable: true, date: '2026-03-04', dueDate: '2026-03-05', paidAmount: 0 }];
const O = (x = {}) => ({ date: '2026-03-31', pm: 'bank_transfer', fund: '1201', note: 'مارس', runId: 'pr-1', at: '2026-03-31T09:00:00Z', ...x });
const picksOf = (P) => P.rows.map(r => ({ key: r.key, name: r.name, docs: r.docs }));

test('معطّلة افتراضيًا', () => { assert.equal(E.payRunOn({}), false); assert.equal(E.payRunOn(null), false); assert.equal(E.payRunOn({ payRun: { on: true } }), true); });

test('الاقتراح: المستحق بتاريخ الاستحقاق فقط، بعد المسدَّد؛ وغير المقيم يُستثنى عند تفعيل الاستقطاع', () => {
  const o = org({ wht: { on: true } }); const P = E.payRunPropose(o, { invoices: inv }, '2026-03-31');
  assert.deepEqual(P.rows.map(r => [r.name, r.total]), [['أ', 1000], ['ب', 690]], 'أ: المتبقي 1000 (i2 مستحقة لاحقًا)');
  assert.equal(P.total, 1690); assert.equal(P.skipped.length, 1); assert.match(P.skipped[0].why, /غير مقيم/); assert.equal(P.skipped[0].name, 'ج');
  assert.equal(E.payRunPropose(org(), { invoices: inv }, '2026-03-31').rows.length, 3, 'بلا استقطاع: ج عادي');
  assert.equal(E.payRunPropose(o, { invoices: inv }, '2026-02-28').rows.length, 0, 'قبل أي استحقاق');
  assert.equal(E.payRunPropose(o, { invoices: inv }, '2026-05-01').total, 2150, 'مع i2: 1000+460+690');
});

test('ما بانتظار الاعتماد يُخصم من الاقتراح (لا اقتراح مزدوج)', () => {
  const ops = { invoices: inv, cashVouchers: [{ id: 'v0', kind: 'pv', status: 'pending', party: { t: 'sup', key: 'sup:s1' }, alloc: [{ id: 'i1', no: 'A-1', amount: 400 }] }] };
  const P = E.payRunPropose(org(), ops, '2026-03-31'); assert.equal(P.rows.find(r => r.name === 'أ').total, 600);
});

test('الإنشاء: سندات pending دائمًا (حتى لمالك)، بتوزيع على الفواتير، وبلا ترحيل ولا أثر', () => {
  const ops = { invoices: inv, cashVouchers: [] }; const o = org(); const P = E.payRunPropose(o, ops, '2026-03-31');
  const R = E.payRunMake(o, ops, { id: 'o1', name: 'المالك', role: 'owner' }, picksOf(P), O());
  assert.deepEqual(R.errs, []); assert.equal(R.vouchers.length, 3);
  const v = R.vouchers.find(x => x.party.name === 'أ');
  assert.equal(v.status, 'pending'); assert.equal(v.kind, 'pv'); assert.equal(v.amount, 1000); assert.equal(v.fund, '1201'); assert.equal(v.pm, 'bank_transfer'); assert.equal(v.payRun, 'pr-1'); assert.deepEqual(v.alloc, [{ id: 'i1', no: 'A-1', amount: 1000 }]);
  assert.equal(v.approvedBy, undefined);
  assert.equal(E.payRunMake(o, ops, me, picksOf(P), O({ pm: 'cash' })).vouchers[0].fund, '1101');
  // التطبيق بالمسار القائم لا يغيّر الفواتير ولا الدفاتر (معلّق)
  let d = ops; R.vouchers.forEach(x => { d = E.applyCashVoucher(d, { ...x, no: E.cvNextNo(d, 'pv') }, me); });
  assert.equal(d.cashVouchers.length, 3); assert.deepEqual(d.invoices, ops.invoices, 'الفواتير كما هي');
  assert.equal(JSON.stringify(E.buildAccounting(o, d).entries), JSON.stringify(E.buildAccounting(o, ops).entries), 'لا قيد ولا أثر قبل الاعتماد');
  assert.equal(E.payRunPropose(o, d, '2026-03-31').rows.length, 0, 'لا اقتراح مزدوج بعد إنشاء السندات');
});

test('الرفض: مبلغ فوق المتبقي، فاتورة لغير المقيم المستثنى، فترة مقفلة، تاريخ سيئ، طريقة غير مسموحة', () => {
  const ops = { invoices: inv }; const o = org({ wht: { on: true } });
  const over = E.payRunMake(o, ops, me, [{ key: 'sup:s1', name: 'أ', docs: [{ id: 'i1', no: 'A-1', amt: 1000.5 }] }], O());
  assert.equal(over.vouchers.length, 0); assert.match(over.errs[0], /يتجاوز المتبقي/);
  const sk = E.payRunMake(o, ops, me, [{ key: 'sup:s3', name: 'ج', docs: [{ id: 'i4', no: 'C-1', amt: 575 }] }], O());
  assert.equal(sk.vouchers.length, 0, 'غير المقيم لا يُسدَّد بالجولة'); assert.match(sk.errs[0], /يتجاوز|لم تعد/);
  assert.match(E.payRunMake({ ...o, periodLocks: { lockedThrough: '2026-03' } }, ops, me, [], O()).errs[0], /مقفل|الإقفال|مغلق/);
  assert.match(E.payRunMake(o, ops, me, [], O({ date: '31/03/2026' })).errs[0], /غير صالح/);
  assert.match(E.payRunMake(o, ops, me, [], O({ pm: 'cheque' })).errs[0], /تحويل بنكي أو نقدًا/);
});

test('تجاوز أرقام سالبة/صفرية: لا سند لجهة بلا مبلغ موجب', () => {
  const R = E.payRunMake(org(), { invoices: inv }, me, [{ key: 'sup:s1', name: 'أ', docs: [{ id: 'i1', no: 'A-1', amt: 0 }, { id: 'i2', no: 'A-2', amt: -5 }] }], O());
  assert.equal(R.vouchers.length, 0); assert.deepEqual(R.errs, []);
});
