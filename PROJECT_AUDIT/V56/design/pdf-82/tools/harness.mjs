// Harness: build fixture, print real documents through the in-app viewer (openDocWin -> "طباعة / PDF" -> preparePrint),
// produce page.pdf, rasterize, and measure content bounding box vs page edges. Usage: node harness.mjs <repoRoot> <outDir> <tag>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [root, outDir, tag] = process.argv.slice(2);
const { build: viteBuild } = await import(path.join(root, 'node_modules/vite/dist/node/index.js'));
const { chromium } = await import(path.join(root, 'node_modules/playwright/index.mjs'));
const out = path.join(outDir, 'build-' + tag); fs.mkdirSync(outDir, { recursive: true });
await viteBuild({ configFile: path.join(root, 'vite.config.js'), root, base: './', logLevel: 'error', build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 5000, rollupOptions: { input: path.join(root, 'tests', 'ui', 'fixture.html') } } });
const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, ''); if (/\/fonts\//.test(u)) u = 'fonts/' + u.split('/fonts/').pop(); const f = path.join(out, u);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(d); }); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = 'http://127.0.0.1:' + server.address().port + '/tests/ui/fixture.html#comp/Launcher';
const browser = await chromium.launch();
const DOCS = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'docs.json'), 'utf8'));
const results = {};
// شعار منشأة تجريبي (SVG وهمي) — المطبوعات تحمل شعار المنشأة وحده
const LOGO = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" rx="24" fill="#1F6F5C"/><circle cx="60" cy="52" r="26" fill="#F2C14E"/><text x="60" y="104" font-size="20" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">DEMO</text></svg>').toString('base64');
for (const d of DOCS) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1300 }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const fontsOk = new Set(); p.on('response', x => { if (/woff2/.test(x.url()) && x.status() === 200) fontsOk.add(x.url().split('/').pop()); });
  await p.route(/fonts\.googleapis/, r => r.abort());
  await p.goto(base); await p.waitForTimeout(900);
  await p.evaluate(({ d, LOGO }) => { window.print = () => { window.__printed = 1; }; const M = window.__M;
    const org = { company: { name: 'شركة تجريبية للمطاعم', nameEn: 'Demo Restaurants Co.', taxNumber: '300000000000003', address: 'الرياض' }, branches: [{ id: 'b1', name: 'فرع تجريبي' }], branding: { nameEn: 'Demo Restaurants Co.', logo: LOGO } };
    const mk = new Function('M', 'org', 'return (' + d.js + ')(M, org)'); mk(M, org); }, { d, LOGO });
  await p.waitForSelector('.mz-docv'); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(outDir, `${tag}-${d.id}-preview.png`) });
  if (d.orient && await p.locator('[data-docv-orient]').count()) await p.selectOption('[data-docv-orient]', d.orient);
  if (d.margin && await p.locator('[data-docv-margin]').count()) await p.selectOption('[data-docv-margin]', d.margin);
  await p.click('.mz-docv button:has-text("طباعة")'); await p.waitForTimeout(400);
  await p.emulateMedia({ media: 'print' });
  const fit = await p.evaluate(() => { const h = document.getElementById('mz-print'); return h ? { fit: h.getAttribute('data-fit'), page: h.getAttribute('data-page') } : null; });
  const pdf = path.join(outDir, `${tag}-${d.id}.pdf`);
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  const info = execFileSync('pdfinfo', [pdf]).toString(); const pages = +/Pages:\s+(\d+)/.exec(info)[1]; const size = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info);
  const pre = path.join(outDir, `${tag}-${d.id}-p`);
  execFileSync('pdftoppm', ['-r', '150', '-png', pdf, pre]);
  const m = JSON.parse(execFileSync('python3', ['-I', path.join(path.dirname(new URL(import.meta.url).pathname), 'bbox.py'), ...fs.readdirSync(outDir).filter(f => f.startsWith(`${tag}-${d.id}-p-`) && f.endsWith('.png')).sort().map(f => path.join(outDir, f))]).toString());
  results[d.id] = { fonts: [...fontsOk], fit, pages, ptW: +size[1], ptH: +size[2], margins: m, errs };
  console.log(tag, d.id, 'pages', pages, JSON.stringify(fit), [...fontsOk].join('+'), 'size', size[1] + 'x' + size[2], JSON.stringify(m[0]), errs.length ? 'ERR ' + errs[0] : '');
  await ctx.close();
}
fs.writeFileSync(path.join(outDir, `${tag}-metrics.json`), JSON.stringify(results, null, 1));
await browser.close(); server.close();
