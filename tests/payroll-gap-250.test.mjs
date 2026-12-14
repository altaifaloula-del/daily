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
/** الصرف كما تفعله شاشة الرواتب (Payroll.jsx postPayout) */
const payout = (org, ops) => { const rows = rowsOf(org, ops);
  const pay = rows.filter(r => r.net > 0 || (r.gross > 0 && Math.abs(r.net) < 0.005)).map(r => ({ id: 'p_' + r.e.id, partnerKey: 'emp:' + r.e.id, date: '2026-12-02', month: M, kind: 'salary_payout', debit: Math.max(0, r.net), credit: 0, gosi: 0, gosiEr: 0, fund: '1201' }));
  return { ...ops, ledgerEntries: [...pay, ...(ops.ledgerEntries || [])] }; };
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
  assert.match(E.payGapMsg(M, G), /زاد بعد ترحيل الاستحقاق \(موظف تجريبي: \+200/);
  const A = E.buildAccounting(org, payout(org, ops));   // ما كان يحدث: صرف بلا مطابقة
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
  const bad = E.buildAccounting(org, payout(org, ops));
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
  assert.equal(E.payGapUp(E.payAccrualGap(ops, M, rowsOf(org, ops))).length, 0, 'الجزاء يمس الصافي لا الإجمالي');
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 2850);
});

test('HR-03: نقص الإجمالي (حذف مكافأة بعد الاستحقاق) لا يمنع الصرف، وقيده صحيح عبر التسوية', () => {
  const org = orgOf(); let ops = accrue(org, { advances: [bonus(200)], ledgerEntries: [] });
  ops = { ...ops, advances: [] };
  const G = E.payAccrualGap(ops, M, rowsOf(org, ops));
  assert.equal(G[0].diff, -200); assert.equal(E.payGapUp(G).length, 0); assert.equal(E.payGapMsg(M, G), '');
  const A = E.buildAccounting(org, payout(org, ops));
  near(balOf(A, '2201'), 0); near(balOf(A, '5201'), 3000);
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
