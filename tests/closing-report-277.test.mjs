/** v56.277 — الإغلاق اليومي: الفترة والإحصائية والتصدير — بيانات اصطناعية فقط */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clsPeriodRange, clsPeriodLabel, clsFilter, clsStats, clsDetailSpec, clsStatsSpec, clsPdfBody, clsMoney, clsFileName, clsFilterDesc, clsPlain } from '../closing-report-core.js';

const C = (id, date, branchId, status, rev, exp, expected, actual, variance) => ({ id, date, branchId, branchName: branchId === 'b1' ? 'فرع أ' : 'فرع ب', status, totalRevenue: rev, totalExpenses: exp, expectedCashInSafe: expected, actualCashCount: actual, variance, managerName: 'مدير تجريبي' });
const L = [
  C('c1', '2026-11-09', 'b1', 'approved', 1000.10, 100.20, 899.90, 900, 0.10),
  C('c2', '2026-11-09', 'b2', 'draft', 2000.20, 0, 2000.20, 0, 0),
  C('c3', '2026-11-08', 'b1', 'submitted', 500.10, 50, 450.10, 440.10, -10),
  C('c4', '2026-10-31', 'b2', 'approved', 300.30, 0.30, 300, 305, 5),
  C('c5', '2025-12-31', 'b1', 'rejected', 10, 0, 10, 9.5, -0.5),
  { ...C('c6', '2026-11-09', 'b1', 'submitted', 0.1, 0.2, 0, 0, 0), _clrDemoted: true },   // «معتمد» بلا سجل محمي يصل مرحّلًا
];

test('الفترة: يوم، شهر (بآخر يوم صحيح)، سنة، من-إلى، والمدخل الخاطئ لا يخفي شيئًا', () => {
  assert.deepEqual(clsPeriodRange({ mode: 'day', day: '2026-11-09' }), { from: '2026-11-09', to: '2026-11-09' });
  assert.deepEqual(clsPeriodRange({ mode: 'month', month: '2026-02' }), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(clsPeriodRange({ mode: 'month', month: '2028-02' }), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(clsPeriodRange({ mode: 'month', month: '2026-12' }), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(clsPeriodRange({ mode: 'year', year: '2026' }), { from: '2026-01-01', to: '2026-12-31' });
  assert.deepEqual(clsPeriodRange({ mode: 'range', from: '2026-11-30', to: '2026-11-01' }), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(clsPeriodRange({ mode: 'range', from: '2026-11-01', to: '' }), { from: '2026-11-01', to: '' });
  assert.deepEqual(clsPeriodRange({ mode: 'month', month: '2026-13' }), { from: '', to: '' });
  assert.deepEqual(clsPeriodRange({ mode: 'day', day: 'x' }), { from: '', to: '' });
  assert.deepEqual(clsPeriodRange({ mode: 'bogus' }), { from: '', to: '' });
  assert.deepEqual(clsPeriodRange(null), { from: '', to: '' });
  assert.equal(clsPlain(clsPeriodLabel({ mode: 'month', month: '2026-11' })), 'شهر 2026-11');
  assert.equal(clsPlain(clsPeriodLabel({ mode: 'range', from: '2026-11-30', to: '2026-11-01' })), 'من 2026-11-01 إلى 2026-11-30');
  assert.equal(clsPlain(clsPeriodLabel({ mode: 'range', to: '2026-11-30' })), 'حتى 2026-11-30');
  assert.equal(clsPlain(clsPeriodLabel({ mode: 'all' })), 'كل الفترات');
  assert.equal(clsPeriodLabel({ mode: 'month', month: '2026-11' }), 'شهر \u20662026-11\u2069', 'التاريخ معزول اتجاهيًا كي لا يُقلب في RTL');
});

test('التصفية: الفترة والحالة والفرع والبحث وقيد الدور، والترتيب بالأحدث', () => {
  const m = clsPeriodRange({ mode: 'month', month: '2026-11' });
  assert.deepEqual(clsFilter(L, m).map(c => c.id), ['c1', 'c6', 'c2', 'c3']);
  assert.deepEqual(clsFilter(L, { ...clsPeriodRange({ mode: 'year', year: '2026' }), bid: 'b2' }).map(c => c.id), ['c2', 'c4']);
  assert.deepEqual(clsFilter(L, { st: 'approved' }).map(c => c.id), ['c1', 'c4']);
  assert.deepEqual(clsFilter(L, { q: '2025' }).map(c => c.id), ['c5']);
  assert.deepEqual(clsFilter(L, { keep: c => c.status === 'draft' }).map(c => c.id), ['c2']);
  assert.equal(clsFilter(L, {}).length, L.length);
  assert.deepEqual(clsFilter(null, {}), []);
});

test('الإحصائية: المعتمد وغير المعتمد وكل حالة وكل فرع، بالهللة بلا كسور عائمة، ولا تغيّر المدخل', () => {
  const before = JSON.stringify(L);
  const S = clsStats(L);
  assert.equal(JSON.stringify(L), before, 'قراءة فقط');
  assert.deepEqual(S.approved, { n: 2, rev: 1300.4, exp: 100.5, expected: 1199.9, actual: 1205, var: 5.1 });
  assert.deepEqual(S.pending, { n: 4, rev: 2510.4, exp: 50.2, expected: 2460.3, actual: 449.6, var: -10.5 });
  assert.deepEqual(S.all, { n: 6, rev: 3810.8, exp: 150.7, expected: 3660.2, actual: 1654.6, var: -5.4 });
  assert.equal(S.byStatus.submitted.n, 2, 'المعتمد بلا سجل محمي يُحسب مرحّلًا لا معتمدًا');
  assert.deepEqual(Object.keys(S.byStatus), ['approved', 'submitted', 'draft', 'rejected']);
  const b1 = S.byBranch.find(b => b.id === 'b1');
  assert.equal(b1.approved.n, 1); assert.equal(b1.pending.n, 3); assert.equal(b1.all.rev, 1510.3);
  assert.equal(S.byBranch.reduce((a, b) => a + b.all.n, 0), S.all.n);
  // المجموع = المعتمد + غير المعتمد في كل مبلغ
  ['rev', 'exp', 'expected', 'actual', 'var'].forEach(k => assert.equal(Math.round((S.approved[k] + S.pending[k]) * 100), Math.round(S.all[k] * 100), k));
  assert.deepEqual(clsStats([]).all, { n: 0, rev: 0, exp: 0, expected: 0, actual: 0, var: 0 });
  // قيم نصية أو مفقودة لا تكسر المجموع
  assert.equal(clsStats([{ status: 'approved', totalRevenue: '12.5', totalExpenses: undefined, variance: 'x' }]).approved.rev, 12.5);
});

test('مواصفة Excel: التفاصيل مجمعة «معتمد / غير معتمد» ومجاميعها تطابق الإحصائية، والفلاتر مذكورة', () => {
  const ctx = { period: { mode: 'month', month: '2026-11' }, st: 'all', bid: 'b1', branchName: 'فرع أ', q: '' };
  const list = clsFilter(L, { ...clsPeriodRange(ctx.period), bid: 'b1' });
  const D = clsDetailSpec(list, ctx), S = clsStats(list);
  assert.deepEqual(D.groups.map(g => g.label), ['معتمد', 'غير معتمد']);
  assert.equal(D.groups[0].rows.length, S.approved.n); assert.equal(D.groups[1].rows.length, S.pending.n);
  const tot = (rows, k) => Math.round(rows.reduce((a, r) => a + r[k] * 100, 0)) / 100;
  assert.equal(tot(D.groups[1].rows, 'rev'), S.pending.rev);
  assert.ok(D.columns.filter(c => c.type === 'money').every(c => c.total === 'sum'), 'مجاميع بصيغ SUM');
  assert.deepEqual(D.filters.map(([k, v]) => [k, clsPlain(v)]), [['الفترة', 'شهر 2026-11'], ['الحالة', 'كل الحالات'], ['الفرع', 'فرع أ']]);
  assert.equal(D.groups[0].rows[0].status, 'مدقّق ومعتمد');
  // ورقة الإحصائية: لا total:'sum' لأن الأقسام تتداخل
  const SS = clsStatsSpec(S, ctx);
  assert.ok(SS.columns.every(c => !c.total));
  assert.deepEqual(SS.groups.map(g => g.label), ['حسب الاعتماد', 'حسب الحالة', 'حسب الفرع']);
  assert.equal(SS.groups[0].rows[2].rev, S.all.rev);
  // حالة واحدة فقط: لا مجموعة فارغة
  assert.deepEqual(clsDetailSpec(clsFilter(L, { st: 'draft' }), {}).groups.map(g => g.label), ['غير معتمد']);
  assert.deepEqual(clsFilterDesc({ q: 'فرع', st: 'rejected' }).slice(1), [['الحالة', 'مرفوض'], ['الفرع', 'كل الفروع'], ['البحث', 'فرع']]);
});

test('PDF: الجسم يعرض الإحصائية وحسب الفرع والتفاصيل، ويُهرّب النصوص، والسالب بين قوسين', () => {
  const evil = [{ ...L[0], branchName: '<img src=x onerror=alert(1)>' }, L[2], L[3]];
  const html = clsPdfBody(evil, null, { period: { mode: 'all' }, q: '"><script>' });
  assert.ok(!html.includes('<img src=x') && !html.includes('<script>'), 'لا حقن');
  assert.ok(html.includes('&lt;img src=x'));
  assert.ok(html.includes('data-cls-stats') && html.includes('data-cls-detail') && html.includes('data-cls-filters'));
  assert.ok(html.includes('data-cls-branches'), 'أكثر من فرع ⇒ جدول الفروع');
  assert.ok(!clsPdfBody([L[0]], null, {}).includes('data-cls-branches'), 'فرع واحد ⇒ بلا جدول فروع');
  assert.ok(html.includes('(10.00)'));
  assert.equal(clsMoney(-1234.5), '(1,234.50)'); assert.equal(clsMoney(0.1 + 0.2), '0.30');
  assert.ok(clsPdfBody([], null, {}).includes('لا توجد إغلاقات في هذه الفترة'));
  assert.equal(clsFileName({ period: { mode: 'range', from: '2026-11-01', to: '2026-11-30' } }, 'xlsx'), 'الإغلاقات_من_2026-11-01_إلى_2026-11-30.xlsx');
});

test('الشاشة: منتقي الفترة والإحصائية وزرا Excel وPDF موصولة بالدوال النقية، دون أي كتابة جديدة', () => {
  const src = fs.readFileSync(new URL('../mods/closing/Closing.jsx', import.meta.url), 'utf8');
  assert.match(src, /from '\.\.\/\.\.\/closing-report-core\.js'/);
  for (const m of ['day', 'month', 'year', 'range']) assert.ok(src.includes(`value="${m}"`), 'وضع الفترة ' + m);
  assert.ok(src.includes('data-cls-stats') && src.includes('data-cls-xlsx') && src.includes('data-cls-pdf'));
  assert.ok(src.includes('clsFilter(') && src.includes('clsStats(') && src.includes('makeXlsx(') && src.includes('printA4('));
  // الملف الجديد لا يكتب: لا commit ولا setDoc ولا تخزين
  const core = fs.readFileSync(new URL('../closing-report-core.js', import.meta.url), 'utf8');
  assert.ok(!/commit\(|setDoc|updateDoc|localStorage|fetch\(/.test(core));
});

test('رقابة: «معتمد» أرقامه لا تطابق توقيع اعتماده يُحسب غير معتمد ويُنبَّه عليه في الإحصائية والطباعة', () => {
  const bad = { ...L[0], id: 'cx', _clrDigestBad: true };
  const S = clsStats([L[0], bad, L[3]]);
  assert.equal(S.approved.n, 2); assert.equal(S.pending.n, 1); assert.equal(S.sigBad, 1);
  assert.equal(S.byStatus.approved.n, 3, 'الحالة المعروضة تبقى «مدقّق ومعتمد» في تفصيل الحالات');
  assert.deepEqual(clsDetailSpec([bad], {}).groups.map(g => g.label), ['غير معتمد']);
  assert.ok(clsPdfBody([bad], null, {}).includes('data-cls-sigbad'));
  assert.ok(!clsPdfBody([L[0]], null, {}).includes('data-cls-sigbad'));
  assert.match(clsStatsSpec(S, {}).groups.at(-1).label, /لا تطابق توقيع اعتمادها/);
  assert.equal(clsStats(L).sigBad, 0);
});

test('Excel: صيغة المجموع العام لآلاف الإغلاقات المجمّعة تبقى نطاقات قصيرة تحت حد Excel (8192 حرفًا) وتطابق المجموع', async () => {
  const { buildEngine } = await import('./build-engine.mjs'); const E = await buildEngine();
  assert.equal(E.rptSumRanges('C', [9, 10, 11, 14, 15, 20]), 'C9:C11,C14:C15,C20'); assert.equal(E.rptSumRanges('C', []), '0');
  const big = Array.from({ length: 3000 }, (_, k) => ({ id: 'z' + k, date: '2026-' + String(1 + (k % 12)).padStart(2, '0') + '-01', branchId: 'b' + (k % 7), branchName: 'فرع ' + (k % 7), status: ['approved', 'submitted', 'draft'][k % 3], totalRevenue: 1000.01 + k, totalExpenses: 1, expectedCashInSafe: 2, actualCashCount: 2, variance: (k % 5) - 2 }));
  const D = clsDetailSpec(clsFilter(big, {}), {}), X = E.rptXlsxRows({}, D), tot = X.rows[X.rows.length - 1];
  for (const c of tot.filter(x => x && x.f)) assert.ok(c.f.length < 8192, 'طول الصيغة ' + c.f.length);
  assert.equal(tot[2].f.split(',').length, 2, 'نطاق لكل مجموعة'); assert.equal(tot[2].v, clsStats(big).all.rev);
});
