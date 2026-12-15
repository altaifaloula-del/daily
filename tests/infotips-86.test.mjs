/* v56.86 — شرح الأقسام خلف زر «i» (org.uiCfg.infoTips، معطّل افتراضيًا): الدوال النقية + حراسة المصدر
   (كل <InfoNote> بعنوان، ولا يُطوى تحذير أو ما يمس المال/البيانات، والمفتاح يصل أجهزة الفروع عبر dirOf، والترجمة P56). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from '../infotips.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const jsxFiles = () => { const out = ['App.jsx']; const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
  const r = d + '/' + e.name; if (e.isDirectory()) walk(r); else if (r.endsWith('.jsx')) out.push(r); } }; walk('mods'); return out; };

test('المفتاح مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة', () => {
  for (const o of [null, undefined, {}, { uiCfg: null }, { uiCfg: {} }, { uiCfg: { infoTips: 'true' } }, { uiCfg: { infoTips: 1 } }, { uiCfg: [true] }, { uiCfg: { infoTips: false } }])
    assert.equal(T.infoTipsOn(o), false, JSON.stringify(o));
  assert.equal(T.infoTipsOn({ uiCfg: { infoTips: true } }), true);
});

test('الكتابة تحفظ باقي uiCfg والمنشأة، وتصلح قيمة uiCfg غير الكائن', () => {
  const o = { company: { name: 'x' }, uiCfg: { other: 5 } };
  const n = T.infoTipsSet(o, true);
  assert.deepEqual(n, { company: { name: 'x' }, uiCfg: { other: 5, infoTips: true } });
  assert.deepEqual(o.uiCfg, { other: 5 }, 'لا تعديل للأصل');
  assert.deepEqual(T.infoTipsSet({ uiCfg: 'bad' }, 1).uiCfg, { infoTips: true });
  assert.deepEqual(T.infoTipsSet({ uiCfg: [1] }, true).uiCfg, { infoTips: true });
  assert.equal(T.infoTipsOn(T.infoTipsSet(T.infoTipsSet({}, true), false)), false);
});

test('ما يصل أجهزة الفروع: المفتاح المنطقي وحده', () => {
  assert.deepEqual(T.uiCfgDir({ uiCfg: { infoTips: true, secret: 'x' } }), { infoTips: true });
  assert.deepEqual(T.uiCfgDir({}), { infoTips: false });
  assert.deepEqual(T.uiCfgDir(null), { infoTips: false });
});

test('قاعدة الطول: 6 كلمات أو أقل تبقى ظاهرة', () => {
  assert.equal(T.tipWords('  واحد   اثنان\nثلاثة '), 3);
  assert.equal(T.tipWords(''), 0); assert.equal(T.tipWords(null), 0);
  assert.equal(T.tipCollapsible('كلمة كلمة كلمة كلمة كلمة كلمة'), false);
  assert.equal(T.tipCollapsible('كلمة كلمة كلمة كلمة كلمة كلمة كلمة'), true);
});

test('الاسم المسموع «شرح: <العنوان>» وبالإنجليزية Explanation', () => {
  assert.equal(T.tipLabel(' دليل الحسابات ', false), 'شرح: دليل الحسابات');
  assert.equal(T.tipLabel('Chart of accounts', true), 'Explanation: Chart of accounts');
  assert.equal(T.tipLabel(null, true), 'Explanation: ');
});

test('الشاشة الضيقة حتى 600px لوحة سفلية، وعرض النافذة داخل الشاشة', () => {
  assert.equal(T.tipNarrow(390), true); assert.equal(T.tipNarrow(600), true); assert.equal(T.tipNarrow(601), false); assert.equal(T.tipNarrow(1440), false);
  assert.equal(T.tipWidth(1440), 340); assert.equal(T.tipWidth(320), 304); assert.equal(T.tipWidth(100), 160);
});

test('موضع النافذة: تحت الزر ومحاذاة بدايته، وفوقه إن لم تتسع، ودائمًا داخل الشاشة', () => {
  const r = { left: 1000, right: 1044, top: 100, bottom: 144 };
  assert.deepEqual(T.tipPlace(r, 1440, 900, 340, 200, true), { left: 704, top: 150, side: 'below' });   // RTL: الحافة اليمنى
  assert.deepEqual(T.tipPlace(r, 1440, 900, 340, 200, false), { left: 1000, top: 150, side: 'below' });  // LTR: الحافة اليسرى
  // قرب الحافة اليمنى في LTR ⇒ يُحصر
  assert.equal(T.tipPlace({ left: 1400, right: 1440, top: 10, bottom: 50 }, 1440, 900, 340, 100, false).left, 1440 - 340 - 8);
  // قرب الحافة اليسرى في RTL ⇒ يُحصر عند 8
  assert.equal(T.tipPlace({ left: 0, right: 40, top: 10, bottom: 50 }, 1440, 900, 340, 100, true).left, 8);
  // أسفل الشاشة ⇒ فوق الزر
  assert.deepEqual(T.tipPlace({ left: 100, right: 144, top: 800, bottom: 844 }, 1440, 900, 340, 200, false), { left: 100, top: 594, side: 'above' });
  // لا تتسع فوقه ولا تحته ⇒ تُحصر داخل الشاشة
  const p = T.tipPlace({ left: 100, right: 144, top: 100, bottom: 144 }, 1440, 300, 340, 280, false);
  assert.ok(p.top >= 8 && p.top + 280 <= 300 - 8 + 1, JSON.stringify(p));
});

test('مخزن المفتاح: يُبلغ المشتركين عند التغيير فقط', () => {
  let n = 0; const off = T.subInfoTips(() => { n++; });
  T.setInfoTips(false); assert.equal(n, 0);
  T.setInfoTips(true); assert.equal(T.getInfoTips(), true); assert.equal(n, 1);
  T.setInfoTips(1); assert.equal(n, 1);
  T.setInfoTips(false); assert.equal(n, 2); off(); T.setInfoTips(true); assert.equal(n, 2); T.setInfoTips(false);
});

test('نافذة واحدة مفتوحة: فتح الثانية يُغلق الأولى', () => {
  const log = []; const a = () => log.push('a'), b = () => log.push('b');
  T.tipClaim(a); assert.equal(T.tipOpenNow(), true);
  T.tipClaim(b); assert.deepEqual(log, ['a']);
  T.tipRelease(a); assert.equal(T.tipOpenNow(), true, 'تحرير غير المفتوحة لا يمس الحالية');
  T.tipRelease(b); assert.equal(T.tipOpenNow(), false);
});

test('قاعدة ما يبقى ظاهرًا: التحذيرات وما يمس المال/البيانات', () => {
  for (const s of ['⚠ لا توجد تكلفة', '🔒 الفترة مقفلة', '✓ حُفظ']) assert.ok(T.TIP_WARN_RX.test(s), s);
  for (const s of ['يُقفل الشهر', 'لا تُمس القيود', 'مقترح للمراجعة فقط', 'لا يُخصم قبل الاعتماد', 'التعديل لمسؤول النظام وحده', 'الشهر مقفل', 'الرصيد لا يكفي', 'لا يُرحَّل', 'الشهر مجمّد', 'التأمينات الاجتماعية', 'الجنسية', 'ضريبة القيمة المضافة', 'فاتورة مكررة', 'يحذف نهائيًا', 'للاطلاع فقط'])
    assert.ok(T.TIP_KEEP_RX.test(s), s);
  assert.equal(T.TIP_KEEP_RX.test('كل حساب برمزه واسمه ونوعه'), false);
  assert.equal(T.TIP_KEEP_RX.test('كل حساب برمزه ونوعه ورصيده — جاهز للمراجعة'), false, '«للمراجعة» وحدها ليست تحذيرًا');
  assert.equal(T.TIP_KEEP_RX.test('مدة الصلاحية بعد التحضير'), false, 'صلاحية الصنف ليست صلاحية مستخدم');
});

/* ===== حراسة المصدر ===== */
const notes = () => { const L = []; for (const f of jsxFiles()) { if (f.startsWith('mods/ui/')) continue; const s = read(f);
  const re = /<InfoNote\b([^>]*)>([\s\S]*?)<\/InfoNote>/g; let m; while ((m = re.exec(s))) L.push({ f, attrs: m[1], body: m[2] }); } return L; };

test('التحويل: 193 فقرة شرح في كل التطبيقات (بعد مراجعة التصميم)، وكل ملف يستعملها يستوردها', () => {
  const L = notes(); assert.equal(L.length, 193);   // v56.264: +1 بطاقة «نقل أرقام PIN إلى مستند خاص» في صيانة النظام
  for (const f of new Set(L.map(x => x.f))) assert.match(read(f), /import \{ InfoNote \} from '[./]+(mods\/)?ui\/InfoTip\.jsx';/, f);
});

test('كل <InfoNote> بعنوان محدد قصير (الاسم المسموع «شرح: …») — لا العنوان العام «هذا القسم»', () => {
  for (const x of notes()) { const t = /\bt="([^"]*)"/.exec(x.attrs); assert.ok(t && t[1].trim().length >= 2, x.f + ': ' + x.attrs.slice(0, 80));
    assert.notEqual(t[1], 'هذا القسم', x.f + ': عنوان عام'); assert.ok(t[1].length <= 40, x.f + ': عنوان طويل «' + t[1] + '»');
    assert.doesNotMatch(t[1], /^(أو|و) /, x.f + ': عنوان ناقص «' + t[1] + '»'); }
});

test('لا قيمة من البيانات داخل الشرح المطوي: محتوى <InfoNote> بلا {…} (القيم تبقى ظاهرة)', () => {
  for (const x of notes()) { const inner = x.body.replace(/<[^<>]*>/g, ' ');
    assert.equal(/[{}]/.test(inner), false, x.f + ' فيه قيمة {…}: ' + inner.replace(/\s+/g, ' ').trim().slice(0, 80)); }
});

test('عناوين الشرح كلها مترجمة في b52 أو القاموس القائم', async () => {
  globalThis.localStorage = globalThis.localStorage || { getItem: () => 'en', setItem() { } };
  const I = await import('../i18n.js'); const P = await import('../i18n-en/index.js');
  Object.assign(I.EN, P.default); I.EN_RX.unshift(...(P.RX || []));
  for (const t of new Set(notes().map(x => /\bt="([^"]*)"/.exec(x.attrs)[1]))) { const v = I.trWord(t); assert.ok(v && !/[\u0600-\u06FF]/.test(v), 'بلا ترجمة: ' + t); }
});

test('لا يُطوى تحذير ولا ما يمس المال أو البيانات ولا عنصر تفاعلي ولا نص ملوّن', () => {
  for (const x of notes()) {
    const text = x.body.replace(/<[^>]+>/g, ' ').replace(/\{[^{}]*\}/g, ' ');
    assert.equal(T.TIP_WARN_RX.test(x.body), false, x.f + ' علامة تحذير: ' + text.slice(0, 60));
    assert.equal(T.TIP_KEEP_RX.test(text), false, x.f + ' يمس المال/البيانات: ' + text.slice(0, 60));
    assert.equal(/<(button|input|select|textarea|label)\b|onClick|onChange/.test(x.body), false, x.f + ' عنصر تفاعلي');
    assert.equal(/rose|amber|danger|b-rose|b-amber|warn/.test(x.attrs), false, x.f + ' نص ملوّن/تحذيري');
  }
});

test('لا <InfoNote> داخل قوالب الطباعة (HTML نصي) ولا في محرك Excel', () => {
  for (const f of ['App.jsx', 'mods/acct/Accounting.jsx']) {
    const s = read(f);
    for (const fn of ['function rptShell', 'function printA4', 'function posReceiptHtml', 'function makeXlsx']) {
      const i = s.indexOf(fn); if (i < 0) continue;
      const body = s.slice(i, s.indexOf('\n}\n', i)); assert.equal(body.includes('InfoNote'), false, f + ' ' + fn);
    }
  }
});

test('المفتاح يصل أجهزة الفروع عبر dirOf، والجذر يضبطه من المنشأة', () => {
  const s = read('App.jsx');
  const i = s.indexOf('function dirOf(org)'); const body = s.slice(i, s.indexOf('\n}\n', i));
  assert.match(body, /uiCfg: uiCfgDir\(org\)/);
  assert.match(s, /const itipOn = infoTipsOn\(org\); useLayoutEffect\(\(\) => \{ setInfoTips\(itipOn\); \}, \[itipOn\]\);/);
});

test('المكوّن: الواجهة <InfoTip title> كما هي، وEsc في مرحلة الالتقاط مع إيقاف الانتشار، وهدف لمس 44px', () => {
  const s = read('mods/ui/InfoTip.jsx');
  assert.match(s, /export function InfoTip\(\{ title, children/);
  assert.match(s, /window\.addEventListener\('keydown', onKey, true\)/);
  assert.match(s, /stopImmediatePropagation/);
  assert.match(s, /className="itip-sheet" role="dialog" aria-modal="true"/); assert.match(s, /onKeyDown=\{onTrap\}/);
  assert.match(s, /const shown = open && \(narrow \|\| !!pos\);/, 'التركيز بعد حساب الموضع');
  const css = read('styles.js');
  assert.match(css, /\.itip-i\{[^}]*border:1\.5px solid var\(--dim\)/, 'حد الدائرة ≥ 3:1 من رمز');
  assert.match(css, /\.itip-b,\.rms \.itip-b\{width:44px;height:44px;min-width:44px;min-height:44px;max-width:none;margin:-11px/);
  assert.doesNotMatch(css.slice(css.indexOf('v56.86 — شرح الأقسام')), /#[0-9a-fA-F]{3,8}\b/, 'لا ألوان hex جديدة');
});

test('الترجمة P56 (b52-infotips.js) والقاعدة «شرح:» ⇒ Explanation', async () => {
  const idx = read('i18n-en/index.js');
  assert.match(idx, /import \* as P56 from '\.\/b52-infotips\.js';/); assert.match(idx, /P54, P55, P56[,\]]/);   // v56.88: دفعات لاحقة (P57) لا تكسر هذا الاختبار — كنمط ibm-b0-85
  assert.match(idx, /import \* as P55 from '\.\/b51-ibm-b0\.js';/, 'P55 لفرع v56.85');
  const B = await import('../i18n-en/b52-infotips.js');
  assert.equal(B.default['هذا القسم'], 'This section');
  const apply = (s) => { for (const [re, to] of B.RX) if (re.test(s)) return s.replace(re, to); return s; };
  assert.equal(apply('شرح: هذا القسم'), 'Explanation: This section');
  assert.equal(apply('Explanation: هذا القسم'), 'Explanation: This section');
  for (const v of Object.values(B.default)) assert.doesNotMatch(v, /[؀-ۿ]/);
});
