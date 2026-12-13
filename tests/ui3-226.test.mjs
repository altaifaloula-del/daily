/* v56.226 — «مُتوازن»: أيقونات تطبيقات ملوّنة أصلية، وشاشة تطبيقات بمربعات، وشريط علوي واحد بقوائم منسدلة داخل التطبيق.
   كله تحت واجهة v3 وحدها: الأيقونات لا تُرسم إلا مع UI_V3، والأنماط محصورة تحت html[data-ui="v3"]. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { UI3_ICONS, UI3_PAL, ui3Icon, ui3Nodes } from '../ui3-icons.js';
import { CSS } from '../styles.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8');

test('لكل تطبيق في الشاشة الرئيسية أيقونة ملوّنة، بأشكال SVG آمنة وألوان من لوحة مُتوازن فقط', () => {
  const a = app.indexOf('const LAUNCH_APPS = ['), b = app.indexOf('\n];', a); assert.ok(a > 0 && b > a);
  const ids = [...new Set([...app.slice(a, b).matchAll(/\{ id: '([a-z0-9]+)'/g)].map(m => m[1]))];
  assert.ok(ids.length >= 20);
  assert.deepEqual(ids.filter(id => !ui3Icon(id)), [], 'تطبيقات بلا أيقونة');
  const pal = new Set(Object.values(UI3_PAL).map(c => c.toUpperCase()));
  for (const [id, g] of Object.entries(UI3_ICONS)) {
    assert.doesNotMatch(g, /<(?!\/?(?:path|rect|circle|ellipse|g)\b)/, id + ': عنصر غير مسموح');
    assert.doesNotMatch(g, /\bon\w+=|javascript:|href|url\(/i, id + ': سمة غير آمنة');
    const cols = [...g.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map(m => m[1].toUpperCase());
    assert.ok(cols.length > 0 && cols.every(c => pal.has(c)), id + ': لون خارج اللوحة');
  }
});

test('الأيقونات والشريط العلوي خلف واجهة v3 وحدها', () => {
  assert.match(app, /function AppGlyph\(\{ a, size = 36 \}\) \{\n  if \(UI_V3\) \{ const g3 = ui3Nodes\(a\.id\);/);
  // العناصر تُرسم بـ createElement (لا innerHTML)، وكل شكل في النص يتحول إلى عنصر
  for (const [id, g] of Object.entries(UI3_ICONS)) assert.equal(ui3Nodes(id).length, (g.match(/<(path|rect|circle|ellipse)\s/g) || []).length, id);
  assert.deepEqual(ui3Nodes('closing').find(([t, a]) => a.strokeWidth), ['path', { d: 'M18.5 26.5l4 4 7.5-8', fill: 'none', stroke: '#18A2B0', strokeWidth: '3.2', strokeLinecap: 'round', strokeLinejoin: 'round', pathLength: '1' }]);   // v56.229: الخط يُعاد رسمه عند المرور
  assert.match(app, /\{UI_V3 && safeTab !== 'home' && <div className="top3-nav" id="top3-nav" data-top3-nav><div className="top3-hub" id="top3-hub" \/><div className="top3-appbar" id="top3-app" \/><\/div>\}/);
  // v56.229: العرض حيّ (useTop3Wide) — العريض في الشريط العلوي والجوال في صف تحته، والتدوير يعيد الربط
  assert.match(app, /useEffect\(\(\) => \{ if \(!UI_V3\) return; setSlot3\(document\.getElementById\(wide3 \? 'top3-hub' : 'top3m-hub'\)\);/);
  assert.match(app, /useEffect\(\(\) => \{ if \(!\(\(crumb \|\| top3 === 'app'\) && UI_V3\)\) return; const el = document\.getElementById\(wide3 \? 'top3-app' : 'top3m-app'\);/);
  assert.match(app, /mq\.addEventListener\('change', h\)/);
  assert.match(app, /<div className="top3-mrow" id="top3-mrow" data-top3-mrow><div className="top3-hub" id="top3m-hub" \/><div className="top3-appbar" id="top3m-app" \/><\/div>/);
  assert.match(app, /\{UI_V3 && !qq && <div className="lh3-foot" data-lh3-foot>/);
});

test('كل قواعد v56.226 تحت html[data-ui="v3"]، والحركة تتوقف مع «تقليل الحركة»', () => {
  const a = CSS.indexOf('v56.226 — «مُتوازن»: شاشة التطبيقات'), b = CSS.indexOf('/* ═══ /v56.226 ═══ */'); assert.ok(a > 0 && b > a);
  const blk = CSS.slice(CSS.indexOf('*/', a) + 2, b).replace(/\/\*[\s\S]*?\*\//g, '');
  const top = (sel) => { const out = []; let d = 0, cur = ''; for (const ch of sel) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const rules = blk.replace(/@keyframes\s+\w+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@media[^{]*\{/g, '').split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
  assert.deepEqual(rules.flatMap(sel => top(sel).map(x => x.trim())).filter(x => x && !x.startsWith('html[data-ui="v3"]')), []);
  assert.match(blk, /prefers-reduced-motion:reduce/);
  assert.match(blk, /\.shell>\.side[^{]*\{display:none !important\}/, 'القائمة الجانبية تختفي على الشاشات العريضة');
});

test('v56.229: بلا لون مرجاني، والحركة (تمايل، بروز، إعادة رسم) تتوقف مع «تقليل الحركة»', () => {
  assert.equal(UI3_PAL.C, undefined);
  assert.ok(Object.values(UI3_ICONS).every(g => !/#E0795A/i.test(g)));
  for (const k of ['ui3Wig', 'ui3Pop', 'ui3Draw', 'ui3In']) assert.match(CSS, new RegExp('@keyframes ' + k + '\\{'));
  assert.match(CSS, /prefers-reduced-motion:reduce\)\{\s*html\[data-ui="v3"\] \.rms \.lh-grid \.lh-tile,html\[data-ui="v3"\] \.rms svg\.ag3,html\[data-ui="v3"\] \.rms svg\.ag3 \*\{animation:none !important\}/);
});
