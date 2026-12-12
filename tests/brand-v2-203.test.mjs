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

test('لوحة الدخول GateArt: خلف BRAND_V2 فقط، وحركتها تتوقف مع تقليل الحركة، وتختفي على الجوال والطباعة، بلا hex في CSS', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /\{BRAND_V2 && <GateArt \/>\}/);
  const css = fs.readFileSync('styles.js', 'utf8'); const i = css.indexOf('/* ═══ v56.203 — لوحة الدخول'); assert.ok(i > 0); const blk = css.slice(i, css.indexOf('\n`;', i));
  assert.match(blk, /@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*gaSway/); assert.match(blk, /@media \(max-width:720px\)\{\.gate-art\{display:none\}\}/); assert.match(blk, /@media print\{\.gate-art\{display:none\}\}/);
  assert.doesNotMatch(blk, /#[0-9a-fA-F]{3,8}\b/); assert.doesNotMatch(blk, /infinite[^;}]*bounce/);
  for (const m of blk.matchAll(/animation:[^;}]*?(\d*\.?\d+)s/g)) assert.ok(+m[1] <= 9, 'مدة: ' + m[0]);
});

test('الكلمتان العربية واللاتينية بعرض واحد في BrandLockup (قرار المالك)', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /sAr = E\.w \/ W\.w/); assert.match(app, /transform=\{`scale\(\$\{sAr\}\)`\}/);
});
