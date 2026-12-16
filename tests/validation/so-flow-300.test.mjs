/**
 * v56.300 — تحقق محاسبي مستقل لأمر البيع والتسليم (قرار المالك «كل شيء عند التسليم»): المتوقع محسوب يدويًا قبل التشغيل (أرقام اصطناعية).
 * أمر 10 حبات × 100 صافيًا + 15%؛ رصيد 10@50 + 10@70 (المتوسط 60). تسليم 6 ⇒ مدين 5505 360 / دائن المستودع 360.
 * فاتورة 4 من الأمر ⇒ إيراد 400 وضريبة 60 ولا قيد تكلفة ثانٍ. شراء 10@120 ثم إرجاع حبة قبل الفوترة ⇒ مدين المستودع 60 / دائن 5505 60 (تكلفة التسليم لا المتوسط الجاري).
 * يحتاج esbuild (npm ci)؛ إن غاب يُتخطّى مع ذكر السبب.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLedger, computeBalances, checkInventory } from './ledger-validator.mjs';

let E = null, why = '';
try { const { buildEngine } = await import('../build-engine.mjs'); E = await buildEngine(); }
catch (e) { why = 'تعذّر بناء المحرك (غالبًا لم يُشغَّل npm ci): ' + String(e.message || e).split('\n')[0]; }

const normalizeFromEngine = (A, tenant = 'default') => ({ tenant, baseCurrency: 'SAR', accounts: (A.accounts || []).map(a => ({ code: a.code, kind: a.kind })),
  entries: (A.entries || []).map((e, i) => ({ id: 'E' + i, date: e.date, tenant, status: 'posted', lines: (e.lines || []).map(l => ({ acc: l.code, dr: l.debit || 0, cr: l.credit || 0 })) })) });

const org = (perp) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'rug', name: 'سجادة', unit: 'حبة', type: 'stock' }], siItems: { on: true }, soFlow: { on: true }, docPlus: { on: true },
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'فرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }],
  ...(perp ? { purchaseCfg: { perpetualFrom: '2026-03' } } : {}) });
const me = { name: 'م', id: 'u1' }, TD = '2026-03-31';

function scenario(O) {
  const open = [
    { id: 'o1', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 50, date: '2026-03-01', at: '2026-03-01T08:00:00Z' },
    { id: 'o2', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 70, date: '2026-03-01', at: '2026-03-01T09:00:00Z' }];
  const q = E.sqApprove({ id: 'q1', no: 'QT-2026-0001', date: '2026-03-02', status: 'sent', buyer: { name: 'عميل' }, lines: [{ desc: 'سجادة', qty: 10, price: 100, vatRate: 15, net: 1000, vat: 150, itemId: 'rug' }], net: 1000, vat: 150, total: 1150 },
    { date: '2026-03-03', method: 'signature' }, me, '2026-03-03T09:00:00Z');
  let d = { stockMoves: open, salesQuotes: [q], salesInvoices: [], whMoves: [], whTransfers: [] };
  const s = E.soCreate(O, d, 'q1', { date: '2026-03-04', branchId: 'b1', whId: 'wh-b1', id: 'so1', at: '2026-03-04T09:00:00Z', td: TD }, me); assert.ok(!s.err, s.err); d = s.next;
  const before = { ...d };
  const r = E.dnPlan(O, d, 'so1', { date: '2026-03-05', whId: 'wh-b1', qtys: { 0: 6 }, id: 'dn1', at: '2026-03-05T10:00:00Z', td: TD }, me); assert.ok(!r.err, r.err); d = r.next;
  const so = d.salesOrders[0];
  const lines = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'سجادة', qty: 4, price: 100, vatRate: 15, net: 400, vat: 60, itemId: 'rug' }], '2026-03-06');
  const inv = E.siStamp([], { id: 'si1', kind: 'invoice', type: 'simplified', soId: 'so1', entityId: 'primary', branchId: 'b1', date: '2026-03-06', time: '10:00', customerKey: '', buyer: { name: 'عميل' },
    lines, net: 400, vat: 60, total: 460, terms: 'cash', fund: '1101', inClosing: false, receipts: [], by: 'م', at: '2026-03-06T10:00:00Z' }, O);
  assert.equal(E.soInvoiceCheck(O, d, inv), '');
  assert.deepEqual(E.siStockMoves(O, [], inv), [], 'الفاتورة من الأمر بلا حركة');
  d = { ...d, salesInvoices: [inv], stockMoves: [...d.stockMoves, { id: 'o3', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 120, date: '2026-03-08', at: '2026-03-08T08:00:00Z' }] };
  const rt = E.dnPlan(O, d, 'so1', { date: '2026-03-10', from: 'dn1', qtys: { 0: 1 }, id: 'dr1', at: '2026-03-10T10:00:00Z', td: TD }, me); assert.ok(!rt.err, rt.err);
  return { before, ops: rt.next };
}

test('الجرد المستمر: التسليم يخفض المخزون ويقيّد التكلفة 6 × 60، والفاتورة بلا تكلفة ثانية، والإرجاع قبل الفوترة بتكلفة التسليم 60', { skip: E ? false : why }, () => {
  const O = org(true), { ops } = scenario(O);
  const lg = normalizeFromEngine(E.buildAccounting(O, ops));
  // يدويًا: المخزون 500 + 700 − 360 + 1200 + 60 = 2100؛ التكلفة 360 − 60 = 300؛ الإيراد 400؛ المخرجات 60؛ النقد 460
  const r = validateLedger(lg, { reported: { balances: { 160102: 2100, 5505: 300, 4102: -400, 2301: -60 } } });
  const blk = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blk, [], 'FINDINGS ' + JSON.stringify(blk));
  assert.equal(r.tb.balanced, true);
  const { bal } = computeBalances(lg);
  assert.equal(bal['1610'] || 0, 0, 'لا حساب وسيط (قرار المالك)');
  const moves = [{ qty: 10, unitCost: 50 }, { qty: 10, unitCost: 70 }, { qty: -6, kind: 'out' }, { qty: 10, unitCost: 120 }, { qty: 1, unitCost: 60 }];
  assert.deepEqual(checkInventory(moves, { qty: 25, value: (bal['160102'] || 0) / 100 }), []);
  assert.equal(E.stockByWh(O, ops).byWh['wh-b1'].rug, 25);
});

test('الطريقة الدورية: التسليم والإرجاع حركة كمية فقط بلا قيد تكلفة', { skip: E ? false : why }, () => {
  const O = org(false), { ops } = scenario(O);
  const A = E.buildAccounting(O, ops);
  assert.equal(computeBalances(normalizeFromEngine(A)).bal['5505'] || 0, 0);
  assert.equal(A.entries.filter(e => String(e.id).startsWith('stk:')).length, 0);
  assert.equal(E.stockByWh(O, ops).byWh['wh-b1'].rug, 25);
});

test('لا أثر قبل التسليم: العرض والموافقة والأمر لا تغيّر الدفاتر ولا المخزون', { skip: E ? false : why }, () => {
  const O = org(true), { before } = scenario(O);
  const A = E.buildAccounting(O, before), B = E.buildAccounting(O, { ...before, salesQuotes: [], salesOrders: [] });
  assert.equal(JSON.stringify(A.entries), JSON.stringify(B.entries));
  assert.equal(E.stockByWh(O, before).byWh['wh-b1'].rug, 20);
});
