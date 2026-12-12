/* v56.203 — هوية «مُتوازن MUTAWAZIN» (المظهر فقط، النموذج 06): معطّلة افتراضيًا + مطابقة الدليل + عدم المساس بالهوية الحالية */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BRAND2, brandV2On, applyBrandV2Head } from '../brand-v2.js';

const win = (search = '', stored = null) => { const st = new Map(stored ? [['mq:brand', stored]] : []);
  return { location: { search }, localStorage: { getItem: k => (st.has(k) ? st.get(k) : null), setItem: (k, v) => st.set(k, v), removeItem: k => st.delete(k) } }; };

test('معطّلة افتراضيًا؛ ?brand=v2 تفعّل وتحفظ؛ ?brand=v1 توقف؛ آمنة بلا window/تخزين', () => {
  assert.equal(brandV2On(null), false); assert.equal(brandV2On(win()), false);
  const w = win('?brand=v2'); assert.equal(brandV2On(w), true); assert.equal(brandV2On(win('', 'v2')), true);
  assert.equal(brandV2On(win('?brand=v1', 'v2')), false);
  assert.equal(brandV2On({ location: { search: '' }, get localStorage() { throw new Error('محجوب'); } }), false);
});

test('الأسماء والألوان مطابقة لدليل الهوية (النظام اللوني المعتمد)', () => {
  assert.equal(BRAND2.nameAr, 'مُتوازن'); assert.equal(BRAND2.nameEn, 'MUTAWAZIN'); assert.equal(BRAND2.tagAr, 'توازن المال. قوة الأعمال.');
  assert.deepEqual(BRAND2.color, { navy: '#0B192C', petrol: '#166977', teal: '#18A2B0', gold: '#C69C4E', paper: '#F4F6F8' });
});

test('هندسة الرمز والكلمتان: مسارات متجهة متتبَّعة من الشعار المعتمد بأبعاده (لا نص حيّ)', () => {
  const Y = BRAND2.symbol; assert.deepEqual([Y.w, Y.h], [372, 384]); for (const k of ['petrol', 'teal', 'gold']) assert.match(Y[k], /^M[\d. -]+/);
  assert.deepEqual([BRAND2.wordAr.w, BRAND2.wordAr.h], [516, 204]); assert.deepEqual([BRAND2.wordEn.w, BRAND2.wordEn.h], [732, 73]); assert.ok(BRAND2.wordAr.d.length > 5000 && BRAND2.wordEn.d.length > 5000);
  for (const f of ['mutawazin-lockup-stacked.svg', 'mutawazin-lockup-stacked-reverse.svg']) assert.ok(fs.existsSync('public/brand-v2/' + f), f);
  for (const f of ['mutawazin-symbol.svg', 'mutawazin-app-icon.svg', 'mutawazin-app-icon-maskable.svg', 'manifest.webmanifest', 'mutawazin-192.png', 'mutawazin-512.png', 'mutawazin-apple-180.png', 'mutawazin-maskable-512.png'])
    assert.ok(fs.existsSync('public/brand-v2/' + f), f);
  const m = JSON.parse(fs.readFileSync('public/brand-v2/manifest.webmanifest', 'utf8')); assert.equal(m.short_name, 'مُتوازن'); assert.equal(m.theme_color, '#0B192C');
});

test('applyBrandV2Head: لا يفعل شيئًا إن كانت مُطفأة، ويبدّل العنوان والأيقونات عند التفعيل', () => {
  assert.equal(applyBrandV2Head({}, false), false);
  const els = []; const mk = (t) => { const e = { t, a: {}, setAttribute(k, v) { e.a[k] = v; }, remove() { els.splice(els.indexOf(e), 1); } }; return e; };
  const doc = { title: '', head: { querySelector: () => null, querySelectorAll: () => [], appendChild: (e) => els.push(e) }, createElement: mk };
  assert.equal(applyBrandV2Head(doc, true), true); assert.match(doc.title, /مُتوازن — MUTAWAZIN/);
  assert.ok(els.some(e => e.a.rel === 'manifest' && /brand-v2\/manifest/.test(e.a.href)));
});

test('App.jsx: الربط خلف BRAND_V2 فقط، والهوية الحالية سليمة، وmanifest/index.html الحاليان لم يتغيرا', () => {
  const app = fs.readFileSync('App.jsx', 'utf8');
  assert.match(app, /const BRAND_V2 = brandV2On\(\)/); assert.match(app, /if \(BRAND_V2\) return <BrandSymbolV2/); assert.match(app, /if \(BRAND_V2\) \{/);
  assert.match(app, /'مُكتسَب — Muktasab'/); assert.match(app, /'منصة الأعمال الذكية'/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /<title>مُكتسَب — Muktasab/); assert.match(fs.readFileSync('public/manifest.webmanifest', 'utf8'), /مُكتسَب — Muktasab/);
});

test('شاشة الدخول (الميزان المنقسم): GateCoverV2 خلف BRAND_V2، وكل CSS تحت html[data-brand="v2"]، وحركتها مرة واحدة وتتوقف مع تقليل الحركة', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /const GateCover = \(\) => \(BRAND_V2 \? <GateCoverV2 \/> : <GateCoverV1 \/>\)/); assert.doesNotMatch(app, /GateArt/);
  const css = fs.readFileSync('styles.js', 'utf8'); const i = css.indexOf('/* ═══ v56.203 — شاشة الدخول'); assert.ok(i > 0); const e = css.indexOf('/* ═══ /v56.203', i); assert.ok(e > i, 'علامة نهاية الكتلة'); const blk = css.slice(i, e).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of blk.matchAll(/(?:^|[}{])\s*([^{}@;]+)\{/g)) for (const one of m[1].split(',')) { const q = one.trim(); if (!q || /^(from|to)$/.test(q)) continue; assert.match(q, /^html\[data-brand="v2"\]/, 'خارج النطاق: ' + q); }
  assert.match(blk, /@media \(prefers-reduced-motion:no-preference\)\{html\[data-brand="v2"\] \.mq2-in\{animation:mq2In/); assert.doesNotMatch(blk, /infinite/); assert.match(blk, /@media print\{[^}]*mq2-cover\{display:none\}/);
  const hex = [...blk.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m => m[0].toUpperCase()); assert.ok(hex.length <= 12, 'hex خارج تعريف الرموز: ' + hex.length);
  assert.match(blk, /:dir\(rtl\)/); assert.match(blk, /min-height:44px/);
});

test('الكلمتان العربية واللاتينية بعرض واحد في BrandLockup (قرار المالك)', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /sAr = E\.w \/ W\.w/); assert.match(app, /transform=\{`scale\(\$\{sAr\}\)`\}/);
});
