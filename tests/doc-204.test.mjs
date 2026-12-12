// v56.204 — قوالب المستندات المرحلة الثانية: أمر الشراء وطلب عرض الأسعار وسندات المخزون وكشوف الحساب وإشعار المورد وإيصال 80 مم
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = (tpl) => ({ company: { name: 'مطعم تجريبي', taxNumber: '300000000000003' }, branches: [{ id: 'b1', name: 'ف1' }], branding: tpl ? { invoiceTpl: tpl } : {} });

const shell = (o, kind, no) => E.rptShell(o, 'عنوان', '', '<table><tr><td>سطر</td></tr></table>', { proKind: kind, proNo: no, branchId: 'b1' });

test('بلا القالب: لا شريط والجسم كما هو', () => {
  for (const k of Object.keys(E.PRO_DOC)) { const h = shell(org(), k, 'X-1'); assert.doesNotMatch(h, /data-pro-bar|class="pro-doc"/); assert.match(h, /<td>سطر<\/td>/); }
  assert.equal(E.proDocOn(org('pro'), { proKind: 'unknown' }), false, 'نوع غير معروف لا يتغير');
});

test('بالقالب: شريط عنوان ثنائي اللغة ورقم المستند، والجسم كاملًا داخله، ونصوص مهرّبة', () => {
  const want = { po: 'Purchase Order', rfq: 'Request for Quotation', stmtS: 'Supplier Statement', stmtC: 'Customer Statement', pdn: 'Supplier Debit Note', rcv: 'Goods Receipt Voucher', trf: 'Stock Transfer Voucher', iss: 'Stock Issue Voucher', wst: 'Write-off Voucher', adj: 'Stock Adjustment Voucher' };
  for (const [k, en] of Object.entries(want)) {
    const h = shell(org('pro'), k, 'N<1>');
    assert.match(h, new RegExp(en)); assert.match(h, /data-pro-bar/); assert.match(h, /<div class="pro-doc"><table><tr><td>سطر<\/td><\/tr><\/table><\/div>/, k);
    assert.match(h, /N&lt;1&gt;/, 'رقم المستند مهرّب');
  }
});

test('إيصال 80 مم: عنوان إنجليزي مع القالب فقط', () => {
  const o = { no: 'P1', at: '2026-05-01T10:00:00', total: 115, vat: 15, lines: [], payments: [] };
  assert.doesNotMatch(E.posReceiptHtml(org(), o, { id: 'b1', name: 'ف1' }), /Simplified Tax Invoice/);
  assert.match(E.posReceiptHtml(org('pro'), o, { id: 'b1', name: 'ف1' }), /Simplified Tax Invoice/);
});
