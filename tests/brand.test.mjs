/* v50.4 — حارس الهوية الرسمية MUKTASAB: لا ألوان الهوية القديمة في الشاشات والمطبوعات، والملفات الرسمية كما هي في الحزمة */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['App.jsx', ...fs.readdirSync(path.join(root, 'mods'), { recursive: true }).filter(f => f.endsWith('.jsx')).map(f => 'mods/' + f)];
test('لا ألوان الهوية القديمة (البني/النحاسي/الإسبريسو) في الشاشات والمطبوعات', () => {
  const OLD = /#(C8A24A|8C6F2C|5a4a1e|4a3f22|14110F|241F1B|efe8d8|d9cba5|e6ddc8|e5dcc5|faf6ee|101D35|0B1F3A|C7A45B)\b/i;
  const bad = files.flatMap(f => fs.readFileSync(path.join(root, f), 'utf8').split('\n').map((l, i) => OLD.test(l) && !/THEME_META|mizan: \{ name/.test(l) ? f + ':' + (i + 1) : null).filter(Boolean));
  assert.deepEqual(bad, []);
});
test('ملف التوكنات والرمز مطابقان للحزمة الرسمية', () => {
  const css = fs.readFileSync(path.join(root, 'brand', 'mithqal-brand-tokens.css'), 'utf8');
  for (const [k, v] of [['navy', '#10294A'], ['gold', '#D9A83E'], ['deep-navy', '#091A30'], ['tech-blue', '#2671B9'], ['white', '#FFFFFF'], ['soft-gray', '#F3F5F8']]) assert.match(css, new RegExp('--mithqal-' + k + ':\\s*' + v));
  // v56.0 (أمر التصميم — قرار المالك: «النموذج الأول · Refine · Geometric · Flat»): الرمز القديم بالخطوط استُبدل بهندسة الكتل.
  // الحارس الآن يقفل الهندسة الجديدة: مضلعات الرمز في ملف الواجهة = المصدر الموحّد brand-geom.js، ولا نص حي ولا تدرجات في ملفات الشعار.
  // v56.0 (إعادة التسمية) (قرار المالك 2026-11-25): الهوية «مُكتسَب» برمز البوصلة تحل محل رمز M لمثقال. الحارس يقفل هندسة البوصلة الجديدة.
  const sym = fs.readFileSync(path.join(root, 'public', 'brand', 'mithqal-symbol.svg'), 'utf8');
  for (const p of ['50,3 59.5,50 40.5,50', '50,97 40.5,50 59.5,50', '97,50 50,40.5 50,59.5', '3,50 50,59.5 50,40.5']) assert.ok(sym.includes(p), 'مضلع الرمز ' + p);
  assert.match(sym, /<mask [^>]*>[\s\S]*<circle cx="50" cy="50" r="5.5"/, 'المركز المفرّغ');
  assert.match(fs.readFileSync(path.join(root, 'brand-geom.js'), 'utf8'), /MQ_GEOM = Object\.freeze\(\{ c: 50, R: 47, W: 9\.5, r: 30, w: 6, h: 5\.5, minorOpacity: 0\.55 \}\)/);
  assert.match(fs.readFileSync(path.join(root, 'App.jsx'), 'utf8'), /mqSymbolShapes\(\)/, 'مكوّن الواجهة من الهندسة الموحّدة');
  const svgs = fs.readdirSync(path.join(root, 'brand', 'logo'), { recursive: true }).filter(f => f.endsWith('.svg'));
  assert.ok(svgs.length >= 23, 'كل نسخ الشعار موجودة');
  for (const f of svgs) assert.doesNotMatch(fs.readFileSync(path.join(root, 'brand', 'logo', f), 'utf8'), /<text|Gradient|<filter|<image/, f + ' بلا نص حي ولا تدرج ولا مؤثر');
  assert.equal(fs.readFileSync(path.join(root, 'public', 'icon.svg'), 'utf8'), fs.readFileSync(path.join(root, 'public', 'brand', 'mithqal-app-icon.svg'), 'utf8'));
});

/* ── v56.203 — هوية «مُتوازن MUTAWAZIN» (كانت tests/brand-v2-203.test.mjs؛ نُقلت هنا لتبقى ضمن قائمة npm test بلا تعديل في package.json) ── */
import { BRAND2, brandV2On, applyBrandV2Head } from '../brand-v2.js';

const win = (search = '', stored = null) => { const st = new Map(stored ? [['mq:brand', stored]] : []);
  return { location: { search }, localStorage: { getItem: k => (st.has(k) ? st.get(k) : null), setItem: (k, v) => st.set(k, v), removeItem: k => st.delete(k) } }; };

test('مُشغَّلة افتراضيًا (v56.224)؛ ?brand=v2 تفعّل وتحفظ؛ ?brand=v1 توقف؛ آمنة بلا window/تخزين', () => {
  assert.equal(brandV2On(null), false); assert.equal(brandV2On(win()), true);   // v56.224: افتراضية بقرار المالك
  assert.equal(brandV2On(win('', 'v1')), false);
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
  assert.match(app, /const BRAND_V2 = UI_V3 \|\| brandV2On\(\)/); assert.match(app, /if \(BRAND_V2\) return <BrandSymbolV2/); assert.match(app, /if \(BRAND_V2\) \{/);   // v56.213: الواجهة الجديدة (mq:ui3) تفعّل الهوية معها
  assert.match(app, /'مُكتسَب — Muktasab'/); assert.match(app, /'منصة الأعمال الذكية'/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /<title>مُكتسَب — Muktasab/); assert.match(fs.readFileSync('public/manifest.webmanifest', 'utf8'), /مُكتسَب — Muktasab/);
});

test('شاشة الدخول (الميزان المنقسم): GateCoverV2 خلف BRAND_V2، وكل CSS تحت html[data-brand="v2"]، وحركتها مرة واحدة وتتوقف مع تقليل الحركة', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /const GateCover = \(\) => \(UI_V3 \? <GateCoverV3 \/> : BRAND_V2 \? <GateCoverV2 \/> : <GateCoverV1 \/>\)/); assert.doesNotMatch(app, /GateArt/);   // v56.213: GateCoverV3 خلف UI_V3
  const css = fs.readFileSync('styles.js', 'utf8'); const i = css.indexOf('/* ═══ v56.203 — شاشة الدخول'); assert.ok(i > 0); const e = css.indexOf('/* ═══ /v56.203', i); assert.ok(e > i, 'علامة نهاية الكتلة'); const blk = css.slice(i, e).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of blk.matchAll(/(?:^|[}{])\s*([^{}@;]+)\{/g)) for (const one of m[1].split(',')) { const q = one.trim(); if (!q || /^(from|to)$/.test(q)) continue; assert.match(q, /^html\[data-brand="v2"\]/, 'خارج النطاق: ' + q); }
  assert.match(blk, /@media \(prefers-reduced-motion:no-preference\)\{html\[data-brand="v2"\] \.mq2-in\{animation:mq2In/); assert.doesNotMatch(blk, /infinite/); assert.match(blk, /@media print\{[^}]*mq2-cover\{display:none\}/);
  const hex = [...blk.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m => m[0].toUpperCase()); assert.ok(hex.length <= 12, 'hex خارج تعريف الرموز: ' + hex.length);
  assert.match(blk, /:dir\(rtl\)/); assert.match(blk, /min-height:44px/);
});

test('الكلمتان العربية واللاتينية بعرض واحد في BrandLockup (قرار المالك)', () => {
  const app = fs.readFileSync('App.jsx', 'utf8'); assert.match(app, /sAr = E\.w \/ W\.w/); assert.match(app, /transform=\{`scale\(\$\{sAr\}\)`\}/);
});

test('مبدّل «هوية مُتوازن على هذا الجهاز»: على الجهاز فقط (mq:brand)، مُشغَّل افتراضيًا منذ v56.224، ومسجَّل في إعدادات المنصة بجانب حركات الواجهة', () => {
  const sw = fs.readFileSync('mods/admin/InfoTipsSetting.jsx', 'utf8');
  assert.match(sw, /export function BrandPreviewSwitch/); assert.match(sw, /localStorage\.setItem\('mq:brand', on \? 'v1' : 'v2'\)/);   // v56.224: الإطفاء قيمة صريحة 'v1' لأن الافتراضي صار مُشغَّلًا
  assert.match(sw, /useState\(\(\) => \{ try \{ return brandV2On\(\)/); assert.doesNotMatch(sw, /commitOrg\([^)]*brand/i);
  const aps = fs.readFileSync('mods/admin/AppSettings.jsx', 'utf8'); assert.match(aps, /<BrandPreviewSwitch isAdm=\{canEdit\} say=\{say\} \/>/);
});

