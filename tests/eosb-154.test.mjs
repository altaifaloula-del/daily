/** v56.154 — المادة 85 عند خمس سنوات بالضبط، وإيضاح 28.41 (حركة المخصص). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { eosbNote, EOSB_NOTE_DEF } from '../eosb-note.js';
let E; before(async () => { E = await buildEngine(); });
test('eosEntitledAmt: خمس سنوات بالضبط = الثلث، وأكثر منها بيوم = الثلثان', () => {
  assert.equal(E.eosEntitledAmt(8000, 5, 'resignation'), 20000 / 3); assert.equal(E.eosEntitledAmt(8000, 5.01, 'resignation'), E.eosFullAmt(8000, 5.01) * 2 / 3);
  assert.equal(E.eosEntitledAmt(3000, 4, 'resignation'), 3000 * 0.5 * 4 / 3);
});
test('إيضاح 28.41: الافتتاحي + المحمّل − المدفوع ± أخرى = الختامي', () => {
  const L = (c, d, k) => ({ code: c, debit: d, credit: k }), ent = [
    { date: '2025-12-31', lines: [L('5203', 10000, 0), L('2203', 0, 10000)] }, { date: '2026-03-31', lines: [L('5203', 1500, 0), L('2203', 0, 1500)] },
    { date: '2026-06-15', lines: [L('2203', 4000, 0), L('1201', 0, 4000)] }, { date: '2026-09-30', lines: [L('2203', 200, 0), L('5203', 0, 200)] }, { date: '2027-01-31', lines: [L('5203', 99, 0), L('2203', 0, 99)] }];
  const R = eosbNote(ent, '2026-01-01', '2026-12-31'); assert.deepEqual(R, { open: 10000, charge: 1500, paid: 4000, other: -200, close: 7300, ok: true });
  assert.match(EOSB_NOTE_DEF.method, /28\.19/); assert.match(EOSB_NOTE_DEF.gains, /28\.24/);
});
