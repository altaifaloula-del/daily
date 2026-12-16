/**
 * v56.270 — نقطة البيع للمعارض، المرحلة 1 (قرار المالك 2026-12-15: بناء نقطة بيع مُكتسَب الخاصة): قراءة الباركود في شاشة البيع.
 * معطّل افتراضيًا (org.posCfg.barcode). بيانات اصطناعية بالكامل.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { posDirBcs, posBarcodeOn, posBcNorm, posBarcodesOf, posBarcodeFind, posBcLike, posBarcodeErr } from '../pos-barcode.js';

const items = [
  { id: 'i1', name: 'سجادة 2×3 رمادي', barcode: '6281000000011' },
  { id: 'i2', name: 'كنبة ثلاثية', barcode: '6281000000028' },
  { id: 'i3', name: 'صنف موقوف', barcode: '6281000000035', isActive: false },
  { id: 'i4', name: 'قماش', barcode: '6281000000042' },
];
const products = [
  { id: 'p1', name: 'سجادة رمادي 2×3', sellPrice: 450, parts: [{ itemId: 'i1', qty: 1 }] },          // قطعة واحدة ⇒ باركود الصنف
  { id: 'p2', name: 'كنبة ثلاثية', sellPrice: 2300, barcode: 'SOFA-3', parts: [{ itemId: 'i2', qty: 1 }] }, // باركودها الخاص + باركود الصنف
  { id: 'p3', name: 'طقم مكوّن', sellPrice: 900, parts: [{ itemId: 'i1', qty: 1 }, { itemId: 'i4', qty: 2 }] }, // أكثر من مكوّن ⇒ لا باركود مشتق
  { id: 'p4', name: 'قماش بالمتر', sellPrice: 30, parts: [{ itemId: 'i4', qty: 3 }] },              // كمية ≠ 1 ⇒ لا باركود مشتق
  { id: 'p5', name: 'من صنف موقوف', sellPrice: 10, parts: [{ itemId: 'i3', qty: 1 }] },
  { id: 'p6', name: 'مخفي', sellPrice: 10, barcode: 'HIDE1', posOff: true },
];

test('معطّل افتراضيًا', () => {
  assert.equal(posBarcodeOn({}), false);
  assert.equal(posBarcodeOn({ posCfg: {} }), false);
  assert.equal(posBarcodeOn({ posCfg: { barcode: true } }), true);
});

test('التوحيد: الأرقام العربية والمسافات والحروف الصغيرة', () => {
  assert.equal(posBcNorm('٦٢٨١ ٠٠٠ ٠٠٠ ٠١١'), '6281000000011');
  assert.equal(posBcNorm(' sofa-3 '), 'SOFA-3');
  assert.equal(posBcNorm(null), '');
});

test('منتج قطعة واحدة من صنف ⇒ يُقرأ بباركود الصنف', () => {
  const r = posBarcodeFind(products, items, '6281000000011');
  assert.equal(r.kind, 'hit'); assert.equal(r.product.id, 'p1');
});

test('باركود المنتج الخاص وباركود صنفه كلاهما يعمل', () => {
  assert.equal(posBarcodeFind(products, items, 'sofa-3').product.id, 'p2');
  assert.equal(posBarcodeFind(products, items, '6281000000028').product.id, 'p2');
});

test('لا باركود مشتق لمنتج من أكثر من مكوّن أو بكمية غير 1 أو من صنف موقوف', () => {
  assert.equal(posBarcodeFind(products, items, '6281000000042').kind, 'none');
  assert.equal(posBarcodeFind(products, items, '6281000000035').kind, 'none');
});

test('المنتج المخفي عن نقطة البيع لا يُضاف بالباركود', () => {
  assert.equal(posBarcodeFind(products, items, 'HIDE1').kind, 'none');
});

test('باركود لأكثر من منتج ⇒ لا إضافة تلقائية', () => {
  const dup = [...products, { id: 'p7', name: 'سجادة رمادي (عرض)', sellPrice: 400, barcode: '6281000000011' }];
  const r = posBarcodeFind(dup, items, '6281000000011');
  assert.equal(r.kind, 'many'); assert.deepEqual(r.products.map(p => p.id).sort(), ['p1', 'p7']);
});

test('فارغ ⇒ empty، وغير موجود ⇒ none', () => {
  assert.equal(posBarcodeFind(products, items, '  ').kind, 'empty');
  assert.equal(posBarcodeFind(products, items, '0000').kind, 'none');
});

test('نسخة أجهزة الفروع (بلا وصفات) تقرأ bcs', () => {
  const dirProd = [{ id: 'p1', name: 'سجادة رمادي 2×3', sellPrice: 450, bcs: ['6281000000011'] }];
  assert.equal(posBarcodeFind(dirProd, [], '٦٢٨١٠٠٠٠٠٠٠١١').product.id, 'p1');
});

test('نسخة الفروع: بلا تفعيل لا حقل جديد، ومع التفعيل bcs بلا مكوّنات', () => {
  assert.deepEqual(posDirBcs({ items, products }, products[0]), {});
  const org = { posCfg: { barcode: true }, items, products };
  assert.deepEqual(posDirBcs(org, products[0]), { bcs: ['6281000000011'] });
  assert.deepEqual(posDirBcs(org, products[1]), { bcs: ['SOFA-3', '6281000000028'] });
  assert.deepEqual(posDirBcs(org, products[2]), {});
});

test('يشبه الباركود: الاسم العربي لا يُعامل كباركود', () => {
  assert.equal(posBcLike('6281000000011'), true);
  assert.equal(posBcLike('SOFA-3'), true);
  assert.equal(posBcLike('سجادة'), false);
  assert.equal(posBcLike('12'), false);
  assert.equal(posBcLike('PEPSI'), false, 'اسم لاتيني بلا أرقام');
  assert.equal(posBcLike('كنبة ثلاثية'), false, 'اسم عربي بمسافة');
  assert.equal(posBcLike('٦٢٨١٠٠٠٠٠٠٠١١'), true);
});

test('تحقق الحفظ: لا تكرار بين المنتجات ولا رمز غير صالح، وتعديل المنتج نفسه مسموح', () => {
  assert.match(posBarcodeErr(products, items, 'pX', '6281000000011'), /مستخدم للمنتج «سجادة رمادي 2×3»/);
  assert.match(posBarcodeErr(products, items, 'pX', 'sofa-3'), /كنبة ثلاثية/);
  assert.equal(posBarcodeErr(products, items, 'p2', 'SOFA-3'), '');
  assert.equal(posBarcodeErr(products, items, 'pX', ''), '');
  assert.match(posBarcodeErr(products, items, 'pX', 'AB'), /من 4 إلى 40/);
});

test('المراجعة المستقلة: المسافات الداخلية مع normScan، والباركود المشتق من الصنف يُفحص عند الحفظ، والاسم ثم Enter ليس باركودًا', () => {
  const trimOnly = (v) => String(v || '').trim().toUpperCase();   // مثل normScan: يقص الأطراف فقط
  assert.equal(posBarcodeFind(products, items, '6281 0000 00011', trimOnly).product.id, 'p1');
  assert.equal(posBarcodeErr(products, items, 'pX', '9999 0001', trimOnly), '');
  assert.match(posBarcodeErr(products, items, 'pX', '', posBcNorm, [{ itemId: 'i1', qty: 1 }]), /سجادة رمادي 2×3/);
  assert.equal(posBarcodeErr(products, items, 'pX', '', posBcNorm, [{ itemId: 'i1', qty: 2 }]), '');
  const pos = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(pos, /e\.key !== 'Enter' \|\| !posBcLike\(q, normScan\)\) return;/);
});

test('posBarcodesOf لا يكرر الرمز', () => {
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  assert.deepEqual(posBarcodesOf({ barcode: '6281000000011', parts: [{ itemId: 'i1', qty: 1 }] }, byId), ['6281000000011']);
});

test('الواجهة: بلا تفعيل يبقى البحث بالاسم كما كان، والمفتاح محفوظ في إعدادات نقطة البيع، والنسخة للفروع تحمل bcs مع التفعيل فقط', () => {
  const pos = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(pos, /const bcOn = posBarcodeOn\(org\);/);
  assert.match(pos, /if \(!bcOn \|\| e\.key !== 'Enter'/);
  assert.match(pos, /placeholder=\{bcOn \? 'بحث أو مسح باركود…' : 'بحث عن صنف…'\}/);
  const st = fs.readFileSync(new URL('../mods/pos/PosSettings.jsx', import.meta.url), 'utf8');
  assert.match(st, /\.\.\.\(bc \|\| c\.barcode != null \? \{ barcode: bc \} : \{\}\)/);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /\.\.\.posDirBcs\(org, p\) \}\)\),/);
});
