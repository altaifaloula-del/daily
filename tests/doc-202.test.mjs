// v56.202 — قوالب المستندات المرحلة الأولى: قالب «ثنائي اللغة» للفاتورة الضريبية والإشعارات والسندات
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = (tpl, color) => ({ company: { name: 'مطعم تجريبي', taxNumber: '300000000000003', address: 'جدة' }, branches: [{ id: 'b1', name: 'ف1' }], branding: { ...(tpl ? { invoiceTpl: tpl } : {}), ...(color ? { colors: { primary: color } } : {}) } });
const inv = { id: 'i1', no: 'INV-1', kind: 'invoice', type: 'standard', branchId: 'b1', date: '2026-12-01', time: '10:00', terms: 'cash', buyer: { name: 'شركة العميل', vat: '311111111111113' },
  lines: [{ desc: 'وجبة', qty: 2, price: 50, vatRate: 15, net: 100, vat: 15 }], net: 100, vat: 15, total: 115, icv: 1, hash: 'abc' };

test('الافتراضي كلاسيكي بلا تغيير، والقالب الجديد اختياري', () => {
  assert.deepEqual(E.TB_TPL_INV, ['classic', 'modern', 'compact', 'pro']);
  const h = E.salesInvoiceHtml(org(), inv); assert.match(h, /data-inv-tpl="classic"/); assert.doesNotMatch(h, /data-pro-bar/);
});

test('الفاتورة بالقالب ثنائي اللغة: العنوان والحقول بالعربية والإنجليزية، والبيانات النظامية والإجماليات و QR', () => {
  const h = E.salesInvoiceHtml(org('pro'), inv);
  assert.match(h, /data-inv-tpl="pro"/); assert.match(h, /data-pro-bar/); assert.match(h, /فاتورة ضريبية/); assert.match(h, /Tax Invoice/);
  for (const t of ['300000000000003', '311111111111113', 'شركة العميل', 'INV-1', '2026-12-01', 'Total incl. VAT', '115.00', 'Description', '<svg']) assert.ok(h.includes(t), t);
  assert.doesNotMatch(h, /مُكتسَب<\/|#10294A|#D9A83E/i, 'بلا ألوان مُكتسَب في المستند');
});

test('ألوان المنشأة تُستعمل في القالب، والإشعار الدائن يذكر الفاتورة الأصلية', () => {
  const h = E.salesInvoiceHtml(org('pro', '#7A1F2B'), inv); assert.match(h, /#7A1F2B/i);
  const cn = { ...inv, id: 'c1', no: 'CN-1', kind: 'credit', reason: 'مرتجع' };
  const c = E.salesInvoiceHtml(org('pro'), cn, inv); assert.match(c, /إشعار دائن ضريبي/); assert.match(c, /Tax Credit Note/); assert.match(c, /INV-1/); assert.match(c, /مرتجع/);
});

test('السند بالقالب ثنائي اللغة يحتفظ ببياناته كاملة، وبلا القالب كما كان', () => {
  const v = { id: 'v1', kind: 'rv', no: 'RV-7', date: '2026-12-02', by: 'محاسب', amount: 500, fund: '1101', party: { name: 'عميل' }, note: 'تحصيل' };
  const a = E.cashVoucherHtml(org(), v); assert.doesNotMatch(a, /data-pro-bar/);
  const b = E.cashVoucherHtml(org('pro'), v); assert.match(b, /Receipt Voucher/); assert.match(b, /سند قبض/);
  assert.ok(b.includes(a), 'الجسم نفسه داخل القالب'); assert.match(b, /RV-7/); assert.match(b, /2026-12-02/);
});
