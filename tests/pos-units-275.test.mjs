/**
 * v56.275 — نقطة البيع للمعارض، المرحلة 2 (قرار المالك 2026-12-15: «استخدم جميع الوحدات الموجودة متر او حبة او كرتون او غيره»).
 * معطّل افتراضيًا (org.posCfg.units). الكمية في السطر بالوحدة الأساسية دائمًا، فالمخزون والمرتجع والتقارير بلا تغيير. بيانات اصطناعية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { posUnitsOn, posUnitFrac, posLineUnits, posUnitQty, posBaseQty, posShownQty, posQtyTxt, posLineUnitFields, posUnitsErr, posDirUnits } from '../pos-units.js';

let E;
before(async () => { E = await buildEngine(); });

test('معطّل افتراضيًا', () => {
  assert.equal(posUnitsOn({}), false);
  assert.equal(posUnitsOn({ posCfg: { units: true } }), true);
});

test('وحدات الطول والمساحة الجديدة معروفة، والقائمة القديمة كما هي', () => {
  assert.equal(E.uomOf('متر').k, 'm'); assert.equal(E.uomOf('م').k, 'm'); assert.equal(E.uomOf('سم').k, 'cm'); assert.equal(E.uomOf('م2').k, 'm2');
  assert.equal(E.uomConv('متر', 'سنتيمتر'), 100);
  assert.equal(E.uomConv('متر', 'متر مربع'), null, 'الطول لا يتحول لمساحة');
  assert.equal(E.uomConv('كيلو', 'جرام'), 1000); assert.equal(E.uomOf('حبة').k, 'pc'); assert.equal(E.uomOf('كرتون').k, 'ctn');
  assert.deepEqual(E.UOM_LIST.slice(0, 16).map(u => u.k), ['kg', 'g', 't', 'l', 'ml', 'gal', 'pc', 'piece', 'bunch', 'ctn', 'box', 'bag', 'can', 'pack', 'tray', 'm']);
});

test('الكسور للوزن والحجم والطول والمساحة فقط', () => {
  for (const u of ['متر', 'كيلو', 'لتر', 'متر مربع']) assert.equal(posUnitFrac(u, E.uomOf), true, u);
  for (const u of ['حبة', 'كرتون', 'غير معروفة', '']) assert.equal(posUnitFrac(u, E.uomOf), false, u);
  assert.equal(posUnitQty('2.5', true), 2.5); assert.equal(posUnitQty('٢٫٥', true), 2.5); assert.equal(posUnitQty('1.23456', true), 1.235);
  assert.equal(posUnitQty('2.5', false), 2); assert.equal(posUnitQty('0', true), 0); assert.equal(posUnitQty('-3', false), 0); assert.equal(posUnitQty('abc', true), 0);
});

const carpet = { id: 'p1', name: 'سجاد رمادي', sellPrice: 45, sellUnit: 'متر', altUnits: [{ n: 'لفة', f: 30 }], parts: [{ itemId: 'roll', qty: 1 }] };
const cups = { id: 'p2', name: 'كوب', sellPrice: 5, sellUnit: 'حبة', altUnits: [{ n: 'كرتون', f: 12 }, { n: 'bad', f: 1 }, { n: '', f: 3 }], parts: [{ itemId: 'cup', qty: 1 }] };

test('وحدات المنتج: الأساسية أولًا ثم البدائل الصالحة', () => {
  assert.deepEqual(posLineUnits(carpet), [{ n: 'متر', f: 1 }, { n: 'لفة', f: 30 }]);
  assert.deepEqual(posLineUnits(cups), [{ n: 'حبة', f: 1 }, { n: 'كرتون', f: 12 }]);
  assert.deepEqual(posLineUnits({}), [{ n: '', f: 1 }]);
});

test('الكمية الأساسية والمعروضة ونص الإيصال', () => {
  assert.equal(posBaseQty(2, 12), 24); assert.equal(posShownQty(24, 12), 2); assert.equal(posBaseQty(2.5, 1), 2.5);
  assert.equal(posQtyTxt({ qty: 24, un: 'كرتون', uf: 12 }), '2 كرتون');
  assert.equal(posQtyTxt({ qty: 2.5, un: 'متر' }), '2.5 متر');
  assert.equal(posQtyTxt({ qty: 3 }), '3', 'بلا وحدة كما كان');
  assert.deepEqual(posLineUnitFields(undefined), {}); assert.deepEqual(posLineUnitFields({ n: '', f: 1 }), {});
  assert.deepEqual(posLineUnitFields({ n: 'متر', f: 1 }), { un: 'متر' }); assert.deepEqual(posLineUnitFields({ n: 'كرتون', f: 12 }), { un: 'كرتون', uf: 12 });
});

test('التسعير: 2.5 متر × 45 = 112.50، وكرتونان (24 حبة) × 5 = 120', () => {
  const P = E.posPriceCart([{ key: 'a', productId: 'p1', name: carpet.name, price: 45, qty: 2.5 }, { key: 'b', productId: 'p2', name: cups.name, price: 5, qty: 24 }], [carpet, cups], [], {});
  const tot = P.lines.reduce((a, l) => a + l.qty * l.price - (l.disc || 0), 0);
  assert.equal(Math.round(tot * 100), 23250);
});

test('المخزون: الكمية الأساسية × المكوّن — 2.5 متر تخصم 2.5 من اللفة، وكرتونان يخصمان 24 كوبًا (المحرك بلا تغيير)', () => {
  const org = { products: [carpet, cups], items: [{ id: 'roll', name: 'لفة سجاد', unit: 'متر', type: 'stock' }, { id: 'cup', name: 'كوب', unit: 'حبة', type: 'stock' }] };
  const ops = { posOrders: [{ id: 'o1', branchId: 'b1', date: '2026-12-15', status: 'paid', lines: [{ productId: 'p1', qty: 2.5, price: 45, un: 'متر' }, { productId: 'p2', qty: 24, price: 5, un: 'كرتون', uf: 12 }] }] };
  const use = E.saleDayUse(org, ops, 'b1', '2026-12-15');
  assert.equal(use.roll, 2.5); assert.equal(use.cup, 24);
});

test('الإيصال: «2 كرتون» و«2.5 متر»، والفاتورة بلا وحدة كما كانت', () => {
  const o = { id: 'o1', no: 'ف1', date: '2026-12-15', at: '2026-12-15T10:00:00', total: 232.5, vat: 30.33, lines: [{ name: 'سجاد رمادي', qty: 2.5, price: 45, un: 'متر' }, { name: 'كوب', qty: 24, price: 5, un: 'كرتون', uf: 12 }, { name: 'قديم', qty: 3, price: 1 }], pays: [] };
  const h = E.posReceiptHtml({ company: { name: 'منشأة تجريبية' } }, o, { name: 'فرع' });
  assert.match(h, />2\.5 متر</); assert.match(h, />2 كرتون</); assert.match(h, /<td class="n">3<\/td>/);
});

test('تحقق نموذج المنتج', () => {
  assert.equal(posUnitsErr('متر', [{ n: 'لفة', f: '30' }], E.uomOf), '');
  assert.equal(posUnitsErr('', [], E.uomOf), '');
  assert.match(posUnitsErr('شبر', [], E.uomOf), /ليست في قائمة الوحدات/);
  assert.match(posUnitsErr('', [{ n: 'كرتون', f: 12 }], E.uomOf), /اختر وحدة البيع الأساسية/);
  assert.match(posUnitsErr('حبة', [{ n: 'كرتون', f: 1 }], E.uomOf), /رقم موجب غير 1/);
  assert.match(posUnitsErr('حبة', [{ n: 'كرتون', f: 12 }, { n: 'كرتون', f: 6 }], E.uomOf), /مكررة/);
  assert.match(posUnitsErr('حبة', [{ n: 'حبة', f: 6 }], E.uomOf), /مكررة/);
  assert.match(posUnitsErr('حبة', [{ n: '', f: 6 }], E.uomOf), /اسم الوحدة/);
});

test('نسخة الفروع: بلا تفعيل لا حقول جديدة، ومع التفعيل الوحدات فقط', () => {
  assert.deepEqual(posDirUnits({}, carpet), {});
  assert.deepEqual(posDirUnits({ posCfg: { units: true } }, carpet), { sellUnit: 'متر', altUnits: [{ n: 'لفة', f: 30 }] });
  assert.deepEqual(posDirUnits({ posCfg: { units: true } }, { id: 'x' }), {});
  const d0 = E.dirOf({ products: [carpet] }).products[0];
  assert.equal('sellUnit' in d0, false); assert.equal('parts' in d0, false);
  const d1 = E.dirOf({ posCfg: { units: true }, products: [carpet] }).products[0];
  assert.equal(d1.sellUnit, 'متر'); assert.equal('parts' in d1, false);
});

test('الواجهة: بلا تفعيل تبقى السلة كما كانت، والمفاتيح محفوظة في الإعدادات', () => {
  const pos = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(pos, /const unitsOn = posUnitsOn\(org\);/);
  assert.match(pos, /const i = c\.findIndex\(l => l\.productId === p\.id && !l\.note\); if \(i >= 0\) return c\.map\(\(l, k\) => k === i \? \{ \.\.\.l, qty: l\.qty \+ 1 \} : l\);/);
  assert.match(pos, /\.\.\.\(unitsOn \? posLineUnitFields\(/);
  const st = fs.readFileSync(new URL('../mods/pos/PosSettings.jsx', import.meta.url), 'utf8');
  assert.match(st, /\.\.\.\(un \|\| c\.units != null \? \{ units: un \} : \{\}\)/);
  assert.match(st, /\.\.\.\(qi \|\| c\.qImg != null \? \{ qImg: qi \} : \{\}\)/);
  const qp = fs.readFileSync(new URL('../mods/pos/PosQuickProducts.jsx', import.meta.url), 'utf8');
  assert.match(qp, /const qImg = !!\(org\.posCfg \|\| \{\}\)\.qImg;/);
});

// v56.275 (مراجعة مستقلة): المرتجع الكسري، والعدّ بالوحدة المعروضة، ومعامل وحدة العدّ الصحيح
test('v56.275 review — fractional return remaining rounds to 3 decimals', async () => {
  const posReturnable = E.posReturnable;
  const o = { id: 'o1', lines: [{ qty: 2.5 }, { qty: 3 }] };
  const ops = { posOrders: [o, { kind: 'return', refId: 'o1', retLines: [{ i: 0, qty: 0.3 }, { i: 0, qty: 0.1 }] }] };
  assert.deepEqual(posReturnable(ops, o), [2.1, 3]);
});
test('v56.275 review — count base unit rejects fractional alt factor', () => {
  const U = { posUnitsErr };
  const uomOf = (n) => ({ 'حبة': { g: 'count' }, 'متر': { g: 'len' } })[n] || null;
  assert.match(U.posUnitsErr('حبة', [{ n: 'نصف', f: 0.5 }], uomOf), /عدد صحيح/);
  assert.equal(U.posUnitsErr('حبة', [{ n: 'كرتون', f: 12 }], uomOf), '');
  assert.equal(U.posUnitsErr('متر', [{ n: 'لفة', f: 2.5 }], uomOf), '');
});
test('v56.275 review — POS return accepts decimals only when units on; counts rounded; rounds carry units', () => {
  const src = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(src, /unitsOn \? Math\.round\(n \* 1000\) !== n \* 1000 : n !== Math\.floor\(n\)/);
  assert.match(src, /inputMode=\{unitsOn \? 'decimal' : 'numeric'\}/);
  assert.match(src, /const cartCount = unitsOn \? Math\.round/);
  assert.match(src, /\.\.\.\(unitsOn \? posLineUnitFields\(l\.u\) : \{\}\) \}\)\);\n    const at = nowISO\(\), no = tbl;/);
});
