/** v56.108 (ت6) — قواعد اقتراح حساب سطر الكشف: الترتيب، الاتجاه، التطبيع، الرفض، والمفتاح معطّل افتراضيًا. تقترح فقط. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const R = (text, acc, dir = 'any') => ({ id: text + acc + dir, text, acc, dir });
const L = (desc, amount) => ({ i: 1, date: '2026-10-05', desc, amount });

test('معطّلة افتراضيًا', () => { assert.equal(E.stmtRulesOn({}), false); assert.equal(E.stmtRulesOn(null), false); assert.equal(E.stmtRulesOn({ stmtRulesV: { on: true } }), true); });

test('أول قاعدة مطابقة تُطبَّق (بالترتيب)، وبلا مطابقة ⇒ فارغ (فيعود الاقتراح القديم)', () => {
  const rules = [R('عمولة نقاط البيع', '5901'), R('عمولة', '5902')];
  assert.equal(E.stmtRuleMatch(rules, L('خصم عمولة نقاط البيع - أكتوبر', -25)), '5901');
  assert.equal(E.stmtRuleMatch(rules, L('عمولة تحويل', -5)), '5902');
  assert.equal(E.stmtRuleMatch(rules, L('تحويل وارد من عميل', 500)), '');
  assert.equal(E.stmtRuleMatch([R('عمولة', '5902'), R('عمولة نقاط البيع', '5901')], L('عمولة نقاط البيع', -1)), '5902', 'الترتيب هو الحاكم');
});

test('الاتجاه: إيداع فقط أو سحب فقط أو أي اتجاه؛ والمبلغ الصفري لا يطابق اتجاهًا', () => {
  assert.equal(E.stmtRuleMatch([R('تسوية', '4101', 'in')], L('تسوية شبكة', 100)), '4101');
  assert.equal(E.stmtRuleMatch([R('تسوية', '4101', 'in')], L('تسوية شبكة', -100)), '');
  assert.equal(E.stmtRuleMatch([R('رسوم', '5901', 'out')], L('رسوم', -3)), '5901'); assert.equal(E.stmtRuleMatch([R('رسوم', '5901', 'out')], L('رسوم', 3)), '');
  assert.equal(E.stmtRuleMatch([R('رسوم', '5901', 'in')], L('رسوم', 0)), '');
});

test('التطبيع: حالة الأحرف والمسافات الزائدة لا تؤثر؛ وقاعدة ناقصة تُتجاهل', () => {
  assert.equal(E.stmtRuleMatch([R('Bank  Fee', '5901')], L('  monthly bank fee charge ', -9)), '5901');
  assert.equal(E.stmtRuleMatch([{ text: 'رسوم' }, { acc: '5901' }, null, R('', '5901')], L('رسوم', -1)), '', 'بلا حساب/نص ⇒ تُتجاهل');
  assert.equal(E.stmtRuleMatch(null, L('x', 1)), ''); assert.equal(E.stmtRuleMatch([R('x', '1')], null), '');
});

test('التحقق من القاعدة الجديدة: النص والاتجاه والحساب من الدليل، بلا تكرار، وبحد 50', () => {
  const codes = ['5901', '5902'];
  assert.equal(E.stmtRuleCheck(R('عمولة', '5901', 'out'), codes, []), '');
  assert.match(E.stmtRuleCheck(R('ع', '5901'), codes, []), /حرفين/); assert.match(E.stmtRuleCheck(R('x'.repeat(61), '5901'), codes, []), /حرفين إلى 60/);
  assert.match(E.stmtRuleCheck({ text: 'عمولة', dir: 'bad', acc: '5901' }, codes, []), /اتجاه/);
  assert.match(E.stmtRuleCheck(R('عمولة', '9999'), codes, []), /الدليل/); assert.match(E.stmtRuleCheck({ text: 'عمولة', dir: 'any' }, codes, []), /الدليل/);
  assert.match(E.stmtRuleCheck(R('عمولة', '5901', 'out'), codes, [R(' عمولة ', '5902', 'out')]), /موجودة/);
  assert.equal(E.stmtRuleCheck(R('عمولة', '5901', 'in'), codes, [R('عمولة', '5902', 'out')]), '', 'اتجاه مختلف مسموح');
  assert.match(E.stmtRuleCheck(R('جديدة', '5901'), codes, Array.from({ length: 50 }, (_, i) => R('ق' + i + 'ق', '5901'))), /50/);
});
