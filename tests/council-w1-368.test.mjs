// v56.368 — قرارات المجلس م1 (مطفأة افتراضيًا): POS-01 المرتجع يعود للمخزون، INV-01 حساب سند التوريد اليدوي بدل 3101
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { manInCfg, manInCreditAcc, isOpeningMove, posRetStockOn, posRetIsWaste } from '../council-w1.js';

let E;
before(async () => { E = await buildEngine(); });
const tb = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const near = (a, b, msg) => assert.ok(Math.abs((a || 0) - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);
const baseOrg = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'المعرض', isActive: true }], taxCfg: { enabled: true, rate: 15 }, ...x });

test('INV-01 — الإعداد: فارغ = مطفأ، والحساب خارج القائمة أو التاريخ الخاطئ لا يفعّله', () => {
  assert.equal(manInCfg({}).on, false);
  assert.equal(manInCfg({ purchaseCfg: { manIn: { acc: '5503' } } }).on, false, 'بلا تاريخ');
  assert.equal(manInCfg({ purchaseCfg: { manIn: { acc: '4101', from: '2026-03-01' } } }).on, false, 'حساب غير مسموح');
  assert.equal(manInCfg({ purchaseCfg: { manIn: { acc: '5503', from: '2026-03-01' } } }).on, true);
  assert.equal(isOpeningMove({ opening: true }), true); assert.equal(isOpeningMove({ note: 'رصيد افتتاحي — استيراد x' }), true); assert.equal(isOpeningMove({ note: 'توريد' }), false);
  const org = { purchaseCfg: { manIn: { acc: '5503', from: '2026-03-01' } } };
  assert.equal(manInCreditAcc(org, { kind: 'in' }, '2026-02-28'), '3101', 'قبل السريان');
  assert.equal(manInCreditAcc(org, { kind: 'in' }, '2026-03-01'), '5503');
  assert.equal(manInCreditAcc(org, { kind: 'in', opening: true }, '2026-03-10'), '3101', 'الافتتاحي يبقى');
});

const invOrg = (manIn) => baseOrg({ items: [{ id: 'i1', name: 'سجادة', unit: 'حبة', type: 'stock' }], purchaseCfg: { perpetualFrom: '2026-01', ...(manIn ? { manIn } : {}) } });
const invOps = { stockMoves: [
  { id: 'op', date: '2026-01-02', itemId: 'i1', kind: 'in', qty: 5, unitCost: 100, opening: true, note: 'رصيد افتتاحي' },
  { id: 'old', date: '2026-02-10', itemId: 'i1', kind: 'in', qty: 2, unitCost: 100 },
  { id: 'new', date: '2026-03-10', itemId: 'i1', kind: 'in', qty: 3, unitCost: 100 }] };

test('INV-01 — مطفأ: كل وارد يدوي على 3101 كما كان حرفيًا', () => {
  const A = E.buildAccounting(invOrg(null), invOps); const t = tb(A);
  assert.equal(A.balanced, true); near(t['3101'], -1000, '500 + 200 + 300'); assert.equal(t['5503'] || 0, 0);
});

test('INV-01 — مفعّل من 2026-03-01 على 5503: الجديد فقط يتغير، والافتتاحي وما قبل السريان على 3101', () => {
  const A = E.buildAccounting(invOrg({ acc: '5503', from: '2026-03-01' }), invOps); const t = tb(A);
  assert.equal(A.balanced, true); near(t['3101'], -700, 'الافتتاحي 500 + القديم 200'); near(t['5503'], -300, 'توريد مارس');
  const A2 = E.buildAccounting(invOrg({ acc: '2105', from: '2026-03-01' }), invOps); near(tb(A2)['2105'], -300, 'بديل 2105');
});

// سيناريو المجلس: بيع سجادة ثم إرجاعها
const posOrg = (retStock) => baseOrg({
  items: [{ id: 'i1', name: 'سجادة', unit: 'حبة', type: 'stock' }],
  products: [{ id: 'p1', name: 'سجادة 2×3', sellPrice: 1150, parts: [{ itemId: 'i1', qty: 1 }] }],
  posCfg: retStock ? { retStock: true } : {},
  purchaseCfg: { perpetualFrom: '2026-01', saleDeductFrom: '2026-03-01' },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'المعرض', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }] });
const sale = { id: 'o1', no: 'ف1-1', branchId: 'b1', date: '2026-03-05', status: 'paid', total: 1150, vat: 150, lines: [{ productId: 'p1', qty: 1, price: 1150 }], payments: [{ m: 'cash', amount: 1150 }] };
const ret = (cond) => ({ id: 'r1', kind: 'return', refId: 'o1', refNo: 'ف1-1', no: 'م1-1', branchId: 'b1', date: '2026-03-06', at: '2026-03-06T10:00:00Z', status: 'paid', total: -1150, vat: -150, lines: [], retLines: [{ i: 0, productId: 'p1', qty: 1, amount: 1150 }], payments: [{ m: 'cash', amount: -1150 }], reason: 'returned', by: 'مدير', ...(cond ? { cond } : {}) });
const base = { whMoves: [{ id: 'in1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 10, unitCost: 600, date: '2026-03-01', at: '2026-03-01T08:00:00Z' }], posOrders: [], stockMoves: [], whTransfers: [] };
const run = (org, r) => { const s1 = E.syncSaleMoves(org, base, { ...base, posOrders: [sale] }); return E.syncSaleMoves(org, s1, { ...s1, posOrders: [sale, r] }); };

test('POS-01 — المفتاح مطفأ افتراضيًا، والمرتجع القديم بلا حالة يبقى هدرًا', () => {
  assert.equal(posRetStockOn({}), false); assert.equal(posRetStockOn({ posCfg: { retStock: true } }), true);
  assert.equal(posRetIsWaste({}), true); assert.equal(posRetIsWaste({ cond: 'damaged' }), true); assert.equal(posRetIsWaste({ cond: 'stock' }), false);
  const s2 = run(posOrg(false), ret()); assert.equal(E.stockByWh(posOrg(false), s2).byWh['wh-b1'].i1, 9, 'السلوك القديم: 10 − 1');
  assert.equal(s2.whMoves.filter(m => m.kind === 'waste').length, 1);
});

test('POS-01 — «يعود للمخزون»: صافي الحركة صفر، والرصيد 10، ولا هدر، وتكلفة المبيعات صفر', () => {
  const org = posOrg(true); const s2 = run(org, ret('stock'));
  assert.equal(s2.whMoves.filter(m => m.kind === 'waste').length, 0, 'لا حركة هدر');
  assert.equal(E.stockByWh(org, s2).byWh['wh-b1'].i1, 10, 'السجادة رجعت للمعرض');
  const A = E.buildAccounting(org, s2); const t = tb(A); assert.equal(A.balanced, true);
  near(t['5505'], 0, 'تكلفة المبيعات 600 − 600'); assert.equal(t['5502'] || 0, 0, 'لا هدر'); near(t['160102'], 6000, 'المخزون كاملًا');
});

test('POS-01 — «تالف»: هدر كما كان، والرصيد 9', () => {
  const org = posOrg(true); const s2 = run(org, ret('damaged'));
  assert.equal(E.stockByWh(org, s2).byWh['wh-b1'].i1, 9);
  const t = tb(E.buildAccounting(org, s2)); near(t['5502'], 600, 'الهدر بتكلفة القطعة');
});
