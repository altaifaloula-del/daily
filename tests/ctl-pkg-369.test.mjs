// v56.369 — قرار المجلس 1: حزمة الضوابط الموصى بها بتاريخ سريان (org.ctlPkg، مطفأة افتراضيًا)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CTL_PKG_KEYS, ctlPkgCfg, ctlPkgRows, ctlPkgDefaultFrom, ctlPkgScheduleErr, ctlPkgDue, ctlPkgPlan, ctlPkgApply } from '../ctl-pkg.js';

const ctx = { today: '2027-01-01', at: '2027-01-01T06:00:00Z', by: 'المالك', approvers: 1 };

test('مطفأة افتراضيًا: لا جدولة، ولا موعد، والتطبيق مرفوض', () => {
  assert.equal(ctlPkgCfg({}).on, false); assert.equal(ctlPkgDue({}, '2030-01-01'), false);
  assert.equal(ctlPkgApply({}, ctx).err, 'لا حزمة مجدولة');
  assert.ok(ctlPkgRows({}).every(r => r.on === false), 'كل الضوابط مطفأة في منشأة فارغة');
});

test('الجدولة: التاريخ الافتراضي أول الشهر القادم، ولا تاريخ ماضٍ ولا داخل فترة مقفلة', () => {
  assert.equal(ctlPkgDefaultFrom('2026-12-19'), '2027-01-01'); assert.equal(ctlPkgDefaultFrom('2026-03-31'), '2026-04-01');
  assert.match(ctlPkgScheduleErr('2026-12-18', CTL_PKG_KEYS, '2026-12-19', ''), /لا يسبق اليوم/);
  assert.match(ctlPkgScheduleErr('2027-01-01', CTL_PKG_KEYS, '2026-12-19', '2027-01'), /فترة مقفلة/);
  assert.match(ctlPkgScheduleErr('2027-01-01', [], '2026-12-19', ''), /واحدًا على الأقل/);
  assert.equal(ctlPkgScheduleErr('2027-01-01', CTL_PKG_KEYS, '2026-12-19', '2026-11'), '');
});

test('قبل التاريخ لا يُطبَّق شيء، ومن التاريخ تُكتب المفاتيح بأشكال بطاقاتها', () => {
  const org = { ctlPkg: { from: '2027-01-01', keys: CTL_PKG_KEYS } };
  assert.equal(ctlPkgDue(org, '2026-12-31'), false); assert.match(ctlPkgApply(org, { ...ctx, today: '2026-12-31' }).err, /لم يحن/);
  assert.equal(ctlPkgDue(org, '2027-01-01'), true);
  const r = ctlPkgApply(org, ctx); assert.equal(r.err, undefined); const o = r.org;
  assert.deepEqual(o.cvAppr.ranges, [{ from: '2027-01-01', at: ctx.at, pkg: true }]);
  assert.equal(o.sodCtl.supPay, true); assert.equal(o.sodCtl.payroll, true); assert.equal(o.sodCtl.jeFuture, true); assert.equal(o.sodCtl.salary, undefined, 'تعديل الرواتب خارج الحزمة');
  assert.equal(o.icCtl.on, true); assert.equal(o.jeCtl.on, true); assert.equal(o.vatLockV2, undefined, 'حماية الإقرارات خارج الحزمة (تنقل فروق سابقة للإقرار القادم)');
  assert.deepEqual(o.closeList, { on: true, from: '2027-01' });
  assert.ok(ctlPkgRows(o).every(x => x.on), 'كل البنود مفعّلة بعد التطبيق');
  assert.equal(o.loyPii, undefined); assert.equal(o.finRecords, undefined); assert.equal(o.finStrict, undefined); assert.equal(o.coaV2, undefined);
  assert.equal(ctlPkgDue(o, '2027-02-01'), false); assert.match(ctlPkgApply(o, ctx).err, /من قبل/);
});

test('لا يُطفئ ولا يكرر المفعّل أصلًا، ويحترم البنود المختارة، ويحفظ إعدادات البطاقات', () => {
  const org = { ctlPkg: { from: '2027-01-01', keys: ['cvAppr', 'jeCtl', 'closeList'] }, cvAppr: { ranges: [{ from: '2026-06-01', at: 'x' }] }, closeList: { on: true, from: '2026-05' }, jeCtl: { per: 'm' }, sodCtl: { salary: true } };
  const P = ctlPkgPlan(org, 1); assert.deepEqual(P.add, ['jeCtl']); assert.deepEqual(P.already, ['cvAppr', 'closeList']);
  const o = ctlPkgApply(org, ctx).org;
  assert.equal(o.cvAppr.ranges.length, 1, 'لا نطاق مكرر'); assert.equal(o.closeList.from, '2026-05', 'تاريخ القائمة السابق باقٍ');
  assert.deepEqual(o.jeCtl, { per: 'm', on: true }); assert.equal(o.icCtl, undefined, 'غير مختار'); assert.deepEqual(o.sodCtl, { salary: true });
  assert.deepEqual(o.ctlPkg.applied, ['jeCtl']);
});

test('بنود مجهولة في الإعداد تُهمل', () => {
  assert.deepEqual(ctlPkgCfg({ ctlPkg: { from: '2027-01-01', keys: ['finStrict', 'jeCtl'] } }).keys, ['jeCtl']);
});

test('بلا معتمد ثانٍ: تُؤجَّل ضوابط الشخص الثاني ولا تُكتب، ويُفعَّل الباقي', () => {
  const org = { ctlPkg: { from: '2027-01-01', keys: CTL_PKG_KEYS } };
  const r = ctlPkgApply(org, { ...ctx, approvers: 0 });
  assert.deepEqual(r.held, ['cvAppr', 'sodSupPay', 'sodPayroll', 'icCtl']); assert.deepEqual(r.add, ['sodJeFuture', 'jeCtl', 'closeList']);
  assert.equal(r.org.cvAppr, undefined); assert.equal(r.org.icCtl, undefined); assert.deepEqual(r.org.sodCtl, { jeFuture: true, at: ctx.at, by: ctx.by });
  assert.deepEqual(r.org.ctlPkg.held, r.held);
  assert.match(ctlPkgApply({ ctlPkg: { from: '2027-01-01', keys: ['icCtl'] } }, { ...ctx, approvers: 0 }).err, /لا معتمد ثانٍ/);
});

test('اعتماد السندات لا يتداخل مع نطاق أُغلق اليوم أو بعده', () => {
  const org = { ctlPkg: { from: '2027-01-01', keys: ['cvAppr'] }, cvAppr: { ranges: [{ from: '2026-06-01', to: '2027-01-01', at: 'x' }] } };
  assert.equal(ctlPkgApply(org, ctx).org.cvAppr.ranges[1].from, '2027-01-02');
});
