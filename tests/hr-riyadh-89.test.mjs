/**
 * v56.89 (قرار المالك 2026-12-01): استكمال يوم الرياض في الموارد البشرية بعد مراجعة المحاسبة على v56.88 —
 * (1) الترحيل التلقائي لاستحقاق رواتب الشهر السابق يحدد اليوم والشهر بتوقيت الرياض (attToday) أيًّا كان توقيت الجهاز؛
 *     القيود الدورية (ليست موارد بشرية) بلا تغيير.
 * (2) مهلة التظلم في الإجراءات التصحيحية: تاريخ القرار (decidedAt، طابع UTC) يُقرأ بيوم الرياض (attDay) كاليوم الحالي td.
 * المبالغ ومنطق الترحيل بلا تغيير. كل البيانات وهمية.
 */
import { test, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const rd = (f) => fs.readFileSync(f, 'utf8');

test('v56.89 (1): الترحيل التلقائي لاستحقاق الرواتب بيوم الرياض — والقيود الدورية كما هي', () => {
  const src = rd('App.jsx'), i = src.indexOf("kp = 'mq:payacc:' + ptd");
  assert.ok(i > 0, 'مفتاح «مرة يوميًا» بيوم الرياض');
  const blk = src.slice(src.lastIndexOf('useEffect(() => {', i), src.indexOf('if (!C.recurring) return;', i));
  assert.match(blk, /const ptd = attToday\(\), kp = 'mq:payacc:' \+ ptd;/);
  // v56.250 (HR-02): يوم التشغيل والشهر السابق يحسبهما autoPayrollPlan من ptd (يوم الرياض)
  assert.match(blk, /const PP = autoPayrollPlan\(orgNow\.current, ops, ptd\);/, 'القرار من يوم الرياض');
  const fn = src.slice(src.indexOf('function autoPayrollPlan('), src.indexOf('const autoPayrollMsg'));
  assert.match(fn, /Number\(ptd\.slice\(8, 10\)\) < C\.payrollDay/, 'يوم التشغيل بالرياض');
  assert.match(fn, /const pm = prevMonthOf\(ptd\);/, 'الشهر السابق بالرياض');
  assert.doesNotMatch(blk.slice(blk.indexOf('const ptd')), /\btoday\(\)|prevMonthOf\(td\)|\btd\.slice\(8, 10\)/, 'لا يوم جهاز في كتلة الرواتب');
  const rest = src.slice(src.indexOf('if (!C.recurring) return;', i), src.indexOf('if (!C.recurring) return;', i) + 600);
  assert.match(rest, /'mq:recur:' \+ td/, 'القيود الدورية بلا تغيير (td)');
});

test('v56.89 (1) سلوك: أول الشهر بالرياض 01:00 على جهاز UTC — الشهر السابق نوفمبر لا أكتوبر', () => {
  const TZ0 = process.env.TZ;
  try {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-30T22:00:00Z') });
    for (const tz of ['UTC', 'Asia/Riyadh', 'America/New_York']) { process.env.TZ = tz;
      const ptd = E.attToday(); assert.equal(ptd, '2026-12-01', tz);
      assert.equal(Number(ptd.slice(8, 10)), 1, tz + ': يوم التشغيل 1');
      assert.equal(E.prevMonthOf(ptd), '2026-11', tz + ': الشهر السابق نوفمبر');
    }
    process.env.TZ = 'UTC'; assert.equal(E.prevMonthOf(E.today()), '2026-10', 'جهاز UTC: يوم الجهاز كان يختار أكتوبر');
    mock.timers.reset();
    // على جهاز الرياض: يوم الرياض = يوم الجهاز في كل لحظة (السلوك بلا تغيير)
    process.env.TZ = 'Asia/Riyadh';
    for (const at of ['2026-11-30T20:59:59Z', '2026-11-30T21:00:00Z', '2026-12-31T21:00:00Z', '2027-03-05T09:00:00Z']) {
      mock.timers.enable({ apis: ['Date'], now: Date.parse(at) }); assert.equal(E.attToday(), E.today(), at); mock.timers.reset(); }
  } finally { mock.timers.reset(); if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0; }
});

test('v56.89 (2): مهلة التظلم — تاريخ القرار بيوم الرياض (attDay) لا تاريخ UTC', () => {
  const src = rd('mods/hr/Corrective.jsx'), code = src.replace(/\/\/.*$/gm, '');
  assert.match(code, /daysBetween\(attDay\(r\.decidedAt\), td\) <= objectionDays/);
  assert.doesNotMatch(code, /\(r\.decidedAt \|\| ''\)\.slice\(0, 10\)/);
  assert.match(code, /\battDay\b[^}]*\} from '\.\.\/\.\.\/App\.jsx'/, 'attDay مستورد من النواة');
  assert.match(code, /const td = attToday\(\);/, 'اليوم الحالي بالرياض (v56.88)');
  // قرار صدر 00:30 بالرياض يوم 1 ديسمبر (= 21:30Z يوم 30 نوفمبر): يومه بالرياض 1 ديسمبر، فاليوم الأول من المهلة صفر لا واحد
  assert.equal(E.attDay('2026-11-30T21:30:00.000Z'), '2026-12-01');
  assert.equal('2026-11-30T21:30:00.000Z'.slice(0, 10), '2026-11-30', 'القراءة القديمة كانت تُنقص يومًا من المهلة');
  assert.equal(E.attDay('2026-12-01T12:00:00.000Z'), '2026-12-01', 'خارج 00:00–03:00 لا فرق');
  assert.equal(E.attDay(''), '', 'قرار بلا تاريخ: كما قبل (فارغ)');
});
