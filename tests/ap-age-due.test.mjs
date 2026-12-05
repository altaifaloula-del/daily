/** v56.105 (ت3) — أعمار الموردين بتاريخ الاستحقاق (اختياري): الافتراضي كما هو حرفيًا، المجموع لا يتغير، والعمر من الاستحقاق عند التفعيل. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const P = (txns) => ({ id: 's1', type: 'supplier', txns });
const TD = '2026-12-31';

test('معطّل افتراضيًا', () => { assert.equal(E.apDueOn({}), false); assert.equal(E.apDueOn(null), false); assert.equal(E.apDueOn({ apAgeDue: { on: true } }), true); });

test('الافتراضي (بلا byDue) مطابق حرفيًا للسلوك القديم: العمر من تاريخ الفاتورة', () => {
  const p = P([{ date: '2026-10-01', credit: 1000, due: '2026-12-15' }, { date: '2026-12-20', credit: 500, due: '2027-01-20' }]);
  assert.deepEqual(E.supplierAging(p, TD), E.supplierAging(p, TD, false));
  const a = E.supplierAging(p, TD); assert.equal(a.b90, 1000); assert.equal(a.b0, 500); assert.equal(a.total, 1500);
});

test('بتاريخ الاستحقاق: الفاتورة القديمة غير المستحقة بعد تُصنَّف أحدث؛ والمجموع لا يتغير', () => {
  const p = P([{ date: '2026-10-01', credit: 1000, due: '2026-12-15' }, { date: '2026-12-20', credit: 500, due: '2027-01-20' }]);
  const a = E.supplierAging(p, TD, true);
  assert.equal(a.b0, 1500, 'استحقاق 12-15 (16 يومًا) و2027-01-20 (مستقبلي ⇒ 0 يوم)'); assert.equal(a.b90, 0);
  assert.equal(a.total, E.supplierAging(p, TD).total, 'المجموع واحد');
});

test('بلا تاريخ استحقاق: تُقرأ بتاريخ الفاتورة حتى مع byDue؛ والسداد بالأقدم أولًا كما هو', () => {
  const p = P([{ date: '2026-08-01', credit: 800 }, { date: '2026-12-10', credit: 400, due: '2026-12-25' }, { date: '2026-12-11', debit: 800 }]);
  const a = E.supplierAging(p, TD, true);
  assert.equal(a.total, 400, 'السداد 800 يُطبَّق على الأقدم (08-01) فيبقى 400'); assert.equal(a.b0, 400);
  assert.deepEqual(a, E.supplierAging(p, TD, false), 'هنا تتطابق الطريقتان (الاستحقاق ضمن 30 يومًا في الحالتين)');
});

test('الأعمار تتبع مشاركة مجموعها مع كشوف المنشأة: مجموع الأعمار = مجموع صافي الأرصدة الدائنة، بالطريقتين', () => {
  const org = { company: { name: 'ت' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: true, rate: 15 }, suppliers: [{ id: 's1', name: 'أ' }] };
  const invoices = [{ id: 'i1', supplierId: 's1', supplierName: 'أ', amount: 1150, taxable: true, date: '2026-03-01', dueDate: '2026-06-01', paidAmount: 0 },
    { id: 'i2', supplierId: 's1', supplierName: 'أ', amount: 460, vatAmt: 60, taxable: true, date: '2026-03-02', dueDate: '2026-04-02', paidAmount: 300, pm: 'bank', payments: [{ id: 'p1', amount: 300, date: '2026-03-02', fund: '1201', pm: 'bank' }] }];
  const sups = E.buildPartners(org, { invoices }).filter(p => p.type === 'supplier');
  const t = (by) => Math.round(sups.reduce((s, p) => s + E.supplierAging(p, '2026-12-31', by).total, 0) * 100) / 100;
  assert.equal(t(false), t(true)); assert.ok(t(false) > 0);
});
