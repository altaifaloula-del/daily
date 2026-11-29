/**
 * v56.82 — هوامش الطباعة/PDF: استخراج @page بموازنة الأقواس (صناديق الهامش المتداخلة)، حساب الصفحة الفعلية،
 * والهامش الافتراضي وخيارا الاتجاه والهامش الضيق. بيانات وهمية كلها.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

test('cssTakeAt: @page بصناديق هامش متداخلة يُستخرج كاملًا ولا يبتلع ما بعده (جذر الخلل)', () => {
  const css = '@page{size:A4 portrait;margin:10mm 10mm 12mm;@bottom-center{content:"صفحة " counter(page);font-size:9px}@bottom-right{content:"x";font-size:8px}}\n*{box-sizing:border-box}body{margin:0}';
  const r = E.cssTakeAt(css, 'page');
  assert.equal(r.blocks.length, 1);
  assert.ok(r.blocks[0].endsWith('font-size:8px}}'), 'الكتلة مغلقة بقوسيها');
  assert.equal(r.rest.trim(), '*{box-sizing:border-box}body{margin:0}', 'القواعد التالية سليمة');
  // التعبير القديم كان يقطع عند أول «}» — نثبت الفرق
  const old = css.match(/@page\s*{[^}]*}/g)[0];
  assert.equal((old.match(/{/g) || []).length - (old.match(/}/g) || []).length, 1, 'التعبير القديم يترك @page مفتوحة');
});

test('cssTakeAt: كتل متعددة، @font-face، و@page غير المغلقة تُغلق دون ابتلاع', () => {
  const r = E.cssTakeAt('@page{margin:12mm}a{b:c}@page :first{margin:0}@pagex{}', 'page');
  assert.equal(r.blocks.length, 2); assert.match(r.rest, /a\{b:c\}/); assert.match(r.rest, /@pagex/);
  const f = E.cssTakeAt("@font-face{font-family:'X';src:url(a.woff2)}p{x:y}", 'font-face');
  assert.equal(f.blocks.length, 1); assert.equal(f.rest, 'p{x:y}');
  const u = E.cssTakeAt('@page{size:A4;@top-center{content:"a"}', 'page');
  assert.equal(u.blocks[0], '@page{size:A4;@top-center{content:"a"}}');
});

test('printPageBox: A4 عمودي/عرضي، Letter، الأخيرة تغلب، والإيصال الحراري غير معروف', () => {
  let b = E.printPageBox('@page{size:A4 portrait;margin:10mm 10mm 12mm;@bottom-center{content:"x";margin:0}}');
  assert.deepEqual([b.w, b.h, b.mt, b.mr, b.mb, b.ml, b.availW, b.paper], [210, 297, 10, 10, 12, 10, 190, 'A4']);
  b = E.printPageBox('@page{margin:10mm}@page{size:A4 landscape}');
  assert.deepEqual([b.w, b.h, b.availW, b.landscape], [297, 210, 277, true]);
  b = E.printPageBox('@page{size:Letter;margin:0.5in}');
  assert.equal(b.paper, 'Letter'); assert.equal(b.ml, 12.7);
  assert.equal(E.printPageBox('@page{size:80mm auto;margin:3mm}'), null);
  b = E.printPageBox('@page{size:58mm 200mm;margin:2mm}'); assert.equal(b.w, 58);
  b = E.printPageBox(''); assert.deepEqual([b.w, b.mt], [210, 10], 'بلا @page: A4 بهامش 10 مم');
});

test('printPagesCss: هامش افتراضي 10 مم يسبق المستند، والاتجاه/الهامش الضيق بطلب المستخدم فقط، والإيصال لا يتأثر', () => {
  const doc = ['@page{size:A4 portrait;margin:10mm 10mm 12mm}'];
  const d0 = E.printPagesCss(doc, {});
  assert.ok(d0.startsWith('@page{margin:10mm}'), 'المستند يحدد مقاسه: لا يُفرض A4');
  assert.deepEqual(E.printPageBox(d0), E.printPageBox(doc[0]), 'الافتراضي لا يغيّر إعداد المستند');
  const l = E.printPageBox(E.printPagesCss(doc, { orient: 'landscape' })); assert.equal(l.w, 297); assert.equal(l.paper, 'A4');
  const n = E.printPageBox(E.printPagesCss(doc, { margin: 'narrow' })); assert.deepEqual([n.mt, n.mr, n.mb, n.ml], [5, 5, 10, 5]);
  assert.equal(E.PRINT_NARROW, '5mm 5mm 10mm', 'السفلي 10 مم: رقم الصفحة بعيد عن حافة الطابعة');
  const legacy = E.printPageBox(E.printPagesCss([], {})); assert.deepEqual([legacy.w, legacy.ml, legacy.mr], [210, 10, 10], 'القوالب القديمة بلا @page: 10 مم');
  const rc = ['@page{size:80mm auto;margin:3mm}'];
  assert.equal(E.printPagesCss(rc, { orient: 'landscape', margin: 'narrow' }), '@page{margin:10mm}\n' + rc[0], 'الإيصال الحراري كما هو (لا A4 مفروض)');
  assert.ok(E.printPagesCss([], {}).startsWith('@page{size:A4;margin:10mm}'), 'القوالب القديمة بلا مقاس ⇒ A4');
  assert.ok(E.printPagesCss(['@page{margin:12mm}'], {}).startsWith('@page{size:A4;margin:10mm}'), '@page بلا size ⇒ A4');
});

test('rptShell وrptHtml: @page بهامش 10/10/12 مم، رأس الجدول يتكرر، ولا تذييل علامة إضافي يصنع صفحة فارغة', () => {
  const org = { company: { name: 'منشأة تجريبية' } };
  const a = E.rptShell(org, 'Trial balance', '', '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>', { lang: 'en' });
  assert.match(a, /@page\{size:A4 portrait;margin:10mm 10mm 12mm;@bottom-center/);
  assert.match(a, /thead\{display:table-header-group\}/);
  assert.match(a, /class="ft" data-mzb/, 'التذييل يحمل data-mzb فلا يُلحق سطر علامة بعد المحتوى');
  const h = E.rptHtml(org, { title: 'x', columns: [{ key: 'a', label: 'a' }], rows: [{ a: 1 }], orientation: 'landscape' });
  assert.match(h, /@page\{size:A4 landscape;margin:10mm 10mm 12mm;/);
  assert.match(h, /tr\{page-break-inside:avoid;break-inside:avoid\}/);
  const blocks = E.cssTakeAt(h, 'page').blocks; assert.equal(blocks.length, 1);
  assert.equal((blocks[0].match(/{/g) || []).length, (blocks[0].match(/}/g) || []).length);
});

test('printFitDecide: يتسع ⇒ بلا تصغير، أقل من 80% ⇒ أفقي تلقائي، الحد الأدنى 75% ثم التفاف', () => {
  const D = E.printFitDecide;
  assert.equal(E.PRINT_FIT_MIN, 0.75); assert.equal(E.PRINT_LAND_AT, 0.8);
  assert.deepEqual(D({ sw: 700, cw: 718, cwLand: 1047 }), { zoom: 1, wrap: false, autoLand: false });
  assert.deepEqual(D({ sw: 800, cw: 718, cwLand: 1047 }), { zoom: 0.89, wrap: false, autoLand: false }, '≥80% يبقى عموديًا مصغّرًا');
  assert.deepEqual(D({ sw: 1000, cw: 718, cwLand: 1047 }), { zoom: 1, wrap: false, autoLand: true }, 'يتسع أفقيًا بلا تصغير');
  assert.deepEqual(D({ sw: 1300, cw: 718, cwLand: 1047 }), { zoom: 0.8, wrap: false, autoLand: true });
  assert.deepEqual(D({ sw: 2000, cw: 718, cwLand: 1047 }), { zoom: 0.75, wrap: true, autoLand: true }, 'لا تصغير تحت 75% — التفاف بدلًا منه');
  assert.deepEqual(D({ sw: 1300, cw: 718, cwLand: 1047 }, { orient: 'portrait' }), { zoom: 0.75, wrap: true, autoLand: false }, 'اختيار المستخدم «عمودي» يُحترم');
  assert.deepEqual(D({ sw: 1300, cw: 1047, cwLand: 1047 }, { portrait: false }), { zoom: 0.8, wrap: false, autoLand: false });
  assert.equal(E.printFitHint({ zoom: 0.8, wrap: false, autoLand: true }), 'سيُطبع أفقيًا لتتسع الأعمدة · تصغير 80%');
  assert.equal(E.printFitHint({ zoom: 1, wrap: false, autoLand: false }), '');
});

test('rptHtml الإنجليزي: المصدر الافتراضي Muktasab، واسم المنشأة الثاني داخل bdi', () => {
  const org = { company: { name: 'منشأة تجريبية' }, branding: { nameEn: 'Demo Co.' } };
  const h = E.rptHtml(org, { lang: 'en', title: 'x', columns: [{ key: 'a', label: 'a' }], rows: [{ a: 1 }] });
  assert.match(h, /Source: Muktasab/); assert.doesNotMatch(h, /Source: مُكتسَب/);
  const ar = E.rptHtml(org, { title: 'x', columns: [{ key: 'a', label: 'a' }], rows: [{ a: 1 }] });
  assert.match(ar, /<div class="co2"><bdi dir="auto">Demo Co\.<\/bdi><\/div>/);
});

test('تقرير الإغلاق A4: ترويسة تتكرر (thead)، المطابقة والتوقيعات كتلة واحدة، «—» بدل undefined، والعنوان العربي بلا تباعد أحرف', () => {
  const h = E.buildClosingA4({ id: 'c1', status: 'approved', totalRevenue: 100, totalExpenses: 0, variance: 0, expenses: [], deliverySales: [] }, { company: { name: 'منشأة تجريبية' } });
  assert.doesNotMatch(h, /undefined/, 'لا undefined في المطبوع');
  assert.match(h, /<table class="pgw"><thead><tr><td>\s*<div class="head">/);
  const k = h.indexOf('<div class="keep">'), m = h.indexOf('مطابقة الصندوق والعهدة'), sg = h.indexOf('<div class="sigs">');
  assert.ok(k > 0 && k < m && m < sg, 'المطابقة ثم التوقيعات داخل كتلة keep');
  assert.match(E.A4_CSS, /\.keep \{ break-inside: avoid; page-break-inside: avoid \} \.keep \.sigs \{ break-before: avoid/);
  assert.match(E.A4_CSS, /\.sigs \{[^}]*repeat\(3,minmax\(0,1fr\)\)[^}]*box-sizing: border-box/);
  assert.match(E.A4_CSS, /\.banner-id \{[^}]*letter-spacing: 0/); assert.doesNotMatch(E.A4_CSS, /IBM Plex Mono/);
  assert.match(E.A4_CSS, /@bottom-center \{ content: "صفحة " counter\(page\)/); assert.match(E.A4_CSS, /tfoot \{ display: table-row-group \}/);
});
