/** v56.102 — دورة حياة الشيك: الانتقالات، التحقق، التفرد، السبب المكتوب، الملخص، وعدم تغيير المدخلات. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chqNew, chqMove, chqNexts, chqOpen, chqCheck, chqSummary, chqDateOk, CHQ_START } from '../cheque-core.js';

const me = { id: 'u1', name: 'المحاسب' };
const base = (x = {}) => ({ dir: 'in', no: '100234', bank: 'الراجحي', amount: 1150.5, dueDate: '2026-12-20', party: 'شركة العميل', branchId: 'b1', ...x });
const mk = (x, list = [], at = '2026-12-01T09:00:00.000Z') => chqNew(base(x), me, 'chq-' + Math.random().toString(36).slice(2, 6), at, list);

test('إنشاء مقبوض ومصدَر: الحالة الأولى والسجل والتقريب لخانتين', () => {
  const a = mk(); assert.equal(a.rec.status, 'registered'); assert.equal(a.rec.amount, 1150.5); assert.equal(a.rec.hist.length, 1); assert.equal(a.rec.hist[0].to, 'registered');
  const b = mk({ dir: 'out', party: 'مورد' }); assert.equal(b.rec.status, CHQ_START.out); assert.equal(b.rec.status, 'issued');
});

test('التحقق: رقم/بنك/مبلغ/تاريخ/طرف مطلوبة؛ صفر وسالب وأكثر من خانتين وتاريخ مستحيل مرفوضة', () => {
  for (const bad of [{ no: '' }, { bank: ' ' }, { amount: 0 }, { amount: -5 }, { amount: 10.005 }, { amount: 2e9 }, { dueDate: '2026-02-30' }, { dueDate: '20/12/2026' }, { party: '' }, { dir: 'x' }])
    assert.notEqual(chqCheck(base(bad)), '', JSON.stringify(bad));
  assert.equal(chqCheck(base()), ''); assert.equal(chqDateOk('2028-02-29'), true); assert.equal(chqDateOk('2027-02-29'), false);
});

test('التفرد: الاتجاه+البنك+الرقم؛ يُسمح بعد الإلغاء وباتجاه آخر', () => {
  const a = mk().rec; assert.match(chqCheck(base(), [a]), /مسجَّل مسبقًا/);
  assert.match(chqCheck(base({ bank: 'الراجحي ' }), [a]), /مسجَّل مسبقًا/, 'مسافة زائدة');
  assert.equal(chqCheck(base({ dir: 'out' }), [a]), '', 'اتجاه آخر'); assert.equal(chqCheck(base({ bank: 'الأهلي' }), [a]), '');
  assert.equal(chqCheck(base(), [{ ...a, status: 'cancelled' }]), '', 'بعد الإلغاء');
});

test('المقبوض: مسجَّل ← مودَع ← محصَّل؛ المرتجع يعود للإيداع أو للعميل؛ لا قفز ولا خروج من النهائي', () => {
  let c = mk().rec; assert.deepEqual(chqNexts(c).sort(), ['cancelled', 'deposited', 'returned']);
  assert.match(chqMove(c, 'cleared', { at: '2026-12-02T00:00:00Z' }).err, /غير مسموح/, 'لا تحصيل قبل الإيداع');
  c = chqMove(c, 'deposited', { by: 'م', at: '2026-12-02T00:00:00Z' }).rec; assert.equal(c.status, 'deposited');
  assert.match(chqMove(c, 'bounced', { at: '2026-12-03T00:00:00Z' }).err, /السبب/, 'الارتجاع يلزمه سبب');
  const bn = chqMove(c, 'bounced', { at: '2026-12-03T00:00:00Z', note: 'رصيد غير كافٍ' }).rec; assert.equal(bn.status, 'bounced'); assert.ok(chqOpen(bn));
  assert.deepEqual(chqNexts(bn).sort(), ['deposited', 'returned']);
  const re = chqMove(bn, 'deposited', { at: '2026-12-05T00:00:00Z' }).rec; const cl = chqMove(re, 'cleared', { at: '2026-12-06T00:00:00Z' }).rec;
  assert.equal(cl.status, 'cleared'); assert.equal(cl.clearedAt, '2026-12-06'); assert.equal(chqOpen(cl), false); assert.deepEqual(chqNexts(cl), []);
  assert.equal(cl.hist.length, 5, 'كل انتقال بسجل'); assert.match(chqMove(cl, 'deposited', { at: '2026-12-07T00:00:00Z' }).err, /غير مسموح/);
});

test('المصدَر: مصدَر ← محصَّل | موقوف ← ملغى؛ لا إيداع للمصدَر؛ الإيقاف والإلغاء بسبب', () => {
  const c = mk({ dir: 'out', party: 'مورد' }).rec; assert.deepEqual(chqNexts(c).sort(), ['cancelled', 'cleared', 'stopped']);
  assert.match(chqMove(c, 'deposited', { at: '2026-12-02T00:00:00Z' }).err, /غير مسموح/);
  assert.match(chqMove(c, 'stopped', { at: '2026-12-02T00:00:00Z' }).err, /السبب/);
  const s = chqMove(c, 'stopped', { at: '2026-12-02T00:00:00Z', note: 'ضياع الشيك' }).rec; assert.deepEqual(chqNexts(s), ['cancelled']);
  assert.equal(chqMove(c, 'cleared', { at: '2026-12-02T00:00:00Z' }).rec.status, 'cleared');
});

test('تاريخ الحدث: لا يسبق التسجيل ولا يقبل صيغة خاطئة؛ والمدخل لا يتغير (نقي)', () => {
  const c = mk().rec; const snap = JSON.stringify(c);
  assert.match(chqMove(c, 'deposited', { at: '2026-12-02T00:00:00Z', date: '2026-11-30' }).err, /قبل تاريخ تسجيل/);
  assert.match(chqMove(c, 'deposited', { at: '2026-12-02T00:00:00Z', date: '2026-13-01' }).err, /غير صالح/);
  chqMove(c, 'deposited', { at: '2026-12-02T00:00:00Z' }); assert.equal(JSON.stringify(c), snap);
  assert.match(chqMove(null, 'deposited').err, /غير موجود/);
});

test('الملخص: المفتوح فقط، المتأخر والمستحق خلال 7 أيام، ومجموع المرتجع، وتجميع دقيق بالهللة', () => {
  const T = '2026-12-10'; const m = (x, st) => ({ ...mk(x).rec, status: st || mk(x).rec.status });
  const L = [m({ no: '1', dueDate: '2026-12-01', amount: 100.1 }), m({ no: '2', dueDate: '2026-12-12', amount: 200.2 }), m({ no: '3', dueDate: '2027-01-01', amount: 300 }),
    m({ no: '4', dir: 'out', party: 'م', dueDate: '2026-12-09', amount: 0.3 }), m({ no: '5', dir: 'out', party: 'م', dueDate: '2026-12-10', amount: 0.1 }),
    m({ no: '6', amount: 999 }, 'cleared'), m({ no: '7', amount: 50 }, 'bounced')];
  const s = chqSummary(L, T);
  assert.equal(s.in.n, 4, 'المسجَّل الثلاثة + المرتجع المفتوح'); assert.equal(s.in.overdue, 1); assert.equal(s.in.overdueAmt, 100.1); assert.equal(s.in.soon, 1); assert.equal(s.in.soonAmt, 200.2);
  assert.equal(s.out.n, 2); assert.equal(s.out.amt, 0.4, '0.3+0.1 بلا خطأ فاصلة'); assert.equal(s.out.overdue, 1); assert.equal(s.out.soon, 1);
  assert.equal(s.bounced, 50); assert.equal(s.bouncedN, 1);
  assert.deepEqual(chqSummary([], T), { in: { n: 0, amt: 0, overdue: 0, overdueAmt: 0, soon: 0, soonAmt: 0 }, out: { n: 0, amt: 0, overdue: 0, overdueAmt: 0, soon: 0, soonAmt: 0 }, bounced: 0, bouncedN: 0 });
});
