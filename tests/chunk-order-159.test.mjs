/* v56.159/160 — حارس ترتيب تحميل الحزم: بناء الإنتاج الحقيقي ثم استيراد كل حزمة تطبيقات أولًا في صفحة نظيفة.
   السبب: دورة الحزم mod-acct ← mod-inv ← mod-admin ← mod-acct جعلت قيمةً مستوردة من حزمة لم تكتمل تُقرأ أثناء التقييم
   ("Cannot access 'X' before initialization") فتعطّلت شاشة «المالية والمحاسبة» في الإنتاج بينما اختبارات الواجهة (حزمة مختلفة) تنجح. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const root = process.cwd();
const { build } = await import(root + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import(root + '/node_modules/playwright/index.mjs');

// v56.170: بلا متصفح مثبّت (مهمة اختبارات القواعد في CI) يُتخطّى هنا ويعمل إلزاميًا في مهمة اختبارات الواجهة (CHUNK_ORDER_REQUIRED=1 يجعل غيابه فشلًا).
//   قبلها: فشل تشغيل المتصفح كان يترك الخادم المحلي مفتوحًا فيعلّق npm test بلا نهاية.
const launchOptions = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
let browserErr = '';
try { const t = await chromium.launch(launchOptions); await t.close(); } catch (e) { browserErr = String(e && e.message || e).split('\n')[0]; }
const skip = browserErr && process.env.CHUNK_ORDER_REQUIRED !== '1' ? 'لا متصفح Chromium هنا — يعمل في مهمة اختبارات الواجهة: ' + browserErr : false;

test('كل حزمة تطبيقات تُستورد أولًا بلا خطأ تهيئة (إنتاج مصغّر)', { timeout: 240000, skip }, async () => {
  assert.equal(browserErr, '', 'المتصفح مطلوب (CHUNK_ORDER_REQUIRED=1): ' + browserErr);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'chunk-order-'));
  await build({ configFile: path.join(root, 'vite.config.js'), root, logLevel: 'silent', build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 5000 } });
  const mods = fs.readdirSync(path.join(out, 'assets')).filter(f => /^mod-[a-z]+-.*\.js$/.test(f));
  assert.ok(mods.length >= 8, 'حزم التطبيقات: ' + mods.length);
  const shell = JSON.parse(fs.readFileSync(path.join(out, 'pos-shell.json'), 'utf8'));
  assert.ok(!shell.truncated);
  const offline = new Set(shell.files.map(x => '/assets/' + path.basename(x)));
  assert.ok(![...offline].some(x => /\/mod-(acct|inv|admin|invoicing)-/.test(x)));
  const sv = http.createServer((q, r) => { let f = path.join(out, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(out, 'index.html');
    r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f)); });
  await new Promise(ok => sv.listen(0, '127.0.0.1', ok));
  let b = null; const bad = [];
  try {
    b = await chromium.launch(launchOptions);
    // A blank document avoids priming the cache from the application entry.
    // Restrict this import to the files available to the offline POS shell.
    const isolated = await b.newPage();
    const origin = 'http://127.0.0.1:' + sv.address().port;
    await isolated.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.origin === origin && u.pathname === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><title>POS</title>' });
      return u.origin === origin && offline.has(u.pathname) ? route.continue() : route.abort();
    });
    await isolated.goto(origin);
    const pos = [...offline].find(x => x.startsWith('/assets/mod-pos-'));
    assert.ok(pos);
    assert.equal(await isolated.evaluate(async url => { await import(url); return true; },pos),true);
    await isolated.close();
    for (const m of mods) {
      const p = await b.newPage(); await p.route(/googleapis|gstatic|firebase|google/, x => x.abort());
      await p.goto('http://127.0.0.1:' + sv.address().port + '/'); await p.waitForTimeout(1500);
      const r = await p.evaluate(async u => { try { await import(u); return 'ok'; } catch (e) { return e.message; } }, '/assets/' + m);
      if (r !== 'ok') bad.push(m + ': ' + r); await p.close();
    }
  } finally { if (b) await b.close(); sv.close(); fs.rmSync(out, { recursive: true, force: true }); }
  assert.deepEqual(bad, []);
});
