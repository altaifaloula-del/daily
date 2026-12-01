/**
 * v56.88 (قرار المالك 2026-11-30/12-01 — 1): كل شاشات الموارد البشرية والرواتب والإجازات والمهام والنقاط والأداء تفتح على يوم/شهر الرياض
 * (attToday) مستقلًا عن منطقة الجهاز — كما الحضور في v56.83/v56.87. «اليوم/الشهر الحالي» فقط: الافتراضيات وقرارات «مستقبلي/حالي»؛
 * أوقات الإنشاء المخزّنة (nowISO) تبقى UTC كما هي، والمبالغ ومنطق الترحيل بلا تغيير.
 * الحالة الحرجة: الرياض 2026-12-01 01:08 = 2026-11-30T22:08Z — جهاز UTC يرى 30 نوفمبر.
 * كل البيانات وهمية.
 */
import { test, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const rd = (f) => fs.readFileSync(f, 'utf8');
// استدعاء today() بيوم الجهاز (لا attToday() ولا x.today())
const DEV_TODAY = /(?<![\w.])today\(\)/;

/** الشاشات (قرار المالك 1 — القائمة المعطاة + ما وُجد بالبحث في mods/hr) */
const SCREENS = ['Leaves', 'Payroll', 'PayrollMuster', 'EmployeeFile', 'ESign', 'HrDashboard', 'PerfSnap', 'Performance', 'PointsLedger', 'Rewards', 'RoleKpi', 'Tasks', 'ShiftEngine', 'Workforce',
  'Corrective', 'Training', 'HrMaster', 'Attendance', 'OvertimeSheet'];

test('v56.88: لا شاشة موارد بشرية/رواتب/إجازات/مهام/نقاط/أداء تستدعي today() بيوم الجهاز — attToday() مستورد من النواة', () => {
  for (const s of SCREENS) {
    const src = rd('mods/hr/' + s + '.jsx'), code = src.replace(/\/\/.*$/gm, '');   // بلا التعليقات
    assert.doesNotMatch(code, DEV_TODAY, s + ': today() بيوم الجهاز');
    assert.doesNotMatch(code, /toISOString\(\)\.slice\(0, (7|10)\)/, s + ': شريحة UTC لليوم/الشهر');
    assert.match(src, /import \{[^}]*\battToday\b[^}]*\} from '\.\.\/\.\.\/App\.jsx'/, s + ': يستورد attToday');
  }
});

test('v56.88: افتراضي اليوم/الشهر لكل شاشة = يوم/شهر الرياض (attToday)', () => {
  const M = (f, re, why) => assert.match(rd('mods/hr/' + f + '.jsx'), re, f + ': ' + why);
  M('Leaves', /const \[month, setMonth\] = useState\(attToday\(\)\.slice\(0, 7\)\)/, 'شهر المخصص'); M('Leaves', /const td = attToday\(\);/, 'اليوم');
  M('Leaves', /lvUnpaidFor\(ops, td\.slice\(0, 7\)/, 'بطاقة الغياب بلا أجر بشهر الرياض');
  M('Payroll', /const \[month, setMonth\] = useState\(attToday\(\)\.slice\(0, 7\)\)/, 'شهر المسير');
  M('PayrollMuster', /const \[month, setMonth\] = useState\(attToday\(\)\.slice\(0, 7\)\)/, 'شهر الكشف');
  M('EmployeeFile', /const \[ym, setYm\] = useState\(attToday\(\)\.slice\(0, 7\)\)/, 'حتى شهر'); M('EmployeeFile', /setYm\(ev\.target\.value \|\| attToday\(\)\.slice\(0, 7\)\)/, 'مسح الشهر');
  for (const f of ['ESign', 'HrDashboard', 'PerfSnap', 'Performance', 'PointsLedger', 'Rewards', 'RoleKpi']) M(f, /const \[ym, setYm\] = useState\(\(\) => attToday\(\)\.slice\(0, 7\)\)/, 'الشهر الافتراضي');
  M('PerfSnap', /const td = attToday\(\);/, 'اليوم');
  M('PointsLedger', /date: attToday\(\) \}\);/, 'تاريخ الحركة اليدوية'); M('PointsLedger', /date: entF\.date \|\| attToday\(\)/, 'تاريخ الحركة عند الحفظ');
  M('Rewards', /month: attToday\(\)\.slice\(0, 7\) \}\)/, 'شهر الطلب');
  M('Tasks', /dueDate: attToday\(\), priority/, 'تاريخ الاستحقاق'); M('Tasks', /weekdayOf\(attToday\(\)\)/, 'قوالب اليوم'); M('Tasks', /c\.date === attToday\(\)\)/, 'إنجازات اليوم');
  M('Tasks', /a\.dueDate <= attToday\(\)/, 'المهام المفتوحة حتى اليوم'); M('Tasks', /date: attToday\(\), doneAt: nowISO\(\)/, 'يوم الإنجاز (وقته nowISO كما هو)');
  M('Tasks', /useState\(attToday\(\)\);\n\s*const \[repTo, setRepTo\] = useState\(attToday\(\)\)/, 'تقرير من/إلى');
  M('ShiftEngine', /const \[weekStart, setWeekStart\] = useState\(\(\) => attToday\(\)\)/, 'أسبوع الجدول');
  M('Workforce', /useState\(\(\) => addDays\(attToday\(\), -6\)\)/, 'آخر 7 أيام');
  M('Corrective', /const td = attToday\(\);/, 'اليوم'); M('Training', /const td = attToday\(\);/, 'اليوم');
  M('HrMaster', /endDate: attToday\(\)/, 'تاريخ الإيقاف'); M('HrMaster', /hireDate: attToday\(\)/, 'تاريخ التعيين الافتراضي');
  // السلفة/الخصم من شاشة الرواتب (AdvanceForm في النواة)
  const app = rd('App.jsx'), a = app.slice(app.indexOf('function AdvanceForm('), app.indexOf('function AuditView('));
  assert.match(a, /date: attToday\(\), type: 'advance'/, 'AdvanceForm: التاريخ الافتراضي'); assert.doesNotMatch(a, DEV_TODAY);
  // nowISO لأوقات الإنشاء بلا تغيير (UTC)
  assert.match(rd('mods/hr/PointsLedger.jsx'), /createdAt: nowISO\(\)/); assert.match(rd('mods/hr/Tasks.jsx'), /createdAt: nowISO\(\)/);
});

test('v56.88: حراس مسير الرواتب ومخصص نهاية الخدمة — مصدر «الشهر الحالي/المستقبلي» وحده تغيّر (المبالغ ومنطق الترحيل كما هي)', () => {
  const p = rd('mods/hr/Payroll.jsx');
  assert.match(p, /const cur = attToday\(\)\.slice\(0, 7\);\n\s*while \(m < cur && out\.length < 36\)/, 'أشهر المخصص المعلّقة حتى الشهر الحالي');
  assert.match(p, /if \(month > attToday\(\)\.slice\(0, 7\)\) return say\('لا يُرحَّل شهر مستقبلي', 'no'\);/, 'منع ترحيل شهر مستقبلي');
  assert.match(p, /setEosStart\(\{ month: attToday\(\)\.slice\(0, 7\), post: true \}\)/, 'بداية المخصص الافتراضية');
  assert.match(p, /disabled=\{EOS\.months\.has\(month\) \|\| month < EOS\.from \|\| month > attToday\(\)\.slice\(0, 7\)\}/, 'زر الترحيل معطّل للشهر المستقبلي');
  assert.match(p, /!periodLocked\(org, attToday\(\)\)/, 'التسوية: الفترة الحالية مفتوحة');
  assert.match(p, /month: attToday\(\)\.slice\(0, 7\) \+ '~trueup', date: attToday\(\)/, 'قيد التسوية بتاريخ اليوم');
  assert.match(p, /let payD = attToday\(\);/, 'تاريخ صرف الرواتب الافتراضي'); assert.match(p, /const D = \(f\.payDate \|\| attToday\(\)\);/, 'تاريخ صرف المخالصة الافتراضي');
  // المبالغ والقيود بلا تغيير (عيّنة): تاريخ الاستحقاق ونهاية الشهر
  assert.match(p, /date: month \+ '-28', month, kind: 'salary_accrual'/); assert.match(p, /const D = monthEnd\(month\); if \(periodLocked\(org, D\)\)/);
});

/* السلوك: نفس منطق الحارس بالقيم — جهاز بأي منطقة عند الرياض 01:08 أول ديسمبر */
test('v56.88 حافة 00:00–03:00 بالرياض: الشهر الحالي = شهر الرياض على أي منطقة جهاز، ومطابق لـ today() على جهاز الرياض', () => {
  const TZ0 = process.env.TZ;
  try {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-30T22:08:00Z') });
    for (const tz of ['UTC', 'Asia/Riyadh', 'America/New_York', 'Asia/Tokyo']) { process.env.TZ = tz;
      const cur = E.attToday().slice(0, 7); assert.equal(cur, '2026-12', tz);
      assert.equal('2026-12' > cur, false, tz + ': ديسمبر ليس شهرًا مستقبليًا (حارس postEos)'); assert.equal('2027-01' > cur, true, tz + ': يناير مستقبلي');
    }
    process.env.TZ = 'UTC'; assert.equal(E.today().slice(0, 7), '2026-11', 'جهاز UTC: الحارس القديم كان يمنع ترحيل ديسمبر ويفتح الشاشة على نوفمبر');
    mock.timers.reset();
    // جهاز بتوقيت الرياض: attToday() = today() في كل ساعات اليوم (السلوك القائم بلا تغيير)
    process.env.TZ = 'Asia/Riyadh';
    for (const at of ['2026-11-30T20:59:59Z', '2026-11-30T21:00:00Z', '2026-11-30T23:59:00Z', '2026-12-01T00:30:00Z', '2026-12-01T12:00:00Z', '2026-12-31T21:00:00Z', '2027-02-28T20:30:00Z']) {
      mock.timers.enable({ apis: ['Date'], now: Date.parse(at) }); assert.equal(E.attToday(), E.today(), at); mock.timers.reset(); }
  } finally { mock.timers.reset(); if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0; }
});
