/**
 * v56.127 — تصنيف حركات الكشف (نمط البيان، المجموعات، التعلّم من القيود السابقة، اقتراح القاعدة ثم التعلّم). كل البيانات وهمية.
 * لا حساب يُفترض: الاقتراح من قواعد المحاسب أو من قيوده السابقة فقط.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

test('نمط البيان: الأرقام الطويلة والتواريخ/الأوقات ⇒ #، والأرقام القصيرة (≤3) تبقى لأنها تحدد الجهة (فرع/قسم/جهاز)', () => {
  const a = E.stmtDescKey('نقاط بيع - دائنة التاجر | P1 Term 5544 13/3 12:55:36 - 13/3 12:55:');
  const b = E.stmtDescKey('نقاط بيع - دائنة التاجر | P1 Term 1234 7/4 09:01:10 - 7/4 09:01:');
  assert.equal(a, b); assert.match(a, /^نقاط بيع - دائنة التاجر \| p1 term # # # - # #$/);
  assert.notEqual(a, E.stmtDescKey('نقاط بيع - دائنة التاجر | P2 Term 5544 13/3 12:55:36'), 'P1 وP2 جهتان مختلفتان');
  assert.notEqual(E.stmtDescKey('تحويل إلى فرع 1 إيجار'), E.stmtDescKey('تحويل إلى فرع 2 إيجار'));
  assert.equal(E.stmtDescKey('تحويل SA0380000000608010167519 Ali'), E.stmtDescKey('تحويل SA9980000000608010167518 Ali'), 'آيبانات مختلفة ⇒ نمط واحد (ضجيج)');
  assert.equal(E.stmtDescKey('رسوم ١٢٣  شهرية'), 'رسوم 123 شهرية'); assert.equal(E.stmtDescKey('مرجع ١٢٣٤٥'), 'مرجع #');
  assert.equal(E.stmtDescKey('تحويل 1,250.00 ر.س'), E.stmtDescKey('تحويل 12,500.50 ر.س'), 'المبالغ بفاصل آلاف لا تفتّت المجموعات'); assert.equal(E.stmtDescKey('تحويل ١٬٢٥٠٫٠٠ ر.س'), E.stmtDescKey('تحويل 99,999.00 ر.س'));
  assert.equal(E.stmtDescKey(null), ''); assert.equal(E.stmtDescKey('  A  B  '), 'a b');
  assert.notEqual(E.stmtDescKey('رسوم نقاط البيع'), E.stmtDescKey('رسوم الصراف'));
});

test('المجموعات: بالنمط والاتجاه، والإجمالي بالتقريب لهللتين، ومرتبة بالمبلغ المطلق', () => {
  const L = [{ i: 1, desc: 'رسوم 5551', amount: -10.1 }, { i: 2, desc: 'رسوم 5552', amount: -20.2 }, { i: 3, desc: 'رسوم 5553', amount: 5 }, { i: 4, desc: 'تحويل 9999', amount: 1000 }];
  const g = E.stmtGroups(L);
  assert.equal(g.length, 3); assert.deepEqual(g.map(x => [x.dir, x.n, x.total]), [['in', 1, 1000], ['out', 2, -30.3], ['in', 1, 5]]);
  assert.deepEqual(g[1].idx, [1, 2]); assert.deepEqual(E.stmtGroups([]), []);
});

const je = (desc, acc, bank = '1201', dir = 'in', status, day = '2026-10-01') => ({ src: 'bank-stmt', createdAt: day + 'T10:00:00', ...(status ? { status } : {}), title: 'من كشف بنك: ' + desc, lines: dir === 'in' ? [{ code: bank, debit: 10, credit: 0 }, { code: acc, debit: 0, credit: 10 }] : [{ code: acc, debit: 10, credit: 0 }, { code: bank, debit: 0, credit: 10 }] });
test('التعلّم (v56.133): ≥3 قيود مرحَّلة على حساب واحد من يومي إنشاء مختلفين على الأقل؛ التضارب أو القليل أو دفعة واحدة أو المرفوض لا', () => {
  const D1 = '2026-10-01', D2 = '2026-10-05';
  const J = [je('رسوم 5551', '5304', '1201', 'out', undefined, D1), je('رسوم 5552', '5304', '1201', 'out', undefined, D1), je('رسوم 5553', '5304', '1201', 'out', undefined, D2),
    je('تحويل 5551', '4101', '1201', 'in', undefined, D1), je('تحويل 5552', '4102', '1201', 'in', undefined, D2), je('تحويل 5553', '4101', '1201', 'in', undefined, D2),
    je('مفرد 5551', '4101', '1201', 'in', undefined, D1), je('رسوم 5554', '5304', '1201', 'out', 'rejected', D1), je('رسوم 5555', '5304', '1299', 'out', undefined, D1), je('إيداع', '4101'), { title: 'يدوي', lines: [] }];
  const m = E.stmtLearn(J, '1201');
  assert.deepEqual(Object.keys(m), ['out|رسوم #']); assert.deepEqual(m['out|رسوم #'], { acc: '5304', n: 3 });
  assert.deepEqual(E.stmtLearn([je('رسوم 5551', '5304', '1201', 'out'), je('رسوم 5552', '5304', '1201', 'out'), je('رسوم 5553', '5304', '1201', 'out')], '1201'), {}, 'ثلاثة من يوم واحد (دفعة واحدة) لا تكفي');
  assert.deepEqual(E.stmtLearn(J, '1201', 4), {}, 'العتبة الأعلى'); assert.deepEqual(E.stmtLearn(null, '1201'), {});
});

test('التعلّم (بعد المراجعة): المرحَّل غير المعكوس فقط — لا pending ولا rejected ولا الأصل المعكوس ولا القيد العاكس', () => {
  const day = (n) => '2026-10-0' + n, mk = (n, extra = {}) => ({ ...je('رسوم 555' + n, '5304', '1201', 'out', undefined, day(n)), id: 'e' + n, status: 'posted', ...extra });
  assert.deepEqual(E.stmtLearn([mk(1, { status: 'pending' }), mk(2, { status: 'pending' }), mk(3, { status: 'pending' })], '1201'), {}, 'ثلاثة معلّقة لا يُتعلَّم منها');
  assert.deepEqual(E.stmtLearn([mk(1), mk(2), mk(3)], '1201'), { 'out|رسوم #': { acc: '5304', n: 3 } });
  assert.deepEqual(E.stmtLearn([mk(1), mk(2), mk(3), mk(4, { id: 'rev', reverses: 'e3' })], '1201'), {}, 'e3 معكوس وrev عاكس ⇒ يبقى اثنان');
  assert.deepEqual(E.stmtLearn([mk(1), mk(2), mk(3, { reversedBy: 'x' })], '1201'), {}, 'reversedBy يُستثنى');
});

test('الاقتراح: قاعدة المحاسب (حساب + نوع) أولًا، ثم التعلّم، وإلا فارغ — والاتجاه يُحترم', () => {
  const rules = [{ text: 'رسوم', dir: 'out', acc: '5304', kind: 'رسوم بنكية' }, { text: 'سداد', dir: 'any', acc: '2101' }];
  const learned = { 'in|تحويل #': { acc: '4101', n: 3 } };   // المفتاح من stmtDescKey('تحويل 7777')
  assert.deepEqual(E.stmtSuggest({ desc: 'رسوم شهرية 5', amount: -9 }, rules, learned), { acc: '5304', kind: 'رسوم بنكية', src: 'rule' });
  assert.deepEqual(E.stmtSuggest({ desc: 'رسوم شهرية', amount: 9 }, rules, learned), { acc: '', kind: '', src: '' }, 'الاتجاه لا يطابق');
  assert.deepEqual(E.stmtSuggest({ desc: 'فواتير نظام سداد', amount: -9 }, rules, learned), { acc: '2101', kind: '', src: 'rule' });
  assert.deepEqual(E.stmtSuggest({ desc: 'تحويل 7777', amount: 50 }, rules, learned), { acc: '4101', kind: '', src: 'learn', n: 3 });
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
