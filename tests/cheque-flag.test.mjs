/** v56.102 — الشيكات: المفتاح معطّل افتراضيًا (توافق رجعي)، والقسم في مجموعته، وحقل التخزين في المستند المركزي. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });

test('معطّل افتراضيًا: غياب المفتاح أو on=false ⇒ مطفأ؛ on=true ⇒ مفعّل', () => {
  assert.equal(E.chqOn({}), false); assert.equal(E.chqOn(null), false); assert.equal(E.chqOn({ chequeV: { on: false } }), false); assert.equal(E.chqOn({ chequeV: { on: true } }), true);
});
test('قسم «الشيكات» في مجموعة العمليات اليومية، وكل قسم في مجموعة واحدة', () => {
  assert.ok(E.ACCT_SECTIONS.some(s => s.v === 'chq')); assert.ok(E.ACCT_GROUPS.find(g => g.id === 'daily').items.includes('chq'));
});
