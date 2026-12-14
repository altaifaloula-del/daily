/** v56.104 (ت2) — فحوص «السجل الفرعي = الأستاذ» عند الإقفال: تنبيه فقط، معطّلة افتراضيًا، لا تمنع القفل، وتكشف القيد اليدوي بلا طرف. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const org = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, suppliers: [{ id: 's1', name: 'أ' }, { id: 's2', name: 'ب' }], ...x });
const invoices = [
  { id: 'i1', supplierId: 's1', supplierName: 'أ', amount: 1150, taxable: true, date: '2026-03-01', paidAmount: 0 },
  { id: 'i2', supplierId: 's1', supplierName: 'أ', amount: 460, vatAmt: 60, taxable: true, date: '2026-03-02', paidAmount: 300, pm: 'bank', payments: [{ id: 'p1', amount: 300, date: '2026-03-02', fund: '1201', pm: 'bank' }] },
  { id: 'i3', supplierId: 's2', supplierName: 'ب', amount: 690, taxable: true, date: '2026-03-03', paidAmount: 0 }];
const assets = [{ id: 'a1', name: 'فرن', cost: 12000, lifeYears: 1, buyDate: '2026-01-15', fund: '1201', disposedDate: '2026-07-10', salePrice: 8000, saleFund: '1201' },
  { id: 'a2', name: 'ثلاجة', cost: 6000, lifeYears: 5, buyDate: '2026-02-01', fund: '1201' }];
const chk = (o, ops, m = '2026-03') => { const A = E.buildAccounting(o, ops); return Object.fromEntries(E.closeAutoChecks(A, ops, m, o).map(c => [c.k, c])); };
const ON = { subledgerChk: { on: true } };

test('معطّلة افتراضيًا: لا فحص مضاف ولا أثر على الفحوص القائمة', () => {
  assert.equal(E.subChkOn({}), false); assert.equal(E.subChkOn({ subledgerChk: { on: true } }), true);
  const m = chk(org({ assets }), { invoices }); assert.equal(m.apsub, undefined); assert.equal(m.astsub, undefined); assert.ok(m.unb && m.susp);
});

test('سيناريو متسق: الموردون والأصول — الفرق صفر والفحصان ناجحان', () => {
  const m = chk(org({ ...ON, assets }), { invoices }, '2026-03');
  assert.equal(m.apsub.ok, true, m.apsub.ar); assert.equal(m.apsub.amt, 0); assert.equal(m.astsub.ok, true, m.astsub.ar); assert.equal(m.astsub.amt, 0);
  assert.equal(m.apsub.soft, true); assert.equal(m.astsub.soft, true);
});

test('قيد يدوي على 2101 بلا طرف يظهر فرقًا مساويًا لمبلغه تمامًا (بالهللة)', () => {
  const ops = { invoices, journalManual: [{ id: 'j1', date: '2026-03-10', status: 'posted', title: 'تسوية', lines: [{ code: '5101', debit: 250.75, credit: 0 }, { code: '2101', debit: 0, credit: 250.75 }] }] };
  const m = chk(org({ ...ON, assets }), ops);
  assert.equal(m.apsub.ok, false); assert.equal(m.apsub.n, 1); assert.equal(m.apsub.amt, 250.75); assert.equal(m.apsub.soft, true);
});

test('قيد يدوي على 1701 خارج السجل يظهر فرقًا؛ ولا يظهر بعد نهاية الشهر', () => {
  const j = (date) => ({ id: 'j2', date, status: 'posted', title: 'إضافة أصل', lines: [{ code: '1701', debit: 900, credit: 0 }, { code: '1201', debit: 0, credit: 900 }] });
  assert.equal(chk(org({ ...ON, assets }), { invoices, journalManual: [j('2026-03-20')] }).astsub.amt, 900);
  assert.equal(chk(org({ ...ON, assets }), { invoices, journalManual: [j('2026-04-20')] }, '2026-03').astsub.ok, true, 'قيد أبريل خارج شهر مارس');
});

test('تنبيه فقط: الفرق لا يمنع قفل الشهر (قائمة مهام الإقفال مفعّلة) ولا يظهر في سبب المنع', () => {
  const ops = { invoices, journalManual: [{ id: 'j1', date: '2026-03-10', status: 'posted', title: 'تسوية', lines: [{ code: '5199', debit: 100, credit: 0 }, { code: '2101', debit: 0, credit: 100 }] }],
    closeTasks: ['cash', 'bank', 'apps', 'stock', 'vat'].map(k => ({ id: k, month: '2026-03', key: k, doneBy: 'أ', doneById: 'u1', doneAt: 'x', apBy: 'ب', apById: 'u2', apAt: 'x' })) };
  const o = org({ ...ON, assets, closeList: { on: true, from: '2026-03' }, accCls: { 5199: 'exp' } }); const A = E.buildAccounting(o, ops);   // v56.251: موضع 5199 مؤكد (غير المؤكد يمنع القفل بقرار المالك — ليس موضوع هذا الاختبار)
  assert.equal(chk(o, ops).apsub.ok, false, 'الفرق ظاهر');
  assert.equal(E.closeLockBlock(o, A, ops, '2026-03', '2026-02'), '', 'لا منع');
});

// ——— v56.109: المخزون (الجرد المستمر) ———
const orgP = (x = {}) => ({ company: { name: 'ت' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: true, rate: 15 }, suppliers: [{ id: 's1', name: 'أ' }],
  items: [{ id: 'i1', name: 'زيت', unit: 'لتر', type: 'stock' }], purchaseCfg: { perpetualFrom: '2026-01' },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'العليا', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }], ...x });
const opsP = (extra = {}) => ({
  invoices: [{ id: 'inv1', supplierId: 's1', supplierName: 'أ', amount: 690, vatAmt: 90, taxable: true, date: '2026-03-02', paidAmount: 0, branchId: 'b1', whId: 'wh-b1', lines: [{ itemId: 'i1', qty: 60, unitCost: 10, net: 600, stock: true }] }],
  whMoves: [{ id: 'm1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 60, unitCost: 10, invoiceId: 'inv1', date: '2026-03-02', at: '2026-03-02T08:00:00Z' },
    { id: 'm2', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'out', qty: -6, date: '2026-03-03', at: '2026-03-03T08:00:00Z' }], stockMoves: [], whTransfers: [], ...extra });

test('المخزون: الجرد المستمر — الأستاذ = التقييم بالمتوسط المرجّح (فرق صفر) بعد شراء وصرف', () => {
  const m = chk(orgP({ ...ON }), opsP(), '2026-03');
  assert.ok(m.stksub, 'الفحص مضاف'); assert.equal(m.stksub.ok, true, m.stksub.ar); assert.equal(m.stksub.amt, 0); assert.equal(m.stksub.soft, true);
  assert.match(m.stksub.ar, /540/, '60−6 = 54 × 10');
});

test('المخزون: قيد يدوي على حساب مستودع يظهر فرقًا مساويًا له تمامًا، ولا يمنع القفل', () => {
  const ops = opsP({ journalManual: [{ id: 'jm', date: '2026-03-10', status: 'posted', title: 'تسوية', lines: [{ code: '160102', debit: 123.45, credit: 0 }, { code: '3101', debit: 0, credit: 123.45 }] }],
    closeTasks: ['cash', 'bank', 'apps', 'stock', 'vat'].map(k => ({ id: k, month: '2026-03', key: k, doneBy: 'أ', doneById: 'u1', doneAt: 'x', apBy: 'ب', apById: 'u2', apAt: 'x' })) });
  const o = orgP({ ...ON, closeList: { on: true, from: '2026-03' } }); const m = chk(o, ops, '2026-03');
  assert.equal(m.stksub.ok, false); assert.equal(m.stksub.amt, 123.45); assert.equal(m.stksub.n, 1);
  assert.equal(E.closeLockBlock(o, E.buildAccounting(o, ops), ops, '2026-03', '2026-02'), '', 'تنبيه فقط');
});

test('المخزون: بلا جرد مستمر أو قبل بدايته أو بلا المفتاح ⇒ لا فحص', () => {
  assert.equal(chk(orgP({ ...ON, purchaseCfg: {} }), opsP(), '2026-03').stksub, undefined, 'الطريقة الدورية');
  assert.equal(chk(orgP({ ...ON, purchaseCfg: { perpetualFrom: '2026-06' } }), opsP(), '2026-03').stksub, undefined, 'قبل البداية');
  assert.equal(chk(orgP(), opsP(), '2026-03').stksub, undefined, 'المفتاح مطفأ');
});

test('المخزون: الكمية السالبة تُذكر في النص ولا تُحسب في التقييم', () => {
  const ops = opsP(); ops.whMoves = [...ops.whMoves, { id: 'm3', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'out', qty: -70, date: '2026-03-20', at: '2026-03-20T08:00:00Z' }];
  const m = chk(orgP({ ...ON }), ops, '2026-03'); assert.ok(m.stksub); assert.match(m.stksub.ar, /كميات سالبة/);
});
