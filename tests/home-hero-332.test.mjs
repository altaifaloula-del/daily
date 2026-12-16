/* v56.332 — رأس الرئيسية (طلب المالك 2026-12-16): التاريخ الميلادي والهجري (أم القرى)، ومفتاح الإطفاء، ومفتاح «/» للبحث في الصفحة. عرض فقط. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeHeroOn, homeDates, homeSlashKey } from '../home-hero.js';

test('التاريخ: ميلادي باليوم وهجري بتقويم أم القرى وأرقام لاتينية (عربي وإنجليزي)', () => {
  // 2026-12-16 = 7 رجب 1448 (أم القرى) · 2026-03-20 = 1 شوال 1447 (عيد الفطر) · 2027-01-01 يعبر السنة الميلادية لا الهجرية
  const d = homeDates(new Date('2026-12-16T12:00:00Z'));
  assert.equal(d.greg, 'الأربعاء، 16 ديسمبر 2026'); assert.equal(d.hijri, '7 رجب 1448 هـ');
  assert.equal(homeDates(new Date('2026-03-20T12:00:00Z')).hijri, '1 شوال 1447 هـ');
  assert.equal(homeDates(new Date('2027-01-01T12:00:00Z')).hijri, '23 رجب 1448 هـ');
  const e = homeDates(new Date('2026-12-16T12:00:00Z'), true);
  assert.equal(e.greg, 'Wednesday, 16 December 2026'); assert.equal(e.hijri, '7 Rajab 1448 AH');
  assert.doesNotMatch(d.greg + d.hijri, /[٠-٩]/, 'لا أرقام هندية');
});

test('التاريخ: متصفح بلا تقويم هجري لا يعرض الميلادي مرتين باسم «هجري»', () => {
  const orig = Date.prototype.toLocaleDateString;
  Date.prototype.toLocaleDateString = function (loc, o) { return orig.call(this, String(loc).includes('islamic') ? 'ar-SA-u-ca-gregory-nu-latn' : loc, o); };
  try { const d = homeDates(new Date('2026-12-16T12:00:00Z')); assert.equal(d.hijri, ''); assert.equal(d.greg, 'الأربعاء، 16 ديسمبر 2026'); }
  finally { Date.prototype.toLocaleDateString = orig; }
  Date.prototype.toLocaleDateString = function () { throw new RangeError('x'); };
  try { assert.deepEqual(homeDates(new Date()), { greg: '', hijri: '' }); } finally { Date.prototype.toLocaleDateString = orig; }
});

test('المفتاح: مفعّل افتراضيًا، ويُطفأ صراحة بـ uiCfg.homeHero=false فقط', () => {
  assert.equal(homeHeroOn(null), true); assert.equal(homeHeroOn({}), true); assert.equal(homeHeroOn({ uiCfg: {} }), true);
  assert.equal(homeHeroOn({ uiCfg: { homeHero: true } }), true); assert.equal(homeHeroOn({ uiCfg: { homeHero: 0 } }), true);
  assert.equal(homeHeroOn({ uiCfg: { homeHero: false } }), false); assert.equal(homeHeroOn({ uiCfg: 'x' }), true);
});

test('«/»: وحده، خارج الكتابة، وبلا نافذة مفتوحة', () => {
  assert.equal(homeSlashKey({ key: '/' }, false, false), true);
  assert.equal(homeSlashKey({ key: '/' }, true, false), false, 'أثناء الكتابة في حقل');
  assert.equal(homeSlashKey({ key: '/' }, false, true), false, 'نافذة مفتوحة');
  for (const m of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(homeSlashKey({ key: '/', [m]: true }, false, false), false, m);
  assert.equal(homeSlashKey({ key: 'k' }, false, false), false); assert.equal(homeSlashKey(null, false, false), false);
});
