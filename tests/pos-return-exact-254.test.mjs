/**
 * v56.254 — قرار المالك 2026-12-14 «طبق المرتجع بشكل مضبوط»: مجموع المرتجعات الجزئية يساوي الفاتورة حرفيًا (الإجمالي والضريبة)،
 * وخصم نقاط الولاء لا يتجاوز ما اكتسبته الفاتورة حتى مع مرتجعين متزامنين.
 * المثال (من المدقق المحاسبي): فاتورة 30.00 ضريبتها 3.91، صنف واحد ×2 — مرتجعان 1 + 1 كانا يعكسان ضريبة 1.96 + 1.96 = 3.92.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const inv = { id: 'o1', no: 'ف1', branchId: 'b1', status: 'paid', total: 30, vat: 3.91, loyalty: { phone: '05', earned: 7 }, lines: [{ productId: 'a', name: 'أ', qty: 2, price: 15 }] };
const asRet = (id, C, ded) => ({ id, kind: 'return', refId: 'o1', status: 'paid', total: -C.total, vat: -C.vat, retLines: C.lines.map(l => ({ i: l.i, qty: l.qty })), ...(ded ? { loyalty: { ded } } : {}) });

test('آخر مرتجع جزئي يأخذ باقي الضريبة بالضبط: 1.96 + 1.95 = 3.91', () => {
  const C1 = E.posReturnCalc(inv, { 0: 1 }, { posOrders: [inv] });
  assert.deepEqual([C1.total, C1.vat], [15, 1.96], 'الأول كما كان');
  const ops = { posOrders: [inv, asRet('r1', C1)] };
  const C2 = E.posReturnCalc(inv, { 0: 1 }, ops);
  assert.deepEqual([C2.total, C2.vat, C2.net], [15, 1.95, 13.05]);
  assert.equal(Math.round((C1.vat + C2.vat) * 100), 391, 'مجموع الضريبة = ضريبة الفاتورة');
  assert.equal(Math.round((C1.net + C2.net) * 100), 2609, 'مجموع الصافي = صافي الفاتورة');
  assert.equal(C2.lines[0].amount, 15);
});
test('مرتجع كامل دفعة واحدة = الفاتورة بالضبط؛ وبلا ops يبقى الحساب القديم حرفيًا (الإلغاء)', () => {
  const C = E.posReturnCalc(inv, { 0: 2 }, { posOrders: [inv] });
  assert.deepEqual([C.total, C.vat], [30, 3.91]);
  const old = E.posReturnCalc(inv, { 0: 1 });
  assert.deepEqual([old.total, old.vat], [15, 1.96]);
});
test('مرتجع جزئي لا يُغلق الفاتورة لا يتغير؛ والمرتجع الملغى لا يُحتسب في الباقي', () => {
  const inv3 = { ...inv, total: 45, vat: 5.87, lines: [{ productId: 'a', name: 'أ', qty: 3, price: 15 }] };
  const C = E.posReturnCalc(inv3, { 0: 1 }, { posOrders: [inv3] });
  assert.deepEqual([C.total, C.vat], [15, E.posReturnCalc(inv3, { 0: 1 }).vat]);
  const C1 = E.posReturnCalc(inv, { 0: 1 }, { posOrders: [inv] });
  const v = { ...asRet('r1', C1), status: 'void' };
  const C2 = E.posReturnCalc(inv, { 0: 1 }, { posOrders: [inv, v] });
  assert.deepEqual([C2.total, C2.vat], [15, 1.96], 'المرتجع الملغى لا يجعل هذا آخر مرتجع');
});
test('خصم الولاء: الحساب على أحدث نسخة لا يتجاوز المكتسب (7)', () => {
  const C1 = E.posReturnCalc(inv, { 0: 1 }, { posOrders: [inv] }); const d1 = E.posReturnLoyDed({ posOrders: [inv] }, inv, C1.total);
  const ops = { posOrders: [inv, asRet('r1', C1, d1)] };
  const C2 = E.posReturnCalc(inv, { 0: 1 }, ops); const d2 = E.posReturnLoyDed(ops, inv, C2.total);
  assert.equal(d1 + d2, 7);
  const stale = E.posReturnLoyDed({ posOrders: [inv] }, inv, C2.total);
  assert.notEqual(stale, d2, 'النسخة القديمة تعطي خصمًا مختلفًا ⇒ لذلك يُرفض الحفظ ويُعاد فتح المرتجع');
});
test('الواجهة: المرتجع يُحسب على نسخة الشاشة ويُعاد مقارنته بأحدث نسخة داخل الحفظ', () => {
  const src = fs.readFileSync(new URL('../mods/pos/PosApp.jsx', import.meta.url), 'utf8');
  assert.match(src, /const C = posReturnCalc\(o, qs, opsR\); const loyDed = posReturnLoyDed\(opsR, o, C\.total\);/);
  assert.match(src, /const C2 = posReturnCalc\(cur, qs, D\); if \(C2\.total !== C\.total \|\| C2\.vat !== C\.vat \|\| posReturnLoyDed\(D, cur, C2\.total\) !== loyDed\)/);
});
test('فاتورة طويلة بخصم وبند مجاني: الإرجاع وحدةً وحدة يساوي الفاتورة بالهللة، ولا مبلغ سالب، ولا يتجاوز المدفوع في أي لحظة', () => {
  // 15 بندًا × 3 وحدات بسعر 3.33 وخصم فاتورة (المثال الذي فشل في الصيغة الأولى) + بند مجاني
  const lines = Array.from({ length: 15 }, (_, i) => ({ productId: 'p' + i, name: 'ص' + i, qty: 3, price: 3.33 })).concat([{ productId: 'f', name: 'مجاني', qty: 2, price: 0 }]);
  const o = { id: 'o1', no: 'ف9', status: 'paid', total: 139.36, vat: 18.18, lines }; const ops = { posOrders: [o] };
  let st = 0, sv = 0;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { if (i === 15 && k > 1) continue;
    const C = E.posReturnCalc(o, { [i]: 1 }, ops); assert.ok(C.lines.every(l => l.amount >= 0) && C.vat >= 0, 'لا سالب');
    st = Math.round((st + C.total) * 100) / 100; sv = Math.round((sv + C.vat) * 100) / 100; assert.ok(st <= 139.36 && sv <= 18.18, 'لا يتجاوز المدفوع');
    ops.posOrders.push(asRet('r' + ops.posOrders.length, C)); }
  assert.deepEqual([st, sv], [139.36, 18.18]);
});
test('الإلغاء الكامل (بلا ops) = الفاتورة بالهللة حتى مع بنود كثيرة', () => {
  const lines = Array.from({ length: 12 }, (_, i) => ({ productId: 'p' + i, name: 'ص', qty: 1 + (i % 4), price: 7.77, disc: i % 3 ? 0 : 0.5 }));
  const o = { id: 'o2', total: 160.01, vat: 20.87, lines };
  const C = E.posReturnCalc(o, Object.fromEntries(lines.map((l, i) => [i, l.qty])));
  assert.deepEqual([C.total, C.vat], [160.01, 20.87]);
});
