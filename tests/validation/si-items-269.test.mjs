/**
 * v56.269 — تحقق محاسبي مستقل: فاتورة مبيعات مربوطة بصنف ⇒ المخزون ينقص، وتكلفة المبيعات = الكمية × المتوسط المرجّح،
 * والإشعار الدائن يعكس بالضبط بتكلفة البيع الأصلية. المتوقع محسوب يدويًا قبل التشغيل (أرقام اصطناعية).
 * يحتاج esbuild (npm ci)؛ إن غاب يُتخطّى مع ذكر السبب — والبوابة تعدّ التخطي «لم يُشغَّل».
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLedger, computeBalances, checkInventory } from './ledger-validator.mjs';

let E = null, why = '';
try { const { buildEngine } = await import('../build-engine.mjs'); E = await buildEngine(); }
catch (e) { why = 'تعذّر بناء المحرك (غالبًا لم يُشغَّل npm ci): ' + String(e.message || e).split('\n')[0]; }

/** كما في engine-adapter.test.mjs (منسوخ كي لا تُعاد اختباراته هنا) */
const normalizeFromEngine = (A, tenant = 'default') => ({ tenant, baseCurrency: 'SAR', accounts: (A.accounts || []).map(a => ({ code: a.code, kind: a.kind })),
  entries: (A.entries || []).map((e, i) => ({ id: 'E' + i, date: e.date, tenant, status: 'posted', lines: (e.lines || []).map(l => ({ acc: l.code, dr: l.debit || 0, cr: l.credit || 0 })) })) });

const org = (perp) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'rug', name: 'سجادة', unit: 'حبة', type: 'stock' }], siItems: { on: true },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'فرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }],
  ...(perp ? { purchaseCfg: { perpetualFrom: '2026-03' } } : {}) });

function scenario(O) {
  // رصيد افتتاحي داخل الفترة: 10 × 50 ثم 10 × 70 ⇒ المتوسط 60
  const open = [
    { id: 'o1', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 50, date: '2026-03-01', at: '2026-03-01T08:00:00Z' },
    { id: 'o2', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 70, date: '2026-03-02', at: '2026-03-02T08:00:00Z' }];
  const inv = E.siStamp([], { id: 'si1', kind: 'invoice', type: 'simplified', entityId: 'primary', branchId: 'b1', date: '2026-03-05', time: '10:00', customerKey: '', buyer: { name: '' }, whId: 'wh-b1',
    lines: [{ desc: 'سجادة', qty: 3, price: 100, vatRate: 15, net: 300, vat: 45, itemId: 'rug' }], net: 300, vat: 45, total: 345, terms: 'cash', fund: '1101', inClosing: false, receipts: [], by: 'م', at: '2026-03-05T10:00:00Z' }, O);
  const mv1 = E.siStockMoves(O, [], inv);
  // شراء لاحق بسعر أعلى (يرفع المتوسط الجاري) — المرتجع يجب ألا يتأثر به
  const buy = { id: 'o3', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 120, date: '2026-03-08', at: '2026-03-08T08:00:00Z' };
  const cn = E.siStamp([inv], { id: 'cn1', kind: 'credit', refId: 'si1', type: 'simplified', entityId: 'primary', branchId: 'b1', date: '2026-03-10', time: '10:00', customerKey: '', buyer: { name: '' },
    lines: [{ src: 0, desc: 'سجادة', qty: 1, price: 100, vatRate: 15, net: 100, vat: 15, itemId: 'rug' }], net: 100, vat: 15, total: 115, terms: 'cash', fund: '1101', inClosing: false, reason: 'مرتجع', receipts: [], by: 'م', at: '2026-03-10T10:00:00Z' }, O);
  const mv2 = E.siStockMoves(O, [inv], cn);
  return { salesInvoices: [inv, cn], stockMoves: [...open, ...mv1, buy, ...mv2], whMoves: [], whTransfers: [] };
}

test('الجرد المستمر: الفاتورة تخفض المخزون وتكلفة المبيعات = 3 × 60، والإشعار يعكس 1 × 60 (لا بالمتوسط الجاري)', { skip: E ? false : why }, () => {
  const O = org(true), ops = scenario(O);
  const lg = normalizeFromEngine(E.buildAccounting(O, ops));
  // المتوقع يدويًا: المخزون 500 + 700 − 180 + 1200 + 60 = 2280؛ تكلفة المبيعات 180 − 60 = 120؛ الإيراد 300 − 100 = 200؛ المخرجات 45 − 15 = 30
  const r = validateLedger(lg, { reported: { balances: { 160102: 2280, 5505: 120, 4102: -200, 2301: -30 } } });
  const blk = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blk, [], 'FINDINGS ' + JSON.stringify(blk));
  assert.equal(r.tb.balanced, true);
  const { bal } = computeBalances(lg);
  // إعادة تقييم مستقلة للمخزون: 10@50 + 10@70 − 3 (بالمتوسط) + 10@120 + 1@60 ⇒ 28 حبة بقيمة 2280
  const moves = [{ qty: 10, unitCost: 50 }, { qty: 10, unitCost: 70 }, { qty: -3, kind: 'out' }, { qty: 10, unitCost: 120 }, { qty: 1, unitCost: 60 }];
  assert.deepEqual(checkInventory(moves, { qty: 28, value: (bal['160102'] || 0) / 100 }), []);
});

test('الطريقة الدورية: لا قيد تكلفة من الحركة (لا ازدواج)، والكمية تنقص فقط', { skip: E ? false : why }, () => {
  const O = org(false), ops = scenario(O);
  const A = E.buildAccounting(O, ops);
  const { bal } = computeBalances(normalizeFromEngine(A));
  assert.equal(bal['5505'] || 0, 0, 'لا 5505 في الدوري');
  assert.equal(A.entries.filter(e => String(e.id).startsWith('stk:')).length, 0);
  assert.equal(E.stockByWh(O, ops).byWh['wh-b1'].rug, 28);
});

test('التوافق الرجعي: الفاتورة نفسها بلا ربط صنف لا تولّد أي حركة ولا تغيّر الدفاتر', { skip: E ? false : why }, () => {
  const O = org(true);
  const plain = { id: 'si9', kind: 'invoice', date: '2026-03-05', branchId: 'b1', lines: [{ desc: 'سجادة', qty: 3, price: 100, vatRate: 15, net: 300, vat: 45 }] };
  assert.deepEqual(E.siStockMoves(O, [], plain), []);
});

test('(بعد المراجعة) الإيراد وتكلفته على الفرع نفسه ولو صُرفت البضاعة من المستودع الرئيسي', { skip: E ? false : why }, () => {
  const O = org(true);
  const open = [{ id: 'o1', whId: 'wh-main', itemId: 'rug', kind: 'in', qty: 10, unitCost: 60, date: '2026-03-01', at: '2026-03-01T08:00:00Z' }];
  const inv = E.siStamp([], { id: 'si1', kind: 'invoice', type: 'simplified', entityId: 'primary', branchId: 'b1', date: '2026-03-05', time: '10:00', customerKey: '', buyer: { name: '' }, whId: 'wh-main',
    lines: [{ desc: 'سجادة', qty: 2, price: 100, vatRate: 15, net: 200, vat: 30, itemId: 'rug' }], net: 200, vat: 30, total: 230, terms: 'cash', fund: '1101', inClosing: false, receipts: [], by: 'م', at: '2026-03-05T10:00:00Z' }, O);
  const A = E.buildAccounting(O, { salesInvoices: [inv], stockMoves: [...open, ...E.siStockMoves(O, [], inv)], whMoves: [], whTransfers: [] });
  // المتوقع يدويًا لفرع b1: إيراد 200 (دائن 4102) وتكلفة 2 × 60 = 120 (مدين 5505)؛ ولا تكلفة مبيعات بلا فرع
  const byBr = (br, code, side) => A.entries.filter(e => (e.branchId || '') === br).flatMap(e => e.lines).filter(l => l.code === code).reduce((a, l) => a + (l[side] || 0), 0);
  assert.equal(Math.round(byBr('b1', '5505', 'debit') * 100) / 100, 120);
  assert.equal(Math.round(byBr('', '5505', 'debit') * 100) / 100, 0);
  assert.ok(byBr('b1', '4102', 'credit') > 0, 'الإيراد على b1');
});
