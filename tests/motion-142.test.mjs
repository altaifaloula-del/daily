/* v56.158 — حزمة الحركات التفاعلية: حراسة ساكنة على كتلة CSS (كل شيء تحت .mz-motion، transform/opacity فقط، ≤250ms، تقليل الحركة والطباعة، بلا ألوان جديدة) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync('styles.js', 'utf8');
const i = css.indexOf('/* ═══ v56.158 — حزمة الحركات التفاعلية'); assert.ok(i > 0, 'الكتلة موجودة');
const j176 = css.indexOf('/* ═══ v56.176', i);   // كتلة v56.176 (اللوحة التنفيذية) لها اختبارها (motion-176)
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
