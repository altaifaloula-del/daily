/* v56.213 — «واجهة مُتوازن الجديدة»: مفتاح الجهاز (mq:ui3) مُطفأ افتراضيًا ومربوط بهوية مُتوازن، والأنماط كلها تحت html[data-ui="v3"]،
   والخط مستضاف محليًا بترخيصه، والمبدّل في إعدادات التطبيق، والغلاف الجديد لا يظهر إلا مع المفتاح. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { uiV3On, applyUiV3, brandV2On, UI3_KEY } from '../brand-v2.js';
import { CSS } from '../styles.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = (search = '', stored = {}) => { const st = new Map(Object.entries(stored));
  return { st, location: { search }, localStorage: { getItem: k => (st.has(k) ? st.get(k) : null), setItem: (k, v) => st.set(k, v), removeItem: k => st.delete(k) } }; };

test('v56.224: مُشغَّلة افتراضيًا (قرار المالك)، وآمنة بلا window أو تخزين', () => {
  assert.equal(uiV3On(null), false); assert.equal(uiV3On(win()), true, 'جهاز جديد بلا قيم ⇒ الواجهة الجديدة');
  assert.equal(uiV3On(win('', { [UI3_KEY]: 'off' })), false, 'الإطفاء الصريح');
  assert.equal(uiV3On(win('', { 'mq:brand': 'v1' })), false, 'الهوية السابقة ⇒ الواجهة السابقة');
  assert.equal(uiV3On({ location: { search: '' }, get localStorage() { throw new Error('محجوب'); } }), false);
});
test('?ui=v3 تفعّلها وتفعّل هوية مُتوازن معها وتحفظ؛ ?ui=v1 توقفها وتُبقي الهوية', () => {
  const w = win('?ui=v3'); assert.equal(uiV3On(w), true); assert.equal(w.st.get(UI3_KEY), 'on'); assert.equal(w.st.get('mq:brand'), 'v2');
  w.location.search = ''; assert.equal(uiV3On(w), true); assert.equal(brandV2On(w), true);
  w.location.search = '?ui=v1'; assert.equal(uiV3On(w), false); assert.equal(w.st.get(UI3_KEY), 'off'); assert.equal(w.st.get('mq:brand'), 'v2');
  w.location.search = ''; assert.equal(uiV3On(w), false, 'الإطفاء يبقى بعد الرابط');
});
test('لا تعمل بلا هوية مُتوازن (المفتاح وحده لا يكفي)', () => {
  assert.equal(uiV3On(win('', { [UI3_KEY]: 'on', 'mq:brand': 'v1' })), false);
  assert.equal(uiV3On(win('', { [UI3_KEY]: 'on', 'mq:brand': 'v2' })), true);
});
test('applyUiV3 تضع data-ui فقط عند التشغيل', () => {
  const attrs = {}; const doc = { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } };
  assert.equal(applyUiV3(doc, false), false); assert.deepEqual(attrs, {});
  assert.equal(applyUiV3(doc, true), true); assert.equal(attrs['data-ui'], 'v3');
});
test('كل قواعد الواجهة الجديدة محصورة تحت html[data-ui="v3"] (لا أثر عند الإطفاء)، والحركة تتوقف مع «تقليل الحركة»', () => {
  const a = CSS.indexOf('v56.213 — «واجهة مُتوازن الجديدة»'), b = CSS.indexOf('/* ═══ /v56.213 ═══ */');
  assert.ok(a > 0 && b > a);
  const blk = CSS.slice(CSS.indexOf('*/', a) + 2, b).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = blk.replace(/@keyframes\s+\w+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@font-face\{[^}]*\}/g, '').replace(/@media[^{]*\{/g, '').split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
  const top = (sel) => { const out = []; let d = 0, cur = ''; for (const ch of sel) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };   // فصل بالفواصل العليا فقط (:is/:not متداخلة)
  const loose = rules.flatMap(sel => top(sel).map(s => s.trim())).filter(s => s && !s.startsWith('html[data-ui="v3"]'));
  assert.deepEqual(loose, []);
  assert.match(blk, /prefers-reduced-motion:reduce/);
});
test('الخط Readex Pro مستضاف محليًا بترخيصه، والمبدّل في الإعدادات، والغلاف الجديد مشروط بالمفتاح', () => {
  for (const f of ['ReadexPro-Arabic-wght.woff2', 'ReadexPro-Latin-wght.woff2', 'ReadexPro-LICENSE.txt']) assert.ok(fs.existsSync(path.join(root, 'public', 'fonts', f)), f);
  assert.match(fs.readFileSync(path.join(root, 'public', 'fonts', 'ReadexPro-LICENSE.txt'), 'utf8'), /SIL Open Font License/);
  assert.match(CSS, /font-family:'Readex Pro';src:url\('\.\/fonts\/ReadexPro-Arabic-wght\.woff2'\)/);
  const app = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8');
  assert.match(app, /const GateCover = \(\) => \(UI_V3 \? <GateCoverV3 \/> : BRAND_V2 \? <GateCoverV2 \/> : <GateCoverV1 \/>\);/);
  assert.match(app, /const UI_V3 = uiV3On\(\);[^\n]*\nconst BRAND_V2 = UI_V3 \|\| brandV2On\(\);/);
  assert.match(fs.readFileSync(path.join(root, 'mods', 'admin', 'AppSettings.jsx'), 'utf8'), /<UiV3Switch isAdm=\{canEdit\} say=\{say\} \/>/);
});

test('v56.220 مساحات العمل: كل قواعدها تحت html[data-ui="v3"]، والحالي ذهبي بنص كحلي، والحركة تتوقف مع «تقليل الحركة»', () => {
  const a = CSS.indexOf('v56.220 — مساحات العمل'), b = CSS.indexOf('/* ═══ /v56.220 ═══ */'); assert.ok(a > 0 && b > a);
  const blk = CSS.slice(CSS.indexOf('*/', a) + 2, b).replace(/\/\*[\s\S]*?\*\//g, '');
  const top = (sel) => { const out = []; let d = 0, cur = ''; for (const ch of sel) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const rules = blk.replace(/@media[^{]*\{/g, '').split('}').map(r => r.split('{')[0].trim()).filter(Boolean);
  assert.deepEqual(rules.flatMap(sel => top(sel).map(x => x.trim())).filter(x => x && !x.startsWith('html[data-ui="v3"]')), []);
  assert.match(blk, /\.shv-sb li\.cur\{background:var\(--ui3-gold\);color:var\(--ui3-navy\)/);
  assert.match(blk, /prefers-reduced-motion:reduce/);
});
