/* v56.380 — تبويب «بيانات المنشأة والنسخ الاحتياطي» بأقسام (عرض فقط) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spNavOn, spNavSet, shOn, attnOn } from '../settings-hub.js';

test('spNavOn: مُفعّل افتراضيًا مع التصميم الجديد، ويُطفأ بـ sysNav=false أو بإطفاء setHub', () => {
  assert.equal(spNavOn({}), true);
  assert.equal(spNavOn(null), true);
  assert.equal(spNavOn({ uiCfg: { sysNav: false } }), false);
  assert.equal(spNavOn({ uiCfg: { setHub: false } }), false);
  assert.equal(spNavOn({ uiCfg: 'x' }), true);
});
test('spNavSet: يكتب uiCfg.sysNav وحده ولا يمس بقية المفاتيح', () => {
  const o = { a: 1, uiCfg: { shAttn: false } };
  const off = spNavSet(o, false);
  assert.deepEqual(off.uiCfg, { shAttn: false, sysNav: false });
  assert.equal(o.uiCfg.sysNav, undefined);
  const on = spNavSet(off, true);
  assert.deepEqual(on.uiCfg, { shAttn: false });
  assert.equal(shOn(on), true); assert.equal(attnOn(on), false);
});
