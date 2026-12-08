/**
 * v56.127 — تصنيف حركات الكشف (نمط البيان، المجموعات، التعلّم من القيود السابقة، اقتراح القاعدة ثم التعلّم). كل البيانات وهمية.
 * لا حساب يُفترض: الاقتراح من قواعد المحاسب أو من قيوده السابقة فقط.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

test('نمط البيان: الأرقام (عربية وهندية) ⇒ #، فيجمع بيانات الجهاز/الوقت المتغيرة في نمط واحد', () => {
  const a = E.stmtDescKey('نقاط بيع - دائنة التاجر | P1 Term 5544 13/3 12:55:36 - 13/3 12:55:');
  const b = E.stmtDescKey('نقاط بيع - دائنة التاجر | P2 Term 1234 7/4 09:01:10 - 7/4 09:01:');
  assert.equal(a, b); assert.match(a, /^نقاط بيع - دائنة التاجر \| p# term # #\/# #:#:# - #\/# #:#$/);   // النقطتان الأخيرتان تُقصّان (علامة ترقيم لاحقة)
  assert.equal(E.stmtDescKey('رسوم ١٢٣  شهرية'), 'رسوم # شهرية'); assert.equal(E.stmtDescKey(null), ''); assert.equal(E.stmtDescKey('  A  B  '), 'a b');
  assert.notEqual(E.stmtDescKey('رسوم نقاط البيع'), E.stmtDescKey('رسوم الصراف'));
});

test('المجموعات: بالنمط والاتجاه، والإجمالي بالتقريب لهللتين، ومرتبة بالمبلغ المطلق', () => {
  const L = [{ i: 1, desc: 'رسوم 1', amount: -10.1 }, { i: 2, desc: 'رسوم 2', amount: -20.2 }, { i: 3, desc: 'رسوم 3', amount: 5 }, { i: 4, desc: 'تحويل 9', amount: 1000 }];
  const g = E.stmtGroups(L);
  assert.equal(g.length, 3); assert.deepEqual(g.map(x => [x.dir, x.n, x.total]), [['in', 1, 1000], ['out', 2, -30.3], ['in', 1, 5]]);
  assert.deepEqual(g[1].idx, [1, 2]); assert.deepEqual(E.stmtGroups([]), []);
});

const je = (desc, acc, bank = '1201', dir = 'in', status) => ({ src: 'bank-stmt', ...(status ? { status } : {}), title: 'من كشف بنك: ' + desc, lines: dir === 'in' ? [{ code: bank, debit: 10, credit: 0 }, { code: acc, debit: 0, credit: 10 }] : [{ code: acc, debit: 10, credit: 0 }, { code: bank, debit: 0, credit: 10 }] });
test('التعلّم: نمطٌ قُيِّد مرتين فأكثر على حساب واحد فقط يُقترَح؛ التضارب أو المرة الواحدة أو المرفوض لا', () => {
  const J = [je('رسوم 1', '5304', '1201', 'out'), je('رسوم 2', '5304', '1201', 'out'), je('تحويل 1', '4101'), je('تحويل 2', '4102'), je('مفرد 1', '4101'), je('رسوم 3', '5304', '1201', 'out', 'rejected'), je('رسوم 4', '5304', '1299', 'out'), je('إيداع', '4101'), { title: 'يدوي', lines: [] }];
  const m = E.stmtLearn(J, '1201');
  assert.deepEqual(Object.keys(m), ['out|رسوم #']); assert.deepEqual(m['out|رسوم #'], { acc: '5304', n: 2 });
  assert.deepEqual(E.stmtLearn(J, '1201', 3), {}, 'العتبة الأعلى');
  assert.deepEqual(E.stmtLearn(null, '1201'), {});
});

test('التعلّم (بعد المراجعة): المرحَّل غير المعكوس فقط — لا pending ولا rejected ولا الأصل المعكوس ولا القيد العاكس', () => {
  const J = [{ ...je('رسوم 1', '5304', '1201', 'out'), status: 'pending' }, { ...je('رسوم 2', '5304', '1201', 'out'), status: 'pending' }];
  assert.deepEqual(E.stmtLearn(J, '1201'), {}, 'قيدان معلّقان لا يُتعلَّم منهما');
  const P = [{ ...je('رسوم 1', '5304', '1201', 'out'), id: 'a', status: 'posted' }, { ...je('رسوم 2', '5304', '1201', 'out'), id: 'b', status: 'posted' }];
  assert.deepEqual(E.stmtLearn(P, '1201'), { 'out|رسوم #': { acc: '5304', n: 2 } }, 'مرحَّلان ⇒ يُتعلَّم');
  const R = [...P, { ...je('رسوم 2', '5304', '1201', 'out'), id: 'rev', status: 'posted', reverses: 'b' }];
  assert.deepEqual(E.stmtLearn(R, '1201'), {}, 'b معكوس وrev عاكس ⇒ يبقى a وحده (أقل من عتبة 2)');
  assert.deepEqual(E.stmtLearn([{ ...P[0], reversedBy: 'x' }, P[1]], '1201'), {}, 'reversedBy يُستثنى');
});

test('الاقتراح: قاعدة المحاسب (حساب + نوع) أولًا، ثم التعلّم، وإلا فارغ — والاتجاه يُحترم', () => {
  const rules = [{ text: 'رسوم', dir: 'out', acc: '5304', kind: 'رسوم بنكية' }, { text: 'سداد', dir: 'any', acc: '2101' }];
  const learned = { 'in|تحويل #': { acc: '4101', n: 3 } };
  assert.deepEqual(E.stmtSuggest({ desc: 'رسوم شهرية 5', amount: -9 }, rules, learned), { acc: '5304', kind: 'رسوم بنكية', src: 'rule' });
  assert.deepEqual(E.stmtSuggest({ desc: 'رسوم شهرية', amount: 9 }, rules, learned), { acc: '', kind: '', src: '' }, 'الاتجاه لا يطابق');
  assert.deepEqual(E.stmtSuggest({ desc: 'فواتير نظام سداد', amount: -9 }, rules, learned), { acc: '2101', kind: '', src: 'rule' });
  assert.deepEqual(E.stmtSuggest({ desc: 'تحويل 77', amount: 50 }, rules, learned), { acc: '4101', kind: '', src: 'learn', n: 3 });
  assert.deepEqual(E.stmtSuggest({ desc: 'شيء آخر', amount: 50 }, rules, learned), { acc: '', kind: '', src: '' });
  assert.equal(E.stmtRuleMatch(rules, { desc: 'رسوم', amount: -1 }), '5304', 'الدالة القديمة كما هي');
});

test('قاعدة جديدة: حقل «النوع» اختياري حتى 40 حرفًا، والتحققات القديمة كما هي', () => {
  const codes = ['5304'];
  assert.equal(E.stmtRuleCheck({ text: 'رسوم', dir: 'out', acc: '5304', kind: 'رسوم بنكية' }, codes, []), '');
  assert.equal(E.stmtRuleCheck({ text: 'رسوم', dir: 'out', acc: '5304' }, codes, []), '');
  assert.match(E.stmtRuleCheck({ text: 'رسوم', dir: 'out', acc: '5304', kind: 'x'.repeat(41) }, codes, []), /40/);
  assert.match(E.stmtRuleCheck({ text: 'رسوم', dir: 'out', acc: '9999' }, codes, []), /حسابًا/);
});
