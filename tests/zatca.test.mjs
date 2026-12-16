/**
 * اختبارات الفاتورة الإلكترونية — المرحلة الثانية (بلا اتصال بالشبكة)
 * التحقق الرسمي على بيئة الهيئة: npm run zatca:sandbox
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { generateEgsKeys, buildCsr } from '../zatca/csr.js';
import { signInvoice, buildInvoice, computeTotals, certInfo, FIRST_PIH } from '../zatca/invoice.js';
import { readTlv } from '../zatca/der.js';

const CERT = JSON.parse(fs.readFileSync(new URL('./fixtures/zatca-sandbox-cert.json', import.meta.url), 'utf8')).certificate;
const seller = { name: 'مطاعم المثال & شركاه', vat: '399999999900003', idValue: '1010010000', address: { street: 'طريق الملك فهد', building: '1234', plot: '1234', district: 'العليا', city: 'الرياض', postal: '12345' } };
const base = (x = {}) => ({ kind: 'simplified', doc: 'invoice', id: 'T-1', uuid: '3cf5ee18-ee25-44ea-a444-2c37ba7f28be', issueDate: '2026-11-09', issueTime: '10:15:00', icv: 1, pih: FIRST_PIH, seller, lines: [{ name: 'برجر', qty: 2, price: 20 }, { name: 'عصير', qty: 1, price: 10.43 }], ...x });
const qrTags = (b64) => { const b = Buffer.from(b64, 'base64'); const o = {}; for (let i = 0; i < b.length;) { const t = b[i], l = b[i + 1]; o[t] = b.subarray(i + 2, i + 2 + l); i += 2 + l; } return o; };

test('CSR: توقيعه صحيح وفيه قالب الشهادة وبيانات الجهاز', () => {
  const k = generateEgsKeys();
  const pem = buildCsr({ env: 'sandbox', commonName: 'TST-1', orgUnit: 'Branch', orgName: 'Org', egsSerial: '1-Mizan|2-POS|3-x', vat: '399999999900003', invoiceTypes: '1100', address: 'RRRD2929', industry: 'Food' }, k.privateKeyPem);
  const der = Buffer.from(pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''), 'base64');
  const top = readTlv(der, 0), cri = readTlv(der, top.start + top.hdr), alg = readTlv(der, cri.end), sig = readTlv(der, alg.end);
  const pub = crypto.createPublicKey({ key: k.publicKeyDer, format: 'der', type: 'spki' });
  assert.equal(crypto.verify('sha256', der.subarray(cri.start, cri.end), pub, sig.body.subarray(1)), true);
  const s = der.toString('latin1'); assert.ok(s.includes('TSTZATCA-Code-Signing')); assert.ok(s.includes('399999999900003'));
});

test('الحسابات: تقريب البند ثم ضريبة الفئة = الوعاء × النسبة', () => {
  const T = computeTotals([{ name: 'ماء', qty: 3, price: 3.33 }, { name: 'خبز', qty: 7, price: 1.17 }, { name: 'تصدير', qty: 1, price: 100, vatRate: 0, vatCategory: 'Z' }]);
  assert.deepEqual([T.net, T.vat, T.total], [118.18, 2.73, 120.91]);
  const D = computeTotals([{ name: 'وجبة', qty: 2, price: 120, discount: 15.5 }]);
  assert.deepEqual([D.net, D.vat, D.total], [224.5, 33.68, 258.18]);
});

test('التجزئة: SHA-256 للفاتورة بعد حذف التوقيع والملحقات وQR — ومستقلة عن وقت التوقيع', () => {
  const k = generateEgsKeys();
  const a = signInvoice(base(), CERT, k.privateKeyPem, '2026-11-09T10:15:00'), b = signInvoice(base(), CERT, k.privateKeyPem, '2026-11-09T11:00:00');
  assert.equal(a.hash, b.hash);
  const pure = a.xml.replace('<?xml version="1.0" encoding="UTF-8"?>', '').replace(/<ext:UBLExtensions>.*<\/ext:UBLExtensions>/, '')
    .replace(/<cac:AdditionalDocumentReference><cbc:ID>QR<\/cbc:ID>.*?<\/cac:AdditionalDocumentReference>/, '').replace(/<cac:Signature>.*?<\/cac:Signature>/, '');
  assert.equal(crypto.createHash('sha256').update(pure).digest('base64'), a.hash);
  assert.notEqual(signInvoice(base({ icv: 2 }), CERT, k.privateKeyPem).hash, a.hash, 'العدّاد جزء من التجزئة');
});

test('التوقيع: ECDSA لتجزئة الفاتورة يتحقق بالمفتاح العام للجهاز', () => {
  const k = generateEgsKeys(); const s = signInvoice(base(), CERT, k.privateKeyPem);
  const pub = crypto.createPublicKey({ key: k.publicKeyDer, format: 'der', type: 'spki' });
  assert.equal(crypto.verify('sha256', Buffer.from(s.hash, 'base64'), pub, Buffer.from(s.signature, 'base64')), true);
});

test('رمز QR: 9 وسوم للمبسّطة و8 للضريبية بالقيم الصحيحة', () => {
  const k = generateEgsKeys(); const ci = certInfo(CERT);
  const s = signInvoice(base(), CERT, k.privateKeyPem); const q = qrTags(s.qr);
  assert.equal(Object.keys(q).length, 9);
  assert.equal(q[1].toString(), seller.name); assert.equal(q[2].toString(), '399999999900003'); assert.equal(q[3].toString(), '2026-11-09T10:15:00');
  assert.equal(q[4].toString(), '57.99'); assert.equal(q[5].toString(), '7.56'); assert.equal(q[6].toString(), s.hash); assert.equal(q[7].toString(), s.signature);
  assert.deepEqual(q[8], ci.publicKey); assert.deepEqual(q[9], ci.certSignature);
  const st = signInvoice(base({ kind: 'standard', buyer: { name: 'م', vat: '399999999800003', address: seller.address } }), CERT, k.privateKeyPem);
  assert.equal(Object.keys(qrTags(st.qr)).length, 8);
});

test('البنية: ترتيب العناصر، ورموز الأنواع، والإشعار الدائن يحمل المرجع والسبب', () => {
  const k = generateEgsKeys();
  const x = signInvoice(base({ kind: 'standard', doc: 'credit', refId: 'INV-9', reason: 'إرجاع', buyer: { name: 'م', vat: '399999999800003', address: seller.address } }), CERT, k.privateKeyPem).xml;
  assert.match(x, /<cbc:InvoiceTypeCode name="0100000">381<\/cbc:InvoiceTypeCode>/);
  assert.match(x, /<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>INV-9<\/cbc:ID>/);
  assert.match(x, /<cbc:InstructionNote>إرجاع<\/cbc:InstructionNote>/);
  const order = ['ext:UBLExtensions', 'cbc:ProfileID', 'cbc:ID', 'cbc:UUID', 'cbc:IssueDate', 'cbc:IssueTime', 'cbc:InvoiceTypeCode', 'cbc:DocumentCurrencyCode', 'cac:BillingReference', 'cac:AdditionalDocumentReference', 'cac:Signature', 'cac:AccountingSupplierParty', 'cac:AccountingCustomerParty', 'cac:Delivery', 'cac:PaymentMeans', 'cac:TaxTotal', 'cac:LegalMonetaryTotal', 'cac:InvoiceLine'];
  const body = x.slice(x.indexOf('</ext:UBLExtensions>'));   // العناصر المباشرة بعد ملحق التوقيع
  const pos = order.map(t => t === 'ext:UBLExtensions' ? x.indexOf('<ext:UBLExtensions>') : (body.indexOf('<' + t + '>') >= 0 ? body.indexOf('<' + t + '>') : body.indexOf('<' + t + ' ')) + x.indexOf('</ext:UBLExtensions>'));
  assert.ok(pos.every(p => p >= 0), 'كل العناصر موجودة');
  assert.deepEqual(pos.slice().sort((a, b) => a - b), pos, 'ترتيب العناصر وفق المخطط');
  assert.match(x, /<cbc:ID schemeAgencyID="6" schemeID="UN\/ECE 5305">S<\/cbc:ID>/, 'السمات بالترتيب القانوني');
  assert.ok(x.includes('مطاعم المثال &amp; شركاه'), 'ترميز الرموز الخاصة');
});

test('خزنة الأسرار: AES-256-GCM يُفك بمفتاح الخادم فقط ولحزمة الجهاز نفسه فقط', async () => {
  process.env.ZATCA_ENC_KEY = crypto.randomBytes(32).toString('base64');
  const { seal, open, vaultReady } = await import('../zatca/vault.js');
  assert.equal(vaultReady(), true);
  const s = seal({ privateKeyPem: 'SECRET-PEM', production: { token: 't', secret: 's' } }, 'egs|simulation|b1');
  assert.ok(!s.includes('SECRET'), 'لا نص مكشوف');
  assert.deepEqual(open(s, 'egs|simulation|b1').privateKeyPem, 'SECRET-PEM');
  assert.throws(() => open(s, 'egs|simulation|b2'), 'حزمة فرع لا تُفك باسم فرع آخر');
  const k0 = process.env.ZATCA_ENC_KEY; process.env.ZATCA_ENC_KEY = crypto.randomBytes(32).toString('base64');
  assert.throws(() => open(s, 'egs|simulation|b1'), 'مفتاح خادم مختلف لا يفك');
  process.env.ZATCA_ENC_KEY = k0;
});

test('v56.0 BUG-012: بصمة المفتاح في الحزمة — تغيّر مفتاح الخادم يُرفض برسالة صريحة، والحزم القديمة (بلا بصمة) تبقى تُفك', async () => {
  const { seal, open, keyId, vaultCheck, sealedKeyId } = await import('../zatca/vault.js');
  const A = { secret: 'a'.repeat(40), tenant: 'default' }, B = { secret: 'b'.repeat(40), tenant: 'default' };
  const s = seal({ privateKeyPem: 'PEM' }, 'egs|sandbox|b1', A);
  assert.equal(sealedKeyId(s), keyId(A)); assert.match(keyId(A), /^[0-9a-f]{16}$/);
  assert.ok(!keyId(A).includes('a'.repeat(4)), 'البصمة لا تكشف السر');
  assert.equal(open(s, 'egs|sandbox|b1', A).privateKeyPem, 'PEM');
  assert.throws(() => open(s, 'egs|sandbox|b1', B), (e) => e.code === 'vault-key-mismatch' && e.sealedKid === keyId(A) && e.serverKid === keyId(B));
  const legacy = s.split('.').slice(0, 4).join('.');   // حزمة ما قبل v56.0
  assert.equal(open(legacy, 'egs|sandbox|b1', A).privateKeyPem, 'PEM');
  assert.equal(vaultCheck(A, keyId(A)).ok, true);
  assert.equal(vaultCheck(B, keyId(A)).why, 'mismatch');
  assert.equal(vaultCheck({ secret: '', tenant: 'default' }).why, 'missing');
  assert.equal(vaultCheck({ secret: 'short', tenant: 'default' }).why, 'short');
  assert.notEqual(keyId({ secret: 'a'.repeat(40), tenant: 'c2' }), keyId(A), 'منشأة أخرى بالسر نفسه = بصمة أخرى');
});

test('v56.0 BUG-012: مخطط Render لا يولّد مفتاح الخزنة تلقائيًا (إعادة إنشاء الخدمة لا تفقده)', () => {
  const y = fs.readFileSync(new URL('../render.yaml', import.meta.url), 'utf8');
  const blk = y.slice(y.indexOf('- key: ZATCA_ENC_KEY'), y.indexOf('- key: ZATCA_KEY_ID'));
  assert.ok(blk.includes('sync: false'), 'يُضبط يدويًا'); assert.ok(!blk.includes('generateValue'), 'لا توليد تلقائي');
});

/* ===== v56.326 — الدفعات المقدمة (docs/design/SALES_ADVANCES_SPEC.md §8-أ): 386، وسطور المقدم وPrepaidAmount/PayableAmount في 388 ===== */
const stdBuyer = { name: 'م', vat: '399999999800003', address: seller.address };
const pre = [{ id: 'فاتورة-2026-00001', issueDate: '2026-01-10', issueTime: '09:00:00', net: 1200, vat: 180, rate: 15 }];
const sofa = (qty) => [{ name: 'كنبة', qty, price: 1000 }];

test('v56.326: بلا prepaid الناتج مطابق بايتًا ببايت لما قبل الإصدار (تجزئة مثبّتة من v56.323)', () => {
  assert.equal(buildInvoice(base()).hash, 'GqyvlJSHGgTunCs4bBD7ZL9EZKUXXtLd9vxG40qUCWQ=');
  assert.equal(buildInvoice(base({ kind: 'standard', doc: 'credit', refId: 'INV-9', reason: 'إرجاع', buyer: stdBuyer })).hash, 'FSib2NY43N0N+ui+IUQaxfinLkXdN5I5QVTvfkRv0yY=');
  assert.equal(buildInvoice(base({ prepaid: [] })).hash, buildInvoice(base()).hash);
});

test('v56.326: فاتورة الدفعة 386 مبسّطة وقياسية — بلا BillingReference ولا InstructionNote', () => {
  for (const kind of ['simplified', 'standard']) {
    const x = buildInvoice(base({ kind, doc: 'prepayment', lines: [{ name: 'دفعة مقدمة عن أمر البيع SO-2026-0001', qty: 1, price: 3000 }], ...(kind === 'standard' ? { buyer: stdBuyer } : {}) }));
    const pure = x.parts.pre + x.parts.rest;
    assert.match(pure, new RegExp('<cbc:InvoiceTypeCode name="' + (kind === 'standard' ? '0100000' : '0200000') + '">386</cbc:InvoiceTypeCode>'));
    assert.ok(!pure.includes('BillingReference') && !pure.includes('InstructionNote'));
    assert.match(pure, /<cbc:TaxInclusiveAmount currencyID="SAR">3450.00<\/cbc:TaxInclusiveAmount>.*<cbc:PrepaidAmount currencyID="SAR">0.00<\/cbc:PrepaidAmount><cbc:PayableAmount currencyID="SAR">3450.00</);
  }
});

test('v56.326: 388 بمقدم جزئي — التوريد كاملًا، PrepaidAmount = 1,380 (BR-KSA-80)، PayableAmount = 3,220 (BR-CO-16)، وسطر المقدم بمبالغ صفر ومرجع 386 وRoundingAmount صفر، وQR بالإجمالي الشامل', () => {
  const k = generateEgsKeys();
  const s = signInvoice(base({ kind: 'standard', buyer: stdBuyer, lines: sofa(4), prepaid: pre }), CERT, k.privateKeyPem);
  const x = s.xml;
  assert.match(x, /<cbc:LineExtensionAmount currencyID="SAR">4000.00<\/cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="SAR">4000.00<\/cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="SAR">4600.00<\/cbc:TaxInclusiveAmount><cbc:AllowanceTotalAmount currencyID="SAR">0.00<\/cbc:AllowanceTotalAmount><cbc:PrepaidAmount currencyID="SAR">1380.00<\/cbc:PrepaidAmount><cbc:PayableAmount currencyID="SAR">3220.00<\/cbc:PayableAmount>/);
  assert.match(x, /<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">600.00<\/cbc:TaxAmount><\/cac:TaxTotal>/, 'TaxTotal = ضريبة التوريد كاملة');
  const lines = x.slice(x.indexOf('<cac:InvoiceLine>')).split('<cac:InvoiceLine>').filter(Boolean);
  assert.equal(lines.length, 2);
  const pl = lines[1];
  assert.match(pl, /^<cbc:ID>2<\/cbc:ID><cbc:InvoicedQuantity unitCode="PCE">0.000000<\/cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="SAR">0.00<\/cbc:LineExtensionAmount><cac:DocumentReference><cbc:ID>فاتورة-2026-00001<\/cbc:ID><cbc:IssueDate>2026-01-10<\/cbc:IssueDate><cbc:IssueTime>09:00:00<\/cbc:IssueTime><cbc:DocumentTypeCode>386<\/cbc:DocumentTypeCode><\/cac:DocumentReference><cac:TaxTotal><cbc:TaxAmount currencyID="SAR">0.00<\/cbc:TaxAmount><cbc:RoundingAmount currencyID="SAR">0.00<\/cbc:RoundingAmount><cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">1200.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">180.00<\/cbc:TaxAmount>/);
  assert.match(pl, /<cbc:Percent>15.00<\/cbc:Percent>/); assert.match(pl, /<cbc:PriceAmount currencyID="SAR">0.00<\/cbc:PriceAmount>/);
  const q = qrTags(s.qr); assert.equal(q[4].toString(), '4600.00', 'الوسم 4 = الإجمالي الشامل للتوريد'); assert.equal(q[5].toString(), '600.00', 'الوسم 5 = ضريبة التوريد كاملة');
  assert.deepEqual([s.totals.prepaid, s.totals.payable], [1380, 3220]);
});

test('v56.326: 388 بمقدم 100% ⇒ PayableAmount صفر؛ وضريبة سطر مقدم ≠ round(الصافي × النسبة) تُرفض قبل التوقيع (BR-KSA-79)', () => {
  const x = buildInvoice(base({ kind: 'standard', buyer: stdBuyer, lines: sofa(2), prepaid: [{ ...pre[0], net: 2000, vat: 300 }] }));
  assert.match(x.parts.rest, /<cbc:PrepaidAmount currencyID="SAR">2300.00<\/cbc:PrepaidAmount><cbc:PayableAmount currencyID="SAR">0.00<\/cbc:PayableAmount>/);
  assert.throws(() => buildInvoice(base({ lines: sofa(2), prepaid: [{ ...pre[0], net: 1200, vat: 181 }] })), /BR-KSA-79/);
});
