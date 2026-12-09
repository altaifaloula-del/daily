import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';

const preview = new URL('./prototype/index.html', import.meta.url).href;

test('design studio previews all modules offline at desktop and phone widths', async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE
  });
  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, offline: true });
      const page = await context.newPage();
      const unexpected = [];
      page.on('request', request => {
        if (request.url() !== preview && !request.url().startsWith('data:')) unexpected.push(request.url());
      });
      page.on('pageerror', error => unexpected.push(error.message));
      await page.goto(preview);
      const modules = await page.locator('#tiles button').evaluateAll(tiles => tiles.map(tile => tile.dataset.screen));
      assert.equal(modules.length, 12);
      for (const module of modules) {
        await page.locator('nav [data-screen="'+module+'"]').click();
        assert.equal(await page.locator('table tbody tr').count(), 3, module);
        await page.locator('#branch').selectOption('جدة');
        assert.equal(await page.locator('table tbody tr').count(), 1, module);
        await page.locator('#status').selectOption('مكتمل');
        assert.equal(await page.locator('.empty').count(), 1, module);
        await page.locator('#status').selectOption('');
        await page.locator('#cards').click();
        assert.equal(await page.locator('article').count(), 1, module);
        await page.locator('#new-record').click();
        await page.locator('dialog [name=title]').fill('تجربة '+module);
        await page.locator('dialog [name=branch]').selectOption('جدة');
        const value = page.locator('dialog [name=value]');
        if (await value.count()) await value.fill('12');
        await page.locator('dialog [type=submit]').click();
        assert.equal(await page.locator('article').count(), 2, module);
        await page.locator('article').filter({ hasText: 'تجربة '+module }).getByRole('button').click();
        await page.locator('dialog [name=title]').fill('<b>عنوان معدّل</b>');
        await page.locator('dialog [type=submit]').click();
        assert.equal(await page.locator('article').filter({ hasText:'<b>عنوان معدّل</b>' }).count(), 1);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, module);
      }
      await page.locator('nav [data-screen=executive]').click();
      const total = await page.locator('.metric').first().innerText();
      await page.locator('#executive-branch').selectOption('الرياض');
      assert.notEqual(await page.locator('.metric').first().innerText(), total);
      await page.locator('#theme').click();
      assert.equal(await page.locator('#theme').getAttribute('aria-pressed'), 'true');
      await page.locator('#reset').click();
      await page.locator('#confirm-reset').click();
      await page.locator('nav [data-screen=accounting]').click();
      assert.equal(await page.locator('table tbody tr').count(), 3);
      await page.locator('#new-record').click();
      await page.locator('dialog [name=title]').fill('   ');
      await page.locator('dialog [name=value]').fill('100');
      await page.locator('dialog [type=submit]').click();
      assert.equal(await page.locator('dialog').isVisible(), true);
      await page.keyboard.press('Escape');
      await page.locator('nav [data-screen=home]').click();
      await page.locator('#app-search').fill('المخزون');
      assert.equal(await page.locator('#tiles button').count(), 1);
      await page.reload();
      assert.equal(await page.locator('#tiles button').count(), 12);
      assert.deepEqual(unexpected, []);
      await context.close();
    }
  } finally {
    await browser.close();
  }
});
