#!/usr/bin/env node
/**
 * مسبار استقرار الواجهة (قراءة فقط): يقيس إزاحة التخطيط (CLS) والتجاوز الأفقي
 * والمبالغ المقطوعة بنقاط ثلاث والصور بلا أبعاد، على صفحة تُفتح بمتصفح حقيقي.
 * لا يكتب شيئًا ولا يتصل إلا بالعنوان المعطى (يُرفض غير المحلي ما لم يُمرَّر --allow-remote).
 * الاستعمال: node scripts/ui-stability-probe.mjs <url> [--width 390] [--height 844] [--wait 1500] [--allow-remote]
 * رمز الخروج: 0 سليم، 1 مخالفة، 2 خطأ تشغيل.
 */
import { pathToFileURL } from 'node:url';

export const CLS_LIMIT = 0.1;
const LOCAL = /^(https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)|file:)/i;

/** يُنفَّذ داخل الصفحة قبل أي سكربت: يجمع إزاحات التخطيط */
export const INIT_SCRIPT = () => {
  window.__cls = 0;
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
      .observe({ type: 'layout-shift', buffered: true });
  } catch { /* المتصفح بلا دعم */ }
};

/** يُنفَّذ داخل الصفحة بعد الاستقرار: يرجع قياسات ساكنة */
export const COLLECT = () => {
  const root = document.documentElement;
  const money = /^[\s‏‎(−-]*[\d٠-٩][\d٠-٩.,٬٫\s]*\)?\s*(ر\.?س|SAR)?\s*$/;
  const clippedMoney = [], overflowMoney = [];
  for (const el of document.querySelectorAll('td,th,span,div,b,strong')) {
    if (el.children.length) continue;
    const t = (el.textContent || '').trim();
    if (!t || !money.test(t)) continue;
    const cs = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') clippedMoney.push(t.slice(0, 24));
    else if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) clippedMoney.push(t.slice(0, 24));
    else {
      // فيض مرئي: النص نفسه يخرج من حدود حاويته (يتراكب مع الجار أو يخرج من البطاقة) دون قص
      const r = document.createRange(); r.selectNodeContents(el);
      const tr = r.getBoundingClientRect(), pr = (el.parentElement || el).getBoundingClientRect();
      if (pr.width > 0 && (tr.right > pr.right + 1 || tr.left < pr.left - 1)) overflowMoney.push(t.slice(0, 24));
    }
  }
  const imgNoDims = [...document.images].filter(i => !(i.getAttribute('width') && i.getAttribute('height')) && !(i.style.width && i.style.height) && !i.closest('[style*="aspect-ratio"]')).length;
  return {
    cls: Math.round((window.__cls || 0) * 1000) / 1000,
    hOverflow: Math.max(0, root.scrollWidth - root.clientWidth),
    clippedMoney,
    overflowMoney,
    imgNoDims,
  };
};

export function verdict(m, limit = CLS_LIMIT) {
  const problems = [];
  if (m.cls > limit) problems.push(`CLS ${m.cls} يتجاوز ${limit}`);
  if (m.hOverflow > 0) problems.push(`تمرير أفقي للصفحة بمقدار ${m.hOverflow}px`);
  if (m.clippedMoney.length) problems.push(`مبالغ مقطوعة: ${m.clippedMoney.length}`);
  if (m.overflowMoney && m.overflowMoney.length) problems.push(`مبالغ تخرج من حاويتها: ${m.overflowMoney.length}`);
  if (m.imgNoDims > 0) problems.push(`صور بلا أبعاد: ${m.imgNoDims}`);
  return { ok: problems.length === 0, problems };
}

export async function probe(browser, url, { width = 390, height = 844, wait = 1500 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  try {
    await ctx.addInitScript(INIT_SCRIPT);
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(wait);
    return await page.evaluate(COLLECT);
  } finally { await ctx.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? Number(a[i + 1]) : d; };
  const url = a.find(x => !x.startsWith('--') && !/^\d+$/.test(x));
  if (!url) { console.error('الاستعمال: node scripts/ui-stability-probe.mjs <url> [--width N] [--height N] [--wait ms] [--allow-remote]'); process.exit(2); }
  if (!LOCAL.test(url) && !a.includes('--allow-remote')) { console.error('مرفوض: العنوان غير محلي. المسبار يعمل على بيئة محلية وبيانات اصطناعية.'); process.exit(2); }
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const m = await probe(browser, url, { width: opt('--width', 390), height: opt('--height', 844), wait: opt('--wait', 1500) });
    const v = verdict(m);
    console.log(JSON.stringify({ url, ...m, ...v }, null, 2));
    process.exit(v.ok ? 0 : 1);
  } catch (e) { console.error('خطأ تشغيل:', e.message); process.exit(2); } finally { await browser.close(); }
}
