/* v56.286 — البحث بالاسم في قوائم اختيار المورد والعميل والشريك (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك). أسماء وأرقام اصطناعية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { partyPickOn, partyPickSet, partyMatch, partyFilter, partyRank, partyFieldsMatch, partyTypeAr, partyExact } from '../party-pick.js';
import { uiCfgDir } from '../infotips.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const P = [
  { key: 'sup:a', name: 'مؤسسة النخبة للتموين', code: 'S-001', type: 'supplier', phone: '0500000101', vatNo: '300000000000013' },
  { key: 'sup:b', name: 'شركة الأسمري للخضار', code: 'S-002', type: 'supplier', phone: '0500 000 202' },
  { key: 'sup:c', name: 'مخابز الندى', code: 'S-010', type: 'supplier', tax: '300000000000099' },
  { key: 'cust:d', name: 'النخبة', code: 'C-001', type: 'customer' },
  { key: 'cust:e', name: 'مطاعم ركن الضيافة', code: 'C-002', type: 'customer', phone: '0550000303' },
  { key: 'emp:f', name: 'موظف تجريبي', code: 'E-001', type: 'employee', phone: '0560000404', tax: '1000000005' },
];
const keys = (r) => r.map(p => p.key);

test('قرار المالك 2026-12-15: المفتاح مُفعّل افتراضيًا ولا يُطفأ إلا بـ false صريحة، والكتابة لا تمس باقي uiCfg', () => {
  assert.equal(partyPickOn({}), true); assert.equal(partyPickOn(null), true); assert.equal(partyPickOn({ uiCfg: { partyPick: 'false' } }), true);
  assert.equal(partyPickOn({ uiCfg: { partyPick: true } }), true); assert.equal(partyPickOn({ uiCfg: { partyPick: false } }), false);
  assert.deepEqual(partyPickSet({ uiCfg: { acctPick: true } }, true).uiCfg, { acctPick: true, partyPick: true });
  assert.deepEqual(partyPickSet({ uiCfg: { partyPick: true } }, false).uiCfg, { partyPick: false });
});
test('دليل أجهزة الفروع يحمل الإطفاء حين يُطفأ فقط (الشكل القديم حرفيًا وهو مُفعّل)', () => {
  assert.deepEqual(uiCfgDir({}), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { partyPick: true, secret: 'x' } }), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { partyPick: false, secret: 'x' } }), { infoTips: false, partyPick: false });
  assert.equal(partyPickOn({ uiCfg: uiCfgDir({ uiCfg: { partyPick: false } }) }), false, 'جهاز الفرع يتبع الإطفاء');
});
test('تطبيع العربية: التاء المربوطة والهمزات والألف المقصورة والتشكيل', () => {
  assert.deepEqual(keys(partyFilter(P, 'مؤسسه')), ['sup:a'], '«مؤسسه» تجد «مؤسسة»');
  assert.deepEqual(keys(partyFilter(P, 'الاسمري')), ['sup:b'], '«الاسمري» تجد «الأسمري»');
  assert.deepEqual(keys(partyFilter(P, 'الندي')), ['sup:c'], 'ى ⇐ ي');
  assert.deepEqual(keys(partyFilter(P, 'الضِّيافة')), ['cust:e'], 'التشكيل يُحذف');
});
test('عدة كلمات بأي ترتيب، وجزء من الكلمة', () => {
  assert.deepEqual(keys(partyFilter(P, 'تموين النخبة')), ['sup:a']);
  assert.deepEqual(keys(partyFilter(P, 'خضا شركة')), ['sup:b']);
  assert.equal(partyFilter(P, 'لا شيء هنا').length, 0);
  assert.equal(partyFilter(P, '').length, P.length); assert.equal(partyFilter(P, '   ').length, P.length);
});
test('الرمز والجوال (بمسافات أو بدونها وبأرقام هندية) والرقم الضريبي', () => {
  assert.deepEqual(keys(partyFilter(P, 'S-010')), ['sup:c']);
  assert.deepEqual(keys(partyFilter(P, 'c-00')), ['cust:d', 'cust:e'], 'الرمز بحروف صغيرة');
  assert.deepEqual(keys(partyFilter(P, '0500000202')), ['sup:b'], 'جوال مخزّن بمسافات');
  assert.deepEqual(keys(partyFilter(P, '٠٥٥٠٠٠٠٣٠٣')), ['cust:e'], 'أرقام هندية');
  assert.deepEqual(keys(partyFilter(P, '300000000000013')), ['sup:a'], 'vatNo');
  assert.deepEqual(keys(partyFilter(P, '000099')), ['sup:c'], 'tax من دفتر الشركاء');
});
test('الموظف: لا يُطابَق بجواله ولا برقم هويته (قد يكونان محجوبين — v56.241)', () => {
  assert.equal(partyMatch(P[5], '0560000404'), false); assert.equal(partyMatch(P[5], '1000000005'), false);
  assert.equal(partyMatch(P[5], 'تجريبي'), true); assert.equal(partyMatch(P[5], 'E-001'), true);
});
test('الترتيب: الاسم المطابق تمامًا ثم ما يبدأ به ثم كلمة تبدأ به ثم الرمز، والباقي بترتيبه', () => {
  assert.deepEqual(keys(partyFilter(P, 'النخبة')), ['cust:d', 'sup:a'], 'المطابق تمامًا أولًا');
  assert.equal(partyRank(P[0], 'مؤسسة'), 1); assert.equal(partyRank(P[0], 'النخ'), 2); assert.equal(partyRank(P[0], 'S-0'), 3); assert.equal(partyRank(P[0], 'تموين'), 4);
  assert.deepEqual(keys(partyFilter(P, 'م')).slice(0, 3), ['sup:a', 'sup:c', 'cust:e'], 'بادئة الاسم بترتيبها الأصلي');
});
test('الحد الأقصى للنتائج', () => {
  const many = Array.from({ length: 150 }, (_, i) => ({ key: 'sup:' + i, name: 'مورد اختبار ' + i }));
  assert.equal(partyFilter(many, 'مورد').length, 60); assert.equal(partyFilter(many, 'مورد', 10).length, 10);
  assert.equal(partyFilter(many, 'مورد', Infinity).length, 150); assert.equal(partyFilter(many, '').length, 60);
});
test('partyFieldsMatch (قائمة دفتر الشركاء) ووسم النوع', () => {
  assert.equal(partyFieldsMatch(['مؤسسة الاختبار', '', null, 'جدة'], 'مؤسسه جده'), true);
  assert.equal(partyFieldsMatch(['مؤسسة الاختبار', ''], '0500'), false, 'الحقل المحجوب يُمرَّر فارغًا');
  assert.equal(partyTypeAr({ type: 'supplier' }), 'مورد'); assert.equal(partyTypeAr({ type: 'عميل' }), 'عميل'); assert.equal(partyTypeAr({ type: 'x' }), '');
});
test('المكوّن: مطفأ ⇒ القائمة القديمة (children) حرفيًا، ولا كتابة إلا onChange/onToggle بالمفتاح', () => {
  const c = rd('mods/ui/PartyPick.jsx');
  assert.equal(c.split('if (!partyPickOn(org)) return children || null;').length - 1, 2, 'المفردة والمتعددة');
  assert.ok(!/commit|setDoc|updateDoc|localStorage/.test(c));
  assert.match(c, /onChange\(p\._empty \? '' : K\(p\)\)/);
  assert.match(c, /role="combobox"/); assert.match(c, /role="listbox"/); assert.match(c, /minHeight: 44/);
  assert.ok(!/#[0-9A-Fa-f]{3,6}\b/.test(c), 'ألوان من الرموز فقط');
});
test('كل موضع اختيار جهة ملفوف بالمكوّن والقائمة القديمة داخله', () => {
  const W = { 'mods/inv/Rfq.jsx': [0, 1], 'mods/acct/ProfitBoard.jsx': [0, 1], 'mods/inv/Suppliers.jsx': [3, 0], 'mods/inv/SmartPurchasing.jsx': [1, 0], 'mods/inv/ForecastPurchase.jsx': [1, 0],
    'mods/closing/ClosingForm.jsx': [2, 0], 'mods/acct/CashVouchers.jsx': [3, 0], 'mods/acct/Accounting.jsx': [2, 0], 'mods/pos/SalesInvoices.jsx': [2, 0], 'mods/pos/SalesQuotes.jsx': [1, 0],
    'mods/pos/PosApp.jsx': [1, 0], 'mods/inv/Partners.jsx': [1, 0], 'mods/acct/NotesPack.jsx': [1, 0] };
  let n = 0;
  for (const [f, [one, multi]] of Object.entries(W)) {
    const s = rd(f);
    assert.match(s, /from '\.\.\/ui\/PartyPick\.jsx'/, f + ': يستورد المكوّن');
    assert.equal(s.split('<PartyPick org={org}').length - 1, one, f + ': عدد المفردة');
    assert.equal(s.split('</PartyPick>').length - 1, one, f + ': كل مفردة تلف القائمة القديمة');
    assert.equal(s.split('<PartyMultiPick org={org}').length - 1, multi, f + ': عدد المتعددة');
    assert.equal(s.split('</PartyMultiPick>').length - 1, multi, f);
    n += one + multi;
  }
  assert.equal(n, 20);   // 18 مفردة + 2 متعددة
  // القيمة المحفوظة نفسها: المعرّف للموردين في org.suppliers، والمفتاح key للجهات من دفتر الشركاء
  assert.match(rd('mods/inv/Rfq.jsx'), /getKey=\{s => s\.id\} values=\{ed\.suppliers\}/);
  assert.match(rd('mods/inv/Suppliers.jsx'), /getKey=\{sp => sp\.id\} value=\{newInv\.supplierId\} onChange=\{_k => setInvSupplier\(_k\)\}/);
  assert.match(rd('mods/acct/Accounting.jsx'), /getKey=\{c => c\.id\} value=\{einvF\.buyerId\}/);
  assert.match(rd('mods/inv/Partners.jsx'), /onChange=\{_k => _k && linkTo\(cur, _k\)\}/);
  // قائمة دفتر الشركاء: البحث المطبَّع خلف المفتاح، والحقول المحجوبة كما هي
  assert.match(rd('mods/inv/Partners.jsx'), /qMatch = \(_f\) => ppOn \? partyFieldsMatch\(_f, qq\) : _f\.some\(v => v && String\(v\)\.includes\(qq\)\)/);
  assert.match(rd('mods/inv/Partners.jsx'), /mobHideS \? '' : p\.phone/);
  assert.match(rd('mods/admin/AppSettings.jsx'), /<PartyPickSwitch org=\{org\} commitOrg=\{commitOrg\}/);
});
test('مراجعة التصميم: التركيز يُبرز المختار أو لا شيء (Enter لا يختار أول خيار)، Tab يغلق، النص الثانوي --dim، زر الإزالة 44 بأيقونة، واسم القائمة مستقل', () => {
  const c = rd('mods/ui/PartyPick.jsx');
  assert.ok(!/setHi\(0\); \}\} onChange/.test(c) && !/onFocus=\{\(\) => \{ setOpen\(true\); setHi\(0\)/.test(c), 'التركيز لا يضع الإبراز على أول خيار');
  assert.match(c, /onFocus=\{\(\) => \{ setOpen\(true\); setHi\(curIdx\(\)\); if \(txt\) setQ\(txt\); \}\} onBlur=\{\(\) => \{ if \(freeText && dirty\.current\) \{ settleFree\(\); return; \} setOpen\(false\); setQ\(''\); \}\}/, 'التركيز والخروج كما كانا خارج وضع الاسم الحر');
  assert.match(c, /e\.key === 'Enter'\) \{ if \(open && hi >= 0 && opts\[hi\]\)/);
  assert.match(c, /setHi\(typedHi\(v\)\)/); assert.match(c, /const typedHi = \(v\) => \{ const t = v\.trim\(\); if \(!t\) return -1; const off = emptyLabel \? 1 : 0; if \(!freeText\) return off;/, 'الكتابة لا تُبرز خيار «بلا» (وخارج الاسم الحر كما كانت)');
  assert.match(c, /data-partypick-list onMouseDown=\{e => e\.preventDefault\(\)\}/, 'النقر على القائمة لا يُفقد التركيز');
  assert.ok(!/var\(--faint\)/.test(c), 'لا --faint للنص'); assert.match(c, /const muted = \{ color: 'var\(--dim\)', fontSize: 12 \}/);
  assert.match(c, /data-partymulti-rm style=\{\{ minHeight: 44, minWidth: 44/); assert.match(c, /<X size=\{16\} aria-hidden="true" \/>/);
  assert.match(c, /role="listbox" aria-multiselectable="true" aria-label=\{listLabel \|\| 'القائمة'\}/);   // v56.284 البحث أساسي: قائمة نتائج بدل مجموعة مربعات
  assert.match(rd('mods/inv/Rfq.jsx'), /listLabel="قائمة الموردين"/); assert.match(rd('mods/acct/ProfitBoard.jsx'), /listLabel="قائمة موردي المواد"/);
  for (const f of ['mods/pos/PosApp.jsx', 'mods/inv/Rfq.jsx', 'mods/inv/Suppliers.jsx', 'mods/acct/Accounting.jsx', 'mods/inv/Partners.jsx'])
    assert.ok(!/partyPick، مطفأ افتراضيًا/.test(rd(f)), f + ': تعليق قديم');
});
test('مراجعة التصميم: القائمة المنسدلة لا تُقصّ داخل النوافذ (تفتح للأعلى أو تقصر حسب المساحة) — عرض فقط', () => {
  const h = rd('mods/ui/dropFit.js');
  assert.match(h, /export function useDropFit\(box, open, max, dep\)/);
  assert.ok(!/commit|setDoc|updateDoc|localStorage|#[0-9A-Fa-f]{3,6}\b/.test(h));
  for (const f of ['mods/ui/PartyPick.jsx', 'mods/ui/AcctPick.jsx']) {
    const c = rd(f);
    assert.match(c, /const fit = useDropFit\(box, open, \d+, opts\.length\);/, f);
    assert.match(c, /\.\.\.\(fit\.up \? \{ bottom: '100%', margin: '0 0 2px' \} : \{ top: '100%', margin: '2px 0 0' \}\)/, f);
    assert.match(c, /maxHeight: fit\.maxH/, f);
  }
});

/* طلب المالك 2026-12-15: «هنا عميل غير مسجّل واسم العميل أليس هذا تكرار» ⇒ خانة واحدة للعميل في عرض السعر والفاتورة المبسّطة */
test('الخانة الواحدة: partyExact يطابق الاسم المسجّل كاملًا بعد التطبيع فقط', () => {
  assert.equal(partyExact(P, 'النخبه').key, 'cust:d', 'ة ⇐ ه');
  assert.equal(partyExact(P, '  مطاعم  ركن الضيافه '), P[4], 'المسافات الزائدة');
  assert.equal(partyExact(P, 'النخ'), null, 'جزء من الاسم ليس مطابقة');
  assert.equal(partyExact(P, 'S-001'), null, 'الرمز ليس اسمًا');
  assert.equal(partyExact(P, ''), null); assert.equal(partyExact(null, 'x'), null);
});
test('الخانة الواحدة: المكوّن — خيار الاسم الحر بعد المسجّلين ولا يُعرض لاسم مسجّل، ومطفأ افتراضيًا', () => {
  const c = rd('mods/ui/PartyPick.jsx');
  assert.match(c, /const free = freeText && qt && !partyExact\(list, qt\) \? \[\{ _free: true, name: qt \}\] : \[\];/);
  assert.match(c, /const opts = \[\.\.\.\(emptyLabel \? \[\{ _empty: true, name: emptyLabel \}\] : \[\]\), \.\.\.res, \.\.\.free\];/);
  assert.match(c, /if \(p\._free\) onText && onText\(p\.name\); else onChange && onChange\(p\._empty \? '' : K\(p\)\);/);
  assert.match(c, /pick\(!t \? \{ _empty: true \} : ex \? ex : \{ _free: true, name: t \}\)/, 'فارغ ⇒ مسح، مسجّل تمامًا ⇒ الجهة، وإلا اسم حر');
  assert.match(c, /const txt = freeText && !cur \? String\(textValue \|\| ''\) : '';/);
  assert.match(c, /const curIdx = \(\) => txt \? -1 :/, 'الاسم الحر لا يُبرز «بلا» فلا يمسحه Enter');
  assert.match(c, /e\.key === 'Escape'\) \{ if \(open\) e\.stopPropagation\(\);/, 'Esc والقائمة مفتوحة لا يغلق النافذة الحاوية');
  assert.match(c, /const r = partyFilter\(list, v\), ex = partyExact\(list, t\); if \(!ex\) return off \+ r\.length;/, 'مراجعة (4): الجزئي لا يُبرز — المطابق تمامًا وإلا الاسم الحر (Enter = Tab)');
  assert.match(c, /if \(freeRef\.current && dirty\.current\) \{ settleRef\.current\(\); return; \}/, 'مراجعة (3): النقر خارج الخانة يُقرّ المكتوب قبل مسح البحث');
  assert.match(c, /settleRef\.current = settleFree;/);
});
test('الخانة الواحدة: عرض السعر — شكل المحفوظ كما هو، والقديم حرفيًا حين يُطفأ المفتاح', () => {
  const q = rd('mods/pos/SalesQuotes.jsx');
  assert.match(q, /const buyer = c \? \{ name: c\.name, vat: c\.tax \|\| '', phone: c\.phone \|\| '' \} : \{ name: String\(f\.buyerName \|\| ''\)\.trim\(\), vat: String\(f\.buyerVat \|\| ''\)\.trim\(\), phone: String\(f\.phone \|\| ''\)\.trim\(\) \};/, 'بناء buyer دون تغيير');
  assert.match(q, /freeText textValue=\{f\.buyerName\} onChange=\{_k => setF\(s => \(\{ \.\.\.s, customerKey: _k, buyerName: '', buyerVat: '', phone: '' \}\)\)\} onText=\{_t => setF\(s => \(\{ \.\.\.s, customerKey: '', buyerName: _t \}\)\)\}/);
  assert.match(q, /\{!ppOn && !f\.customerKey && <><input className="inp" data-sq-name aria-label="اسم العميل"/, 'المطفأ: الخانات الثلاث القديمة');
  assert.match(q, /const unreg = ppOn && f && !f\.customerKey && !!String\(f\.buyerName \|\| ''\)\.trim\(\);/, 'الضريبي والجوال لغير المسجّل فقط');
  assert.match(q, /\{unreg && <div role="group" aria-label="بيانات العميل غير المسجّل" data-sq-unreg/);
  assert.match(q, /<option value="">— عميل غير مسجّل —<\/option>/, 'القائمة القديمة داخل المكوّن كما هي');
});
test('الخانة الواحدة: الفاتورة — الاسم الحر للمبسّطة فقط، والضريبية تبقى تتطلب عميلًا مسجّلًا', () => {
  const s = rd('mods/pos/SalesInvoices.jsx');
  assert.match(s, /freeText=\{f\.type === 'simplified'\} textValue=\{f\.buyerName\} onChange=\{_k => setF\(x => \(\{ \.\.\.x, customerKey: _k, buyerName: '' \}\)\)\} onText=\{_t => setF\(x => \(\{ \.\.\.x, customerKey: '', buyerName: _t \}\)\)\}/);
  assert.match(s, /\{!partyPickOn\(org\) && !f\.customerKey && f\.type === 'simplified' && <Field label="اسم العميل \(اختياري\)">/, 'المطفأ: الخانة القديمة');
  assert.match(s, /buyer: c \? \{ name: c\.name, vat: c\.tax \|\| '', address: c\.address \|\| '', crNo: c\.crNo \|\| '' \} : \{ name: \(x\.buyerName \|\| ''\)\.trim\(\) \}/, 'بناء buyer دون تغيير');
});
test('الخانة الواحدة: النصوص الجديدة مترجمة', async () => {
  const m = await import('../i18n-en/b98-party-pick.js');
  for (const k of ['عميل غير مسجّل', 'بيانات العميل غير المسجّل', 'اسم العميل — ابحث في المسجّلين أو اكتب اسمًا جديدًا']) assert.ok(m.default[k], k);
  assert.ok(m.RX.some(([re]) => re.test('استخدام «شركة تجريبية» كعميل غير مسجّل')));
});
