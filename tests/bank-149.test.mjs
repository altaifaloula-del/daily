/** v56.149 — التسوية البنكية المتقدمة: BK-01 حمل المعلّق، BK-02 تحتاج إعادة، BK-03 اليدوية، BK-04 الاستمرارية، BK-05 سبب الفرق. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { brContext, brMatch, brStale, brOpenGap, brSaveErr, brOn, brStatus, brSame } from '../bank-core.js';
let E; before(async () => { E = await buildEngine(); });
const L = (code, debit, credit) => ({ code, debit, credit }), J = (id, date, lines) => ({ id, date, title: id, status: 'posted', lines });
const base = [J('cap', '2026-01-02', [L('1201', 10000, 0), L('3101', 0, 10000)]), J('chq', '2026-01-28', [L('5199', 3000, 0), L('1201', 0, 3000)]), J('dep', '2026-02-27', [L('1201', 500, 0), L('4101', 0, 500)])];
const A = (jm) => E.buildAccounting({ branches: [], company: {} }, { journalManual: jm });
const save = (M, stmt, month) => { const R = E.stRecMemo(M, String(stmt)); return { id: 'r' + month, acc: '1201', month, date: M.bookEnd != null ? month + '-28' : '', stmtBalance: R.bank, bookBalance: M.bookEnd, diff: R.diff, cleared: M.cleared, outstanding: { book: M.bookUn.map(b => ({ id: b.id, date: b.date, title: b.title, amount: b.amount })), bank: M.bankUn.map(x => ({ date: x.date, desc: x.desc, amount: x.amount })) }, status: 'approved', at: month }; };
test('BK-01: الشيك المعلّق يُحمل، فلا فرق في فبراير، ويطابَق في مارس بلا «سحب غير مقيد»', () => {
  const a = A(base), recs = [];
  const jan = brMatch(a.entries, [{ i: 1, date: '2026-01-02', amount: 10000, desc: 'cap' }], '2026-01', '1201', brContext(recs, a.entries, '1201', '2026-01'));
  assert.equal(E.stRecMemo(jan, '10000').diff, 0); recs.push({ ...save(jan, 10000, '2026-01'), date: '2026-01-31' });
  const feb = brMatch(a.entries, [], '2026-02', '1201', brContext(recs, a.entries, '1201', '2026-02'));
  assert.deepEqual(feb.bookUn.map(b => [b.id, !!b.carried]).sort(), [['man:chq', true], ['man:dep', false]]); assert.equal(E.stRecMemo(feb, '10000').diff, 0, 'المعلّق مفسَّر');
  recs.push({ ...save(feb, 10000, '2026-02'), date: '2026-02-28' });
  const mar = brMatch(a.entries, [{ i: 1, date: '2026-03-04', amount: -3000, desc: 'CHQ 101' }, { i: 2, date: '2026-03-02', amount: 500, desc: 'DEP' }], '2026-03', '1201', brContext(recs, a.entries, '1201', '2026-03'));
  assert.equal(mar.bankUn.length, 0); assert.equal(mar.bookUn.length, 0); assert.equal(E.stRecMemo(mar, '7500').diff, 0); assert.equal(mar.matched.find(m => m.book.id === 'man:chq').carry, 'book');
});
test('BK-01: السطر المطابَق في تسوية سابقة لا يُطابق مرة ثانية، والحركة غير المقيدة تُحمل حتى تُقيَّد', () => {
  const jm = [...base, J('fee', '2026-02-10', [L('5199', 15, 0), L('1201', 0, 15)])], a = A(jm), recs = [];
  const jan = brMatch(a.entries, [{ i: 1, date: '2026-01-02', amount: 10000, desc: 'cap' }, { i: 2, date: '2026-01-30', amount: -15, desc: 'FEE' }], '2026-01', '1201', brContext(recs, a.entries, '1201', '2026-01'));
  assert.deepEqual(jan.bankUn.map(x => x.amount), [-15]); recs.push({ ...save(jan, 9985, '2026-01'), date: '2026-01-31' });
  const feb = brMatch(a.entries, [{ i: 1, date: '2026-02-01', amount: 10000, desc: 'dup?' }], '2026-02', '1201', brContext(recs, a.entries, '1201', '2026-02'));
  assert.ok(!feb.matched.some(m => m.book.id === 'man:cap'), 'رأس المال طوبق في يناير'); assert.equal(feb.matched.find(m => m.book.id === 'man:fee').carry, 'bank');
});
test('BK-01: تسوية قديمة بلا معرّفات تُحمل بالتاريخ والمبلغ', () => {
  const a = A(base), legacy = [{ id: 'old', acc: '1201', date: '2026-01-31', month: '2026-01', stmtBalance: 10000, bookBalance: 7000, diff: 0, outstanding: { book: [{ date: '2026-01-28', title: 'chq', amount: -3000 }], bank: [] } }];
  const c = brContext(legacy, a.entries, '1201', '2026-02'); assert.deepEqual(c.book.map(b => b.id), ['man:chq']);
});
test('BK-03: المطابقة اليدوية بمجموع متساوٍ، والمختلّة تُرفض', () => {
  const jm = [J('d1', '2026-04-01', [L('1201', 700, 0), L('4101', 0, 700)]), J('d2', '2026-04-02', [L('1201', 300, 0), L('4101', 0, 300)])], a = A(jm);
  const lines = [{ i: 1, date: '2026-04-03', amount: 1000, desc: 'CASH DEP' }];
  const auto = brMatch(a.entries, lines, '2026-04', '1201', {}); assert.equal(auto.bankUn.length, 1); assert.equal(auto.bookUn.length, 2);
  const k = auto.bankUn[0].key, ok = brMatch(a.entries, lines, '2026-04', '1201', {}, [{ bank: [k], book: ['man:d1', 'man:d2'] }]);
  assert.equal(ok.groups.length, 1); assert.equal(ok.bankUn.length + ok.bookUn.length, 0); assert.deepEqual(ok.cleared.sort(), ['man:d1', 'man:d2']);
  const no = brMatch(a.entries, lines, '2026-04', '1201', {}, [{ bank: [k], book: ['man:d1'] }]); assert.equal(no.bad.length, 1); assert.equal(no.groups.length, 0);
});
test('BK-02/04/05: تحتاج إعادة، والاستمرارية، وسبب الفرق، والمفتاح', () => {
  const a = A(base), r = { acc: '1201', date: '2026-01-31', bookBalance: 7000 };
  assert.equal(brStale(a.entries, r), false); const b = A([...base, J('late', '2026-01-15', [L('5199', 40, 0), L('1201', 0, 40)])]);
  assert.equal(brStale(b.entries, r), true); assert.equal(brStatus(r, b.entries), 'stale'); assert.equal(brStatus({ ...r, void: { reason: 'x' } }, b.entries), 'void');
  const ctx = { lastMonth: '2026-01', lastStmt: 10000 }; assert.equal(brOpenGap(ctx, '2026-02', '10000'), 0); assert.equal(brOpenGap(ctx, '2026-02', '9990'), -10); assert.equal(brOpenGap(ctx, '2026-03', '1'), null); assert.equal(brOpenGap(ctx, '2026-02', ''), null);
  assert.match(brSaveErr(12.5, ''), /سببه/); assert.equal(brSaveErr(12.5, 'رسوم لم تُقيَّد بعد'), ''); assert.equal(brSaveErr(0, ''), '');
  assert.equal(brOn({}), false); assert.equal(brOn({ bankRecV2: { on: true } }), true);
  assert.equal(brSame([{ acc: '1201', month: '2026-02' }, { acc: '1201', month: '2026-03', void: {} }], '1201', '2026-03'), null);
});

import { brFingerprint } from '../bank-core.js';
test('التسوية: كشف التغيير المتعادل مع ثبات الترتيب العكسي ودعم السجلات القديمة', () => {
  const date = '2026-01-31', bank = '1201';
  const r = { date, acc: bank, bookBalance: 7000, status: 'approved' };
  const signed = { ...r, bookFingerprint: brFingerprint(base, bank, date) };
  const changed = [...base, J('in', date, [L(bank, 5, 0)]), J('out', date, [L(bank, 0, 5)])];
  assert.equal(brStale(changed, r), false);
  assert.equal(brStale(changed, signed), true);
  assert.equal(brStale([...base].reverse(), signed), false);
  assert.equal(brStale([...base, J('later', '2026-02-01', [L(bank, 5, 0)])], signed), false);
});
