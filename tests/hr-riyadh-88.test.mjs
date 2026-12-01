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
  M('Leaves', /const cur = td\.slice\(0, 7\)/, 'بطاقة الغياب بلا أجر بشهر الرياض'); M('Leaves', /lvUnpaidMonths\(td, m => fiPaidMonth\(ops, m\)\)/, 'أشهر البطاقة من يوم الرياض');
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

/* v56.88 (قرار المالك 2026-12-01 — 2): بطاقة «غياب بلا أجر» تعرض الشهر السابق (باسمه) مع الحالي حتى يُسجَّل صرف رواتبه (fiPaidMonth — الخيار ب). */
const payout = (month, x = {}) => ({ id: 'le-' + month, partnerKey: 'emp:e1', date: month + '-28', month, kind: 'salary_payout', debit: 1000, credit: 0, ...x });
test('v56.88 lvUnpaidMonths: أول الشهر، منتصف الشهر، حدّ السنة، والمصروف/غير المصروف', () => {
  const none = () => false, all = () => true;
  assert.deepEqual(E.lvUnpaidMonths('2026-12-01', none), ['2026-11', '2026-12'], 'أول الشهر: السابق غير مصروف ⇒ الشهران');
  assert.deepEqual(E.lvUnpaidMonths('2026-12-01', all), ['2026-12'], 'أول الشهر: السابق مصروف ⇒ الحالي وحده');
  assert.deepEqual(E.lvUnpaidMonths('2026-11-15', none), ['2026-10', '2026-11'], 'منتصف الشهر: السابق غير مصروف ما زال يظهر');
  assert.deepEqual(E.lvUnpaidMonths('2026-11-15', m => m === '2026-10'), ['2026-11'], 'منتصف الشهر: صُرف أكتوبر');
  assert.deepEqual(E.lvUnpaidMonths('2027-01-01', none), ['2026-12', '2027-01'], 'حدّ السنة: يناير ⇒ ديسمبر السنة السابقة');
  assert.deepEqual(E.lvUnpaidMonths('2027-01-20', m => m === '2026-12'), ['2027-01'], 'حدّ السنة: صُرف ديسمبر');
  assert.deepEqual(E.lvUnpaidMonths('2026-10-31', m => m === '2026-10'), ['2026-09', '2026-10'], 'صرف الشهر الحالي لا يُسقط السابق — المعيار شهر السابق وحده');
  const asked = []; E.lvUnpaidMonths('2026-03-05', m => { asked.push(m); return false; }); assert.deepEqual(asked, ['2026-02'], 'يُسأل عن الشهر السابق وحده');
  assert.deepEqual(E.lvUnpaidMonths('', none), []); assert.deepEqual(E.lvUnpaidMonths('2026-13-01', none), []); assert.deepEqual(E.lvUnpaidMonths('2026-12-01'), ['2026-11', '2026-12'], 'بلا دالة = غير مصروف');
  assert.equal(E.lvYmLbl('2026-11'), 'نوفمبر 2026'); assert.equal(E.lvYmLbl('2027-01'), 'يناير 2027'); assert.equal(E.lvYmLbl('2026-12'), 'ديسمبر 2026');
});
test('v56.88 lvUnpaidMonths مع fiPaidMonth: قيد صرف غير ملغى وحده يُخفي الشهر السابق — الاستحقاق والصرف الملغى لا', () => {
  const at = (L) => E.lvUnpaidMonths('2026-12-01', m => E.fiPaidMonth({ ledgerEntries: L }, m));
  assert.deepEqual(at([]), ['2026-11', '2026-12']);
  assert.deepEqual(at([{ ...payout('2026-11'), kind: 'salary_accrual', debit: 0, credit: 1000 }]), ['2026-11', '2026-12'], 'ترحيل الاستحقاق وحده لا يكفي (قرار المالك: الصرف)');
  assert.deepEqual(at([payout('2026-11', { status: 'void', voidBy: 'م', voidAt: '2026-12-01T08:00:00Z', voidReason: 'خطأ' })]), ['2026-11', '2026-12'], 'الصرف الملغى ليس صرفًا');
  assert.deepEqual(at([payout('2026-11')]), ['2026-12'], 'صُرفت رواتب نوفمبر ⇒ ديسمبر وحده');
  assert.deepEqual(at([payout('2026-10')]), ['2026-11', '2026-12'], 'صرف شهر آخر لا يؤثر');
});
test('v56.88 الترجمة P57 (b53-unpaidprev.js): نصوص البطاقة الجديدة والقائمة لها إنجليزية', async () => {
  const idx = rd('i18n-en/index.js'); assert.match(idx, /import \* as P57 from '\.\/b53-unpaidprev\.js';/); assert.match(idx, /P55, P56, P57[,\]]/);
  const I = await import('../i18n.js'), B = await import('../i18n-en/b53-unpaidprev.js'); Object.assign(I.EN, B.default); I.EN_RX.unshift(...B.RX);
  const lv = rd('mods/hr/Leaves.jsx');
  for (const k of ['غياب بلا أجر — لمراجعة مُعدّ الرواتب (لا خصم آلي)', 'الشهر الحالي', 'الشهر السابق — لم يُسجَّل صرف رواتبه بعد', 'المادة 80']) { assert.ok(lv.includes(k), 'النص في الشاشة: ' + k); assert.ok(I.trWord(k), k); }
  assert.equal(I.trWord('نوفمبر 2026'), 'Nov 2026');
  assert.equal(I.trWord('موظف · هذا الشهر 3 يوم (الإجمالي 18)'), 'موظف · this month 3 day(s) (total 18)');
  assert.equal(I.trWord('موظف · نوفمبر 2026: 18 يوم (الإجمالي 18)'), 'موظف · Nov 2026: 18 day(s) (total 18)');
  for (const x of [{ art80: 'exceed' }, { art80: 'warn' }]) assert.ok(I.trWord(E.lvArt80Txt(x)), x.art80);
});
