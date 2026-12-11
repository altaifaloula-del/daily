// v56.190 — الموازنات الدفعة ب (BU-04): الموازنة المرنة بنسبة من مبيعات الفرع، وانحرافا الحجم والكفاءة
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [{ id: 'b1', name: 'ف1' }, { id: 'b2', name: 'ف2' }], company: {}, budgetV: { on: true }, budPlus: { on: true }, budFlex: { on: true } };
const accounts = E.buildAccounting(org, {}).accounts;
const lines = [];
for (let m = 1; m <= 12; m++) lines.push({ code: '4101', month: m, branchId: 'b1', amount: 10000 }, { code: '4101', month: m, branchId: 'b2', amount: 5000 },
  { code: '5198', month: m, branchId: 'b1', pct: 30 }, { code: '5201', month: m, branchId: 'b1', amount: 2000 });
const ops = { budgets: [{ id: 'bud1', year: '2026', ver: 1, status: 'approved', lines }] };
const je = (id, date, br, sales, cogs) => ({ id, date, branchId: br, lines: [{ code: '4101', debit: 0, credit: sales }, { code: '5198', debit: cogs, credit: 0 }, { code: '1101', debit: sales - cogs, credit: 0 }] });
const A = { accounts, entries: [je('j1', '2026-01-10', 'b1', 12000, 3900), je('j2', '2026-01-12', 'b2', 6000, 2500), je('j3', '2026-02-10', 'b1', 8000, 2300)] };
const row = (C, code) => C.rows.find(r => r.code === code);

test('معطّل افتراضيًا ويتطلب المقارنة الموسّعة؛ وبلا المفتاح يُتجاهل سطر النسبة', () => {
  assert.equal(E.budFlexOn({ budFlex: { on: true } }), false);
  assert.equal(E.budFlexOn(org), true);
  const off = { ...org, budFlex: { on: false } };
  const C = E.budCompare(off, ops, A, '2026', 1, undefined, 'm');
  assert.equal(row(C, '5198').budget, 0); assert.equal(row(C, '5198').isFlex, false); assert.equal(C.flex, false);
  assert.equal(E.budMonthMap(ops.budgets[0], 1, undefined)['5198'], undefined, 'سطر النسبة بلا مبلغ ثابت');
});

test('يناير: الثابتة 30% من المبيعات المُوازَنة للفرع، والمرنة 30% من الفعلية، وانحرافا الحجم والكفاءة', () => {
  const C = E.budCompare(org, ops, A, '2026', 1, undefined, 'm');
  const r = row(C, '5198');
  assert.equal(r.isFlex, true); assert.equal(r.flexPct, 30);
  assert.equal(r.budget, 3000, '30% × 10,000 (مبيعات الفرع 1 المُوازَنة فقط)');
  assert.equal(r.flex, 3600, '30% × 12,000 الفعلية للفرع 1 (مبيعات الفرع 2 خارج القاعدة)');
  assert.equal(r.vol, 600); assert.equal(r.actual, 6400, 'الفعلي لكل الفروع حين لا فرع مختار');
  assert.equal(r.eff, 2800); assert.equal(r.over, true);
  assert.equal(C.flex, true);
});

test('فرع 1 وحده: الكفاءة تقيس إنفاق الفرع على مبيعاته', () => {
  const C = E.budCompare(org, ops, A, '2026', 1, 'b1', 'm');
  const r = row(C, '5198');
  assert.equal(r.budget, 3000); assert.equal(r.flex, 3600); assert.equal(r.actual, 3900); assert.equal(r.vol, 600); assert.equal(r.eff, 300);
  const C2 = E.budCompare(org, ops, A, '2026', 2, 'b1', 'm'); const r2 = row(C2, '5198');
  assert.equal(r2.flex, 2400); assert.equal(r2.vol, -600, 'مبيعات أقل من الموازنة'); assert.equal(r2.eff, -100); assert.equal(r2.over, false, 'إنفاق أقل من المرنة');
});

test('من أول السنة والسنوية، والمجاميع، والخريطة الشهرية للتنبيهات', () => {
  const C = E.budCompare(org, ops, A, '2026', 2, 'b1', 'ytd'); const r = row(C, '5198');
  assert.equal(r.budget, 6000); assert.equal(r.flex, 6000); assert.equal(r.actual, 6200); assert.equal(r.vol, 0); assert.equal(r.eff, 200);
  assert.equal(r.annual, 36000, '30% × 120,000');
  const rev = C.totals.find(t => t.k === 'rev'); assert.equal(rev.flex, rev.actual, 'المبيعات المرنة = الفعلية'); assert.equal(rev.eff, 0);
  const net = C.totals.find(t => t.k === 'net'); assert.equal(net.flex, rev.actual - r.flex - 4000, 'المرن: المبيعات الفعلية − تكلفة مرنة − رواتب ثابتة (2,000 × 2)');
  const M = E.budMonthFlexMap(org, ops, A, ops.budgets[0], '2026', 1, undefined);
  assert.equal(M['5198'], 3600); assert.equal(M['5201'], 2000);
});

test('اعتماد إصدار فيه سطور نسبة فقط مقبول', () => {
  const me = { id: 'o', name: 'المالك', role: 'finance_department' };
  const d = { budgets: [{ id: 'x', year: '2027', ver: 1, status: 'submitted', by: 'م', byId: 'acc', lines: [{ code: '5198', month: 1, pct: 30 }] }] };
  const r = E.budApprove(d, 'x', me); assert.ok(r.next, r.err);
});
