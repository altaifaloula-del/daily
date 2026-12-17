/* v56.342 — رمز الريال السعودي ⃁ ورموز العملات بجانب المبالغ (org.uiCfg.curSym، مطفأ افتراضيًا). عرض فقط. بيانات اصطناعية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { curSymOn, curSymSet, curText, curDocHtml, curPlain, curSym, curOptLabel, fxCurList, FX_CURS_OLD, sarFaceCss, SAR_SIGN, CUR_INFO } from '../cur-sym.js';
import { uiCfgDir } from '../infotips.js';
import { trWord, setTrCur } from '../i18n.js';
import { curUndo } from '../cur-sym.js';
setTrCur(curUndo, curText);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('المفتاح مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة، والكتابة لا تمس باقي uiCfg', () => {
  assert.equal(curSymOn({}), false); assert.equal(curSymOn(null), false); assert.equal(curSymOn({ uiCfg: { curSym: 'true' } }), false);
  assert.equal(curSymOn({ uiCfg: { curSym: true } }), true);
  assert.deepEqual(curSymSet({ uiCfg: { acctPick: true } }, true).uiCfg, { acctPick: true, curSym: true });
  assert.deepEqual(curSymSet({ uiCfg: { curSym: true } }, false).uiCfg, { curSym: false });
});
test('دليل أجهزة الفروع: الشكل القديم حرفيًا وهو مطفأ، ويحمل curSym حين يُفعَّل فقط', () => {
  assert.deepEqual(uiCfgDir({}), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { curSym: false } }), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { curSym: true } }), { infoTips: false, curSym: true });
});
test('الرمز الرسمي: U+20C1 (يونيكود 17)', () => {
  assert.equal(SAR_SIGN.codePointAt(0), 0x20C1); assert.equal(CUR_INFO.SAR.sym, '\u20C1');
});
test('«ر.س» كلمةً مستقلة ⇒ الرمز، في كل المواضع الشائعة، ولا يمس كلمة أطول', () => {
  assert.equal(curText('1,250.00 ر.س'), '\u2066⃁ 1,250.00\u2069', 'الرمز يسار الرقم بمسافة (معزول الاتجاه)');
  assert.equal(curText('المبلغ (ر.س)'), 'المبلغ (⃁)');
  assert.equal(curText('المتبقي 300.00 ر.س · فاتورة 12'), 'المتبقي \u2066⃁ 300.00\u2069 · فاتورة 12');
  assert.equal(curText('عجز -50 ر.س'), 'عجز \u2066⃁ -50\u2069'); assert.equal(curText('(1,200.00) ر.س'), '\u2066⃁ (1,200.00)\u2069');
  assert.equal(curText('بقيمة 50 ر.س. اختر وجهته:'), 'بقيمة \u2066⃁ 50\u2069. اختر وجهته:');
  assert.equal(curText('ر.س'), '⃁');
  assert.equal(curText('مر.سلة'), 'مر.سلة');   // داخل كلمة: لا تغيير
  assert.equal(curText('نص بلا عملة 1,000'), 'نص بلا عملة 1,000');
});
test('SAR: في الإنجليزية مطلقًا، وفي العربية بعد رقم فقط', () => {
  assert.equal(curText('Amount (SAR)', { en: true }), 'Amount (⃁)');
  assert.equal(curText('1,000.00 SAR', { en: true }), '\u2066⃁ 1,000.00\u2069');
  assert.equal(curText('عملة SAR الافتراضية'), 'عملة SAR الافتراضية');
  assert.equal(curText('المبلغ 1,000 SAR'), 'المبلغ \u2066⃁ 1,000\u2069');
  assert.equal(curText('SARAH 5', { en: true }), 'SARAH 5');
});
test('العملات الدولية بعد مبلغ ⇒ رمزها، ولا تُمس خارج ذلك', () => {
  assert.equal(curText('1,000.00 USD @ 3.75'), '\u2066$ 1,000.00\u2069 @ 3.75');
  assert.equal(curText('250 EUR'), '\u2066€ 250\u2069'); assert.equal(curText('90 GBP'), '\u2066£ 90\u2069'); assert.equal(curText('12000 JPY'), '\u2066¥ 12000\u2069');
  assert.equal(curText('75 AED'), '\u2066د.إ 75\u2069'); assert.equal(curText('5 KWD'), '\u2066د.ك 5\u2069');
  assert.equal(curText('عملة USD'), 'عملة USD');
  assert.equal(curText('1,000.00 USDT'), '1,000.00 USDT');
});
test('التكرار آمن: تطبيقه مرتين = مرة', () => {
  for (const s of ['1,250.00 ر.س', 'Amount (SAR)', '1,000 USD']) assert.equal(curText(curText(s, { en: true }), { en: true }), curText(s, { en: true }));
});
test('curPlain يعيد «ر.س» للتصدير (Excel/CSV/المشاركة)', () => {
  assert.equal(curPlain(curText('1,250.00 ر.س')), '1,250.00 ر.س'); assert.equal(curPlain('المبلغ (⃁)'), 'المبلغ (ر.س)'); assert.equal(curPlain('بلا رمز'), 'بلا رمز');
});
test('curSym: مطفأ ⇒ الرمز الحرفي و«ر.س» كما كانا', () => {
  assert.equal(curSym('SAR', false), 'ر.س'); assert.equal(curSym('USD', false), 'USD');
  assert.equal(curSym('SAR'), '⃁'); assert.equal(curSym('usd'), '$'); assert.equal(curSym('XYZ'), 'XYZ');
});
test('قائمة عملات فواتير الموردين: مطفأ ⇒ القائمة القديمة ونصوصها حرفيًا؛ مفعّل ⇒ الرمز والاسم + الين والفرنك والكندي والأسترالي', () => {
  assert.deepEqual(fxCurList(false), ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'KWD', 'BHD', 'QAR', 'OMR', 'EGP', 'JOD', 'TRY', 'CNY', 'INR']);
  assert.deepEqual(fxCurList(true).slice(0, FX_CURS_OLD.length), FX_CURS_OLD);
  for (const c of ['JPY', 'CHF', 'CAD', 'AUD']) assert.ok(fxCurList(true).includes(c));
  assert.equal(curOptLabel('USD', false), 'USD'); assert.equal(curOptLabel('USD', true), 'USD — $ دولار أمريكي');
  assert.equal(curOptLabel('SAR', true), 'SAR — ⃁ ريال سعودي');
  for (const c of fxCurList(true)) assert.ok(CUR_INFO[c], 'لكل عملة في القائمة رمز واسم: ' + c);
});
test('المستند المطبوع: يُستبدل نص الجسم فقط (لا الوسوم ولا السمات ولا العنوان ولا الأنماط) ويُضاف الخط', () => {
  const html = '<!doctype html><html dir="rtl" lang="ar"><head><title>فاتورة ر.س</title><style>.x{content:"ر.س"}</style></head><body><div title="ر.س" data-a="1 USD"><b class="n">1,150.00 ر.س</b> · 10 USD</div><textarea>5 ر.س</textarea></body></html>';
  const out = curDocHtml(html, '@font-face{}');
  assert.ok(out.includes('<title>فاتورة ر.س</title>')); assert.ok(out.includes('content:"ر.س"'));
  assert.ok(out.includes('title="ر.س" data-a="1 USD"'));
  assert.ok(out.includes('\u2066<span class="mz-sar">⃁</span> 1,150.00\u2069')); assert.ok(out.includes('\u2066$ 10\u2069'));
  assert.ok(out.includes('<textarea>5 ر.س</textarea>'));
  assert.ok(/<style data-cursym>@font-face\{\}\.mz-sar\{font-family:'MuktasabSAR'/.test(out) && out.indexOf('data-cursym') < out.indexOf('</head>'));
  assert.equal(curDocHtml('<html><head></head><body>لا مبالغ</body></html>', 'x'), '<html><head></head><body>لا مبالغ</body></html>');
  assert.ok(curDocHtml('<html dir="ltr" lang="en"><head></head><body>Total (SAR)</body></html>').includes('Total (<span class="mz-sar">⃁</span>)'));
});
test('قواعد الخط: الرمز وحده (unicode-range U+20C1) لكل عائلة، وزنان عادي وعريض، والملفات موجودة بترخيص OFL', () => {
  const css = sarFaceCss(f => './' + f);
  assert.ok(css.includes("font-family:'IBM Plex Sans Arabic'") && css.includes("font-family:'MizanNum'") && css.includes("font-family:'MuktasabSAR'"));
  assert.equal((css.match(/unicode-range:U\+20C1\}/g) || []).length, (css.match(/@font-face/g) || []).length);
  for (const w of ['regular', 'bold']) { const b = fs.readFileSync(path.join(root, 'public/fonts/sar-sign-' + w + '.woff2')); assert.equal(b.slice(0, 4).toString(), 'wOF2'); assert.ok(b.length < 4096); }
  assert.ok(rd('public/fonts/sar-sign-LICENSE.txt').includes('SIL OPEN FONT LICENSE'));
  assert.ok(rd('styles.js').includes("sarFaceCss((f) => './' + f)"));
});
test('مترجم الشاشة: النص بالرمز يُترجم كما لو كان «ر.س» ويعود بالرمز (لا تناوب على العقدة)', () => {
  assert.equal(trWord('⃁'), null === trWord('ر.س') ? null : trWord('ر.س').replace('SAR', '⃁'));
  const v = trWord('المبلغ (⃁)'); if (v != null) { assert.ok(!v.includes('SAR')); assert.equal(trWord(v), null); }
  assert.equal(trWord('Amount (⃁)'), null);
});
test('الربط: المفتاح في إعدادات المنصة، والمطبوعات عبر curDocOut، وExcel/CSV من المصدر بلا رمز', () => {
  const app = rd('App.jsx');
  assert.ok(app.includes('curSymSetOn(org)') && app.includes('domCur(curOn, isEn)'));
  const brand = app.slice(app.indexOf('const mzBrandDoc = (html) =>'), app.indexOf('function docvPrintCss'));
  assert.ok(brand.includes("html = curDocOut(String(html || ''));"), 'كل مستند يمر بـ mzBrandDoc (العارض والطباعة والنافذة) يمر بالرمز');
  assert.ok(/const t = curPlain\(/.test(app), 'جداول Excel/CSV من المستند بـ«ر.س»');
  assert.ok(rd('mods/admin/AppSettings.jsx').includes('<CurSymSwitch'));
  assert.ok(!/zatca/i.test(rd('cur-sym.js').split('\n').filter(l => !l.trim().startsWith('*') && !l.trim().startsWith('/*') && !l.trim().startsWith('//')).join('\n')));
});
test('مبالغ البطاقات والإجماليات: نمط money وحده يُوسم (لا الأعداد ولا النسب ولا الكميات بثلاث منازل)', async () => {
  const { isAmtText, AMT_CSS, AMT_SEL } = await import('../cur-sym.js');
  for (const t of ['1,250.00', '0.00', '-3,400.50', '(12.00)', '−7.25', ' 999.99 ']) assert.equal(isAmtText(t), true, t);
  for (const t of ['12', '1,250', '15%', '3.125', '1,250.00 ر.س', 'مسدّد', '2026-12-17', '1250.00x', '']) assert.equal(isAmtText(t), false, t);
  assert.ok(AMT_CSS.includes("content:'\\20C1'") && AMT_CSS.includes('margin-inline-end'));
  assert.ok(AMT_SEL.includes('.kpi-v') && AMT_SEL.includes('tfoot td.num') && !/(^|,)td\.num(,|$)/.test(AMT_SEL), 'خلايا الجداول العادية خارج الوسم');
});
