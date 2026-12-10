/* v56.176 — حركات اللوحة التنفيذية: حراسة ساكنة (تحت .mz-motion و.exec-dash فقط، transform/opacity، ≤250ms، تقليل الحركة والطباعة) + ربط الأصناف في ExecDashboard */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync('styles.js', 'utf8');
const i = css.indexOf('/* ═══ v56.176 — حركات اللوحة التنفيذية'); assert.ok(i > 0, 'الكتلة موجودة');
const blk = css.slice(i, css.indexOf('\n`;', i));
const clean = blk.replace(/\/\*[\s\S]*?\*\//g, '');

test('كل قاعدة تأثير تحت .mz-motion وداخل .exec-dash (أو @keyframes/@media)', () => {
  const sel = [...clean.matchAll(/(?:^|[}{])\s*([^{}@;]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  assert.ok(sel.length > 8);
  for (const g of sel) for (const one of g.split(',')) { const x = one.trim(); if (/^(from|to)$/.test(x)) continue; assert.match(x, /^\.mz-motion/, 'خارج النطاق: ' + x); assert.match(x, /\.exec-dash/, 'خارج اللوحة: ' + x); }
});

test('@keyframes: transform/opacity فقط', () => {
  const kfs = [...clean.matchAll(/@keyframes\s+(\w+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
  assert.deepEqual(kfs.map(k => k[1]).sort(), ['moGrow', 'moUp']);
  for (const [, n, body] of kfs) for (const d of body.matchAll(/\{([^}]*)\}/g)) for (const decl of d[1].split(';').filter(Boolean)) assert.match(decl.trim().split(':')[0], /^(opacity|transform)$/, n + ': ' + decl);
});

test('المدد ≤ 250ms، بلا تكرار لانهائي، بلا ارتداد ولا ألوان جديدة', () => {
  assert.doesNotMatch(clean, /infinite/); assert.doesNotMatch(clean, /#[0-9a-fA-F]{3,8}\b/);
  for (const m of clean.matchAll(/animation-delay:\s*(\d+)ms|\s(\d+)ms\b/g)) assert.ok(+(m[1] || m[2]) <= 250, 'مدة > 250ms: ' + m[0]);
  assert.doesNotMatch(clean, /var\(--mo-(?!fast|base|slow|ease)/);
});

test('لا تعارض مع القائم: لا transition على .kpi/.card ولا :hover للمؤشر (الثيمات minimal/restpro تمنعه)', () => {
  assert.doesNotMatch(clean, /\.(kpi|card)[^{]*\{[^}]*transition/);
  assert.doesNotMatch(clean, /\.kpi:hover/);
});

test('تقليل الحركة والطباعة يوقفان كل ما أُضيف', () => {
  assert.match(blk, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*animation:none[\s\S]*transition:none/);
  assert.match(blk, /@media print\{[\s\S]*animation:none!important/);
});

test('ExecDashboard: أصناف فقط (لا منطق محاسبي)، والأشرطة والتنبيهات موسومة', () => {
  const src = fs.readFileSync('mods/acct/ExecDashboard.jsx', 'utf8');
  assert.match(src, /className="grid exec-dash"/);
  assert.equal((src.match(/className="mo-grow"/g) || []).length, 2);
  assert.match(src, /className="row mo-al"/);
});
