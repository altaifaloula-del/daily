// v56.188 — الموازنات الدفعة أ (BU-01، BU-02): المقارنة للشهر ومن أول السنة وللسنة كاملة، والمتبقي، ومجاميع قائمة الدخل
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const org = { branches: [{ id: 'b1', name: 'ف1' }], company: {}, budgetV: { on: true }, budPlus: { on: true } };
const accounts = E.buildAccounting(org, {}).accounts;
const lines = [];
for (let m = 1; m <= 12; m++) lines.push({ code: '4101', month: m, amount: 1000 }, { code: '5198', month: m, amount: 300 }, { code: '5201', month: m, amount: 400 });
const ops = { budgets: [{ id: 'bud1', year: '2026', ver: 1, status: 'approved', lines }] };
const je = (id, date, rev, cogs, sal, extra = {}) => ({ id, date, branchId: 'b1', ...extra, lines: [
  { code: '4101', debit: 0, credit: rev }, { code: '5198', debit: cogs, credit: 0 }, { code: '5201', debit: sal, credit: 0 }, { code: '1101', debit: rev - cogs - sal > 0 ? 0 : cogs + sal - rev, credit: rev - cogs - sal > 0 ? rev - cogs - sal : 0 }] });
const A = { accounts, entries: [je('j1', '2026-01-15', 1100, 350, 400), je('j2', '2026-02-15', 900, 280, 420), je('j3', '2026-03-15', 1200, 320, 400),
  je('jc', '2026-02-28', 5000, 0, 0, { closing: true })] };
const row = (C, code) => C.rows.find(r => r.code === code);
const tot = (C, k) => C.totals.find(t => t.k === k);

test('معطّل افتراضيًا ويتطلب الموازنات بالإصدارات', () => {
  assert.equal(E.budPlusOn({}), false);
  assert.equal(E.budPlusOn({ budPlus: { on: true } }), false);
  assert.equal(E.budPlusOn(org), true);
});

test('الشهر: الانحراف ونسبته، والمتبقي = السنوية − الفعلي من يناير حتى الشهر', () => {
  const C = E.budCompare(org, ops, A, '2026', 2, undefined, 'm');
  const r = row(C, '4101');
  assert.equal(r.budget, 1000); assert.equal(r.actual, 900); assert.equal(r.v, -100); assert.equal(r.pct, -10); assert.equal(r.over, true, 'إيراد دون الموازنة');
  assert.equal(r.annual, 12000); assert.equal(r.remain, 10000, '12,000 − (1,100 + 900)');
  assert.equal(row(C, '5201').over, true); assert.equal(row(C, '5201').v, 20);
});

test('من أول السنة: مجموع الأشهر، وقيد الإقفال خارج الفعلي، ومجاميع قائمة الدخل', () => {
  const C = E.budCompare(org, ops, A, '2026', 2, undefined, 'ytd');
  assert.deepEqual(C.months, [1, 2]);
  assert.equal(row(C, '4101').budget, 2000); assert.equal(row(C, '4101').actual, 2000, 'قيد الإقفال (5,000) خارج الفعلي');
  assert.equal(row(C, '5198').actual, 630); assert.equal(row(C, '5201').actual, 820);
  const cogs = row(C, '5198').cogs;
  assert.equal(tot(C, 'rev').actual, 2000); assert.equal(tot(C, 'rev').budget, 2000);
  assert.equal(tot(C, 'net').budget, 2000 - 600 - 800); assert.equal(tot(C, 'net').actual, 2000 - 630 - 820); assert.equal(tot(C, 'net').v, -50);
  assert.equal(tot(C, 'cogs').actual, cogs ? 630 : 0); assert.equal(tot(C, 'gross').actual, 2000 - (cogs ? 630 : 0));
  assert.equal(tot(C, 'opex').actual, cogs ? 820 : 1450); assert.equal(tot(C, 'net').annual, 12000 - 3600 - 4800);
});

test('السنة كاملة: الموازنة السنوية مقابل كل الفعلي، والمتبقي يبقى حتى الشهر المختار', () => {
  const C = E.budCompare(org, ops, A, '2026', 2, undefined, 'y');
  const r = row(C, '4101');
  assert.equal(r.budget, 12000); assert.equal(r.actual, 3200); assert.equal(r.remain, 10000);
  assert.equal(C.months.length, 12);
});

test('بلا موازنة معتمدة: الفعلي يظهر والموازنة صفر، والحسابات المستبعدة لا تظهر', () => {
  const C = E.budCompare(org, {}, A, '2026', 3, undefined, 'm');
  assert.equal(C.B, null); assert.equal(row(C, '4101').budget, 0); assert.equal(row(C, '4101').actual, 1200); assert.equal(row(C, '4101').pct, null);
  assert.equal(C.rows.some(r => ['4201', '5801', '5150'].includes(r.code)), false);
});
