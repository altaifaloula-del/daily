/** v56.140 — JE-01 القيد غير المتوازن، وJE-02 القيد الدوري في فترة مقفلة. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { jeLinesErr, jeKept } from '../je-core.js';
const L = (code, debit, credit) => ({ code, debit, credit });
test('JE-01: سطر بمبلغ بلا حساب يُرفض ولو تساوى المجموعان', () => {
  assert.match(jeLinesErr([L('5199', '100', ''), L('1201', '', '60'), L('', '', '40')]), /السطر 3: مبلغ بلا حساب/);
});
test('JE-01: المتوازن يُقبل، والسطر الفارغ لا يضر، وبقية الحالات', () => {
  assert.equal(jeLinesErr([L('5199', '100', ''), L('1201', '', '100'), L('', '', '')]), ''); assert.equal(jeLinesErr([L('a', '0.1', ''), L('b', '0.2', ''), L('c', '', '0.3')]), '');
  assert.match(jeLinesErr([L('a', '5', '5'), L('b', '', '')]), /معًا/); assert.match(jeLinesErr([L('a', '1.2.3', ''), L('b', '', '1')]), /غير صالح/); assert.match(jeLinesErr([L('a', '-5', ''), L('b', '', '-5')]), /غير صالح/);
  assert.match(jeLinesErr([L('a', '5', ''), L('b', '', '4')]), /فرق 1\.00/); assert.equal(jeLinesErr([L('a', '5', '')]), 'أكمل البيانات'); assert.equal(jeLinesErr([]), 'أكمل البيانات'); assert.equal(jeLinesErr(null), 'أكمل البيانات');
});
test('JE-01 خاصية: كل ما يُقبل متوازن بعد إسقاط ما لا يُحفظ (5000 قيد)', () => {
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; let ok = 0;
  for (let k = 0; k < 5000; k++) { const x = Math.ceil(r() * 3), ls = Array.from({ length: 3 + Math.floor(r() * 2) }, () => { const v = String(Math.ceil(r() * x) * 10), d = r() < .5; return L(r() < .8 ? '5199' : '', d ? v : '', d ? '' : v); });
    if (jeLinesErr(ls)) continue; ok++; assert.ok(Math.abs(jeKept(ls).reduce((t, l) => t + (+l.debit || 0) - (+l.credit || 0), 0)) < 0.005); }
  assert.ok(ok > 100);
});
let E; before(async () => { E = await buildEngine(); });
const ME = { id: 'u', name: 'ن', role: 'system_admin' }, T = (x) => ({ id: 't', title: 'إيجار', every: 'm', day: 1, next: '2026-01-01', active: true, by: 'أ', lines: [L('5199', 10, 0), L('1201', 0, 10)], ...x }), lk = (m) => ({ periodLocks: { lockedThrough: m } });
test('JE-02: المستحق في فترة مقفلة يبقى، ويُنشأ مرة واحدة حين تُفتح', () => {
  const a = E.recurApply({ jeRecurring: [T()] }, ME, lk('2026-02'), '2026-03-05'); assert.deepEqual(a.recs.map(r => r.date), ['2026-03-01']); const t = a.next.jeRecurring[0]; assert.deepEqual([t.missed, t.next], [['2026-01-01', '2026-02-01'], '2026-04-01']);
  assert.equal(E.recurApply(a.next, ME, lk('2026-02'), '2026-03-06').recs.length, 0);
  const b = E.recurApply(a.next, ME, lk('2026-01'), '2026-03-06'); assert.deepEqual(b.recs.map(r => r.date), ['2026-02-01']); assert.deepEqual(b.next.jeRecurring[0].missed, ['2026-01-01']);
  const c = E.recurApply(b.next, ME, {}, '2026-03-06'); assert.deepEqual(c.recs.map(r => r.date), ['2026-01-01']); assert.deepEqual(c.next.jeRecurring[0].missed, []); assert.equal(E.recurApply(c.next, ME, {}, '2026-03-07').recs.length, 0);
});
test('JE-02: ما حُذف بعد إنشائه لا يعود، والكل مقفل لا يغيّر شيئًا، والموقوف لا يُنشأ', () => {
  const a = E.recurApply({ jeRecurring: [T()] }, ME, lk('2026-02'), '2026-03-05').next; assert.equal(E.recurApply({ ...a, journalManual: [] }, ME, lk('2026-02'), '2026-03-06').recs.length, 0);
  const d = { jeRecurring: [T()] }; assert.equal(E.recurApply(d, ME, lk('2026-03'), '2026-03-05').next, d); assert.equal(E.recurApply({ jeRecurring: [{ ...a.jeRecurring[0], active: false }] }, ME, {}, '2026-03-06').recs.length, 0);
});
test('JE-02: بلا قفل لا يُضاف حقل جديد', () => { const t = E.recurApply({ jeRecurring: [T()] }, ME, {}, '2026-03-05').next.jeRecurring[0]; assert.equal('missed' in t, false); assert.equal(t.next, '2026-04-01'); });
