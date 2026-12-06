/** v56.106 (ت5) — عكس مجدول للقيد اليدوي: معطّل افتراضيًا، الجدولة بلا تعديل القيد، قيد عكسي واحد (v56.111: يُرحَّل مباشرة للمالك، وإلا بانتظار الاعتماد)، بلا تكرار، ويحترم الإقفال. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const me = { id: 'u1', name: 'المحاسب' };
const J = (x = {}) => ({ id: 'j1', date: '2026-10-31', status: 'posted', title: 'استحقاق إيجار', branchId: 'b1', lines: [{ code: '5301', debit: 1000, credit: 0 }, { code: '2301', debit: 0, credit: 1000 }], ...x });
const S = (x = {}) => ({ id: 's1', jeId: 'j1', revOn: '2026-11-01', ...x });

test('معطّل افتراضيًا', () => { assert.equal(E.autoRevOn({}), false); assert.equal(E.autoRevOn(null), false); assert.equal(E.autoRevOn({ autoRev: { on: true } }), true); });

test('التحقق من الجدولة: مرحَّل فقط، تاريخ صالح بعد تاريخ القيد، لا عكس سابق، ولا جدولة مكررة', () => {
  assert.equal(E.revSchedOk(J(), '2026-11-01', [], []), '');
  assert.match(E.revSchedOk(J({ status: 'pending' }), '2026-11-01', [], []), /المرحَّل فقط/);
  assert.match(E.revSchedOk(J(), '1/11/2026', [], []), /غير صالح/);
  assert.match(E.revSchedOk(J(), '2026-10-31', [], []), /بعد تاريخ القيد/); assert.match(E.revSchedOk(J(), '2026-10-01', [], []), /بعد تاريخ القيد/);
  assert.match(E.revSchedOk(J(), '2026-11-01', [{ id: 'r', reverses: 'j1', status: 'posted' }], []), /عُكس مسبقًا/);
  assert.equal(E.revSchedOk(J(), '2026-11-01', [{ id: 'r', reverses: 'j1', status: 'rejected' }], []), '', 'العكس المرفوض لا يحجب');
  assert.match(E.revSchedOk(J(), '2026-11-02', [], [S()]), /مجدول مسبقًا/);
  assert.match(E.revSchedOk(null, '2026-11-01', [], []), /المرحَّل فقط/);
});

test('المستحق: حلّ التاريخ فقط، والمرحَّل فقط، وغير المعكوس، وعكس القيد الآخر لا يُعاد عكسه', () => {
  const d = (x = {}) => ({ journalManual: [J()], revSched: [S()], ...x });
  assert.equal(E.revDueList(d(), '2026-10-31').length, 0, 'قبل التاريخ');
  assert.equal(E.revDueList(d(), '2026-11-01').length, 1, 'في التاريخ'); assert.equal(E.revDueList(d(), '2026-12-15').length, 1, 'بعده');
  assert.equal(E.revDueList(d({ journalManual: [J({ status: 'pending' })] }), '2026-11-01').length, 0, 'غير مرحَّل');
  assert.equal(E.revDueList(d({ journalManual: [J(), { id: 'x', reverses: 'j1', status: 'pending', date: '2026-11-01', lines: [] }] }), '2026-11-01').length, 0, 'عُكس يدويًا');
  assert.equal(E.revDueList(d({ journalManual: [J(), { id: 'x', reverses: 'j1', status: 'rejected', date: '2026-11-01', lines: [] }] }), '2026-11-01').length, 1, 'المرفوض لا يحجب');
  assert.equal(E.revDueList(d({ journalManual: [J({ reverses: 'zz' })] }), '2026-11-01').length, 0, 'هو نفسه قيد عكسي');
  assert.equal(E.revDueList({ journalManual: [J()] }, '2026-11-01').length, 0, 'بلا جدولة');
});

const OWNER = { id: 'o1', name: 'المالك', role: 'system_admin' }, ACC = { id: 'a1', name: 'المحاسب', role: 'accountant' };
test('الإنشاء (v56.111): المالك ⇒ قيد عكسي واحد مرحَّل مباشرة بتاريخ الجدولة؛ غير المالك ⇒ بانتظار الاعتماد؛ أطراف معكوسة وأبعاد الفرع، بلا مساس بالأصل', () => {
  const d = { journalManual: [J()], revSched: [S()] }; const snap = JSON.stringify(d);
  const r = E.revApply(d, OWNER, {}, '2026-11-20');   // الضغط بعد التاريخ: يبقى تاريخ الجدولة
  assert.equal(r.recs.length, 1); const x = r.recs[0];
  assert.equal(x.status, 'posted'); assert.equal(x.approvedBy, 'المالك'); assert.ok(x.approvedAt); assert.equal(x.autoPosted, true);
  assert.equal(x.date, '2026-11-01', 'تاريخ الجدولة لا تاريخ الضغط'); assert.equal(x.reverses, 'j1'); assert.equal(x.id, 'jmv_j1'); assert.equal(x.revSchedId, 's1'); assert.equal(x.branchId, 'b1'); assert.match(x.title, /^عكس مجدول: استحقاق إيجار/);
  assert.deepEqual(x.lines.map(l => [l.code, l.debit, l.credit]), [['5301', 0, 1000], ['2301', 1000, 0]]);
  assert.equal(JSON.stringify(d), snap, 'المدخل لا يتغير'); assert.equal(r.next.journalManual.length, 2); assert.equal(r.next.journalManual[1].id, 'j1');
  const y = E.revApply(d, ACC, {}, '2026-11-02').recs[0];
  assert.equal(y.status, 'pending', 'غير المالك يبقى بانتظار الاعتماد'); assert.equal(y.approvedBy, undefined); assert.equal(y.approvedAt, undefined); assert.equal(y.autoPosted, undefined);
  assert.equal(E.revApply(d, me, {}, '2026-11-02').recs[0].status, 'pending', 'بلا دور ⇒ بانتظار');
});

test('تنبيه الإقفال (v56.111): عكس مجدول رُحِّل مباشرة بتاريخ الشهر يظهر كتنبيه (soft) بعدده ومبلغه ولا يمنع القفل؛ المعلَّق والمفتاح المطفأ لا يظهران', () => {
  const o = { autoRev: { on: true }, closeList: { on: true, from: '2026-11' } };
  const base = { journalManual: [J()], revSched: [S()] };
  const post = E.revApply(base, OWNER, o, '2026-11-20').next, pend = E.revApply(base, ACC, o, '2026-11-20').next;
  const ck = (org, ops, m = '2026-11') => E.closeAutoChecks(E.buildAccounting(org, ops), ops, m, org);
  const a = ck(o, post).find(c => c.k === 'revauto'); assert.ok(a); assert.equal(a.soft, true); assert.equal(a.noDiff, true); assert.equal(a.n, 1); assert.equal(a.amt, 1000); assert.match(a.ar, /العدد 1.*المبلغ 1000/);
  assert.equal(ck(o, pend).find(c => c.k === 'revauto'), undefined, 'المعلَّق يعدّه بند pj');
  assert.equal(ck({ ...o, autoRev: { on: false } }, post).find(c => c.k === 'revauto'), undefined, 'المفتاح مطفأ');
  assert.equal(ck(o, post, '2026-12').find(c => c.k === 'revauto'), undefined, 'شهر آخر');
  const A = E.buildAccounting(o, post); assert.ok(!E.closeLockBlock(o, A, post, '2026-11', '2026-10').includes('عكس مجدول رُحِّل'), 'لا يمنع القفل');
});

test('بلا تكرار: التشغيل الثاني لا ينتج شيئًا، والمعرّف الثابت يمنع التكرار حتى لو أُعيد الاستدعاء بحالة قديمة', () => {
  const d = { journalManual: [J()], revSched: [S()] };
  const r1 = E.revApply(d, me, {}, '2026-11-02'); const r2 = E.revApply(r1.next, me, {}, '2026-11-02');
  assert.equal(r2.recs.length, 0); assert.equal(r2.next.journalManual.length, 2);
  const r3 = E.revApply({ ...d, journalManual: [...d.journalManual, { id: 'jmv_j1', status: 'rejected', lines: [] }] }, me, {}, '2026-11-02');
  assert.equal(r3.recs.length, 0, 'المعرّف موجود ⇒ يُتجاهل');
});

test('الفترة المقفلة: لا يُنشأ عكس في شهر مقفل، ويبقى مستحقًا للإنشاء بعد الفتح', () => {
  const d = { journalManual: [J()], revSched: [S({ revOn: '2026-11-01' })] };
  assert.equal(E.revApply(d, me, { periodLocks: { lockedThrough: '2026-11' } }, '2026-11-20').recs.length, 0);
  assert.equal(E.revApply(d, me, { periodLocks: { lockedThrough: '2026-10' } }, '2026-11-20').recs.length, 1);
});

test('السطور المخصّصة: linesOf الممرَّرة تُستعمل (مثل «عكس القيد» اليدوي بأبعاد السطر)', () => {
  const d = { journalManual: [J()], revSched: [S()] };
  const r = E.revApply(d, me, {}, '2026-11-02', () => [{ code: '1', debit: 5, credit: 0 }, { code: '2', debit: 0, credit: 5 }]);
  assert.deepEqual(r.recs[0].lines.map(l => l.code), ['1', '2']);
});

test('المالك (v56.111): لا تكرار عند إعادة التشغيل، يُرفض في الفترة المقفلة، والقيد متوازن ويصفّر أثر الأصل في الدفاتر، والمعلَّق لا يمسّ الأرصدة', () => {
  const d = { journalManual: [J()], revSched: [S()] };
  const r1 = E.revApply(d, OWNER, {}, '2026-11-20'), r2 = E.revApply(r1.next, OWNER, {}, '2026-11-20');
  assert.equal(r2.recs.length, 0, 'لا تكرار'); assert.equal(r2.next.journalManual.length, 2);
  assert.equal(E.revApply(d, OWNER, { periodLocks: { lockedThrough: '2026-11' } }, '2026-11-20').recs.length, 0, 'فترة مقفلة');
  const x = r1.recs[0]; assert.equal(x.lines.reduce((t, l) => t + l.debit - l.credit, 0), 0, 'متوازن');
  const bal = (ops, code) => { const A = E.buildAccounting({}, ops); return Math.round(((A.entries || []).filter(e => e.date <= '2026-11-30').reduce((t, e) => t + (e.lines || []).filter(l => l.code === code).reduce((a, l) => a + l.debit - l.credit, 0), 0)) * 100) / 100; };
  assert.equal(bal(d, '5301'), 1000, 'قبل العكس'); assert.equal(bal(r1.next, '5301'), 0, 'المالك: العكس دخل الدفاتر'); assert.equal(bal(r1.next, '2301'), 0);
  const pend = E.revApply(d, ACC, {}, '2026-11-20').next; assert.equal(bal(pend, '5301'), 1000, 'المعلَّق لا يمسّ الأرصدة');
});
