/**
 * محوّل المحرك: يشغّل buildAccounting الحقيقي (App.jsx) ثم يفحص ناتجه بمحرك التحقق المستقل
 * مقابل نتائج محسوبة يدويًا. يحتاج esbuild (من npm ci)؛ إن غاب يُتخطّى مع ذكر السبب صراحةً
 * — وبوابة الجودة تعدّ التخطي «لم يُشغَّل» لا «نجح».
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLedger, computeBalances, checkInventory } from './ledger-validator.mjs';

let E = null, why = '';
try { const { buildEngine } = await import('../build-engine.mjs'); E = await buildEngine(); }
catch (e) { why = 'تعذّر بناء المحرك (غالبًا لم يُشغَّل npm ci): ' + String(e.message || e).split('\n')[0]; }

/** يحوّل ناتج buildAccounting إلى صيغة المحرك المستقل */
export function normalizeFromEngine(A, tenant = 'default') {
  return {
    tenant, baseCurrency: 'SAR',
    accounts: (A.accounts || []).map(a => ({ code: a.code, kind: a.kind })),
    // معرّف تسلسلي: المحرك قد يكرر معرّفات القيود المجمّعة، وفحص تكرار المعرّف هنا للدفاتر المرحّلة فقط
    entries: (A.entries || []).map((e, i) => ({
      id: 'E' + i, date: e.date, tenant, status: 'posted',
      lines: (e.lines || []).map(l => ({ acc: l.code, dr: l.debit || 0, cr: l.credit || 0 })),
    })),
  };
}
const baseOrg = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, ...x });

test('المحرك الحقيقي: فاتورة مورد 1,150 شاملة ⇐ مصروف 1,000 + مدخلات 150 = ذمم 1,150 (تحقق مستقل)', { skip: E ? false : why }, () => {
  const A = E.buildAccounting(baseOrg({ suppliers: [{ id: 's1', name: 'م' }] }), { invoices: [{ id: 'i1', supplierId: 's1', supplierName: 'م', amount: 1150, taxable: true, date: '2026-03-05', paidAmount: 0 }] });
  const lg = normalizeFromEngine(A);
  const r = validateLedger(lg, { reported: { balances: { 5198: 1000, 1501: 150, 2101: -1150 } } });
  const blocking = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blocking, [], 'FINDINGS ' + JSON.stringify(blocking));
  assert.equal(r.tb.balanced, true);
});

test('المحرك الحقيقي: كل القيود المولّدة متوازنة بالهللات وبلا كسور زائدة', { skip: E ? false : why }, () => {
  const A = E.buildAccounting(baseOrg({ suppliers: [{ id: 's1', name: 'م' }] }), { invoices: [
    { id: 'i1', supplierId: 's1', supplierName: 'م', amount: 1150, taxable: true, date: '2026-03-05', paidAmount: 0 },
    { id: 'i2', supplierId: 's1', supplierName: 'م', amount: 33.33, taxable: true, date: '2026-03-06', paidAmount: 33.33 }] });
  const r = validateLedger(normalizeFromEngine(A));
  const bad = r.findings.filter(f => f.check.startsWith('balance') || f.check.startsWith('rounding') || f.check === 'tb.balanced');
  assert.deepEqual(bad, []);
  const { bal } = computeBalances(normalizeFromEngine(A));
  assert.equal(Object.values(bal).reduce((s, x) => s + x, 0), 0, 'Σالأرصدة = صفر');
});

test('المحرك الحقيقي: الجرد المستمر 60×10 ثم صرف 6 ثم مرتجع 24 — المتوسط المرجّح يُعاد حسابه باستقلال', { skip: E ? false : why }, () => {
  const org = baseOrg({ items: [{ id: 'i1', name: 'زيت', unit: 'لتر', type: 'stock' }], suppliers: [{ id: 's1', name: 'مورد' }], purchaseCfg: { perpetualFrom: '2026-01' },
    warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'فرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }] });
  const ops = {
    invoices: [
      { id: 'inv1', supplierId: 's1', supplierName: 'مورد', amount: 690, vatAmt: 90, taxable: true, date: '2026-03-02', paidAmount: 0, branchId: 'b1', whId: 'wh-b1', lines: [{ itemId: 'i1', qty: 60, unitCost: 10, net: 600, stock: true }] },
      { id: 'cn1', creditNote: true, supplierId: 's1', supplierName: 'مورد', amount: -276, vatAmt: -36, taxable: true, date: '2026-03-04', paidAmount: 0, branchId: 'b1', whId: 'wh-b1', appliesTo: 'inv1', lines: [{ itemId: 'i1', qty: -24, unitCost: 10, net: -240, stock: true }] }],
    whMoves: [
      { id: 'm1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: 60, unitCost: 10, invoiceId: 'inv1', date: '2026-03-02', at: '2026-03-02T08:00:00Z' },
      { id: 'm2', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'out', qty: -6, date: '2026-03-03', at: '2026-03-03T08:00:00Z' },
      { id: 'm3', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'purchase', qty: -24, unitCost: 10, invoiceId: 'cn1', date: '2026-03-04', at: '2026-03-04T08:00:00Z' }],
    stockMoves: [], whTransfers: [] };
  const lg = normalizeFromEngine(E.buildAccounting(org, ops));
  // المتوقع محسوب يدويًا: المخزون 30 × 10 = 300؛ المورد 690 − 276 = 414؛ المدخلات 90 − 36 = 54؛ المصروف 6 × 10 = 60
  const r = validateLedger(lg, { reported: { balances: { 160102: 300, 2101: -414, 1501: 54, 5501: 60 } } });
  const blk = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blk, [], 'FINDINGS ' + JSON.stringify(blk) + ' ACCOUNTS ' + JSON.stringify(lg.accounts.map(a => a.code + ':' + a.kind)));
  const { bal } = computeBalances(lg);
  // إعادة حساب مستقلة لتقييم المخزون من الحركات، ومقارنتها برصيد حساب المستودع الناتج من المحرك
  const moves = [{ qty: 60, unitCost: 10 }, { qty: -6, kind: 'out' }, { qty: -24, kind: 'out' }];
  assert.deepEqual(checkInventory(moves, { qty: 30, value: (bal['160102'] || 0) / 100 }), []);
});

// v56.73 — المرحلة 3 (§4): ربط حسابات الفروع الثابت (org.acctMap مطفأ افتراضيًا). تحقق مستقل: المطفأ لا يغيّر شيئًا،
// والتفعيل بعد البذر يعطي الدفتر نفسه بالهللة (أرصدة يعيد حسابها المحرك المستقل)، وإعادة الترتيب لا تنقل رصيد فرع.
test('المحرك الحقيقي: ربط حسابات الفروع — المطفأ مطابق حرفيًا، والمفعّل بعد البذر مطابق بالهللة ومتوازن، والترتيب لا ينقل رصيدًا', { skip: E ? false : why }, () => {
  const org = baseOrg({ branches: [{ id: 'b1', name: 'أ', isActive: true, bankName: 'بنك' }, { id: 'b2', name: 'ب', isActive: true }, { id: 'b3', name: 'ج', isActive: false, bankIban: 'SA00TEST' }],
    expenseCats: [{ id: 'c1', n: 'مشتريات' }] });
  const c = (id, b, d, v) => ({ id, branchId: b, date: d, status: 'approved', totalRevenue: v, cashSales: v * .6, cardSales: v * .4, expenses: [{ amount: 11.5, paymentMethod: 'cash', categoryId: 'c1', isTaxable: true }], totalExpenses: 11.5, actualCashCount: v * .6 - 11.5, variance: 0, transferredToMainTreasury: 50 });
  const ops = { closings: [c('k1', 'b1', '2026-04-01', 100), c('k2', 'b2', '2026-04-02', 333.33), c('k3', 'b3', '2026-04-03', 250)], transfers: [{ id: 't1', closingId: 'k1', date: '2026-04-02', branchId: 'b1', amount: 50, status: 'pending' }] };
  const A0 = E.buildAccounting(org, ops);
  for (const o of [{ ...org, acctMap: { on: false } }, { ...org, acctMap: { on: false }, branchAccounts: { b1: { cash: '1150', bank: '1250', clr: '1950' } } }])
    assert.deepEqual(E.buildAccounting(o, ops), A0, 'مطفأ ⇒ السلوك القائم حرفيًا');
  const on = { ...org, branchAccounts: E.seedBranchAccounts(org), acctMap: { on: true } };
  const L0 = normalizeFromEngine(A0), L1 = normalizeFromEngine(E.buildAccounting(on, ops));
  assert.deepEqual(computeBalances(L1).bal, computeBalances(L0).bal, 'الأرصدة متطابقة بالهللة (حساب مستقل)');
  assert.equal(validateLedger(L1).tb.balanced, true);
  const rev = { ...on, branches: [...on.branches].reverse() };
  const byName = (A) => Object.fromEntries(A.accounts.map(a => [a.name, Math.round(((a.debit || 0) - (a.credit || 0)) * 100)]));
  assert.deepEqual(byName(E.buildAccounting(rev, ops)), byName(E.buildAccounting(on, ops)), 'رصيد كل فرع بالاسم لا يتغير بالترتيب');
  assert.deepEqual(computeBalances(normalizeFromEngine(E.buildAccounting(rev, ops))).bal, computeBalances(L0).bal, 'ورموزه ثابتة');
});

/* v56.78 (قرار المجلس المحاسبي بتفويض المالك): استرداد فرق توريد إغلاق = تحويل نقد داخلي — مدين صندوق فرع الإغلاق / دائن الخزينة، لا مصروف أبدًا.
   السيناريو: إغلاق نقده 1,150، توريد مستلم 1,000، أُعيد تقديمه بتوريد 800 (فرق 200)، واسترداد 200 مرحّل ⇒ 1101 = 800، صندوق الفرع = 350، 5901 = 0 */
test('المحرك الحقيقي: استرداد فرق توريد إغلاق ⇐ 1101 = 800 وصندوق الفرع 350 ولا مصروف 5901 (تحقق مستقل)', { skip: E ? false : why }, () => {
  const org = baseOrg({ taxCfg: { enabled: false, rate: 15 }, dsRoute: { ranges: [{ from: '2026-01-01', at: 'x' }], map: { 'استرداد فرق توريد إغلاق': '5301' } } });
  const cl = { id: 'c1', branchId: 'b1', branchName: 'فرع', date: '2026-03-05', status: 'approved', totalRevenue: 1150, cashSales: 1150, cardSales: 0, deliverySales: [], expenses: [], actualCashCount: 1150, expectedCashInSafe: 1150, variance: 0, transferredToMainTreasury: 800 };
  const ops = { closings: [cl], transfers: [{ id: 't1', closingId: 'c1', date: '2026-03-05', branchId: 'b1', branchName: 'فرع', amount: 1000, status: 'received', receivedAt: '2026-03-05T20:00:00Z' }],
    disbursements: [{ id: 'd1', date: '2026-03-06', category: 'استرداد فرق توريد إغلاق', amount: 200, beneficiary: 'فرع', method: 'cash', closingRef: 'c1', acc: '5301', status: 'posted', postDate: '2026-03-06' }] };
  const A = E.buildAccounting(org, ops), lg = normalizeFromEngine(A);
  const r = validateLedger(lg, { reported: { balances: { 1101: 800, 1111: 350, 4101: -1150 } } });
  const blocking = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blocking, [], 'FINDINGS ' + JSON.stringify(blocking));
  const b = computeBalances(lg).bal; assert.deepEqual([b['1101'], b['1111']], [80000, 35000], 'بالهللات');
  assert.ok(!b['5901'] && !b['5301'], 'لا مصروف — ولو خُرّط البند لحساب مصروف في ضوابط الصرف');
  assert.equal(r.tb.balanced, true);
});

/* v56.79 (قرار المالك O1 «ثابتة بعد الإنشاء»): الإلغاء يُبقي العنصر في الملف بالحالة void ويستبعده المحرك كأنه لم يُسجَّل.
   السيناريو: سلفتان بنكيتان 500 و333.33 أُلغيت الثانية، استحقاق رواتب 4,000 واستحقاق ملغى 1,234.56، تسوية تطبيق 900+100 ملغاة
   ⇒ 1401 = 500 · 1201 = −500 · 5201 = 4,000 · 2201 = −4,000 · لا قيد للتسوية ولا للملغى (بالهللة، تحقق مستقل). */
test('المحرك الحقيقي: الملغى (O1) لا يدخل الدفاتر — 1401 = 500، 5201 = 4,000، ولا تسوية تطبيق (تحقق مستقل بالهللة)', { skip: E ? false : why }, () => {
  const org = baseOrg({ taxCfg: { enabled: false, rate: 15 }, employees: [{ id: 'e1', name: 'م', branchId: 'b1', baseSalary: 4000, isActive: true }], deliveryApps: [{ id: 'ap1', n: 'تطبيق' }] });
  const V = { status: 'void', voidBy: 'مالية', voidAt: '2026-03-20T08:00:00Z', voidReason: 'إدخال مكرر بالخطأ' };
  const ops = {
    advances: [{ id: 'a1', employeeId: 'e1', type: 'advance', amount: 500, date: '2026-03-05', month: '2026-03', paymentMethod: 'bank' },
      { id: 'a2', employeeId: 'e1', type: 'advance', amount: 333.33, date: '2026-03-06', month: '2026-03', paymentMethod: 'bank', ...V }],
    ledgerEntries: [{ id: 'l1', partnerKey: 'emp:e1', kind: 'salary_accrual', month: '2026-03', date: '2026-03-28', credit: 4000, debit: 0 },
      { id: 'l2', partnerKey: 'emp:e1', kind: 'salary_accrual', month: '2026-03', date: '2026-03-28', credit: 1234.56, debit: 0, ...V }],
    appSettlements: [{ id: 's1', appId: 'ap1', date: '2026-03-07', deposit: 900, deductions: 100, ...V }] };
  const A = E.buildAccounting(org, ops), lg = normalizeFromEngine(A);
  const r = validateLedger(lg, { reported: { balances: { 1401: 500, 1201: -500, 5201: 4000, 2201: -4000 } } });
  const blocking = r.findings.filter(f => f.check !== 'posting.account-missing');
  assert.deepEqual(blocking, [], 'FINDINGS ' + JSON.stringify(blocking));
  const b = computeBalances(lg).bal; assert.deepEqual([b['1401'], b['1201'], b['5201'], b['2201']], [50000, -50000, 400000, -400000], 'بالهللات');
  assert.ok(!b['5302'], 'التسوية الملغاة بلا قيد');
  // الملغى = كأنه لم يُسجَّل حرفيًا (الأرصدة نفسها بالهللة)
  const live = { advances: [ops.advances[0]], ledgerEntries: [ops.ledgerEntries[0]], appSettlements: [] };
  assert.deepEqual(computeBalances(normalizeFromEngine(E.buildAccounting(org, live))).bal, b);
  assert.equal(r.tb.balanced, true);
});

/* v56.79 (O1): القيد العكسي لحركة الشريك اليدوية في شهر مقفل — حركة معاكسة بتاريخ مفتوح ⇒ صافي كشف الحساب صفر بالهللة */
test('المحرك الحقيقي: القيد العكسي لحركة شريك يدوية ⇒ صافي كشف الحساب صفر بالهللة', { skip: E ? false : why }, () => {
  const org = baseOrg({ employees: [{ id: 'e1', name: 'م', branchId: 'b1', baseSalary: 0, isActive: true }] });
  const e = { id: 'm1', partnerKey: 'emp:e1', date: '2026-02-10', desc: 'حركة يدوية', src: 'manual', debit: 0, credit: 777.77 };
  const rv = E.fiReversal(e, '2026-04-02', 'مالية', 'تصحيح خطأ', '2026-04-02T08:00:00Z');
  assert.deepEqual([rv.debit, rv.credit, rv.revOf, rv.src, rv.partnerKey], [777.77, 0, 'm1', 'manual', 'emp:e1']);
  const P = E.buildPartners(org, { ledgerEntries: [rv, e] }).find(p => p.key === 'emp:e1');
  const net = P.txns.reduce((a, t) => a + Math.round((t.credit || 0) * 100) - Math.round((t.debit || 0) * 100), 0);
  assert.equal(P.txns.length, 2); assert.equal(net, 0, 'الصافي بالهللة');
});

/* v56.79 (قرار المالك 3): «إلغاء رواتب الشهر» كاملًا ثم إعادة الترحيل ⇒ الدفاتر = الأصل بالهللة؛ وتسوية بنكية بعد تاريخ الصرف تمنع الإلغاء.
   السيناريو: استحقاق 4,000 + 3,333.33، صرف صافٍ 4,000 + 3,283.33 من 1201 (خصم 50) ⇒ 5201 = 7,283.33، 1201 = −7,283.33، 2201 = 0 */
test('المحرك الحقيقي: إلغاء رواتب الشهر ثم إعادة ترحيلها = الأصل بالهللة، والتسوية البنكية تمنع الإلغاء (تحقق مستقل)', { skip: E ? false : why }, () => {
  const org = baseOrg({ taxCfg: { enabled: false, rate: 15 }, finImmut: { on: true } });
  const L = (id, emp, kind, amt, x = {}) => ({ id, partnerKey: 'emp:' + emp, kind, month: '2026-03', date: kind === 'salary_accrual' ? '2026-03-28' : '2026-04-01', ...(kind === 'salary_accrual' ? { credit: amt, debit: 0 } : { debit: amt, credit: 0, fund: '1201' }), ...x });
  const ops = { advances: [{ id: 'd1', employeeId: 'e2', type: 'discount', amount: 50, month: '2026-03', date: '2026-03-20' }],
    ledgerEntries: [L('a1', 'e1', 'salary_accrual', 4000), L('a2', 'e2', 'salary_accrual', 3333.33), L('p1', 'e1', 'salary_payout', 4000), L('p2', 'e2', 'salary_payout', 3283.33)] };
  const A0 = E.buildAccounting(org, ops), b0 = computeBalances(normalizeFromEngine(A0)).bal;
  const r0 = validateLedger(normalizeFromEngine(A0), { reported: { balances: { 5201: 7283.33, 1201: -7283.33 } } });
  assert.deepEqual(r0.findings.filter(f => f.check !== 'posting.account-missing'), []);
  assert.equal(E.fiPayMonthBlock(org, ops, '2026-03', 'finance_department'), '');
  const V = E.fiPayMonthVoid(ops, '2026-03', 'مالية', 'خطأ في المسير', '2026-04-03T08:00:00Z');
  assert.deepEqual(E.fiBlock(org, 'finance_department', ops, V), []);
  const bV = computeBalances(normalizeFromEngine(E.buildAccounting(org, V))).bal;
  assert.ok(!bV['5201'] && !bV['1201'] && !bV['2201'], 'بعد الإلغاء: لا رواتب في الدفاتر');
  const RE = { ...V, ledgerEntries: [L('a1b', 'e1', 'salary_accrual', 4000), L('a2b', 'e2', 'salary_accrual', 3333.33), L('p1b', 'e1', 'salary_payout', 4000), L('p2b', 'e2', 'salary_payout', 3283.33), ...V.ledgerEntries] };
  assert.deepEqual(computeBalances(normalizeFromEngine(E.buildAccounting(org, RE))).bal, b0, 'إعادة الترحيل = الأصل بالهللة');
  assert.equal(validateLedger(normalizeFromEngine(E.buildAccounting(org, RE))).tb.balanced, true);
  const BR = { ...ops, bankRecs: [{ acc: '1201', date: '2026-04-01' }] };
  assert.match(E.fiPayMonthBlock(org, BR, '2026-03', 'finance_department'), /تسوية بنكية/);
  assert.equal(E.fiBlock(org, 'finance_department', BR, { ...E.fiPayMonthVoid(BR, '2026-03', 'م', 'خطأ في المسير'), bankRecs: BR.bankRecs }).some(x => x.why === 'rec'), true);
});
