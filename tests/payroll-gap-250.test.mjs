/**
 * v56.250 — مراجعة الرواتب (HR-02 وHR-03 من مراجعة 2026-12-14، تصميم المجلس):
 *  HR-02: استحقاق الرواتب «التلقائي» تذكير لا ترحيل افتراضيًا؛ الترحيل التلقائي فقط بعد «تمت مراجعة المسير» مسجّلة.
 *  HR-03: الصرف يطابق الاستحقاق — زيادة الإجمالي بعد الترحيل تُرحَّل استحقاقًا تكميليًا قبل الصرف، فيبقى 2201 صفرًا و5201 كاملًا.
 * الأرقام محسوبة يدويًا. بيانات اصطناعية فقط.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);
const emp = { id: 'e1', name: 'موظف تجريبي', branchId: 'b1', baseSalary: 3000, housingAllowance: 0, transportAllowance: 0, hireDate: '2020-01-01', nationality: 'nonSaudi' };
const orgOf = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], employees: [emp], taxCfg: { enabled: false }, ...x });
const M = '2026-11';
const balOf = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((x, l) => x + l.debit - l.credit, 0), 0) * 100) / 100;
const rowsOf = (org, ops) => E.payrollRowsOf(org, ops.advances, org.employees, M, ops);
/** الاستحقاق كما تفعله شاشة الرواتب */
const accrue = (org, ops) => { const r = E.payrollAccrualApply(ops, org, M); return r.next; };
/** الصرف كما كان قبل v56.250 (بلا مكوّنات) — لإثبات الثغرة */
const payoutOld = (org, ops) => { const rows = rowsOf(org, ops);
  const pay = rows.filter(r => r.net > 0 || (r.gross > 0 && Math.abs(r.net) < 0.005)).map(r => ({ id: 'p_' + r.e.id, partnerKey: 'emp:' + r.e.id, date: '2026-12-02', month: M, kind: 'salary_payout', debit: Math.max(0, r.net), credit: 0, gosi: 0, gosiEr: 0, fund: '1201' }));
  return { ...ops, ledgerEntries: [...pay, ...(ops.ledgerEntries || [])] }; };
/** الصرف كما تفعله شاشة الرواتب الآن (Payroll.jsx postPayout): payoutRowsOf ومكوّنات التسوية لكل موظف */
const payout = (org, ops) => { const rows = rowsOf(org, ops);
  const pay = E.payoutRowsOf(rows).map(r => ({ id: 'p_' + r.e.id, partnerKey: 'emp:' + r.e.id, date: '2026-12-02', month: M, kind: 'salary_payout', debit: Math.max(0, r.net), credit: 0, gosi: r.gEmp || 0, gosiEr: r.gEr || 0,
    adv: Math.round((r.draws - r.loan) * 100) / 100, loan: r.loan || 0, cut: Math.round((r.cuts || 0) * 100) / 100, fund: '1201' }));
  return { ...ops, ledgerEntries: [...pay, ...(ops.ledgerEntries || [])] }; };
const pbal = (org, ops, k = 'emp:e1') => { const p = E.buildPartners(org, ops).find(x => x.key === k); return p ? Math.round(p.txns.reduce((t, x) => t + (x.credit || 0) - (x.debit || 0), 0) * 100) / 100 : 0; };
const bonus = (amt) => ({ id: 'bn1', employeeId: 'e1', month: M, date: M + '-28', type: 'bonus', amount: amt, paymentMethod: 'salary' });

test('HR-02: الافتراضي «تذكير» لا ترحيل — ولكل منشأة حفظت الأتمتة قبل الإصدار', () => {
  assert.equal(E.autoCfgOf({}).payrollMode, 'remind');
  assert.equal(E.autoCfgOf({ autoCfg: { payroll: true, payrollDay: 5 } }).payrollMode, 'remind', 'إعداد محفوظ قديم بلا وضع ⇒ تذكير');
  assert.equal(E.autoCfgOf({ autoCfg: { payrollMode: 'post' } }).payrollMode, 'post');
  assert.equal(E.autoCfgOf({ autoCfg: { payrollMode: 'xx' } }).payrollMode, 'remind');
});

test('HR-02: فتح التطبيق يوم 5 لا يرحّل شيئًا — تذكير بالشهر السابق وطلبات المكافآت المعلقة', () => {
  const org = orgOf(), ops = { advances: [], ledgerEntries: [], rewardRequests: [{ id: 'r1', status: 'pending', month: M }, { id: 'r2', status: 'approved', month: M }] };
  const P = E.autoPayrollPlan(org, ops, '2026-12-05');
  assert.equal(P.action, 'remind'); assert.equal(P.month, M); assert.equal(P.pending, 1);
  assert.match(E.autoPayrollMsg(P), /لم يُرحَّل شيء تلقائيًا/);
  assert.match(E.autoPayrollMsg(P), /1 طلب مكافأة/);
  assert.equal(E.autoPayrollPlan(org, ops, '2026-12-04').action, 'none', 'قبل اليوم المحدد');
  assert.equal(E.autoPayrollPlan({ ...org, autoCfg: { payroll: false } }, ops, '2026-12-05').action, 'none', 'الأتمتة مطفأة');
  const done = accrue(org, ops);
  assert.equal(E.autoPayrollPlan(org, done, '2026-12-05').action, 'none', 'الشهر مُرحّل');
  assert.equal(E.autoPayrollPlan({ ...org, periodLocks: { lockedThrough: M } }, ops, '2026-12-05').action, 'none', 'الشهر مقفل');
});

test('HR-02: وضع «ترحيل بعد المراجعة» يحتاج مراجعة مسجّلة، والمراجِع يُسجَّل مرحّلًا (فصل المهام عند الصرف)', () => {
  const ops = { advances: [], ledgerEntries: [], rewardRequests: [] };
  const noRev = orgOf({ autoCfg: { payrollMode: 'post' } });
  const P0 = E.autoPayrollPlan(noRev, ops, '2026-12-05');
  assert.equal(P0.action, 'noack'); assert.match(E.autoPayrollMsg(P0), /لا توجد مراجعة معتمدة/);
  const rev = orgOf({ autoCfg: { payrollMode: 'post' }, payrollReview: { [M]: { by: 'المحاسب', byId: 'u2', at: '2026-12-03T08:00:00Z', gross: 3000 } } });
  const P1 = E.autoPayrollPlan(rev, ops, '2026-12-05');
  assert.equal(P1.action, 'post'); assert.equal(P1.review.by, 'المحاسب');
  const r = E.payrollAccrualApply(ops, rev, M, P1.review.by);
  assert.equal(r.entries.length, 1); assert.equal(r.entries[0].postedBy, 'المحاسب'); assert.equal(r.entries[0].reviewedBy, 'المحاسب');
  assert.equal(E.payrollAccrualApply(ops, rev, M).entries[0].postedBy, undefined, 'المسار القديم بلا حقل جديد');
  assert.equal(E.autoPayrollPlan(orgOf({ autoCfg: { payrollMode: 'post' }, payrollReview: { '2026-10': { by: 'x', at: 't' } } }), ops, '2026-12-05').action, 'noack', 'مراجعة شهر آخر لا تكفي');
});

test('HR-02: التشغيل التلقائي في App.jsx يمر بـ autoPayrollPlan ولا يرحّل إلا في «post»', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const i = src.indexOf('const PP = autoPayrollPlan(orgNow.current, ops, ptd);');
  assert.ok(i > 0, 'الحارس موجود في مسار التشغيل التلقائي');
  const blk = src.slice(i, i + 2500);
  assert.match(blk, /if \(PP\.action === 'post' && ROLES\[me\.role\]\?\.scope === 'all' && hrpPayrollReady/);
  assert.ok(blk.indexOf("PP.action === 'post'") < blk.indexOf('payrollAccrualApply('), 'لا استدعاء للترحيل قبل شرط post');
});

test('HR-03 (الثغرة): مكافأة 200 بعد الاستحقاق ثم الصرف ⇒ 2201 مدين 200 و5201 ناقص — يكشفها payAccrualGap', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [bonus(200)] };
  const G = E.payAccrualGap(ops, M, rowsOf(org, ops));
  assert.deepEqual(G.map(x => [x.id, x.acc, x.gross, x.diff]), [['e1', 3000, 3200, 200]]);
  assert.match(E.payGapMsg(M, G), /تغيّر بعد ترحيل الاستحقاق \(موظف تجريبي: \+200/);
  const A = E.buildAccounting(org, payoutOld(org, ops));   // ما كان يحدث: صرف بلا مطابقة
  near(balOf(A, '2201'), 200, '2201 مدين بالفرق');
  near(balOf(A, '5201'), 3000, 'المصروف ناقص 200');
});

test('HR-03: الاستحقاق التكميلي يسدّ الفرق ⇒ 2201 صفر و5201 = 3,200، ولا يتكرر', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [bonus(200)] };
  const S = E.payrollSuppApply(ops, org, M, rowsOf(org, ops), 'المحاسب');
  assert.equal(S.entries.length, 1); assert.equal(S.entries[0].credit, 200); assert.equal(S.entries[0].supp, true);
  assert.equal(S.entries[0].id, 'le_acc_e1_' + M + '_s1'); assert.equal(S.entries[0].postedBy, 'المحاسب');
  ops = S.next;
  assert.equal(E.payAccrualGap(ops, M, rowsOf(org, ops)).length, 0, 'لا فرق بعد التكميلي');
  assert.equal(E.payrollSuppApply(ops, org, M, rowsOf(org, ops)).entries.length, 0, 'لا تكرار');
  const A = E.buildAccounting(org, payout(org, ops));
  assert.equal(A.balanced, true);
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 3200);
});

test('HR-03: مع سلفة 500 — بلا تكميلي يبقى 1401 مضخّمًا 200 رغم أن 2201 صفر؛ ومع التكميلي 1401 صفر', () => {
  const org = orgOf(), adv = { id: 'ad1', employeeId: 'e1', month: M, date: M + '-10', type: 'advance', amount: 500, paymentMethod: 'cash' };
  let ops = accrue(org, { advances: [adv], ledgerEntries: [] });
  ops = { ...ops, advances: [adv, bonus(200)] };
  const bad = E.buildAccounting(org, payoutOld(org, ops));
  near(balOf(bad, '2201'), 0, '2201 وحده لا يكشف الخطأ');
  near(balOf(bad, '5201'), 3000, 'المصروف ناقص');
  ops = E.payrollSuppApply(ops, org, M, rowsOf(org, ops)).next;
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 3200);
  near(A.entries.find(e => e.id === 'sal-set:' + M).lines.find(l => l.code === '1401').credit, 500, 'السلفة تُسترد كاملة');
});

test('HR-03 (لا انحدار): جزاء 150 بعد الاستحقاق قيده صحيح اليوم ولا يُمنع — النقص لا يحتاج تكميليًا', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [{ id: 'pn', employeeId: 'e1', month: M, date: M + '-20', type: 'discipline_penalty', amount: 150, paymentMethod: 'salary' }] };
  assert.equal(E.payAccrualGap(ops, M, rowsOf(org, ops)).length, 0, 'الجزاء يمس الصافي لا الإجمالي');
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 2850);
});

test('HR-03 (قرار «صحح»): نقص الإجمالي بعد الاستحقاق يُرحَّل «تخفيضًا» فيتطابق دفتر الموظف مع 2201', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [bonus(200)], ledgerEntries: [] });
  ops = { ...ops, advances: [] };
  near(pbal(org, payoutOld(org, ops)), 200, 'الثغرة: دفتر الموظف يبقي 200 مستحقة له');
  const G = E.payAccrualGap(ops, M, rowsOf(org, ops));
  assert.equal(G[0].diff, -200); assert.match(E.payGapMsg(M, G), /موظف تجريبي: −200/);
  const S = E.payrollSuppApply(ops, org, M, rowsOf(org, ops));
  assert.deepEqual(S.entries.map(x => [x.debit, x.credit, x.supp]), [[200, 0, true]]); assert.match(S.entries[0].desc, /تخفيض استحقاق/);
  ops = S.next; assert.equal(E.payAccrualGap(ops, M, rowsOf(org, ops)).length, 0);
  const P = payout(org, ops), A = E.buildAccounting(org, P);
  assert.equal(A.balanced, true); near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 3000); near(pbal(org, P), 0, 'دفتر الموظف صفر');
});

test('HR-03 (قرار «صحح»): تسوية الصرف من مكوّنات كل موظف — سحب موظف لا يبتلع جزاء غيره', () => {
  const e2 = { ...emp, id: 'e2', name: 'ثانٍ', endDate: '2026-10-31', isActive: false };
  const org = orgOf({ employees: [emp, e2] }); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [{ id: 'pn', employeeId: 'e1', month: M, date: M + '-20', type: 'discipline_penalty', amount: 300, paymentMethod: 'salary' }, { id: 'dr2', employeeId: 'e2', month: M, date: M + '-10', type: 'salary_draw', amount: 300, paymentMethod: 'cash' }] };
  const bad = E.buildAccounting(org, payoutOld(org, ops));
  near(balOf(bad, '5201'), 3000, 'الثغرة: الجزاء ضاع'); near(balOf(bad, '1401'), 0);
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '5201'), 2700); near(balOf(A, '1401'), 300, 'سحب الموظف الثاني باقٍ عليه'); near(balOf(A, '2201'), 0);
});

test('HR-03 (قرار «صحح»): صافٍ سالب بعد الاستحقاق يُمنع صرفه أيًّا كان مفتاح منع الصافي السالب', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [{ id: 'pn', employeeId: 'e1', month: M, date: M + '-20', type: 'discipline_penalty', amount: 3200, paymentMethod: 'salary' }] };
  const N = E.payNegAfterAcc(ops, M, rowsOf(org, ops));
  assert.deepEqual(N.map(x => [x.id, x.net]), [['e1', -200]]);
  assert.match(E.payNegAccMsg(M, N), /صافي 1 موظف سالب بعد ترحيل الاستحقاق \(موظف تجريبي: -?200\.00\) — الخصومات والسلف أكبر من المستحق/);
  assert.equal(E.payNegAfterAcc({ ledgerEntries: [] }, M, rowsOf(org, ops)).length, 0, 'بلا استحقاق ⇒ مسار payNegRows القديم');
});

test('HR-03 (قرار المالك «تخفيض القسط وترحيل الباقي»): انتهاء خدمة بعد الاستحقاق وعليه قسط مثبّت', () => {
  const e2 = { ...emp, id: 'e2', name: 'ثانٍ' };
  const loan = { id: 'L1', employeeId: 'e1', type: 'advance', amount: 2400, inst: 400, month: M, date: M + '-02', paymentMethod: 'bank_transfer', reason: 'قرض' };
  const org = orgOf({ employees: [emp, e2] }); let ops = accrue(org, { advances: [loan], ledgerEntries: [] });
  near(rowsOf(org, ops)[0].loan, 400);
  const org2 = orgOf({ employees: [{ ...emp, endDate: '2026-10-31', isActive: false }, e2] });
  const r0 = rowsOf(org2, ops)[0]; near(r0.gross, 0); near(r0.net, -400);
  assert.equal(E.payNegAfterAcc(ops, M, rowsOf(org2, ops))[0].loanFixed, true);
  assert.match(E.payNegAccMsg(M, E.payNegAfterAcc(ops, M, rowsOf(org2, ops))), /رحّل «تسوية الاستحقاق» لتخفيضه/);
  assert.deepEqual(E.payLoanExcess(rowsOf(org2, ops)).map(x => [x.id, x.ex, x.by.L1]), [['e1', 400, -400]]);
  const S = E.payrollSuppApply(ops, org2, M, rowsOf(org2, ops));
  const s1 = S.entries.find(x => x.partnerKey === 'emp:e1'); assert.equal(s1.debit, 3000); assert.equal(s1.loans.L1, -400);
  ops = S.next; const r1 = rowsOf(org2, ops)[0]; near(r1.loan, 0); near(r1.net, 0);
  assert.equal(E.payNegAfterAcc(ops, M, rowsOf(org2, ops)).length, 0); assert.equal(E.payLoanExcess(rowsOf(org2, ops)).length, 0);
  const P = payout(org2, ops), A = E.buildAccounting(org2, P);
  assert.equal(A.balanced, true);
  near(balOf(A, '5201'), 3000, 'راتب الثاني فقط'); near(balOf(A, '2201'), 0); near(balOf(A, '1401'), 2400, 'لم يُحصَّل من القرض شيء');
  near(E.loanRemaining(P, 'e1').total, 2400, 'الباقي يُحصَّل لاحقًا أو من المخالصة'); near(pbal(org2, P), -2400, 'دفتر الموظف = القرض القائم عليه فقط');
});

test('HR-03 (قرار المالك): القسط يُخفَّض إلى حد نصف الأجر (المادة 92) لا إلى الصفر', () => {
  const loan = { id: 'L1', employeeId: 'e1', type: 'advance', amount: 2400, inst: 1000, month: M, date: M + '-02', paymentMethod: 'bank_transfer', reason: 'قرض' };
  const org = orgOf(); let ops = accrue(org, { advances: [loan], ledgerEntries: [] });
  near(rowsOf(org, ops)[0].loan, 1000);
  ops = { ...ops, advances: [loan, { id: 'pn', employeeId: 'e1', month: M, date: M + '-20', type: 'discipline_penalty', amount: 800, paymentMethod: 'salary' }] };
  // المتاح = min(3000 − 800, 1500 − 800) = 700 ⇒ يُخفَّض 300
  assert.deepEqual(E.payLoanExcess(rowsOf(org, ops)).map(x => x.ex), [300]);
  ops = E.payrollSuppApply(ops, org, M, rowsOf(org, ops)).next;
  const r = rowsOf(org, ops)[0]; near(r.loan, 700); near(r.net, 1500);
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '5201'), 2200); near(balOf(A, '1401'), 1700); near(balOf(A, '2201'), 0);
});

test('HR-03: القسط المثبّت على الاستحقاق الأصلي لا يضيع بعد إضافة تكميلي أحدث منه', () => {
  const org = orgOf(), loan = { id: 'L1', employeeId: 'e1', type: 'advance', amount: 1000, inst: 400, month: M, date: M + '-05', paymentMethod: 'bank_transfer', reason: 'قرض' };
  let ops = accrue(org, { advances: [loan], ledgerEntries: [] });
  near(rowsOf(org, ops)[0].loan, 400);
  ops = { ...ops, advances: [loan, bonus(200)] };
  ops = E.payrollSuppApply(ops, org, M, rowsOf(org, ops)).next;
  assert.equal(ops.ledgerEntries[0].supp, true, 'التكميلي أولًا في الدفتر');
  near(rowsOf(org, ops)[0].loan, 400, 'القسط باقٍ');
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 3200);
});

test('HR-03: موظف عُيّن بعد ترحيل الاستحقاق يحتاج تكميليًا كاملًا، ولا تكميلي بعد الصرف أو في شهر مقفل', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  const org2 = { ...org, employees: [emp, { ...emp, id: 'e9', name: 'جديد', baseSalary: 2000 }] };
  const G = E.payGapUp(E.payAccrualGap(ops, M, rowsOf(org2, ops)));
  assert.deepEqual(G.map(x => [x.id, x.diff]), [['e9', 2000]]);
  assert.equal(E.payrollSuppApply(ops, { ...org2, periodLocks: { lockedThrough: M } }, M, rowsOf(org2, ops)).entries.length, 0, 'مقفل');
  const paid = payout(org, ops);
  assert.equal(E.payrollSuppApply(paid, org2, M, rowsOf(org2, paid)).entries.length, 0, 'بعد الصرف');
  assert.equal(E.payAccrualGap({ ledgerEntries: [] }, M, rowsOf(org2, ops)).length, 0, 'بلا استحقاق لا فرق');
});

test('HR-02 (بعد المراجعة المستقلة): المراجعة تخص ما رُوجع — تغيّر الإجمالي أو طلب معلّق ⇒ لا ترحيل تلقائي', () => {
  const rev = orgOf({ autoCfg: { payrollMode: 'post' }, payrollReview: { [M]: { by: 'المحاسب', byId: 'u2', at: '2026-12-03T08:00:00Z', gross: 3000 } } });
  assert.equal(E.payReviewGross(rev, { advances: [], ledgerEntries: [] }, M), 3000);
  const P1 = E.autoPayrollPlan(rev, { advances: [bonus(900)], ledgerEntries: [], rewardRequests: [] }, '2026-12-05');
  assert.equal(P1.action, 'stale'); assert.equal(P1.live, 3900); assert.match(E.autoPayrollMsg(P1), /تغيّر المسير بعد المراجعة \(3,000\.00 ← 3,900\.00\)/);
  const P2 = E.autoPayrollPlan(rev, { advances: [], ledgerEntries: [], rewardRequests: [{ id: 'r1', status: 'pending', month: M }] }, '2026-12-05');
  assert.equal(P2.action, 'pend'); assert.match(E.autoPayrollMsg(P2), /1 طلب مكافأة\/جزاء للشهر بانتظار الاعتماد/);
});

test('HR-02 (بعد المراجعة المستقلة): منشأة بلا رواتب للشهر لا تتلقى تذكيرًا يوميًا', () => {
  assert.equal(E.autoPayrollPlan(orgOf({ employees: [] }), { advances: [], ledgerEntries: [] }, '2026-12-05').action, 'none');
  assert.equal(E.autoPayrollPlan(orgOf({ employees: [{ ...emp, isActive: false, endDate: '2026-09-30' }] }), { advances: [], ledgerEntries: [] }, '2026-12-05').action, 'none', 'موظف انتهت خدمته قبل الشهر');
});

test('HR-03 (بعد المراجعة المستقلة): موظف عُيّن بعد الاستحقاق وله قرض — قسطه يُثبَّت على تكميليه ولا يضيع', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [], ledgerEntries: [] });
  const e9 = { ...emp, id: 'e9', name: 'جديد', baseSalary: 2000 }, org2 = { ...org, employees: [emp, e9] };
  const loan = { id: 'L9', employeeId: 'e9', type: 'advance', amount: 900, inst: 300, month: M, date: M + '-05', paymentMethod: 'bank_transfer', reason: 'قرض' };
  ops = { ...ops, advances: [loan] };
  near(rowsOf(org2, ops)[1].loan, 300, 'قبل التكميلي');
  const S = E.payrollSuppApply(ops, org2, M, rowsOf(org2, ops));
  assert.deepEqual(S.entries.map(x => [x.partnerKey, x.credit, x.loans && x.loans.L9]), [['emp:e9', 2000, 300]]);
  ops = S.next; near(rowsOf(org2, ops)[1].loan, 300, 'بعد التكميلي');
  const A = E.buildAccounting(org2, payout(org2, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 5000); near(balOf(A, '1401'), 600, 'قرض 900 − قسط 300');
});

test('HR-03 (بعد المراجعة المستقلة): مع التأمينات — مكافأة بعد الاستحقاق ثم تكميلي ⇒ 5201 و2202 و2201 صحيحة', () => {
  const ge = { ...emp, baseSalary: 3000, housingAllowance: 1000, gosiSubject: true, nationality: 'saudi' };
  const org = orgOf({ employees: [ge], gosiCfg: { enabled: true, empRate: 9.75, erRate: 11.75 } });
  let ops = accrue(org, { advances: [], ledgerEntries: [] });
  ops = { ...ops, advances: [bonus(500)] };
  assert.equal(E.payGapUp(E.payAccrualGap(ops, M, rowsOf(org, ops)))[0].diff, 500);
  ops = E.payrollSuppApply(ops, org, M, rowsOf(org, ops)).next;
  const r = rowsOf(org, ops)[0], paid = { ...ops, ledgerEntries: [{ id: 'p1', partnerKey: 'emp:e1', date: '2026-12-02', month: M, kind: 'salary_payout', debit: r.net, credit: 0, gosi: r.gEmp, gosiEr: r.gEr, fund: '1201' }, ...ops.ledgerEntries] };
  const A = E.buildAccounting(org, paid);
  assert.equal(A.balanced, true);
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 4500); near(balOf(A, '2202'), -(r.gEmp + r.gEr));
});

test('HR-03 (المراجعة المستقلة): موانع الصرف مجتمعة في رسالة واحدة، وموظف له استحقاق وليس في المسير يُسمّى ويُعطى مخرجًا', () => {
  const e2 = { ...emp, id: 'e2', name: 'موظف الفرع الموقوف', branchId: 'b2' };
  const org = orgOf({ branches: [{ id: 'b1', name: 'العليا', isActive: true }, { id: 'b2', name: 'المغلق', isActive: true }], employees: [emp, e2] });
  let ops = accrue(org, { advances: [], ledgerEntries: [] });
  const onlyB1 = { ...org, employees: [emp] };
  const G = E.payAccrualGap(ops, M, rowsOf(onlyB1, ops), org);
  assert.deepEqual(G.map(x => [x.id, x.name, x.diff, !!x.missing]), [['e2', 'موظف الفرع الموقوف', -3000, true]]);
  assert.equal(E.payGapFix(G).length, 0, 'الزر لا يسوّيه');
  const msg = E.payoutBlockMsg(ops, M, rowsOf(onlyB1, ops), org);
  assert.match(msg, /موظف له استحقاق مرحّل وليس في مسير الشهر \(موظف الفرع الموقوف\) — أعد تفعيل فرعه/);
  assert.doesNotMatch(msg, /رحّل «تسوية الاستحقاق» للفرق/, 'لا يشير إلى زر غير موجود');
  // مجتمعة: صافٍ سالب لموظف وقسط زائد لآخر
  const loan = { id: 'L1', employeeId: 'e2', type: 'advance', amount: 2400, inst: 1000, month: M, date: M + '-02', paymentMethod: 'bank_transfer', reason: 'قرض' };
  let o2 = accrue(org, { advances: [loan], ledgerEntries: [] });
  o2 = { ...o2, advances: [loan, { id: 'p1', employeeId: 'e1', month: M, date: M + '-20', type: 'discipline_penalty', amount: 3200, paymentMethod: 'salary' }, { id: 'p2', employeeId: 'e2', month: M, date: M + '-20', type: 'discipline_penalty', amount: 800, paymentMethod: 'salary' }] };
  const m2 = E.payoutBlockMsg(o2, M, rowsOf(org, o2), org);
  assert.match(m2, /صافي 1 موظف سالب/); assert.match(m2, /قسط قرض مثبّت أكبر من المتاح لـ 1 موظف \(موظف الفرع الموقوف: 300\.00\)/);
  assert.equal(E.payoutBlockMsg(accrue(org, { advances: [], ledgerEntries: [] }), M, rowsOf(org, accrue(org, { advances: [], ledgerEntries: [] })), org), '', 'لا مانع');
});

test('HR-03 (المراجعة المستقلة): الأشهر القديمة (صرف بلا مكوّنات) لا تتغير، وشهر مختلط يعود للتقدير القديم، والاستحقاق الصافي السالب يُعكس', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [{ id: 'dr', employeeId: 'e1', month: M, date: M + '-10', type: 'salary_draw', amount: 500, paymentMethod: 'cash' }], ledgerEntries: [] });
  const oldP = payoutOld(org, ops), newP = payout(org, ops);
  const set = (P) => JSON.stringify(E.buildAccounting(org, P).entries.find(e => e.id === 'sal-set:' + M).lines);
  assert.equal(set(newP), set(oldP), 'نفس التسوية بالطريقتين في حالة بسيطة');
  const e2 = { ...emp, id: 'e2', name: 'ثانٍ' }, org2 = orgOf({ employees: [emp, e2] }); let o2 = accrue(org2, { advances: [], ledgerEntries: [] });
  const pn = payout(org2, o2), mixed = { ...pn, ledgerEntries: pn.ledgerEntries.map(x => x.kind === 'salary_payout' && x.partnerKey === 'emp:e2' ? (({ cut, adv, loan, ...r }) => r)(x) : x) };
  assert.ok(E.buildAccounting(org2, mixed).balanced, 'المختلط متوازن بالتقدير القديم');
  const neg = { ledgerEntries: [{ id: 'x1', kind: 'salary_accrual', month: M, partnerKey: 'emp:e1', date: M + '-28', debit: 200, credit: 0, supp: true }], advances: [] };
  const sa = E.buildAccounting(org, neg).entries.find(e => e.id === 'sal-acc:' + M);
  assert.deepEqual(sa.lines.map(l => [l.code, l.debit, l.credit]), [['2201', 200, 0], ['5201', 0, 200]]);
});
