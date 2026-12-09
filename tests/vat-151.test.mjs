/** v56.151 — TX-01 نقل أثر المتأخر، TX-02 ترحيل الرصيد الدائن، TX-03 البند 14. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vatReturn, vatCorrections, vatCarry, vatFig, vatLockOn } from '../vat-core.js';
const E = (id, date, out, inn) => ({ id, date, vat: { out, inn, netSales: out / 0.15, netPurch: inn / 0.15 } });
const close = (id, from, to, R) => ({ id, status: 'posted', vatClose: { from, to, ...R.save } });
test('السيناريو المعاد إنتاجه: إقفال دائن 150، ثم فاتورة متأخرة 300 ⇒ الربع الثاني: 14 = −300، 15 = 150', () => {
  const ent = [E('a', '2026-02-10', 0, 150)], q1 = vatReturn(ent, [], '2026-01-01', '2026-03-31');
  assert.deepEqual([q1.b13, q1.b14, q1.b15, q1.b16], [-150, 0, 0, -150]);
  const C = [close('c1', '2026-01-01', '2026-03-31', q1)], ent2 = [...ent, E('late', '2026-03-20', 0, 300), E('s', '2026-05-01', 1000, 0)];
  const q2 = vatReturn(ent2, C, '2026-04-01', '2026-06-30');
  assert.deepEqual([q2.b13, q2.b14, q2.b15, q2.b16], [1000, -300, 150, 550]);
  assert.deepEqual(q2.lines, [{ code: '2301', debit: 1000, credit: 0 }, { code: '1501', debit: 0, credit: 300 }, { code: '2302', debit: 0, credit: 700 }]);
  const C2 = [...C, close('c2', '2026-04-01', '2026-06-30', q2)], q3 = vatReturn(ent2, C2, '2026-07-01', '2026-09-30');
  assert.deepEqual([q3.b13, q3.b14, q3.b15, q3.b16], [0, 0, 0, 0], 'لا يُصحَّح ولا يُرحَّل مرتين');
});
test('طلب الاسترداد يوقف الترحيل، والإقفال القديم بلا corr يُحسب، والحد ±5000 ينبّه', () => {
  const q1 = vatReturn([E('a', '2026-02-10', 0, 150)], [], '2026-01-01', '2026-03-31'), C = [close('c1', '2026-01-01', '2026-03-31', q1)];
  assert.equal(vatCarry(C, '2026-04-01', ['c1']).total, 0); assert.equal(vatCarry(C, '2026-04-01').total, 150);
  const legacy = [{ id: 'L', status: 'posted', vatClose: { from: '2026-01-01', to: '2026-03-31', out: 0, inn: 150, net: -150 } }];
  const C2 = vatCorrections([E('a', '2026-02-10', 0, 150), E('big', '2026-03-01', 6000, 0)], legacy, '2026-04-01'); assert.equal(C2.net, 6000); assert.equal(C2.over, true);
  assert.deepEqual(vatFig([E('x', '2026-01-05', 15, 0)], '2026-01-01', '2026-01-31'), { out: 15, inn: 0, netSales: 100, netPurch: 0 });
  assert.equal(vatLockOn({}), false); assert.equal(vatLockOn({ vatLockV2: { on: true } }), true);
});
