/**
 * v56.184 — إصلاحات الرواتب (قرارات المالك 2026-12-11):
 *  (1) إجازة الوضع 84 يومًا (12 أسبوعًا، نظام العمل المعدّل من 19-2-2025)
 *  (2) نظام التأمينات على بطاقة الموظف يتقدّم على تاريخ التعيين، ودونه يبقى الحكم القديم مع تنبيه
 *  (3) القرض بأقساط: يُستقطع قسطًا كل شهر، والباقي من مخالصة نهاية الخدمة
 * الأرقام محسوبة يدويًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);

test('إجازة الوضع 84 يومًا مدفوعة', () => {
  assert.equal(E.LEAVE_TYPES.maternity.max, 84);
  assert.equal(E.LEAVE_TYPES.maternity.paid, true);
});

test('التأمينات: نظام البطاقة يتقدّم على تاريخ التعيين، ودونه الحكم القديم حرفيًا', () => {
  const g = {}, e = { nationality: 'saudi', gosiSubject: true, hireDate: '2025-03-01', baseSalary: 4000, housingAllowance: 1000 };
  const ym = '2026-11';
  const def = E.gosiRatesFor(e, g, ym);
  assert.equal(def.cat, 'سعودي (جديد)'); near(def.emp, 10.75); near(def.er, 12.75);
  const old = E.gosiRatesFor({ ...e, gosiSystem: 'old' }, g, ym);
  assert.equal(old.cat, 'سعودي (قديم)'); near(old.emp, 9.75); near(old.er, 11.75);
  near(old.base * old.emp / 100, 487.5, 'حصة الموظف القديم على 5,000');
  const nw = E.gosiRatesFor({ ...e, hireDate: '2020-01-01', gosiSystem: 'new' }, g, ym);
  assert.equal(nw.cat, 'سعودي (جديد)', 'الحقل يتقدّم ولو كان التعيين قديمًا');
  assert.equal(E.gosiSysAssumed(e, g), true, 'عُيّن بعد 3-7-2024 بلا نظام محدد ⇒ تنبيه');
  assert.equal(E.gosiSysAssumed({ ...e, gosiSystem: 'old' }, g), false);
  assert.equal(E.gosiSysAssumed({ ...e, hireDate: '2023-01-01' }, g), false, 'قبل النظام الجديد لا لبس');
  assert.equal(E.gosiSysAssumed({ ...e, nationality: 'nonSaudi' }, g), false);
});

const emp = { id: 'e1', name: 'موظف', branchId: 'b1', baseSalary: 4000, housingAllowance: 1000, transportAllowance: 0, hireDate: '2020-01-01', nationality: 'nonSaudi' };
const loan = { id: 'L1', employeeId: 'e1', type: 'advance', amount: 1300, inst: 500, month: '2026-10', date: '2026-10-05', paymentMethod: 'bank_transfer', reason: 'قرض' };
const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'العليا', isActive: true }], employees: [emp], taxCfg: { enabled: false } };

test('القرض بأقساط: 500 ثم 500 ثم 300 ثم لا شيء، والسلفة العادية كاملة في شهرها (توافق رجعي)', () => {
  assert.deepEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01'].map(m => E.advDrawOf(loan, m)), [0, 500, 500, 300, 0]);
  assert.equal(E.advDrawOf({ ...loan, inst: undefined }, '2026-10'), 1300, 'بلا قسط: كاملة في شهرها');
  assert.equal(E.advDrawOf({ ...loan, inst: undefined }, '2026-11'), 0);
  assert.equal(E.advDrawOf({ ...loan, inst: 1300 }, '2026-10'), 1300, 'قسط يساوي المبلغ = سلفة عادية');
  const rows = (m) => E.payrollRowsOf(org, [loan], [emp], m)[0];
  near(rows('2026-10').draws, 500); near(rows('2026-10').net, 4500);
  near(rows('2026-12').net, 4700); near(rows('2027-01').draws, 0);
  near(E.loanRemaining([loan], 'e1', '2026-10'), 800); near(E.loanRemaining([loan], 'e1', '2026-12'), 0);
});

test('القرض بأقساط في القيود: الصرف 1,300 ثم تسوية 1401 بالقسط في كل شهر', () => {
  const led = (m, net) => [
    { id: 'a' + m, partnerKey: 'emp:e1', date: m + '-28', month: m, kind: 'salary_accrual', debit: 0, credit: 5000 },
    { id: 'p' + m, partnerKey: 'emp:e1', date: m + '-28', month: m, kind: 'salary_payout', debit: net, credit: 0 }];
  const ops = { advances: [loan], ledgerEntries: [...led('2026-10', 4500), ...led('2026-11', 4500)] };
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  const bal = (code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((x, l) => x + l.debit - l.credit, 0), 0) * 100) / 100;
  near(bal('1401'), 300, 'سلفة 1,300 − قسطان 1,000');
  near(bal('2201'), 0, 'الرواتب المستحقة مسددة بالكامل');
  const set10 = A.entries.find(e => e.id === 'sal-set:2026-10');
  near(set10.lines.find(l => l.code === '1401').credit, 500);
});

test('مخالصة نهاية الخدمة: باقي القرض دائن 1401 وينقص المصروف نقدًا', () => {
  const ops = { advances: [loan], ledgerEntries: [
    { id: 'eo', kind: 'eos_open', month: '2026-10', date: '2026-10-01', lines: [{ empId: 'e1', amt: 10000, branchId: 'b1' }], total: 10000 },
    { id: 'ep', kind: 'eos_pay', empId: 'e1', name: 'موظف', branchId: 'b1', date: '2026-10-31', endDate: '2026-10-31', entitled: 10000, leavePay: 0, fund: '1201', loanDed: 800 }] };
  const A = E.buildAccounting(org, ops);
  assert.equal(A.balanced, true);
  const pay = A.entries.find(e => e.id === 'eos-pay:ep');
  near(pay.lines.find(l => l.code === '1401').credit, 800);
  near(pay.lines.find(l => l.code === '1201').credit, 9200, 'المصروف = 10,000 − 800');
});

test('بعد نهاية الخدمة: لا قسط في المسير ولا في تسوية الشهر لمن لم يُصرف له راتب', () => {
  const ended = { ...emp, isActive: false, endDate: '2026-10-31' };
  const r = E.payrollRowsOf({ ...org, employees: [ended] }, [loan], [ended], '2026-11')[0];
  near(r.draws, 0); near(r.net, 0);
  const other = { ...emp, id: 'e2', name: 'آخر' };
  const ops = { advances: [loan], ledgerEntries: [
    { id: 'a2', partnerKey: 'emp:e2', date: '2026-11-28', month: '2026-11', kind: 'salary_accrual', debit: 0, credit: 5000 },
    { id: 'p2', partnerKey: 'emp:e2', date: '2026-11-28', month: '2026-11', kind: 'salary_payout', debit: 4900, credit: 0 }] };
  const A = E.buildAccounting({ ...org, employees: [ended, other] }, ops);
  const set = A.entries.find(e => e.id === 'sal-set:2026-11');
  assert.equal((set.lines.find(l => l.code === '1401') || { credit: 0 }).credit, 0, 'خصم 100 للآخر ليس قسط قرض المنتهية خدمته');
  near(set.lines.find(l => l.code === '5201').credit, 100);
});
