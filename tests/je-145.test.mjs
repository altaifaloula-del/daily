/** v56.145 — دفعة استعمال القيود: الاستيراد من Excel (JE-12) ومؤشرات القيود عالية المخاطر (JE-13). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { jeGridLines, jeRisk, jeLinesErr } from '../je-core.js';
const ACC = [{ code: '5199' }, { code: '1201' }, { code: '9999', susp: true }];
test('الاستيراد: عناوين بالعربية أو الإنجليزية، ورمز مع اسم، وفواصل الآلاف، والصفوف الفارغة', () => {
  const R = jeGridLines([['قيد رواتب'], [], ['الحساب', 'البيان', 'مدين', 'دائن'], ['5199 · مصروفات', 'رواتب', '1,200.50', ''], ['', '', '', ''], ['1201', '', '', '1200.50']], ACC);
  assert.deepEqual(R.errs, []); assert.deepEqual(R.lines.map(l => [l.code, l.debit, l.credit, l.memo || '']), [['5199', '1200.50', '', 'رواتب'], ['1201', '', '1200.50', '']]); assert.equal(jeLinesErr(R.lines), '');
  assert.equal(jeGridLines([['Account', 'Debit', 'Credit'], ['5199', '5', '']], ACC).lines.length, 1);
});
test('الاستيراد: يرفض المجهول والمعلّق والمبلغ الخاطئ، ولا عناوين', () => {
  const R = jeGridLines([['الحساب', 'مدين', 'دائن'], ['7777', '1', ''], ['9999', '1', ''], ['5199', 'abc', ''], ['5199', '-3', '']], ACC);
  assert.equal(R.lines.length, 0); assert.equal(R.errs.length, 4); assert.match(R.errs[0], /الصف 2: حساب غير موجود/);
  assert.match(jeGridLines([['a', 'b']], ACC).errs[0], /صف العناوين/); assert.equal(jeGridLines(null, ACC).lines.length, 0);
  assert.equal(jeGridLines([['الحساب', 'مدين', 'دائن'], ...Array.from({ length: 205 }, () => ['5199', '1', ''])], ACC).lines.length, 200);
});
const J = (x) => ({ id: x.id || 'j', date: '2026-05-10', title: 'دفعة إيجار مايو للفرع', by: 'منى', status: 'posted', createdAt: '2026-05-10T09:00:00Z', lines: [{ code: '5199', debit: 123.45, credit: 0 }, { code: '1201', debit: 0, credit: 123.45 }], ...x });
const F = (x) => (jeRisk([J(x)])[0] || { flags: [] }).flags;
test('المؤشرات: كل مؤشر على حدة، والقيد العادي بلا مؤشر', () => {
  assert.deepEqual(F({}), []); assert.deepEqual(F({ title: 'قيد يدوي' }), ['noDesc']); assert.deepEqual(F({ lines: [{ debit: 5000 }, { credit: 5000 }] }), ['round']);
  assert.deepEqual(F({ date: '2026-05-31', createdAt: '2026-05-31T09:00:00Z' }), ['monthEnd']); assert.deepEqual(F({ date: '2026-02-26', createdAt: '2026-02-26T09:00:00Z' }), ['monthEnd']);
  assert.deepEqual(F({ createdAt: '2026-06-02T09:00:00Z' }), ['late']); assert.deepEqual(F({ createdAt: '2026-05-08T09:00:00Z' }), ['weekend'], 'الجمعة بتوقيت الرياض');
  assert.deepEqual(F({ createdAt: '2026-05-10T22:00:00Z' }), [], 'الأحد 01:00 بالرياض ليس عطلة'); assert.deepEqual(F({ approvedBy: 'منى' }), ['self']); assert.deepEqual(F({ approvedBy: 'منى', recurId: 't' }), []);
});
test('المؤشرات النسبية: المنشئ النادر والمبلغ الأعلى من 95% بعد 20 قيدًا، والمرفوض مستبعد', () => {
  const L = Array.from({ length: 30 }, (_, i) => J({ id: 'a' + i, lines: [{ debit: 100 + i }, { credit: 100 + i }] })); L.push(J({ id: 'z', by: 'سالم', lines: [{ debit: 99999.5 }, { credit: 99999.5 }] }), J({ id: 'r', status: 'rejected', title: 'x' }));
  const z = jeRisk(L).find(x => x.j.id === 'z'); assert.deepEqual(z.flags.sort(), ['large', 'rare']); assert.equal(jeRisk(L)[0].j.id, 'z'); assert.ok(!jeRisk(L).some(x => x.j.id === 'r'));
});
test('الربط: المرفق يُؤرشف قبل الحفظ، والإلغاء يعرض المسودة، وكل الأدوات خلف ضوابط القيود', () => {
  const s = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'); assert.match(s, /if \(jeCtl && jm\.img\) \{ const id = await jmArchive\(rec\)/); assert.match(s, /onClick=\{closeJm\}>إلغاء/); assert.match(s, /\{jeCtl && <div className="row" data-jmdoc/);
});
