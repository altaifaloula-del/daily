/* v56.379 — شريط «يحتاج انتباهك» في صفحة الإعدادات (عرض فقط) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attnOn, attnSet, attnOf, shOn, navOn } from '../settings-hub.js';

test('attnOn: مُفعّل افتراضيًا مع التصميم الجديد، ويُطفأ بـ shAttn=false أو بإطفاء setHub', () => {
  assert.equal(attnOn({}), true);
  assert.equal(attnOn(null), true);
  assert.equal(attnOn({ uiCfg: { shAttn: false } }), false);
  assert.equal(attnOn({ uiCfg: { setHub: false } }), false, 'بلا التصميم الجديد لا شريط');
  assert.equal(attnOn({ uiCfg: 'x' }), true);
});
test('attnSet: يكتب uiCfg.shAttn وحده ولا يمس بقية المفاتيح', () => {
  const o = { a: 1, uiCfg: { partyPick: false, apsNav: false } };
  const off = attnSet(o, false);
  assert.deepEqual(off.uiCfg, { partyPick: false, apsNav: false, shAttn: false });
  assert.equal(o.uiCfg.shAttn, undefined, 'لا تعديل في الأصل');
  const on = attnSet(off, true);
  assert.deepEqual(on.uiCfg, { partyPick: false, apsNav: false });
  assert.equal(shOn(on), true); assert.equal(navOn(on), false, 'attnSet لا يغيّر apsNav');
});
test('attnOf: الخلل أولًا ثم التنبيه بترتيب الفحوص، والسليم لا يظهر', () => {
  const C = [{ id: 'tb', st: 'ok' }, { id: 'closings', st: 'warn' }, { id: 'stock', st: 'bad' }, { id: 'dupinv', st: 'ok' }, { id: 'recipes', st: 'warn' }, { id: 'vat', st: 'bad' }];
  const A = attnOf(C);
  assert.deepEqual(A.items.map(c => c.id), ['stock', 'vat', 'closings', 'recipes']);
  assert.equal(A.bad, 2); assert.equal(A.warn, 2); assert.equal(A.total, 6);
  assert.deepEqual(attnOf([]), { bad: 0, warn: 0, total: 0, items: [] });
  assert.deepEqual(attnOf(null).items, []);
});
