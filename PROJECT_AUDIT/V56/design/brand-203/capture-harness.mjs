// لقطات حقيقية لمكوّنات الهوية الجديدة. التشغيل: node capture-harness.mjs <out-dir>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { build } = await import('' + process.cwd() + '/node_modules/vite/dist/node/index.js');
const { chromium } = await import('' + process.cwd() + '/node_modules/playwright/index.mjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const root = process.cwd(), tmp = '/tmp/brand-203-harness'; fs.mkdirSync(tmp, { recursive: true });
await build({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', build: { outDir: tmp, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'PROJECT_AUDIT/V56/design/brand-203/harness.html') } } });
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : [path.join(d, e.name)]);
const html = find(tmp).find(f => f.endsWith('harness.html')); const base = tmp, rel = '/' + path.relative(tmp, html);
const sv = http.createServer((q, r) => { const f = path.join(base, decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '')); fs.readFile(fs.existsSync(f) && fs.statSync(f).isFile() ? f : html, (e, d) => { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(d); }); });
await new Promise(ok => sv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch(); const errs = [];
for (const [name, reduced] of [['harness', 'no-preference'], ['harness-reduced', 'reduce']]) {
  const p = await b.newPage({ viewport: { width: 1000, height: 1000 }, reducedMotion: reduced }); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { try { localStorage.setItem('mq:brand', 'v2'); } catch {} });
  await p.goto('http://127.0.0.1:' + sv.address().port + rel); await p.waitForTimeout(2500);
  const anims = await p.evaluate(() => document.getAnimations().length); console.log('dbg', JSON.stringify(await p.evaluate(() => ({ ls: localStorage.getItem('mq:brand'), v2: document.querySelectorAll('[data-brand=v2]').length, lock: document.querySelectorAll('[data-mq-lockup]').length, title: document.title }))));
  await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true }); console.log(name, 'animations=' + anims);
  await p.close();
}
console.log('errs', JSON.stringify(errs)); await b.close(); sv.close(); process.exit(0);
