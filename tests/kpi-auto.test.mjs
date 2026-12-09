/** اقتراح مؤشرات الأداء من البيانات: معطّل افتراضيًا، بمعادلتي المنصة القائمتين، وغياب البيانات ليس صفرًا. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KPI_AUTO_LIMIT, kpiAutoKind, kpiAutoOn, kpiCsat, kpiMonthRange, kpiWaste } from '../kpi-auto-core.js';
test('معطّل افتراضيًا، ومؤشران فقط بوحدة %', () => { assert.equal(kpiAutoOn({}), false); assert.equal(kpiAutoOn(null), false); assert.equal(kpiAutoOn({ kpiAuto: { on: true } }), true);
  assert.equal(kpiAutoKind({ id: 'csat', unit: '%' }), 'csat'); assert.equal(kpiAutoKind({ id: 'waste', unit: 'ريال' }), ''); assert.equal(kpiAutoKind({ id: 'cash_var', unit: '%' }), ''); });
test('حدود الشهر بتوقيت الرياض', () => { const [a, b] = kpiMonthRange('2026-12'); assert.equal(new Date(a).toISOString(), '2026-11-30T21:00:00.000Z'); assert.equal(new Date(b).toISOString(), '2026-12-31T21:00:00.000Z');
  for (const x of ['2026-13', '', null, '2026-1']) assert.equal(kpiMonthRange(x), null); });
test('رضا العملاء: 3 من 4 بمتوسط 4 فأكثر = 75%', () => { assert.deepEqual(kpiCsat([5, 4, 4.2, 3.9]), { value: 75, n: 4 }); assert.equal(kpiCsat([1, 2]).value, 0);
  assert.match(kpiCsat([]).err, /لا تقييمات/); assert.match(kpiCsat([0, NaN]).err, /لا تقييمات/); assert.match(kpiCsat(Array(KPI_AUTO_LIMIT).fill(5)).err, /حد القراءة/); });
test('نسبة الهدر: 250 ÷ 10,000 = 2.5% للفرع والشهر وحدهما', () => {
  const W = [{ branchId: 'b1', date: '2026-12-01', val: 200 }, { branchId: 'b1', date: '2026-12-31', val: 50 }, { branchId: 'b2', date: '2026-12-01', val: 999 }, { branchId: 'b1', date: '2026-11-30', val: 999 }];
  const C = [{ branchId: 'b1', date: '2026-12-01', totalRevenue: 6000 }, { branchId: 'b1', date: '2026-12-02', totalRevenue: 4000 }, { branchId: 'b2', date: '2026-12-02', totalRevenue: 5 }];
  assert.deepEqual(kpiWaste(W, C, 'b1', '2026-12'), { value: 2.5, waste: 250, sales: 10000, n: 2 });
  assert.match(kpiWaste([], C, 'b1', '2026-12').err, /لا هدر/); assert.match(kpiWaste(W, [], 'b1', '2026-12').err, /لا مبيعات/); assert.ok(kpiWaste(W, C, '', '2026-12').err); });
