/**
 * v56.345 — قراءة رمز QR الضريبي على الجهاز + صفحات المستند للقراءة الذكية (docs/finance/07-AI-INVOICE-READ.md §16).
 * الرموز مبنية هنا من حقول وهمية بصيغة TLV (وسم، طول، قيمة) ثم Base64، كما تكتبها أنظمة الفوترة السعودية.
 * صافي 1,000 + ضريبة 150 ⇒ إجمالي 1,150. الأرقام الضريبية وهمية بصيغة صحيحة (3…3).
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { aiInvInput, AI_INV_MAX_PAGES as SRV_PAGES } from '../server-aiinv.js';

let E;
before(async () => { E = await buildEngine(); });

const tlv = (pairs) => Buffer.concat(pairs.map(([t, v]) => { const b = Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8'); return Buffer.concat([Buffer.from([t, b.length]), b]); })).toString('base64');
const VAT_A = '300000000000003';
const SUPS = [{ id: 's1', name: 'مؤسسة الأغذية الطازجة للتجارة', vatNo: VAT_A }, { id: 's2', name: 'مخبز النخبة' }];
const ctx = (x = {}) => ({ suppliers: SUPS, invoices: [], taxRate: 15, today: '2026-03-15', lockedThrough: '', ...x });
const QR = (x = {}) => tlv([[1, x.name ?? 'مؤسسة الأغذية الطازجة'], [2, x.vat ?? VAT_A], [3, x.ts ?? '2026-03-10T10:15:00'], [4, x.total ?? '1150.00'], [5, x.tax ?? '150.00'], ...(x.extra || [])]);

test('zatcaQrParse: حقول المرحلة الأولى ⇒ شكل المقترح نفسه', () => {
  const r = E.zatcaQrParse(QR());
  assert.equal(r.supplierName, 'مؤسسة الأغذية الطازجة');
  assert.equal(r.supplierVatNo, VAT_A);
  assert.equal(r.date, '2026-03-10');
  assert.equal(r.total, 1150); assert.equal(r.vat, 150); assert.equal(r.subtotal, 1000);
  assert.equal(r.currency, 'SAR'); assert.equal(r.invoiceNo, null); assert.deepEqual(r.lines, []); assert.equal(r.phase2, false);
});

test('zatcaQrParse: حقول المرحلة الثانية (6–9) تُتجاوز وتُعلَّم', () => {
  const r = E.zatcaQrParse(QR({ extra: [[6, 'hash'], [7, Buffer.alloc(70, 7)], [8, Buffer.alloc(88, 8)], [9, Buffer.alloc(71, 9)]] }));
  assert.equal(r.total, 1150); assert.equal(r.phase2, true);
});

test('zatcaQrParse: الوقت بمنطقة زمنية يُحوَّل لتوقيت السعودية (+3)', () => {
  assert.equal(E.zatcaQrParse(QR({ ts: '2026-03-10T22:30:00Z' })).date, '2026-03-11');   // 01:30 بتوقيت السعودية
  assert.equal(E.zatcaQrParse(QR({ ts: '2026-03-10T22:30:00+03:00' })).date, '2026-03-10');
  assert.equal(E.zatcaQrParse(QR({ ts: '2026-03-10 09:00:00' })).date, '2026-03-10');
  assert.equal(E.zatcaQrParse(QR({ ts: 'غير مفهوم' })).date, null);
});

test('zatcaQrParse: الأرقام العربية-الهندية تُطبَّع', () => {
  const r = E.zatcaQrParse(QR({ vat: '٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣', total: '١١٥٠٫٠٠', tax: '١٥٠' }));
  assert.equal(r.supplierVatNo, VAT_A); assert.equal(r.total, 1150); assert.equal(r.vat, 150);
});

test('zatcaQrParse: رمز ليس فاتورة ضريبية ⇒ null (لا اقتراح)', () => {
  for (const t of [null, '', 'https://example.com/x', 'abc', tlv([[1, 'اسم'], [2, VAT_A]]), tlv([[1, 'a'], [2, VAT_A], [3, 't'], [4, 'x'], [5, '1']]),
    Buffer.from([1, 50, 65]).toString('base64'), 'A'.repeat(5000)]) assert.equal(E.zatcaQrParse(t), null, String(t).slice(0, 30));
});

test('zatcaQrParse: المحارف الخفية والاتجاه تُحذف من الاسم', () => {
  assert.equal(E.zatcaQrParse(QR({ name: '\u202Eشركة\u200B س' })).supplierName, 'شركة س');
});

test('QR ⇒ aiInvCheck: مطابقة المورد بالرقم الضريبي وفحص النسبة', () => {
  const P = E.aiInvCheck(E.zatcaQrParse(QR()), ctx());
  assert.equal(P.supplierId, 's1');
  assert.deepEqual(P.warnings.map(w => w.code), []);
  const P2 = E.aiInvCheck(E.zatcaQrParse(QR({ tax: '100.00' })), ctx());   // صافي 1050 ⇒ 15% = 157.5 ≠ 100
  assert.ok(P2.warnings.some(w => w.code === 'vat_rate'));
});

test('مفتاح qrRead معطّل افتراضيًا', () => {
  assert.equal(E.qrReadOn({}), false); assert.equal(E.qrReadOn({ purchaseCfg: {} }), false);
  assert.equal(E.qrReadOn({ purchaseCfg: { qrRead: true } }), true);
});

const png = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(40, 1)]).toString('base64');
const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(40, 2)]).toString('base64');

test('الخادم: صفحات إضافية حتى 3 معًا، وكل صفحة تُفحص بصمتها', () => {
  const one = aiInvInput({ image: png }); assert.ok(one.v); assert.equal(one.v.pages, undefined);   // الطلب القديم كما هو
  const r = aiInvInput({ image: png, more: [jpg, png] }); assert.ok(r.v); assert.equal(r.v.pages.length, 3); assert.equal(r.v.pages[1].mediaType, 'image/jpeg');
  assert.equal(aiInvInput({ image: png, more: [jpg, png, png] }).status, 400);   // 4 صفحات
  assert.equal(aiInvInput({ image: png, more: [] }).status, 400);
  assert.equal(aiInvInput({ image: png, more: 'x' }).status, 400);
  assert.equal(aiInvInput({ image: png, more: [png.replace('image/png', 'image/jpeg')] }).status, 400);   // بصمة لا تطابق
  assert.equal(aiInvInput({ image: png, more: ['data:application/pdf;base64,JVBERi0xLjQK'] }).status, 400);   // PDF لا يُرسل خامًا
  const big = 'data:image/png;base64,' + 'A'.repeat(1.8 * 1024 * 1024);
  assert.equal(aiInvInput({ image: big, more: [big] }).status, 413);   // الحد على مجموع الصفحات
});

test('انجراف: حد الصفحات واحد في الخادم والمحرك والمتصفح', () => {
  assert.equal(SRV_PAGES, E.AI_INV_MAX_PAGES);
  const src = fs.readFileSync(new URL('../mods/inv/scan-read.js', import.meta.url), 'utf8');
  assert.match(src, new RegExp('SCAN_MAX_PAGES = ' + SRV_PAGES + ';'));
});

test('المتصفح: لا إرسال من وحدة المسح، والـPDF بلا تشغيل نصوص', () => {
  const src = fs.readFileSync(new URL('../mods/inv/scan-read.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  assert.match(src, /isEvalSupported: false/);
});
