/**
 * v56.186 — القرض بأقساط (قرارات المالك 2026-12-11، بعد المراجعة المستقلة لطلب الدمج #419):
 *  الباقي مما حُصّل فعلًا (القسط مثبّت على قيد الاستحقاق)، القسط يُحدّ بالمتاح ويُؤجَّل الباقي،
 *  سند قبض مرتبط بالقرض يغلقه مبكرًا، وباقي القرض من مخالصة نهاية الخدمة.
 * السيناريوهات S1–S4 من تقرير المراجعة. الأرقام محسوبة يدويًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);

const emp = { id: 'e1', name: 'موظف', branchId: 'b1', baseSalary: 4000, housingAllowance: 1000, transportAllowance: 0, hireDate: '2020-01-01', nationality: 'nonSaudi' };
const other = { id: 'e2', name: 'آخر', branchId: 'b1', baseSalary: 3000, housingAllowance: 0, transportAllowance: 0, hireDate: '2020-01-01', nationality: 'nonSaudi' };
const loan = { id: 'L1', employeeId: 'e1', type: 'advance', amount: 1300, inst: 500, month: '2026-10', date: '2026-10-05', paymentMethod: 'bank_transfer', reason: 'قرض' };
const orgOf = (emps) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], employees: emps, taxCfg: { enabled: false } });

/** ترحيل شهر كما تفعل شاشة الرواتب: استحقاق لكل إجمالي موجب (مع القسط المثبّت) ثم صرف لكل صافٍ موجب */
function post(org, ops, month, emps) {
  const rows = E.payrollRowsOf(org, ops.advances, emps || org.employees, month, ops);
  const acc = rows.filter(r => r.gross > 0).map(r => ({ id: 'a_' + r.e.id + month, partnerKey: 'emp:' + r.e.id, date: month + '-28', month, kind: 'salary_accrual', debit: 0, credit: r.gross, ...(r.loan > 0.004 ? { loans: r.loans } : {}) }));
  const pay = rows.filter(r => r.net > 0 || (r.gross > 0 && Math.abs(r.net) < 0.005)).map(r => ({ id: 'p_' + r.e.id + month, partnerKey: 'emp:' + r.e.id, date: month + '-28', month, kind: 'salary_payout', debit: Math.max(0, r.net), credit: 0, gosi: r.gEmp || 0, gosiEr: r.gEr || 0, fund: '1201' }));
  ops.ledgerEntries = [...acc, ...pay, ...(ops.ledgerEntries || [])];
  return rows;
}
const r2x = (n) => Math.round(n * 100) / 100;
const balOf = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((x, l) => x + l.debit - l.credit, 0), 0) * 100) / 100;

test('جدول الأقساط من المحصَّل: 500 ثم 500 ثم 300 ثم لا شيء، و1401 صفر في الآخر', () => {
  const org = orgOf([emp]), ops = { advances: [loan], ledgerEntries: [], cashVouchers: [] };
  const got = ['2026-10', '2026-11', '2026-12', '2027-01'].map(m => post(org, ops, m)[0].loan);
  assert.deepEqual(got, [500, 500, 300, 0]);
  near(E.loanRemaining(ops, 'e1').total, 0);
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  near(balOf(A, '1401'), 0, 'سلفة 1,300 − أقساط 1,300');
  near(balOf(A, '2201'), 0);
  near(A.entries.find(e => e.id === 'sal-set:2026-10').lines.find(l => l.code === '1401').credit, 500);
  // الشهر المرحّل يُقرأ قسطه المثبّت ولو تغيّر القرض لاحقًا
  near(E.payrollRowsOf(org, [{ ...loan, inst: 650 }], [emp], '2026-11', ops)[0].loan, 500);
});

test('S3: قرض سُجّل بعد صرف رواتب شهره — يُستوفى كاملًا من الأشهر التالية بلا رصيد عالق ولا تغيير لقيد الشهر المصروف', () => {
  const org = orgOf([emp]), ops = { advances: [], ledgerEntries: [], cashVouchers: [] };
  post(org, ops, '2026-10');
  const before10 = JSON.stringify(E.buildAccounting(org, ops).entries.find(e => e.id === 'sal-set:2026-10') || null);
  ops.advances = [loan];
  const after10 = JSON.stringify(E.buildAccounting(org, ops).entries.find(e => e.id === 'sal-set:2026-10') || null);
  assert.equal(after10, before10, 'قيد شهر أكتوبر المصروف لا يتغير بإضافة القرض');
  assert.deepEqual(['2026-11', '2026-12', '2027-01', '2027-02'].map(m => post(org, ops, m)[0].loan), [500, 500, 300, 0]);
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  near(balOf(A, '1401'), 0, 'لا رصيد عالق');
});

test('S2: قسط يفوق المتاح في آخر شهر — يُخصم بحد نصف الأجر ويُؤجَّل الباقي للمخالصة، ولا صافٍ سالب', () => {
  const ended = { ...emp, isActive: false, endDate: '2026-11-02' };
  const org = orgOf([ended]), ops = { advances: [loan], ledgerEntries: [], cashVouchers: [] };
  post(orgOf([emp]), ops, '2026-10', [emp]);
  const r = post(org, ops, '2026-11', [ended])[0];
  near(r.gross, 333.33); near(r.loan, 166.67, 'نصف الأجر المستحق'); near(r.net, 166.66); near(r.loanShort, 333.33);
  near(E.loanRemaining(ops, 'e1').total, 633.33, '1,300 − 500 − 166.67');
  assert.deepEqual(E.payNegRows({ payrollCfg: { blockNegNet: true } }, [r]), [], 'لا صافٍ سالب يمنع الترحيل');
});

test('المادة 92: مجموع المحسومات لا يزيد على نصف الأجر المستحق', () => {
  const big = { ...loan, amount: 20000, inst: 5000 };
  const r = E.payrollRowsOf(orgOf([emp]), [big], [emp], '2026-10', { ledgerEntries: [], cashVouchers: [] })[0];
  near(r.loan, 2500); near(r.net, 2500);
  const pen = { id: 'P', employeeId: 'e1', type: 'discount', amount: 1000, month: '2026-10', date: '2026-10-10' };
  const r2 = E.payrollRowsOf(orgOf([emp]), [big, pen], [emp], '2026-10', { ledgerEntries: [], cashVouchers: [] })[0];
  near(r2.loan, 1500, 'نصف الأجر 2,500 − خصم 1,000'); near(r2.net, 2500);
});

test('صافي صفر (أ): سعودي بتأمينات استنفد السحب صافيه — التأمينات والتسوية تُقيَّد كاملة', () => {
  const sa = { ...emp, nationality: 'saudi', gosiSubject: true, hireDate: '2020-01-01' };
  const org = { ...orgOf([sa, other]), gosiCfg: { enabled: true } };
  const draw = { id: 'D', employeeId: 'e1', type: 'salary_draw', amount: 4512.5, month: '2026-10', date: '2026-10-10' };
  const ops = { advances: [draw, { ...loan, amount: 20000, inst: 5000 }], ledgerEntries: [], cashVouchers: [] };
  const rs = post(org, ops, '2026-10', [sa, other]);
  near(rs[0].gEmp, 487.5); near(rs[0].loan, 0, 'نصف الأجر استُنفد بالسحب والتأمينات'); near(rs[0].net, 0);
  assert.ok(ops.ledgerEntries.some(x => x.kind === 'salary_payout' && x.partnerKey === 'emp:e1' && x.debit === 0), 'صرف بصفر يحمل التأمينات');
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  near(balOf(A, '2202'), -(487.5 + 587.5), 'حصتا التأمينات 1,075 دائن');
  near(balOf(A, '5202'), 587.5, 'حصة صاحب العمل');
  near(balOf(A, '5201'), 8000, 'مصروف الرواتب بالإجمالي');
  near(balOf(A, '2201'), 0);
});

test('صافي صفر (ب): موظف وحيد في آخر شهره صافيه صفر — تسوية بلا صرف نقدي، ولا رصيد معلّق', () => {
  const ended = { ...emp, isActive: false, endDate: '2026-11-02' };
  const draw = { id: 'D', employeeId: 'e1', type: 'salary_draw', amount: 333.34, month: '2026-11', date: '2026-11-01' };
  const org = orgOf([ended]), ops = { advances: [draw], ledgerEntries: [], cashVouchers: [] };
  const r = post(org, ops, '2026-11', [ended])[0];
  near(r.net, 0);
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  assert.equal(A.entries.find(e => e.id === 'sal-pay:2026-11'), undefined, 'لا قيد صرف نقدي بصفر');
  near(A.entries.find(e => e.id === 'sal-set:2026-11').lines.find(l => l.code === '1401').credit, 333.34);
  near(balOf(A, '2201'), 0); near(balOf(A, '1401'), 0);
});

test('حد نصف الأجر يشمل التأمينات والسحب (قرار المالك)', () => {
  const sa = { ...emp, nationality: 'saudi', gosiSubject: true, hireDate: '2020-01-01' };
  const org = { ...orgOf([sa]), gosiCfg: { enabled: true } };
  const big = { ...loan, amount: 20000, inst: 5000 };
  near(E.payrollRowsOf(org, [big], [sa], '2026-10', {})[0].loan, 2012.5, '2,500 − 487.50');
  const draw = { id: 'D', employeeId: 'e1', type: 'salary_draw', amount: 1000, month: '2026-10', date: '2026-10-10' };
  near(E.payrollRowsOf(org, [big, draw], [sa], '2026-10', {})[0].loan, 1012.5, '2,500 − 487.50 − 1,000');
});

test('لا يُلغى قرض حُصّل منه شيء (قرار المالك)', () => {
  assert.equal(E.loanVoidBlock(loan, {}), '');
  assert.match(E.loanVoidBlock(loan, { ledgerEntries: [{ kind: 'salary_accrual', month: '2026-10', loans: { L1: 500 } }] }), /2026-10/);
  assert.match(E.loanVoidBlock(loan, { cashVouchers: [{ kind: 'rv', no: 'RV-7', amount: 3000, loanId: 'L1' }] }), /RV-7/);
  assert.equal(E.loanVoidBlock(loan, { cashVouchers: [{ kind: 'rv', no: 'RV-7', amount: 3000, loanId: 'L1', status: 'pending' }] }), '');
  assert.match(E.loanVoidBlock(loan, { ledgerEntries: [{ kind: 'eos_pay', loanIds: { L1: 800 } }] }), /المخالصة/);
  assert.equal(E.loanVoidBlock({ ...loan, inst: undefined }, { ledgerEntries: [{ kind: 'salary_accrual', loans: { L1: 500 } }] }), '', 'السلفة العادية خارج هذا المنع');
});

test('S1: آخر شهر — القسط على 1401 لا على مصروف الرواتب', () => {
  const ended = { ...emp, baseSalary: 900, housingAllowance: 100, isActive: false, endDate: '2026-11-30' };
  const small = { ...loan, amount: 1000, inst: 500 };
  const org = orgOf([ended, other]), ops = { advances: [small], ledgerEntries: [], cashVouchers: [] };
  post(org, ops, '2026-10', [{ ...ended, isActive: true, endDate: '' }, other]);
  const rs = post(org, ops, '2026-11', [ended, other]);
  near(rs[0].loan, 500); near(rs[0].net, 500);
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  const set = A.entries.find(e => e.id === 'sal-set:2026-11');
  near(set.lines.find(l => l.code === '1401').credit, 500);
  assert.equal(set.lines.find(l => l.code === '5201'), undefined, 'لا تخفيض لمصروف الرواتب');
  near(balOf(A, '1401'), 0);
});

test('السداد النقدي المبكر بسند قبض مرتبط بالقرض يوقف الاستقطاع ولا خصم مزدوج', () => {
  const org = orgOf([emp]), ops = { advances: [loan], ledgerEntries: [], cashVouchers: [] };
  post(org, ops, '2026-10');
  ops.cashVouchers = [{ id: 'rv1', kind: 'rv', no: 'RV-1', date: '2026-11-05', amount: 800, fund: '1101', party: { t: 'emp', key: 'emp:e1', name: 'موظف' }, loanId: 'L1' }];
  near(E.loanLeft(loan, ops), 0);
  near(post(org, ops, '2026-11')[0].loan, 0, 'لا قسط بعد السداد');
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  near(balOf(A, '1401'), 0, '1,300 − 500 − 800');
  // سند معلّق (غير مرحّل) لا يُحتسب
  near(E.loanLeft(loan, { ...ops, cashVouchers: [{ ...ops.cashVouchers[0], status: 'pending' }] }), 800);
});

test('S4: المخالصة تخصم الباقي، وإعادة تفعيل الموظف بعدها لا تعيد الأقساط', () => {
  const org = orgOf([emp]), ops = { advances: [loan], ledgerEntries: [], cashVouchers: [] };
  post(org, ops, '2026-10');
  const LR = E.loanRemaining(ops, 'e1');
  near(LR.total, 800);
  const loanIds = E.loanAlloc(LR.by, 800);
  ops.ledgerEntries.unshift({ id: 'eo', kind: 'eos_open', month: '2026-10', date: '2026-10-01', lines: [{ empId: 'e1', amt: 10000, branchId: 'b1' }], total: 10000 },
    { id: 'ep', kind: 'eos_pay', empId: 'e1', name: 'موظف', branchId: 'b1', date: '2026-10-31', endDate: '2026-10-31', entitled: 10000, leavePay: 0, fund: '1201', loanDed: 800, loanIds });
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  const pay = A.entries.find(e => e.id === 'eos-pay:ep');
  near(pay.lines.find(l => l.code === '1401').credit, 800);
  near(pay.lines.find(l => l.code === '1201').credit, 9200);
  near(balOf(A, '1401'), 0);
  near(post(org, ops, '2026-12')[0].loan, 0, 'إعادة التفعيل لا تعيد القسط');
});

test('المادة 92: الحد على مجموع أقساط القروض القائمة', () => {
  const ops = { advances: [loan, { ...loan, id: 'L2', inst: 300, amount: 900 }], ledgerEntries: [], cashVouchers: [] };
  near(E.loanInstLoad(ops, 'e1'), 800);
  near(E.loanInstLoad(ops, 'e1', 'L2'), 500);
  ops.cashVouchers = [{ id: 'rv', kind: 'rv', amount: 1300, loanId: 'L1', party: { t: 'emp', key: 'emp:e1' } }];
  near(E.loanInstLoad(ops, 'e1'), 300, 'القرض المسدَّد لا يدخل الحد');
});

test('التقريب: لا قسط بهللة في الآخر', () => {
  const org = orgOf([emp]), l = { ...loan, amount: 1000, inst: 333.33 }, ops = { advances: [l], ledgerEntries: [], cashVouchers: [] };
  assert.deepEqual(['2026-10', '2026-11', '2026-12', '2027-01'].map(m => post(org, ops, m)[0].loan), [333.33, 333.33, 333.34, 0]);
});

test('توافق رجعي: السلفة بلا قسط تُستقطع كاملة في شهرها، والمنع مطفأ افتراضيًا', () => {
  const org = orgOf([emp]), adv = { ...loan, inst: undefined }, ops = { advances: [adv], ledgerEntries: [], cashVouchers: [] };
  assert.equal(E.advDrawOf(adv, '2026-10'), 1300); assert.equal(E.advDrawOf(adv, '2026-11'), 0);
  assert.equal(E.advDrawOf({ ...loan, inst: 1300 }, '2026-10'), 1300, 'قسط يساوي المبلغ = سلفة عادية');
  near(post(org, ops, '2026-10')[0].draws, 1300);
  const A = E.buildAccounting(org, ops);
  near(A.entries.find(e => e.id === 'sal-set:2026-10').lines.find(l => l.code === '1401').credit, 1300);
  const neg = [{ e: emp, net: -10 }];
  assert.equal(E.payNegBlockOn({}), false);
  assert.deepEqual(E.payNegRows({}, neg), []);
  assert.equal(E.payNegRows({ payrollCfg: { blockNegNet: true } }, neg).length, 1);
});

test('الترحيل التلقائي يثبّت القسط على قيد الاستحقاق', () => {
  const org = orgOf([emp]);
  const d = { advances: [loan], ledgerEntries: [], cashVouchers: [] };
  const r = E.payrollAccrualApply(d, org, '2026-10');
  assert.equal(r.entries.length, 1);
  assert.deepEqual(r.entries[0].loans, { L1: 500 });
});
