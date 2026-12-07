/** v56.115 — السداد المركزي لمشتريات الوردية الآجلة ومقاصّة مورد/عميل: إعادة فحص الرصيد/المتبقي على أحدث نسخة داخل commit (كان على نسخة الشاشة فقط). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const OWN = { id: 'u', name: 'م', role: 'system_admin' };

test('السداد المركزي: المبلغ المحسوب من نسخة قديمة يُرفض على الأحدث، وما يدخل في المتبقي الجديد يمرّ، والملغى لا يُحتسب، وإغلاق غير معتمد/محذوف يُرفض', () => {
  const org = { suppliers: [{ id: 'sb1', name: 'مورد' }] };
  const cl = (x = {}) => ({ id: 'cl1', status: 'approved', branchId: 'b1', branchName: 'فرع', date: '2026-11-01', totalRevenue: 0, expenses: [{ id: 'e1', amount: 1000, paymentMethod: 'deferred', supplierId: 'sb1', categoryName: 'مشتريات' }], ...x });
  const ID = 'clx:cl1:e1', pay = (id, amt, x = {}) => ({ id, refId: ID, supplierId: 'sb1', amount: amt, date: '2026-12-06', fund: '1201', ...x });
  const d0 = { closings: [cl()], closingInvPays: [] };
  assert.equal(E.closingPayStale(org, d0, ID, 1000), '', 'سداد كامل على نسخة سليمة');
  assert.match(E.closingPayStale(org, { ...d0, closingInvPays: [pay('p1', 1000)] }, ID, 1000), /تغيّر متبقي الفاتورة/, 'سداد كامل ثانٍ من شاشة قديمة مرفوض');
  const d2 = { ...d0, closingInvPays: [pay('p2', 600)] };
  assert.match(E.closingPayStale(org, d2, ID, 1000), /تغيّر متبقي/); assert.equal(E.closingPayStale(org, d2, ID, 400), '', 'ما يدخل في المتبقي الجديد يمرّ'); assert.equal(E.closingPayStale(org, d2, ID, 399.996), '', 'تسامح الهللة');
  assert.equal(E.closingPayStale(org, { ...d0, closingInvPays: [pay('pl', 100), pay('pv', 150, { status: 'void', voidedBy: 'م', voidReason: 'x' })] }, ID, 900), '', 'الملغى لا يُحتسب: المتبقي 900');
  assert.match(E.closingPayStale(org, { closings: [], closingInvPays: [] }, ID, 10), /لم تعد قائمة/, 'الإغلاق غير موجود');
  assert.match(E.closingPayStale(org, { closings: [cl({ status: 'draft' })], closingInvPays: [] }, ID, 10), /لم تعد قائمة/, 'إغلاق غير معتمد');
  assert.equal(E.closingPayStale(org, { ...d0, closingInvPays: [{ ...pay('po', 1000), refId: 'OTHER' }] }, ID, 1000), '', 'سداد فاتورة أخرى لا يؤثر');
});

test('مقاصّة مورد/عميل: لا تتجاوز أقل الرصيدين على أحدث نسخة (مقاصّة سابقة من شاشة أخرى تُسقط الثانية)', () => {
  const org = { company: { name: 't' }, branches: [{ id: 'b1', name: 'ف', isActive: true }], taxCfg: { enabled: false }, suppliers: [{ id: 's1', name: 'أ' }], partners: [{ id: 'cx', key: 'cust:cx', name: 'ع', type: 'customer' }] };
  const ops = { cashVouchers: [], invoices: [{ id: 'i1', supplierId: 's1', supplierName: 'أ', invoiceNo: 'A-1', amount: 800, date: '2026-11-01', paidAmount: 0 }],
    salesInvoices: [{ id: 'sx', no: 'INV-9', kind: 'invoice', terms: 'credit', customerKey: 'cust:cx', buyer: { name: 'ع' }, date: '2026-11-02', net: 300, vat: 0, total: 300, receipts: [] }] };
  const sup = E.buildPartners(org, ops).find(p => p.type === 'supplier');
  const ov = (id, amt) => ({ id, kind: 'ov', date: '2026-12-06', amount: amt, supKey: sup.key, custKey: 'cust:cx', supName: 'أ', custName: 'ع', by: 'م', at: 'x' });
  assert.equal(E.offsetStale(org, ops, ov('o1', 300)), '', 'على نسخة سليمة: 300 = أقل الرصيدين');
  const d1 = E.applyCashVoucher(ops, { ...ov('o1', 300), no: 'OV-1' }, OWN);
  assert.match(E.offsetStale(org, d1, ov('o2', 300)), /تغيّرت الأرصدة/, 'المقاصّة الثانية من النسخة القديمة مرفوضة');
  const d2 = E.applyCashVoucher(ops, { ...ov('o3', 100), no: 'OV-3' }, OWN);
  assert.equal(E.offsetStale(org, d2, ov('o4', 200)), '', 'الباقي 200 يمرّ'); assert.match(E.offsetStale(org, d2, ov('o5', 250)), /تغيّرت الأرصدة/);
});

test('حارس المسارين في الكود: Suppliers.jsx (مركزي) وCashVouchers.jsx (مقاصّة) يفحصان على d داخل commit', () => {
  const sup = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  const i = sup.indexOf('let cpErr = \'\';'); assert.ok(i > 0); const b1 = sup.slice(i, i + 900);
  assert.match(b1, /closingPayStale\(org, d, inv\.id, v\)/); assert.ok(b1.indexOf('closingPayStale(org, d') < b1.indexOf('closingInvPays: [rec'), 'الفحص قبل إضافة السجل'); assert.match(sup, /if \(cpErr\) return say\(cpErr, 'no'\);/);
  const cv = fs.readFileSync(new URL('../mods/acct/CashVouchers.jsx', import.meta.url), 'utf8');
  const j = cv.indexOf('const ok = await commit(d => {'); const b2 = cv.slice(j, j + 1400);
  assert.match(b2, /f\.kind === 'ov' \? offsetStale\(org, d, v\) : ''/); assert.ok(b2.indexOf('offsetStale(org, d, v)') < b2.indexOf('cvNextNo(d'), 'قبل الإصدار');
});
