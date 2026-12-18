/* v56.362 — شاشات الإعدادات بالنموذج «ب»: دوال settings-hub.js النقية (المفتاح، الحالة والافتراضي، البحث العربي، التصفية، التبويبات) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shOn, shSet, apsDefOn, apsCurOf, apsChanged, apsNorm, apsMatch, apsPass, apsTabs, apsSummary, APS_SUB } from '../settings-hub.js';

test('المفتاح مُفعّل افتراضيًا، وsetHub=false وحده يطفئه، والإعادة تحذف المفتاح', () => {
  assert.equal(shOn(null), true); assert.equal(shOn({}), true); assert.equal(shOn({ uiCfg: {} }), true);
  assert.equal(shOn({ uiCfg: { setHub: false } }), false); assert.equal(shOn({ uiCfg: { setHub: 0 } }), true);
  const off = shSet({ uiCfg: { partyPick: false } }, false); assert.deepEqual(off.uiCfg, { partyPick: false, setHub: false });
  const on = shSet(off, true); assert.deepEqual(on.uiCfg, { partyPick: false }); assert.equal(shOn(on), true);
});

test('الافتراضي والحالة والمتغيّر: المفتاح بـ def، والبطاقة من نص افتراضيها، والبند بلا قراءة لا حالة له', () => {
  const tg = { type: 'toggle', def: false, get: (o) => !!o.x };
  assert.equal(apsDefOn(tg), false); assert.equal(apsChanged(tg, { x: true }), true); assert.equal(apsChanged(tg, { x: false }), false);
  assert.equal(apsDefOn({ type: 'toggle', def: true }), true);
  assert.equal(apsDefOn({ type: 'card', defAr: 'النسخ مُفعّل · القراءة من السجل مُطفأة' }), true);
  assert.equal(apsDefOn({ type: 'card', defAr: 'مُطفأ' }), false);
  assert.equal(apsCurOf({ type: 'link' }, {}), null); assert.equal(apsChanged({ type: 'link' }, {}), false);
  assert.equal(apsCurOf({ type: 'card', get: () => { throw new Error('x'); } }, {}), null, 'خطأ القراءة لا يُسقط اللوحة');
});

test('البحث العربي: بلا تشكيل، والهمزات والتاء المربوطة والألف المقصورة، وكل الكلمات مطلوبة', () => {
  assert.equal(apsNorm('الموازَنةُ  بالإصدارات'), 'الموازنه بالاصدارات');
  const it = { ar: 'الموازنات بالإصدارات', en: 'Versioned budgets', help: 'موازنة لكل سنة' };
  assert.ok(apsMatch(it, 'الموازنة')); assert.ok(apsMatch(it, 'اصدارات موازنات')); assert.ok(apsMatch(it, 'BUDGETS'));
  assert.ok(!apsMatch(it, 'الموازنة الرواتب')); assert.ok(apsMatch(it, '  '));
});

test('التصفية: المفعّل والمتغيّر عن الافتراضي مع البحث', () => {
  const a = { key: 'a', type: 'toggle', ar: 'أ', en: 'a', help: 'h', def: false, get: () => true };
  const b = { key: 'b', type: 'toggle', ar: 'ب', en: 'b', help: 'h', def: true, get: () => true };
  const c = { key: 'c', type: 'link', ar: 'ج', en: 'c', help: 'h' };
  const L = [a, b, c];
  assert.deepEqual(L.filter(x => apsPass(x, {}, '', 'on')).map(x => x.key), ['a', 'b']);
  assert.deepEqual(L.filter(x => apsPass(x, {}, '', 'changed')).map(x => x.key), ['a']);
  assert.deepEqual(L.filter(x => apsPass(x, {}, 'ج', 'all')).map(x => x.key), ['c']);
  assert.deepEqual(apsSummary(L, {}), { total: 3, on: 2, changed: 1 });
});

test('التبويبات: «عام» في المالية يُقسَّم بالموضوع بلا فقد ولا تكرار، وبقية الأقسام تبويب لكل قسم', () => {
  const keys = APS_SUB.acct.general.flatMap(s => s.keys);
  assert.equal(new Set(keys).size, keys.length, 'لا مفتاح في مجموعتين');
  const mk = (k) => ({ key: k });
  const groups = [{ id: 'general', ar: 'عام', en: 'General', items: [mk('budgetV'), mk('taxCfg'), mk('zzNew'), mk('payRun')] }, { id: 'approvals', ar: 'الاعتمادات', en: 'Approvals', items: [mk('cvAppr')] }];
  const t = apsTabs('acct', groups);
  assert.deepEqual(t.map(x => x.id), ['general:tax', 'general:ap', 'general:bud', 'general', 'approvals']);
  assert.deepEqual(t.flatMap(x => x.items.map(i => i.key)).sort(), ['budgetV', 'cvAppr', 'payRun', 'taxCfg', 'zzNew'], 'كل البنود مرة واحدة');
  assert.deepEqual(apsTabs('pos', [{ id: 'general', ar: 'عام', en: 'General', items: [mk('posCfg')] }]).map(x => x.id), ['general']);
  assert.deepEqual(apsTabs('acct', []), []);
});
