/** v56.114 — زر «سدّد» في شاشة الموردين: إعادة فحص المتبقي على أحدث نسخة داخل commit (كان المبلغ يُحسب من متبقي الشاشة فيمكن سداد فاتورة مرتين من شاشة قديمة). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const inv = (x = {}) => ({ id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 1000, date: '2026-11-01', paidAmount: 0, ...x });
const paidAdd = (i, amt, fc) => ({ ...i, paidAmount: (i.paidAmount || 0) + amt, payments: [...(i.payments || []), { id: 'p' + amt, amount: amt, date: '2026-12-06', fund: '1201', ...(fc ? { fc } : {}) }] });

test('المبلغ المحسوب من نسخة قديمة يُرفض على النسخة الأحدث، وما يدخل في المتبقي الجديد يمرّ', () => {
  const d0 = { invoices: [inv()] };
  assert.equal(E.supPayStale(d0, 'i1', 1000, null), '', 'سداد كامل على نسخة سليمة');
  const d1 = { invoices: [paidAdd(inv(), 1000)] };   // شاشة أخرى سدّدت الفاتورة
  assert.match(E.supPayStale(d1, 'i1', 1000, null), /تغيّر متبقي الفاتورة A-1/, 'سداد كامل ثانٍ مرفوض');
  const d2 = { invoices: [paidAdd(inv(), 600)] };
  assert.match(E.supPayStale(d2, 'i1', 1000, null), /تغيّر متبقي/); assert.equal(E.supPayStale(d2, 'i1', 400, null), '', 'ما يدخل في المتبقي الجديد (400) يمرّ');
  assert.equal(E.supPayStale(d2, 'i1', 399.996, null), '', 'تسامح الهللة');
  assert.match(E.supPayStale({ invoices: [] }, 'i1', 10, null), /لم تعد قائمة/, 'فاتورة محذوفة');
});

test('خصم التعجيل: المدفوع + الخصم لا يتجاوز المتبقي الجديد', () => {
  const d = { invoices: [paidAdd(inv(), 500)] };   // المتبقي 500
  assert.equal(E.supPayStale(d, 'i1', 450 + 50, null), '', 'دفع 450 + خصم 50 = 500 يمرّ');
  assert.match(E.supPayStale(d, 'i1', 950 + 50, null), /تغيّر متبقي/, 'خطّط على متبقي 1000 فصار 500');
});

test('فاتورة العملة الأجنبية: المبلغ بالعملة لا يتجاوز المتبقي بالعملة على أحدث نسخة، ولا يتجاوز ap المتبقي بالريال', () => {
  const fx = (paidFc) => { const i = inv({ amount: 375, cur: 'USD', fcAmount: 100, fxRate: 3.75 }); return paidFc ? paidAdd(i, paidFc * 3.75, paidFc) : i; };
  assert.equal(E.supPayStale({ invoices: [fx(0)] }, 'i1', 375, 100), '', 'سداد كامل على نسخة سليمة');
  const part = { invoices: [fx(60)] };   // سدّد 60 دولارًا من شاشة أخرى
  assert.match(E.supPayStale(part, 'i1', 375, 100), /تغيّر متبقي/, 'خُطِّط على 100$ والمتبقي 40$');
  assert.equal(E.supPayStale(part, 'i1', 150, 40), '', 'الباقي بالعملة 40$ ≈ 150 ر.س يمرّ');
  assert.match(E.supPayStale(part, 'i1', 100, 45), /بالعملة الأجنبية/, '45$ فوق المتبقي بالعملة');
});

test('زر «سدّد» في Suppliers.jsx يستدعي الفحص على d داخل commit بعد حجب الخلل القديم وقبل إضافة الدفعة؛ والرسالة تُعرض (lbErr)', () => {
  const src = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  const i = src.indexOf("await commit(d => { const li = (d.invoices || []).find(x => x.id === inv.id);"); assert.ok(i > 0); const block = src.slice(i, i + 1500);
  assert.match(block, /invLegacyBlockMsg\(li\)/); assert.match(block, /supPayStale\(d, inv\.id, fxp \? fxp\.ap : v \+ dsc, fxp \? fxp\.fc : null\)/); assert.match(block, /if \(st\) \{ lbErr = st \+/);
  assert.ok(block.indexOf('supPayStale(d') < block.indexOf('payments: ['), 'الفحص قبل إضافة الدفعة');
  assert.match(src, /if \(lbErr\) return say\(lbErr, 'no'\);/);
});
