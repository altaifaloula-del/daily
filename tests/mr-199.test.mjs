// v56.199 — التقارير الإدارية من الدفاتر (MR-01..04): ربحية الفروع بتوزيع المركز، النمو من إيراد الدفاتر، والتصنيف الصريح
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const accounts = [{ code: '4101', kind: 'rev', name: 'المبيعات' }, { code: '5101', kind: 'exp', name: 'تكلفة المواد الغذائية' }, { code: '5201', kind: 'exp', name: 'الرواتب' }, { code: '5401', kind: 'exp', name: 'إيجار' }, { code: '1201', kind: 'asset', name: 'البنك' }];
const je = (id, date, branchId, lines) => ({ id, date, ...(branchId ? { branchId } : {}), lines });
const L = (code, d, c, branchId) => ({ code, debit: d, credit: c, ...(branchId ? { branchId } : {}) });
const A = { accounts, entries: [
  je('s1', '2026-05-03', 'b1', [L('1201', 60000, 0), L('4101', 0, 60000)]),
  je('s2', '2026-05-04', 'b2', [L('1201', 40000, 0), L('4101', 0, 40000)]),
  je('f1', '2026-05-05', 'b1', [L('5101', 20000, 0), L('1201', 0, 20000)]),
  je('f2', '2026-05-06', 'b2', [L('5101', 15000, 0), L('1201', 0, 15000)]),
  je('hq', '2026-05-10', '', [L('5201', 10000, 0), L('1201', 0, 10000)]),
  je('x', '2026-04-10', 'b1', [L('1201', 50000, 0), L('4101', 0, 50000)]) ] };
const org = { branches: [{ id: 'b1', name: 'الحرازات' }, { id: 'b2', name: 'الخمرة' }] };

test('المفتاح معطّل افتراضيًا', () => { assert.equal(E.mrOn({}), false); assert.equal(E.mrOn({ mrBooks: { on: true } }), true); });

test('ربحية الفروع بالمبيعات: المركز يوزَّع 60/40، ومجموع الصافي = قائمة الدخل', () => {
  const R = E.mrBranchPL(org, A, '2026-05-01', '2026-05-31');
  assert.deepEqual(R.rows.map(r => [r.id, r.rev, r.exp, r.alloc, r.net]), [['b1', 60000, 20000, 6000, 34000], ['b2', 40000, 15000, 4000, 21000]]);
  assert.equal(R.central.net, 0); assert.deepEqual(R.tot, { rev: 100000, exp: 45000, net: 55000 });
  assert.equal(R.rows.reduce((t, r) => t + r.net, 0) + R.central.net + R.unk.net, R.tot.net);
});

test('توزيع يدوي ناقص يُبقي الباقي في المركز، وبلا توزيع يبقى كله فيه', () => {
  const R = E.mrBranchPL({ ...org, ccAlloc: { enabled: true, basis: 'manual', manual: { b1: 50, b2: 30 } } }, A, '2026-05-01', '2026-05-31');
  assert.deepEqual(R.rows.map(r => r.alloc), [5000, 3000]); assert.equal(R.central.net, -2000);
  assert.equal(R.rows.reduce((t, r) => t + r.net, 0) + R.central.net, R.tot.net);
  const N = E.mrBranchPL({ ...org, ccAlloc: { enabled: false } }, A, '2026-05-01', '2026-05-31');
  assert.equal(N.central.net, -10000); assert.equal(N.basis, 'none');
});

test('إيراد الدفاتر للفترة (للنمو)', () => {
  assert.equal(E.mrRevenue(A, '2026-05-01', '2026-05-31'), 100000); assert.equal(E.mrRevenue(A, '2026-04-01', '2026-04-30'), 50000);
});

test('التصنيف: بلا مفتاح يبقى التخمين القديم، ومعه لا تخمين وغير المصنّف ظاهر', () => {
  const ex = [{ code: '5101', name: 'تكلفة المواد الغذائية', amt: 35000 }, { code: '5201', name: 'الرواتب', amt: 10000 }, { code: '5401', name: 'إيجار', amt: 0 }];
  const old = E.mrVarSplit({ costClass: {} }, ex); assert.deepEqual([old.variable, old.fixed, old.complete], [35000, 10000, true]);
  const st = E.mrVarSplit({ mrBooks: { on: true }, costClass: { 5201: 'fixed' } }, ex);
  assert.deepEqual([st.variable, st.fixed, st.uncAmt, st.complete], [0, 10000, 35000, false]); assert.deepEqual(st.unc.map(a => a.code), ['5101'], 'الصفري لا يُعدّ');
  assert.equal(E.mrVarSplit({ mrBooks: { on: true }, costClass: { 5101: 'variable', 5201: 'fixed' } }, ex).complete, true);
});
