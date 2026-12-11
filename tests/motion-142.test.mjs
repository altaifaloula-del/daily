/* v56.158 — حزمة الحركات التفاعلية: حراسة ساكنة على كتلة CSS (كل شيء تحت .mz-motion، transform/opacity فقط، ≤250ms، تقليل الحركة والطباعة، بلا ألوان جديدة) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync('styles.js', 'utf8');
const i = css.indexOf('/* ═══ v56.158 — حزمة الحركات التفاعلية'); assert.ok(i > 0, 'الكتلة موجودة');
const j176 = css.indexOf('/* ═══ حركات اللوحة التنفيذية', i);   // كتلة اللوحة التنفيذية: حراساتها أدناه
const blk = css.slice(i, j176 > 0 ? j176 : css.lastIndexOf('`;'));
// مستويات: نزيل التعليقات ثم نفصل القواعد الجذرية
const clean = blk.replace(/\/\*[\s\S]*?\*\//g, '');

test('كل قاعدة تأثير تحت .mz-motion (أو @keyframes/@media)، فمُطفأ ⇒ لا أثر حرفيًا', () => {
  const sel = [...clean.matchAll(/(?:^|[}{])\s*([^{}@;]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  assert.ok(sel.length > 10);
  for (const group of sel) for (const one of group.split(',')) { const x = one.trim(); if (/^(from|to|\d+%)$/.test(x)) continue; assert.ok(x.startsWith('.mz-motion') || x.startsWith(':where(.mz-motion)'), 'خارج النطاق: ' + x); }
});

test('الحركة بـ transform/opacity فقط داخل @keyframes (لا width/height/top/left/margin)', () => {
  const kfs = [...clean.matchAll(/@keyframes\s+(\w+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
  assert.deepEqual(kfs.map(k => k[1]).sort(), ['moPop', 'moRowIn']);
  for (const [, n, body] of kfs) for (const d of body.matchAll(/\{([^}]*)\}/g)) for (const decl of d[1].split(';').filter(Boolean)) assert.match(decl.trim().split(':')[0], /^(opacity|transform)$/, n + ': ' + decl);
});

test('المدد ≤ 250ms وبلا ارتداد (cubic-bezier برأس > 1) ولا تكرار لانهائي', () => {
  const durs = [...clean.matchAll(/(?:--mo-(?:fast|base|slow):|animation-delay:|transition:[^;}]*?|animation:\s*\w+\s+)\s*(\.?\d*\.?\d+)(ms|s)\b/g)].map(m => (m[2] === 's' ? +m[1] * 1000 : +m[1]));
  assert.ok(durs.length >= 3); for (const d of durs) assert.ok(d <= 250, 'مدة > 250ms: ' + d);
  assert.doesNotMatch(clean, /infinite/); assert.doesNotMatch(clean, /cubic-bezier\([^)]*,\s*(?:1\.\d|[2-9])/);
});

test('تقليل الحركة والطباعة يوقفان كل ما أُضيف، ولا ألوان hex جديدة', () => {
  assert.match(blk, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*animation:none[\s\S]*\}/);
  const rm = blk.slice(blk.indexOf('@media (prefers-reduced-motion')); assert.match(rm, /:where\(\.mz-motion\) \.mask>\.modal/); assert.match(rm, /\.tb\.mo-rows tbody tr:nth-child\(-n\+10\)/); assert.match(rm, /:active/); assert.match(rm, /svg/); assert.match(rm, /\.mz-motion \.nav-i::after\{transition:none\}/);
  assert.match(blk, /@media print\{[^}]*animation:none!important/);
  assert.doesNotMatch(clean, /#[0-9a-fA-F]{3,8}\b/);
});

test('لا حركة تمس نقطة البيع ولا صفوف الجداول بعد الأولى عشرة (أداء الجداول الكبيرة)', () => {
  assert.doesNotMatch(clean, /\.pos|\.kds|\.rcpt/i);
  assert.match(clean, /\.tb\.mo-rows tbody tr:nth-child\(-n\+10\)/); assert.doesNotMatch(clean.replace(/@media print\{[^}]*\}[^}]*\}/, ''), /\.tb(?!\.mo-rows) tbody tr/); assert.doesNotMatch(clean, /animation[^;}]*\bboth\b/, 'fill-mode both يترك سياق تكديس');
});

/* ── حراسات اللوحة التنفيذية (كانت tests/motion-176.test.mjs) ── */
const iD = css.indexOf('/* ═══ حركات اللوحة التنفيذية'); assert.ok(iD > 0, 'كتلة اللوحة موجودة');
const blkD = css.slice(iD, css.indexOf('\n`;', iD));
const cleanD = blkD.replace(/\/\*[\s\S]*?\*\//g, '');

test('اللوحة التنفيذية: كل قاعدة تأثير تحت .mz-motion وداخل .exec-dash (أو @keyframes/@media)', () => {
  const sel = [...cleanD.matchAll(/(?:^|[}{])\s*([^{}@;]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  assert.ok(sel.length > 8);
  for (const g of sel) for (const one of g.split(',')) { const x = one.trim(); if (/^(from|to)$/.test(x)) continue; assert.match(x, /^\.mz-motion/, 'خارج النطاق: ' + x); assert.match(x, /\.exec-dash/, 'خارج اللوحة: ' + x); }
});

test('اللوحة التنفيذية: @keyframes: transform/opacity فقط', () => {
  const kfs = [...cleanD.matchAll(/@keyframes\s+(\w+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
  assert.deepEqual(kfs.map(k => k[1]).sort(), ['moGrow', 'moUp']);
  for (const [, n, body] of kfs) for (const d of body.matchAll(/\{([^}]*)\}/g)) for (const decl of d[1].split(';').filter(Boolean)) assert.match(decl.trim().split(':')[0], /^(opacity|transform)$/, n + ': ' + decl);
});

test('اللوحة التنفيذية: المدد ≤ 250ms، بلا تكرار لانهائي، بلا ارتداد ولا ألوان جديدة', () => {
  assert.doesNotMatch(cleanD, /infinite/); assert.doesNotMatch(cleanD, /#[0-9a-fA-F]{3,8}\b/);
  for (const m of cleanD.matchAll(/animation-delay:\s*(\d+)ms|\s(\d+)ms\b/g)) assert.ok(+(m[1] || m[2]) <= 250, 'مدة > 250ms: ' + m[0]);
  assert.doesNotMatch(cleanD, /var\(--mo-(?!fast|base|slow|ease)/);
});

test('اللوحة التنفيذية: لا تعارض مع القائم: لا transition على .kpi/.card ولا :hover للمؤشر (الثيمات minimal/restpro تمنعه)', () => {
  assert.doesNotMatch(cleanD, /\.(kpi|card)[^{]*\{[^}]*transition/);
  assert.doesNotMatch(cleanD, /\.kpi:hover/);
});

test('اللوحة التنفيذية: تقليل الحركة والطباعة يوقفان كل ما أُضيف', () => {
  assert.match(blkD, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*animation:none[\s\S]*transition:none/);
  assert.match(blkD, /@media print\{[\s\S]*animation:none!important/);
});

test('اللوحة التنفيذية: ExecDashboard: أصناف فقط (لا منطق محاسبي)، والأشرطة والتنبيهات موسومة', () => {
  const src = fs.readFileSync('mods/acct/ExecDashboard.jsx', 'utf8');
  assert.match(src, /className="grid exec-dash"/);
  assert.equal((src.match(/className="mo-grow"/g) || []).length, 2);
  assert.match(src, /className="row mo-al"/);
});
