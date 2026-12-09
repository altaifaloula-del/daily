/** v56.141 — JE-05 وJE-08 وJE-10. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { jeLinesErr, jeEditRace } from '../je-core.js';
const L = (code, debit, credit) => ({ code, debit, credit });
test('JE-10: أكثر من هللتين يُرفض، والهللتان تُقبلان بلا خطأ عشري', () => {
  assert.match(jeLinesErr([L('a', '33.3333', ''), L('b', '', '33.3333')]), /هللتين/);
  for (const v of ['0.01', '1.1', '19.99', '1005.05', '4.35', '99999999.99']) assert.equal(jeLinesErr([L('a', v, ''), L('b', '', v)]), '', v);
  assert.equal(jeLinesErr([...Array.from({ length: 10 }, () => L('a', '0.1', '')), L('b', '', '1')]), ''); assert.match(jeLinesErr([L('a', '1', ''), L('b', '', '0.99')]), /فرق 0\.01/);
});
test('JE-08: حالة تغيّرت أو حُذف أو عُكس', () => {
  const j = (x) => [{ id: 'a', status: 'pending', ...x }]; assert.equal(jeEditRace(j(), 'a', 'pending'), ''); assert.match(jeEditRace(j({ status: 'posted' }), 'a', 'pending'), /تغيّرت/); assert.match(jeEditRace([], 'a', 'pending'), /حُذف/);
  assert.match(jeEditRace([...j({ status: 'posted' }), { id: 'r', reverses: 'a', status: 'pending' }], 'a', 'posted'), /عُكس/); assert.equal(jeEditRace([...j({ status: 'posted' }), { id: 'r', reverses: 'a', status: 'rejected' }], 'a', 'posted'), ''); assert.equal(jeEditRace([{ id: 'a' }], 'a', undefined), '', 'قيد قديم بلا حالة = مرحّل');
});
test('JE-05 وJE-08: الربط في الشاشة', () => { const s = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'); assert.doesNotMatch(s, /ct = jm\.opening \? \[\]/); assert.equal((s.match(/race = jeEditRace\(/g) || []).length, 2); });
