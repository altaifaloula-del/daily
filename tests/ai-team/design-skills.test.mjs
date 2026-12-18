/**
 * معايير قبول توسعة مهارات التصميم (مبادرة MUTAWAZIN DESIGN INTELLIGENCE ENGINE).
 * جزء ١: فحص نصي بلا اعتماديات (قبول + رفض). جزء ٢: قياس فعلي بمتصفح حقيقي إن توفر playwright، وإلا يُتخطى بسبب مكتوب.
 * الاستعمال: node --test tests/ai-team/design-skills.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verdict, INIT_SCRIPT, COLLECT, CLS_LIMIT } from '../../scripts/ui-stability-probe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** معايير القبول: كل مهارة ما يجب أن تحويه. تُعاد المفقودات. */
export const CRITERIA = {
  'responsive-layouts': ['استقرار التخطيط (CLS)', 'PerformanceObserver', 'hadRecentInput', 'scrollbar-gutter', 'الإدخال المتطرف', '320px', 'لم يُشغَّل'],
  'premium-ui-design': ['أنماط سيئة حرجة', 'غير متوفر', 'قبل تأكيد الحفظ', 'بلون وحده', 'مقطوع', 'غير جميل'],
};
export function missing(src, list) { return list.filter(c => !src.includes(c)); }

/** محظورات: ما لا يجوز دخوله في مهارات المستودع من المصادر الخارجية */
export const FORBIDDEN = [
  [/curl[^\n|]*\|\s*(ba)?sh/i, 'تنزيل وتشغيل'],
  [/npx\s+skills\s+add|install\.sh/i, 'تثبيت مهارة خارجية'],
  [/impeccable|taste-skill|emilkowalski|senlindesign|Leonxlnx/i, 'اسم مصدر خارجي'],
  [/"hooks"\s*:|^hooks:/m, 'خطاف'],
  [/https?:\/\/(?!github\.com\/guanmo-ai)/i, 'عنوان خارجي'],
];

for (const [skill, list] of Object.entries(CRITERIA)) {
  const file = `.claude/skills/${skill}/SKILL.md`;
  test(`قبول: ${skill} يحوي كل معايير التوسعة`, () => {
    assert.deepEqual(missing(rd(file), list), []);
  });
  test(`رفض: ${skill} بعد حذف أي معيار يفشل فحص القبول على النص المعدَّل`, () => {
    const src = rd(file);
    for (const c of list) {
      const mutated = src.replaceAll(c, '');
      assert.notEqual(mutated, src, 'المعيار غير موجود أصلًا في الملف الحقيقي: ' + c);
      assert.ok(missing(mutated, list).includes(c), 'لم يُكتشف حذف: ' + c);
    }
  });
  test(`${skill}: أقل من 500 سطر وبلا محتوى خارجي أو خطافات`, () => {
    const src = rd(file);
    assert.ok(src.split('\n').length < 500);
    for (const [re, why] of FORBIDDEN) assert.ok(!re.test(src), 'محظور (' + why + ')');
  });
}

test('المعايير الموحدة: قابلية المقاطعة موثقة في §12.2', () => {
  const s = rd('docs/UI_UX_DESIGN_STANDARDS.md');
  assert.ok(s.includes('قابلية المقاطعة') && s.includes('لا تكرر القيد'));
});

test('الحكم: CLS فوق الحد أو تجاوز أفقي أو مبلغ مقطوع أو صورة بلا أبعاد يفشل', () => {
  const ok = { cls: 0.02, hOverflow: 0, clippedMoney: [], overflowMoney: [], imgNoDims: 0 };
  assert.equal(verdict(ok).ok, true);
  assert.equal(verdict({ ...ok, cls: CLS_LIMIT + 0.01 }).ok, false);
  assert.equal(verdict({ ...ok, hOverflow: 12 }).ok, false);
  assert.equal(verdict({ ...ok, clippedMoney: ['1,234.00'] }).ok, false);
  assert.equal(verdict({ ...ok, overflowMoney: ['99,999,999.99'] }).ok, false);
  assert.equal(verdict({ ...ok, imgNoDims: 1 }).ok, false);
});

// ── حارس CSS لبطاقات المؤشرات (v56.298): يقرأ الملف الحقيقي ──
test('styles.js: .is-kpis تلتف بدل الضغط، ورقم البطاقة بلا قص ولا ellipsis ومعزول الاتجاه', () => {
  const css = rd('styles.js');
  const grid = css.match(/\.is-kpis\{[^}]*\}/)?.[0] || '';
  assert.match(grid, /repeat\(auto-fit,minmax\(min\(100%,124px\),1fr\)\)/, 'الشبكة يجب أن تكون auto-fit');
  assert.match(grid, /display:grid/);
  const b = css.match(/\.is-kpis b\{[^}]*\}/)?.[0] || '';
  assert.match(b, /clamp\(11px,12cqi,17px\)/);
  assert.match(b, /direction:ltr/); assert.match(b, /unicode-bidi:isolate/); assert.match(b, /tabular-nums/);
  assert.doesNotMatch(b, /overflow:hidden|text-overflow/, 'القص يخفي المبلغ');
  assert.match(css.match(/\.is-kpis>div\{[^}]*\}/)?.[0] || '', /container-type:inline-size/);
});

// ── قياس فعلي بمتصفح حقيقي ──
let chromium = null, why = null;
try { ({ chromium } = await import('playwright')); } catch { why = 'playwright غير مثبّت (npm ci يحتاج موافقة المالك)'; }
const SHIFT = `<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;font:16px sans-serif"><div id="a">عنوان</div><script>setTimeout(()=>{const d=document.createElement('div');d.style.height='300px';d.textContent='تنبيه';document.body.insertBefore(d,document.getElementById('a'))},300)</script><div style="height:600px;background:#ddd">محتوى كبير تحت التنبيه</div></body></html>`;
const STABLE = `<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;font:16px sans-serif"><div style="height:300px;contain:strict"><span id="s"></span></div><div id="a">عنوان</div><script>setTimeout(()=>{document.getElementById('s').textContent='تنبيه'},300)</script><div style="height:600px;background:#ddd">محتوى كبير</div></body></html>`;
const CLIP = `<!doctype html><html dir="rtl"><body style="margin:0"><table style="width:60px;table-layout:fixed"><tr><td style="width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">1,234,567,890.00</td></tr></table></body></html>`;
const KPI = (txt, w) => `<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;font:16px sans-serif"><div style="display:flex;width:${w}px"><div style="width:${w / 2}px;container-type:inline-size;box-sizing:border-box;padding:8px"><b style="direction:ltr;white-space:nowrap;font-size:20px">${txt}</b></div><div style="width:${w / 2}px;padding:8px">جار</div></div></body></html>`;
const WIDE = `<!doctype html><html dir="rtl"><body style="margin:0"><div style="width:900px;height:20px;background:#ccc"></div></body></html>`;

test('قياس فعلي: صفحة تدفع المحتوى تفشل، والمستقرة تنجح، والمبلغ المقطوع والتجاوز يُكشفان', { skip: why || false }, async (t) => {
  const { probe } = await import('../../scripts/ui-stability-probe.mjs');
  // Serve only the synthetic test strings. Managed browsers may block file: URLs.
  const { createServer } = await import('node:http');
  const pages = new Map();
  const server = createServer((req, res) => {
    if (!pages.has(req.url)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(pages.get(req.url));
  });
  const w = (n, h) => {
    pages.set('/' + n, h);
    return 'http://127.0.0.1:' + server.address().port + '/' + n;
  };
  let browser;
  try { browser = await chromium.launch(); } catch (e) { t.skip('متصفح Chromium غير مثبّت في هذه البيئة — لم يُشغَّل: ' + String(e.message).split('\n')[0]); return; }
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const shift = await probe(browser, w('shift.html', SHIFT), { wait: 800 });
    const stable = await probe(browser, w('stable.html', STABLE), { wait: 800 });
    const clip = await probe(browser, w('clip.html', CLIP), { wait: 300 });
    const vis = await probe(browser, w('vis.html', KPI('-99,999,999.99', 110)), { wait: 300 });
    const fit = await probe(browser, w('fit.html', KPI('36,400.00', 300)), { wait: 300 });
    const wide = await probe(browser, w('wide.html', WIDE), { wait: 300 });
    assert.equal(verdict(shift).ok, false, 'صفحة الإزاحة يجب أن تفشل: ' + JSON.stringify(shift));
    assert.ok(shift.cls > CLS_LIMIT);
    assert.equal(verdict(stable).ok, true, 'الصفحة المستقرة يجب أن تنجح: ' + JSON.stringify(stable));
    assert.equal(verdict(clip).ok, false); assert.ok(clip.clippedMoney.length >= 1);
    assert.equal(verdict(vis).ok, false, 'فيض مرئي بلا قص يجب أن يُكشف: ' + JSON.stringify(vis)); assert.ok(vis.overflowMoney.length >= 1);
    assert.equal(verdict(fit).ok, true, 'مبلغ يتسع لا يُنذر: ' + JSON.stringify(fit));
    assert.equal(verdict(wide).ok, false); assert.ok(wide.hOverflow > 0);
  } finally { server.close(); await browser.close(); }
});
