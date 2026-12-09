/** v56.142 — دفعة الرقابة: JE-03 رقم ثابت، JE-04 اعتماد التصحيح معًا، JE-09 سبب العكس وتاريخه، JE-14 وسم الآلي. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { jeStamp, jePairIds, jeRevErr, jeCtlOn } from '../je-core.js';
let E; before(async () => { E = await buildEngine(); });
test('JE-03: الترقيم بعد أعلى رقم، ولا يمس المرقّم، ويتجاهل الأشكال الغريبة', () => {
  assert.deepEqual(jeStamp([], [{ id: 'a' }, { id: 'b' }]).map(r => r.jeNo), ['ي-000001', 'ي-000002']);
  assert.deepEqual(jeStamp([{ jeNo: 'ي-000007' }, { jeNo: 'x-99' }, { jeNo: 'ي-0000099999999999' }, {}], [{ id: 'a' }, { id: 'b', jeNo: 'ي-000003' }]).map(r => r.jeNo), ['ي-000008', 'ي-000003']);
  assert.equal(jeCtlOn({}), false); assert.equal(jeCtlOn({ jeCtl: { on: 'yes' } }), false);
});
test('JE-03: الرقم الثابت لا يتغير بإدخال قيد بتاريخ سابق، بخلاف الرقم المحسوب', () => {
  const j = (id, date, no) => ({ id, date, title: id, status: 'posted', jeNo: no, lines: [{ code: '5199', debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] });
  const fx = (l) => Object.fromEntries(E.buildAccounting({ branches: [], company: {} }, { journalManual: l }).entries.map(e => [e.title, e.fix]));
  const a = [j('A', '2026-01-05', 'ي-000001'), j('B', '2026-01-10', 'ي-000002')]; assert.deepEqual(fx([...a, j('late', '2026-01-01', 'ي-000003')]), { A: 'ي-000001', B: 'ي-000002', late: 'ي-000003' });
});
test('JE-04: الربط بالحقل وللقديم بلا حقل، ولا يربط المرحّل ولا العكس العادي', () => {
  const L = [{ id: 'r', status: 'pending', replaces: 'o', pair: 'p1' }, { id: 'v', status: 'pending', reverses: 'o', title: 'عكس للتصحيح: x', pair: 'p1' }, { id: 'z', status: 'posted', pair: 'p1' }];
  assert.deepEqual([...jePairIds(L, L[0])].sort(), ['r', 'v']); assert.deepEqual([...jePairIds(L, L[1])].sort(), ['r', 'v']);
  const O = L.map(({ pair, ...x }) => x); assert.deepEqual([...jePairIds(O, O[0])].sort(), ['r', 'v']); assert.deepEqual([...jePairIds(O, O[1])].sort(), ['r', 'v']);
  assert.deepEqual([...jePairIds([{ id: 'q', status: 'pending', reverses: 'o', title: 'عكس: x' }, O[0]], { id: 'q', status: 'pending', reverses: 'o', title: 'عكس: x' })], ['q']);
});
test('JE-09: سبب العكس وتاريخه', () => {
  assert.equal(jeRevErr('خطأ في الحساب', '2026-05-02', { date: '2026-05-01' }), ''); assert.match(jeRevErr('خطأ', '2026-05-02'), /سبب/); assert.match(jeRevErr('خطأ في الحساب', '2026-13-40'), /غير صالح/); assert.match(jeRevErr('خطأ في الحساب', '2/5/2026'), /غير صالح/); assert.match(jeRevErr('خطأ في الحساب', '2026-04-30', { date: '2026-05-01' }), /قبل/);
});
test('JE-14 وJE-03: القيد الدوري المرحّل مباشرة يُوسم آليًا، ويُرقَّم مع الضوابط فقط', () => {
  const T = { id: 't', title: 'إيجار', every: 'm', day: 1, next: '2026-01-01', active: true, by: 'أ', lines: [{ code: '5199', debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] };
  const adm = { id: 'u', name: 'ن', role: 'system_admin' }, a = E.recurApply({ jeRecurring: [T], journalManual: [{ id: 'x', jeNo: 'ي-000004' }] }, adm, { jeCtl: { on: true } }, '2026-02-05');
  assert.deepEqual(a.recs.map(r => [r.jeNo, r.autoPosted]), [['ي-000005', true], ['ي-000006', true]]); assert.equal(E.recurApply({ jeRecurring: [T] }, adm, {}, '2026-01-05').recs[0].jeNo, undefined);
  const e = E.buildAccounting({ branches: [], company: {} }, { journalManual: a.next.journalManual.filter(j => j.lines) }).entries; assert.ok(e.every(x => x.auto === 'دوري آلي'));
  assert.equal(E.recurApply({ jeRecurring: [T] }, { id: 'k', name: 'م', role: 'accountant' }, {}, '2026-01-05').recs[0].autoPosted, undefined);
});
