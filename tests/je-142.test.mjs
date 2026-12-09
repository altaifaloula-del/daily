/** v56.142 — دفعة الرقابة: JE-03 رقم ثابت، JE-04 اعتماد التصحيح معًا، JE-09 سبب العكس وتاريخه، JE-14 وسم الآلي. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { jeStamp, docStamp, jePairIds, jeRevErr, jeCtlOn } from '../je-core.js';
let E; before(async () => { E = await buildEngine(); });
test('JE-03 (سياسة v56.143): رمز-السنة-6 خانات، يبدأ كل سنة من 1، للمرحّل فقط، بترتيب التاريخ، ولا يمس المرقّم', () => {
  const P = (id, date, x) => ({ id, date, status: 'posted', ...x });
  assert.deepEqual(jeStamp([], [P('a', '2026-03-01'), P('b', '2026-01-01'), { id: 'c', date: '2026-01-01', status: 'pending' }]).map(r => r.jeNo), ['JV-2026-000002', 'JV-2026-000001', undefined]);
  const L = [P('x', '2025-12-31', { jeNo: 'JV-2025-000041' }), P('y', '2026-01-02', { jeNo: 'JV-2026-000007' }), P('z', '2026-01-03', { jeNo: 'ي-000099' })];
  assert.deepEqual(jeStamp(L, [P('n1', '2026-02-01'), P('n2', '2025-12-30'), P('n3', '2027-01-01'), P('k', '2026-01-01', { jeNo: 'JV-2026-000003' })]).map(r => r.jeNo), ['JV-2026-000008', 'JV-2025-000042', 'JV-2027-000001', 'JV-2026-000003']);
  const D = docStamp([{ id: 'p', date: '2026-05-01', status: 'posted' }, { id: 'q', date: '2026-04-01', status: 'posted' }, { id: 'old', date: '2026-01-01', status: 'posted' }], ['p', 'q']);
  assert.deepEqual(D.map(j => j.jeNo), ['JV-2026-000002', 'JV-2026-000001', undefined], 'القديم بلا رقم لا يُرقَّم لاحقًا');
  assert.equal(jeCtlOn({}), false); assert.equal(jeCtlOn({ jeCtl: { on: 'yes' } }), false);
});
test('الدورة الشهرية: تبدأ كل شهر من 1، ولا تتصادم مع السنوية عند التحويل', () => {
  const P = (id, date, x) => ({ id, date, status: 'posted', ...x }), L = [P('y1', '2026-03-01', { jeNo: 'JV-2026-000009' }), P('m1', '2026-03-02', { jeNo: 'JV-2026-03-0004' })];
  assert.deepEqual(jeStamp(L, [P('a', '2026-03-20'), P('b', '2026-04-01'), P('c', '2026-03-05')], 'm').map(r => r.jeNo), ['JV-2026-03-0006', 'JV-2026-04-0001', 'JV-2026-03-0005']);
  assert.deepEqual(jeStamp(L, [P('d', '2026-03-20')], 'y').map(r => r.jeNo), ['JV-2026-000010']);
});
test('JE-03: الرقم الثابت لا يتغير بإدخال قيد بتاريخ سابق، بخلاف الرقم المحسوب', () => {
  const j = (id, date, no) => ({ id, date, title: id, status: 'posted', jeNo: no, lines: [{ code: '5199', debit: 10, credit: 0 }, { code: '1201', debit: 0, credit: 10 }] });
  const fx = (l) => Object.fromEntries(E.buildAccounting({ branches: [], company: {} }, { journalManual: l }).entries.map(e => [e.title, e.fix]));
  assert.deepEqual(fx([j('A', '2026-01-05', 'JV-2026-000001'), j('B', '2026-01-10', 'JV-2026-000002'), j('late', '2026-01-01', 'JV-2026-000003')]), { A: 'JV-2026-000001', B: 'JV-2026-000002', late: 'JV-2026-000003' });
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
  const adm = { id: 'u', name: 'ن', role: 'system_admin' }, a = E.recurApply({ jeRecurring: [T], journalManual: [{ id: 'x', jeNo: 'JV-2026-000004' }] }, adm, { jeCtl: { on: true } }, '2026-02-05');
  assert.deepEqual(a.recs.map(r => [r.jeNo, r.autoPosted]), [['JV-2026-000005', true], ['JV-2026-000006', true]]); assert.equal(E.recurApply({ jeRecurring: [T] }, adm, {}, '2026-01-05').recs[0].jeNo, undefined);
  const e = E.buildAccounting({ branches: [], company: {} }, { journalManual: a.next.journalManual.filter(j => j.lines) }).entries; assert.ok(e.every(x => x.auto === 'دوري آلي'));
  assert.equal(E.recurApply({ jeRecurring: [T] }, { id: 'k', name: 'م', role: 'accountant' }, {}, '2026-01-05').recs[0].autoPosted, undefined);
});
