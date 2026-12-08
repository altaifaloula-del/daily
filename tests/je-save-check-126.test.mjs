/* v56.126 — إنشاء القيد اليدوي يفحص نتيجة الحفظ قبل رسالة النجاح (حراسة المصدر). السلوك نفسه في اختبار الواجهة v56.126. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
test('إنشاء القيد اليدوي: لا رسالة نجاح ولا إغلاق للنموذج قبل نجاح الحفظ', () => {
  const i = src.indexOf('const okJe = await commit(d => ({ ...d, journalManual: [rec,'); assert.ok(i > 0);
  const tail = src.slice(i, i + 1200);
  const chk = tail.indexOf('if (okJe === false) return;'); assert.ok(chk > 0, 'فحص النتيجة موجود');
  assert.ok(chk < tail.indexOf("say('سُجّل القيد وأُنشئ قيد دوري") && chk < tail.indexOf('setJm(null);'), 'الفحص قبل رسالة النجاح والإغلاق');
});
test('الإصدار v56.126 في App.jsx وpackage.json معًا', () => {
  assert.match(fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), /const APP_VER = 'v56\.126';/);
  assert.equal(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, '56.126.0');
});
