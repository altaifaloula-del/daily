/**
 * v56.326 — تحقق محاسبي مستقل للدفعات المقدمة على أوامر البيع (قرارات المالك 2026-12-16). المتوقع محسوب يدويًا قبل التشغيل (أرقام اصطناعية).
 * القسم 7 من docs/design/SALES_ADVANCES_SPEC.md: أمر 10 × 1,000 + 15% = 11,500، تكلفة 600 للقطعة.
 *   يناير: دفعة 3,450 ⇒ مدين البنك 3,450 / دائن 2108 3,000 / دائن 2301 450.
 *   فبراير: تسليم 4 (تكلفة 2,400) وفاتورة 4,000 يُخصم منها 1,200 + 180 ⇒ مدين 1380 3,220 + مدين 2108 1,200 / دائن 4102 4,000 / دائن 2301 420.
 *   مارس: تسليم 6 (تكلفة 3,600) وفاتورة أخيرة 6,000 يُخصم منها 1,800 + 270 ⇒ مدين 1380 4,830 + مدين 2108 1,800 / دائن 4102 6,000 / دائن 2301 630.
 *   النتيجة: 2108 = 0، 2301 = 1,500، 4102 = 10,000، 1380 = 8,050، 5505 = 6,000. فحص الوعاء لكل شهر: (4102 + صافي حركة 2108) × 15% = المخرجات.
 * 7-أ: أمر 2,000 + 300 مدفوع مقدمًا كاملًا ⇒ النهائية مدين 2108 2,000 / دائن 4102 2,000، والإيراد 2,000 معترف به.
 * 7-ب: رد كلي ⇒ مدين 2108 3,000 / مدين 2301 450 / دائن البنك 3,450 فيصفر الحسابان ولا إيراد.
 * يحتاج esbuild (npm ci)؛ إن غاب يُتخطّى مع ذكر السبب.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLedger, computeBalances } from './ledger-validator.mjs';

let E = null, why = '';
try { const { buildEngine } = await import('../build-engine.mjs'); E = await buildEngine(); }
catch (e) { why = 'تعذّر بناء المحرك (غالبًا لم يُشغَّل npm ci): ' + String(e.message || e).split('\n')[0]; }

const normalizeFromEngine = (A, tenant = 'default') => ({ tenant, baseCurrency: 'SAR', accounts: (A.accounts || []).map(a => ({ code: a.code, kind: a.kind })),
  entries: (A.entries || []).map((e, i) => ({ id: 'E' + i, date: e.date, tenant, status: 'posted', lines: (e.lines || []).map(l => ({ acc: l.code, dr: l.debit || 0, cr: l.credit || 0 })) })) });

const org = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, partners: [{ id: 'c1', name: 'عميل' }],
  items: [{ id: 'sofa', name: 'كنبة', unit: 'حبة', type: 'stock' }], siItems: { on: true }, soFlow: { on: true }, docPlus: { on: true }, soAdv: { on: true }, purchaseCfg: { perpetualFrom: '2026-01' } });
const me = { name: 'م', id: 'u1' }, TD = '2026-12-31', CK = 'cust:c1';

function order(O, qty) {
  const q = E.sqApprove({ id: 'q1', no: 'QT-2026-0001', date: '2026-01-02', status: 'sent', customerKey: CK, buyer: { name: 'عميل' }, lines: [{ desc: 'كنبة', qty, price: 1000, vatRate: 15, net: qty * 1000, vat: qty * 150, itemId: 'sofa' }], net: qty * 1000, vat: qty * 150, total: qty * 1150 },
    { date: '2026-01-03', method: 'signature' }, me, '2026-01-03T09:00:00Z');
  const r = E.soCreate(O, { stockMoves: [{ id: 'o1', itemId: 'sofa', kind: 'in', qty: 10, unitCost: 600, date: '2026-01-01', at: '2026-01-01T08:00:00Z' }], salesQuotes: [q], salesInvoices: [] }, 'q1',
    { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: 'so1', at: '2026-01-05T09:00:00Z', td: TD }, me);
  assert.ok(!r.err, r.err); return r.next;
}
function bill(O, d, qty, date, id, ded) {
  const so = d.salesOrders[0];
  const lines = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty, price: 1000, vatRate: 15, net: qty * 1000, vat: qty * 150, itemId: 'sofa' }], date);
  const inv = E.soAdvApply({ id, kind: 'invoice', type: 'simplified', soId: 'so1', entityId: 'primary', branchId: 'b1', date, time: '10:00', customerKey: CK, buyer: { name: 'عميل' }, lines, net: qty * 1000, vat: qty * 150, total: qty * 1150,
    terms: 'credit', dueDate: date, inClosing: false, receipts: [], by: 'م', at: date + 'T10:00:00Z' }, E.soAdvAlloc(E.soAdvBal(d, 'so1'), ded));
  assert.equal(E.soInvoiceCheck(O, d, inv), '');
  return { ...d, salesInvoices: [...d.salesInvoices, E.siStamp(d.salesInvoices, inv, O)] };
}
const dn = (O, d, qty, date, id) => { const r = E.dnPlan(O, d, 'so1', { date, qtys: { 0: qty }, id, at: date + 'T08:00:00Z', td: TD }, me); assert.ok(!r.err, r.err); return r.next; };
const adv = (O, d, amount) => { const r = E.soAdvMake(O, d, 'so1', { amount, date: '2026-01-10', time: '09:00', fund: '1201', id: 'a1', at: '2026-01-10T09:00:00Z', td: TD }, me); assert.ok(!r.err, r.err); return r.next; };
const findings = (r) => r.findings.filter(f => f.check !== 'posting.account-missing');

test('القسم 7 كاملًا: الأرصدة بالأرقام اليدوية، والإقرار بالفرق شهريًا، وفحص الوعاء بلا فرق', { skip: E ? false : why }, () => {
  const O = org(); let d = adv(O, order(O, 10), 3450);
  d = dn(O, d, 4, '2026-02-05', 'dn1'); d = bill(O, d, 4, '2026-02-06', 'f1', 1200);
  d = dn(O, d, 6, '2026-03-05', 'dn2'); d = bill(O, d, 6, '2026-03-06', 'f2', 1800);
  const A = E.buildAccounting(O, d), lg = normalizeFromEngine(A);
  const r = validateLedger(lg, { reported: { balances: { 2108: 0, 2301: -1500, 4102: -10000, 1380: 8050, 5505: 6000, 1201: 3450 } } });
  assert.deepEqual(findings(r), [], 'FINDINGS ' + JSON.stringify(findings(r)));
  assert.equal(r.tb.balanced, true);
  const { bal } = computeBalances(lg);
  assert.equal(bal['2108'] || 0, 0);
  // الإقرار شهريًا (out / netSales) — محسوب يدويًا
  const exp = { '2026-01': [450, 3000], '2026-02': [420, 2800], '2026-03': [630, 4200] };
  for (const [m, [o, ns]] of Object.entries(exp)) {
    const es = A.entries.filter(e => e.vat && e.date.startsWith(m));
    assert.deepEqual([es.reduce((t, e) => t + e.vat.out, 0), es.reduce((t, e) => t + e.vat.netSales, 0)], [o, ns], m);
    // فحص الوعاء: (4102 + صافي حركة 2108) × 15% = المخرجات
    const mv = (c) => A.entries.filter(e => e.date.startsWith(m)).reduce((t, e) => t + e.lines.filter(l => l.code === c).reduce((a, l) => a + l.credit - l.debit, 0), 0);
    assert.equal(Math.round((mv('4102') + mv('2108')) * 15) / 100, o, 'الوعاء ' + m);
  }
});

test('7-أ: مقدم 100% ⇒ الإيراد 2,000 معترف به، 2108 = 0، ولا ضريبة جديدة ولا «مبيعات بلا ضريبة»', { skip: E ? false : why }, () => {
  const O = org(); let d = adv(O, order(O, 2), 2300); d = dn(O, d, 2, '2026-02-05', 'dn1'); d = bill(O, d, 2, '2026-02-06', 'f1', 2000);
  const A = E.buildAccounting(O, d), lg = normalizeFromEngine(A);
  const r = validateLedger(lg, { reported: { balances: { 2108: 0, 2301: -300, 4102: -2000, 1380: 0, 1201: 2300 } } });
  assert.deepEqual(findings(r), []);
  const fe = A.entries.find(e => e.id === 'si:f1');
  assert.equal(fe.vat.out, 0); assert.equal(fe.vat.netSales, 0);
  const untaxed = A.entries.filter(e => !e.vat && !e.advDed && e.lines.some(l => l.code === '4102' && l.credit > 0));
  assert.deepEqual(untaxed, [], 'لا «مبيعات بلا ضريبة»');
});

test('7-ب: إلغاء برد كلي ⇒ 2108 و2301 صفر ولا إيراد، والبنك صفر', { skip: E ? false : why }, () => {
  const O = org(); const d = adv(O, order(O, 10), 3450);
  const r = E.soEnd(O, d, 'so1', 'cancel', 'إلغاء', me, '2026-02-01T09:00:00Z', { mode: 'refund', date: '2026-02-01', fund: '1201', td: TD });
  assert.ok(!r.err, r.err);
  const lg = normalizeFromEngine(E.buildAccounting(O, r.next));
  const v = validateLedger(lg, { reported: { balances: { 2108: 0, 2301: 0, 4102: 0, 1201: 0 } } });
  assert.deepEqual(findings(v), []);
});

test('رد جزئي 1,000 صافٍ بعد خصم 1,200 ⇒ 2108 = 800، 2301 = 450 + 420 − 150 = 720', { skip: E ? false : why }, () => {
  const O = org(); let d = adv(O, order(O, 10), 3450); d = dn(O, d, 4, '2026-02-05', 'dn1'); d = bill(O, d, 4, '2026-02-06', 'f1', 1200);
  const r = E.soAdvRefund(O, d, { soId: 'so1', advId: 'a1', net: 1000, date: '2026-02-10', fund: '1201', reason: 'خفض', td: TD }, me); assert.ok(!r.err, r.err);
  const v = validateLedger(normalizeFromEngine(E.buildAccounting(O, r.next)), { reported: { balances: { 2108: -800, 2301: -720, 4102: -4000, 1201: 2300 } } });
  assert.deepEqual(findings(v), []);
});
