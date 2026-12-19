/* v56.370 — إعدادات التطبيق بالنموذج «1»: مفتاح القائمة الجانبية (عرض فقط) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navOn, navSet, shOn, APS_NAV_MOVE, apsTabs } from '../settings-hub.js';

test('navOn: مُفعّل افتراضيًا مع التصميم الجديد، ويُطفأ بـ apsNav=false أو بإطفاء setHub', () => {
  assert.equal(navOn({}), true);
  assert.equal(navOn(null), true);
  assert.equal(navOn({ uiCfg: { apsNav: false } }), false);
  assert.equal(navOn({ uiCfg: { setHub: false } }), false, 'بلا التصميم الجديد لا قائمة جانبية');
  assert.equal(navOn({ uiCfg: 'x' }), true);
});
test('navSet: يكتب uiCfg.apsNav وحده ولا يمس بقية المفاتيح', () => {
  const o = { a: 1, uiCfg: { partyPick: false, setHub: false } };
  const off = navSet(o, false);
  assert.deepEqual(off.uiCfg, { partyPick: false, setHub: false, apsNav: false });
  assert.equal(off.a, 1); assert.equal(o.uiCfg.apsNav, undefined, 'لا تعديل في الأصل');
  const on = navSet(off, true);
  assert.deepEqual(on.uiCfg, { partyPick: false, setHub: false });
  assert.equal(shOn(on), false, 'navSet لا يغيّر setHub');
});
test('v56.373: بنود الموظفين في الموارد البشرية مجمّعة بالموضوع، ولا بند معلّق النقل في المالية', () => {
  assert.equal(APS_NAV_MOVE.size, 0);
  const its = ['hrPolicies', 'gosiCfg', 'ticketsV', 'hrProb', 'lateRet'].map(key => ({ key, type: 'toggle', section: 'general' }));
  const T = apsTabs('hr', [{ id: 'general', ar: 'عام', en: 'General', items: its }]);
  assert.deepEqual(T.map(t => t.id), ['general:pay', 'general:comp', 'general']);
  assert.deepEqual(T[0].items.map(i => i.key), ['gosiCfg', 'ticketsV']); assert.deepEqual(T[1].items.map(i => i.key), ['hrProb', 'lateRet']);
  const A = apsTabs('acct', [{ id: 'general', ar: 'عام', en: 'General', items: [{ key: 'hrProb', type: 'toggle', section: 'general' }] }]);
  assert.deepEqual(A.map(t => t.id), ['general'], 'لا مجموعة «شؤون العاملين» في المالية');
});
