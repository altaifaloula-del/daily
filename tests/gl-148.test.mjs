/** v56.148 — GL-06 أستاذ كل الحسابات في ملف واحد، وGL-07 معاينة الميزان مع غير المرحّل. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { tbMatrix, jePendEnts, tbPendNet, glBook } from '../gl-core.js';
let E; before(async () => { E = await buildEngine(); });
const L = (code, debit, credit) => ({ code, debit, credit }), J = (id, date, lines, status = 'posted') => ({ id, date, title: id, status, lines });
const ops = { journalManual: [J('a', '2026-01-05', [L('1201', 1000, 0), L('3101', 0, 1000)]), J('b', '2026-02-01', [L('5199', 250, 0), L('1201', 0, 250)]),
  J('p', '2026-03-01', [L('5199', 400, 0), L('2101', 0, 400)], 'pending'), J('q', '2027-01-01', [L('1201', 9, 0), L('3101', 0, 9)], 'pending'), J('r', '2026-03-02', [L('1201', 70, 0), L('3101', 0, 70)], 'rejected')] };
test('غير المرحّل: المعلّق وحده، لا يدخل الدفاتر، ويبقى الميزان متوازنًا معه', () => {
  const A = E.buildAccounting({ branches: [], company: {} }, ops), P = jePendEnts(ops.journalManual);
  assert.deepEqual(P.map(e => e.id), ['pend:p', 'pend:q']); assert.ok(!A.entries.some(e => /:p$|:q$|:r$/.test(e.id)), 'المعلّق والمرفوض خارج المحرك');
  const T = tbMatrix(A.entries.concat(P), A.accounts, { from: '2026-01-01', to: '2026-12-31' }); assert.equal(T.tot.cD, T.tot.cC); assert.equal(T.tot.mD, 1650);
  assert.deepEqual(tbPendNet(P, { to: '2026-12-31' }), { 5199: 400, 2101: -400 }); assert.deepEqual(jePendEnts(null), []);
});
test('أستاذ الحسابات: كتلة لكل حساب بأول المدة والرصيد الجاري والإجمالي، ومجموعه = مجموع الحركة', () => {
  const A = E.buildAccounting({ branches: [], company: {} }, ops), B = glBook(['1201', '5199', '9999'], (c) => E.glLedger(A, c, { from: '2026-02-01', to: '2026-12-31', sub: false }));
  assert.equal(B.n, 2, 'الحساب بلا حركة ولا رصيد يُحذف'); assert.deepEqual([B.debit, B.credit], [250, 250]);
  const i = B.rows.findIndex(r => String(r[0]).startsWith('1201')); assert.equal(B.rows[i + 1][7], 1000); assert.equal(B.rows[i + 2][7], 750); assert.equal(B.rows[i + 3][2], 'إجمالي 1201');
});
