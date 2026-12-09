/** v56.147 — مصفوفة الميزان: ستة أعمدة متوازنة، والمجموعات، والمقارنة. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { tbMatrix, tbGroups, tbNet, tbSum } from '../gl-core.js';
let E; before(async () => { E = await buildEngine(); });
const L = (code, debit, credit) => ({ code, debit, credit }), J = (id, date, lines) => ({ id, date, title: id, status: 'posted', lines });
const ops = { journalManual: [J('o', '2025-01-01', [L('1201', 5000, 0), L('3101', 0, 5000)]), J('s', '2025-06-01', [L('1201', 1000, 0), L('4101', 0, 1000)]), J('x', '2025-07-01', [L('5199', 300, 0), L('1201', 0, 300)]),
  J('a', '2026-02-01', [L('5199', 200, 0), L('2101', 0, 200)]), J('b', '2026-03-01', [L('1201', 900, 0), L('4101', 0, 900)]), J('r', '2026-04-01', [L('2101', 200, 0), L('1201', 0, 200)])] };
test('الأعمدة الستة: أول المدة وآخرها متوازنان، والرصيد على جانب واحد، والقديم في سطر غير مقفل', () => {
  const A = E.buildAccounting({ branches: [], company: {} }, ops), T = tbMatrix(A.entries, A.accounts, { from: '2026-01-01', to: '2026-12-31', plFrom: '2026-01-01' });
  const t = T.tot; assert.equal(t.oD, t.oC); assert.equal(t.mD, t.mC); assert.equal(t.cD, t.cC); assert.deepEqual([t.oD, t.mD, t.cD], [5700, 1300, 6600]);
  const r = (c) => T.rows.find(x => x.code === c); assert.deepEqual([r('1201').oD, r('1201').cD, r('1201').cC], [5700, 6400, 0]); assert.equal(r('2101').cC + r('2101').cD, 0, 'سُدّد');
  assert.deepEqual([r('4101').oC, r('4101').cC], [0, 900]); assert.equal(T.rows.find(x => x.upl).oC, 700); assert.ok(T.rows.every(x => !(x.cD && x.cC) && !(x.oD && x.oC)));
});
test('المقارنة بصافي آخر المدة بطبيعة الحساب، والمجموعات تجمع إلى الإجمالي', () => {
  const A = E.buildAccounting({ branches: [], company: {} }, ops), P = tbMatrix(A.entries, A.accounts, { from: '2025-01-01', to: '2025-12-31', plFrom: '2025-01-01' });
  assert.equal(tbNet(P.rows.find(x => x.code === '4101')), 1000); assert.equal(tbNet(P.rows.find(x => x.code === '1201')), 5700); assert.equal(tbNet(null), 0);
  const T = tbMatrix(A.entries, A.accounts, { from: '2026-01-01', to: '2026-12-31', plFrom: '2026-01-01' }), G = tbGroups(T.rows, (r) => r.kind + 'g');
  assert.deepEqual(G.map(g => g.kind), ['asset', 'liab', 'equity', 'rev', 'exp']); assert.deepEqual(tbSum(G.map(g => g.tot)), T.tot);
});
