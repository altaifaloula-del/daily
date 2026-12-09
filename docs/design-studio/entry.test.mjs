import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const css = fileURLToPath(new URL('./entry.css', import.meta.url));
const shots = process.env.MUKTASAB_DESIGN_SHOTS || path.join(root, 'tests/.cache/entry-design');

test('entry design preserves the login action and app search at desktop and phone widths', async () => {
  const server = await createServer({
    root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, open: false, hmr: false }
  });
  let browser;
  try {
    await server.listen();
    await mkdir(shots, { recursive: true });
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: 'reduce' });
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      const errors = [];
      for (const [name, fixture, ready] of [
        ['Login', 'gate', '#mq-email'],
        ['Home', 'comp/Launcher', '.lh-search input']
      ]) {
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(origin + '/tests/ui/fixture.html#' + fixture);
        await page.locator(ready).waitFor();
        await page.addStyleTag({ path: css });
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await page.screenshot({ path: path.join(shots, 'MUKTASAB-' + name + '-' + width + '.png') });
        if (name === 'Login') {
          await page.locator('.mq-btn').click();
          assert.match(await page.locator('.mq-err').innerText(), /بريدك الإلكتروني/);
        } else {
          const tiles = page.locator('.lh-grid [data-appid]');
          assert.ok(await tiles.count() >= 6);
          await page.locator(ready).fill('لا-توجد-مطابقة-تجريبية');
          assert.equal(await tiles.count(), 0);
          await page.locator(ready).fill('');
          assert.ok(await tiles.count() >= 6);
        }
        await page.close();
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
