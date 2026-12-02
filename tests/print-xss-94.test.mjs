/**
 * v56.94 — إصلاح أمني: XSS مخزَّن في نوافذ الطباعة والمستندات + حقن الصيغ في CSV/Excel.
 *   ١) كل قالب طباعة يهرّب نص المستخدم (_xe) — نص خبيث يظهر نصًا ولا يصير وسمًا.
 *   ٢) حارس ثابت: لا قالب HTML يُدرج حقلًا نصيًا معروفًا (title/desc/name/note…) بلا تهريب.
 *   ٣) عارض المستندات معزول (sandbox بلا allow-scripts)، والطباعة داخل الصفحة تنزع المحتوى النشط (docDefang).
 *   ٤) CSV/Excel: الخلية النصية التي تبدأ بـ = + - @ Tab CR تُسبق بفاصلة عليا، والأرقام تبقى أرقامًا.
 * كل البيانات وهمية.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IMG = '<img src=x onerror=alert(1)>';
const SCR = '"><script>window.__pwned=1</script>';
const EVIL = IMG + SCR;
const ORG = { company: { name: 'منشأة تجريبية ' + IMG, taxNumber: '300000000000003', commercialReg: SCR, address: IMG, activity: IMG }, branches: [{ id: 'b1', name: 'فرع ' + IMG }] };
/** أسماء سمات كل الوسوم (محلل بسيط يحترم قيم السمات المقتبسة) — لكشف سمات الأحداث on* الحقيقية لا النص داخل قيمة */
const attrNames = (html) => { const out = []; const TAGRE = /<([a-zA-Z][\w-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
  for (const m of html.matchAll(TAGRE)) for (const a of m[2].matchAll(/\s+([^\s"'>\/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g)) out.push(a[1].toLowerCase()); return out; };
const noHandlers = (html, label) => assert.deepEqual(attrNames(html).filter(n => n.startsWith('on')), [], label + ': لا سمة حدث on* في أي وسم');
/** لا وسم من بيانات المستخدم: لا <img ولا <script ولا سمة onerror= خارج النص المهرَّب */
const clean = (html, label) => {
  assert.equal(typeof html, 'string', label + ': HTML نصي');
  assert.doesNotMatch(html, /<img\b/i, label + ': لا <img من بيانات المستخدم');
  assert.doesNotMatch(html, /<script\b/i, label + ': لا <script');
  noHandlers(html, label);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/, label + ': النص الخبيث يظهر نصًا مهرَّبًا (المظهر نفسه للنص العادي)');
};

// نافذة طباعة وهمية في Node: openDocWin يكتب عبر window.open حين لا يوجد document
let written = '';
globalThis.window = { open: () => ({ closed: false, document: { open() { written = ''; }, write(x) { written += String(x); }, close() { } }, focus() { }, print() { }, close() { } }) };
const captured = (fn) => { written = ''; fn(); return written; };
after(() => { delete globalThis.window; });

test('محلل السمات في الاختبار يكشف السمة الحقيقية ويتجاهل النص داخل القيمة', () => {
  assert.deepEqual(attrNames('<img src=x onerror=alert(1)>'), ['src', 'onerror']);
  assert.deepEqual(attrNames('<img src="x&quot; onerror=&quot;a"><b title=\'onload=1\'>'), ['src', 'title']);
});

test('_xe: يهرّب & < > " ويحذف محارف الاتجاه والمحارف الخفية — النص العادي بلا تغيير', () => {
  assert.equal(E._xe('مرحبا 123 — عادي'), 'مرحبا 123 — عادي');
  assert.equal(E._xe(IMG), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(E._xe('a"b&c'), 'a&quot;b&amp;c');
  assert.equal(E._xe('مورد‮أ⁦ب⁩​﻿⁠'), 'موردأب', 'U+202A–202E و U+2066–2069 والمحارف الصفرية تُحذف');
  assert.equal(E._xe('‏نص‎'), '‏نص‎', 'علامتا الاتجاه RLM/LRM (U+200F/U+200E) تبقيان — تُستعمل في العربية');
  assert.equal(E.escH(IMG), E._xe(IMG), 'escH = المهرِّب الموحد');
  assert.equal(E.escH(null), '');
});

test('القالب الموحد rptShell/printA4: العنوان والسطر الفرعي والتذييل مهرَّبة', () => {
  const h = E.rptShell(ORG, 'كشف — ' + EVIL, 'فرع ' + EVIL, '<table><tr><td>جسم جاهز</td></tr></table>');
  clean(h, 'rptShell');
  assert.match(h, /<td>جسم جاهز<\/td>/, 'جسم HTML الجاهز يبقى كما هو');
  const p = captured(() => E.printA4(ORG, 'عنوان ' + EVIL, EVIL, '<p>x</p>'));
  clean(p, 'printA4');
});

test('دفتر اليومية وكشف حساب المورد (النتيجة الأصلية): نص القيد/البيان مهرَّب في Accounting.jsx', () => {
  const src = fs.readFileSync(path.join(root, 'mods/acct/Accounting.jsx'), 'utf8');
  const jr = src.slice(src.indexOf('const printJR = () =>'), src.indexOf('const printVAT = () =>'));
  assert.match(jr, /\$\{_xe\(e\.title \?\? ''\)\}/, 'printJR: e.title مهرَّب');
  assert.doesNotMatch(jr, /\$\{e\.title\}/);
  const st = src.slice(src.indexOf('const printSupStatement = (p) =>'), src.indexOf('const printArAging = () =>'));
  assert.match(st, /\$\{_xe\(t\.desc \?\? ''\)\}/, 'printSupStatement: t.desc مهرَّب');
  assert.doesNotMatch(st, /\$\{t\.desc\}/);
});

test('السندات: سند القبض/الصرف/التحويل والسند المخزني', () => {
  for (const kind of ['rv', 'pv', 'ov', 'tv']) {
    const v = { kind, no: 'PV-' + IMG, date: '2026-11-01', by: EVIL, amount: 150, fund: '1101', toFund: '1201', ref: EVIL, note: 'بيان ' + EVIL, party: { t: 'sup', name: EVIL }, supName: EVIL, custName: EVIL, alloc: [{ no: EVIL, amount: 150 }] };
    clean(E.cashVoucherHtml(ORG, v), 'cashVoucherHtml ' + kind);
  }
  const sv = { type: 'trf', no: 'TRF-1', date: '2026-11-01' + IMG, wh: 'main', toWh: 'x', st: 'received', recvDate: EVIL, by: EVIL, note: EVIL,
    lines: [{ name: 'صنف ' + EVIL, unit: EVIL, qty: 2, qtyRecv: 2, reason: EVIL }] };
  clean(E.voucherHtml(ORG, sv), 'voucherHtml trf');
});

test('الفواتير والإيصالات: الفاتورة الضريبية، إيصال نقطة البيع، الإشعار الدائن، تقرير الوردية', () => {
  const inv = { type: 'standard', kind: 'invoice', no: 'INV-' + IMG, date: '2026-11-01' + SCR, time: IMG, terms: 'credit', dueDate: EVIL, total: 115, vat: 15, net: 100, icv: EVIL, hash: EVIL,
    buyer: { name: EVIL, vat: EVIL, crNo: EVIL, address: EVIL }, lines: [{ desc: 'وصف ' + EVIL, qty: 1, price: 100, net: 100, vatRate: 15, vat: 15 }] };
  clean(E.salesInvoiceHtml(ORG, inv), 'salesInvoiceHtml');
  clean(E.salesInvoiceHtml(ORG, { ...inv, kind: 'credit', reason: EVIL }, { no: EVIL, date: EVIL }), 'salesInvoiceHtml (إشعار)');
  const o = { no: 'R-' + IMG, at: '2026-11-01T10:00:00Z', total: 115, vat: 15, net: 100, discReason: EVIL, manualDisc: 1, orderDisc: 1, orderPromo: { name: EVIL },
    lines: [{ name: 'وجبة ' + EVIL, note: EVIL, qty: 1, price: 116, disc: 1, promoName: EVIL }], payments: [{ m: 'cash', amount: 115, pmName: EVIL }], loyalty: { name: EVIL, earned: 1 } };
  clean(E.posReceiptHtml({ ...ORG, posCfg: { footer: EVIL } }, o, { name: EVIL }), 'posReceiptHtml');
  const r = { no: 'CN-' + IMG, at: '2026-11-01T10:00:00Z', refNo: EVIL, reason: 'other', note: EVIL, by: EVIL, total: -10, vat: -1.3, net: -8.7,
    retLines: [{ name: EVIL, qty: 1, amount: 10 }], payments: [{ m: 'credit', custName: EVIL }] };
  clean(E.posReturnHtml(ORG, r, { name: EVIL }), 'posReturnHtml');
  const sh = { devName: EVIL, dev: EVIL, openedAt: '2026-11-01T08:00:00Z', closedAt: '2026-11-01T20:00:00Z', closedBy: EVIL, closeNote: EVIL, openingCash: 100, counted: 100, diff: 0 };
  clean(E.posShiftHtml(ORG, sh, [{ no: 'A1', status: 'paid', total: 10, vat: 1.3, payments: [{ m: 'cash', amount: 10 }], lines: [] }], { name: EVIL }, 'Z'), 'posShiftHtml');
});

test('الإغلاق اليومي: التقرير الرسمي A4، والإيصال الحراري، ونافذة الطباعة', () => {
  const c = { id: 'c1' + IMG, branchId: 'b1', branchName: EVIL, date: '2026-11-18', managerName: EVIL, transferReferenceNo: EVIL, status: 'approved', varianceReason: EVIL, variance: -5,
    totalRevenue: 1000, cashSales: 600, cardSales: 400, totalExpenses: 50, managerSignature: 'x" onerror="alert(1)',
    deliverySales: [{ appName: EVIL, amount: 100, orderCount: 2, commissionPercentage: 10 }],
    expenses: [{ categoryName: EVIL, beneficiaryName: EVIL, paymentMethod: EVIL, receiptNumber: EVIL, amount: 50, receiptImage: 'data:image/png;base64,AAAA" onerror="alert(1)' }],
    supplierPayments: [{ supplierName: EVIL, reference: EVIL, cash: 20 }] };
  const a4 = E.buildClosingA4(c, ORG);
  assert.doesNotMatch(a4, /<script\b/i); noHandlers(a4, 'buildClosingA4 (التوقيع والمرفقات مهرَّبة داخل src)');
  assert.match(a4, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal((a4.match(/<img\b/gi) || []).length, (a4.match(/<img class="sig-img" src="x&quot; onerror=&quot;alert\(1\)">|<img src="data:image\/png;base64,AAAA&quot; onerror=&quot;alert\(1\)">/g) || []).length,
    'كل <img> في التقرير هو التوقيع أو المرفق (src مهرَّب) — لا <img من نص المستخدم');
  const w = captured(() => E.printClosingA4(c, ORG)); assert.doesNotMatch(w, /<script\b/i); assert.doesNotMatch(w, /<title>[^<]*<img/i);
  const t = captured(() => E.printReceipt(c, ORG, '80')); assert.doesNotMatch(t, /<script\b/i); noHandlers(t, 'printReceipt'); assert.match(t, /السبب: &lt;img/);
});

test('كشف حساب الطرف وقائمة الدخل', () => {
  const p = { name: EVIL, type: 'supplier', code: EVIL, cat: EVIL, phone: EVIL, tax: EVIL, txns: [{ date: EVIL, desc: 'فاتورة ' + EVIL, ref: EVIL, debit: 0, credit: 100 }] };
  clean(captured(() => E.printPartnerStatement(p, ORG)), 'printPartnerStatement');
  const data = { n: 1, R: { cash: 1, card: 1, bank: 0, del: 0 }, grossRevenue: 2, commissions: 0, netRevenue: 2, byCat: [{ n: 'مصروف ' + EVIL, v: 1 }], fixedTotal: 0, payrollRemaining: 0, vatOut: 0, vatIn: 0, vatDue: 0, totalCost: 1, operatingProfit: 1, netAfterVat: 1, cashVariance: 0 };
  clean(captured(() => E.printIncomeA4(ORG, data, { periodLabel: EVIL, periodType: EVIL, scopeLabel: EVIL })), 'printIncomeA4');
});

test('الموارد البشرية: الإقرار الموقّع والوصف الوظيفي', () => {
  for (const docType of ['payslip', 'reward', 'corrective', 'penalty', 'leave']) {
    const h = E.signDocHtml({ docType, employeeName: EVIL, month: '2026-11' + IMG, amount: 10, reason: EVIL, title: EVIL, witnessName: EVIL, branchName: EVIL, issuedByName: EVIL, status: 'pending', lines: { from: EVIL, to: EVIL, days: 2 } }, false);
    assert.doesNotMatch(h, /<img\b|<script\b/i, 'signDocHtml ' + docType);
  }
  clean(E.positionJdHtml({ title: EVIL, code: EVIL, summary: EVIL, duties: EVIL + '\nسطر ثانٍ' }, { positions: [], departments: [] }), 'positionJdHtml');
});

test('التقرير الموحد rptHtml: الأعمدة والصفوف والملاحظات والتصفية مهرَّبة', () => {
  const spec = { id: 'x', title: EVIL, sub: EVIL, columns: [{ key: 'a', label: EVIL }, { key: 'b', label: 'مبلغ', type: 'money', total: 'sum' }], rows: [{ a: EVIL, b: 5 }], notes: [EVIL], filters: [[EVIL, EVIL]], meta: { user: EVIL } };
  clean(E.rptHtml(ORG, spec), 'rptHtml');
});

test('القيم غير القياسية للتاريخ (arDate/arDT/dtLocal) لا تحمل محارف HTML — التاريخ العادي بلا تغيير', () => {
  assert.equal(E.arDate(IMG).includes('<'), false); assert.equal(E.arDT(IMG).includes('<'), false); assert.equal(E.dtLocal(IMG).includes('<'), false);
  assert.equal(E.dtLocal('2026-11-18T10:30'), '2026-11-18 10:30');
  assert.match(E.arDate('2026-11-18'), /2026/);
});

/* ===== الحارس الثابت: لا قالب HTML يُدرج حقلًا نصيًا معروفًا بلا تهريب ===== */
const FIELDS = 'title|desc|description|name|note|notes|memo|reason|address|supplierName|supName|custName|customerName|branchName|employeeName|beneficiaryName|categoryName|managerName|varianceReason|label|by|ref|reference|invoiceNo|comment|jobTitle|iban|holder|unitName|equipName|issue|fix|action|appName|transferReferenceNo|closeNote|closedBy|discReason|buyer|seller|phone|email|code|unit|no|poNo|empNo|issuedByName|witnessName|decidedBy';
const TAG = /<\/?(td|th|tr|div|span|b|h[1-6]|p|li|title|table|small|i|strong)\b/;
const JSX = /className=|onClick=|key=\{|aria-label=\{|title=\{|style=\{\{|>\{/;   // أسطر JSX: React يهرّب النص بنفسه
const RAW_TPL = new RegExp('\\$\\{\\s*([A-Za-z_$][\\w$]*(?:\\??\\.[A-Za-z_$][\\w$]*)*\\.(?:' + FIELDS + '))\\s*(?:\\|\\|\\s*\'[^\'`]*\'\\s*)?\\}', 'g');
const RAW_CAT = new RegExp('\\+\\s*([A-Za-z_$][\\w$]*(?:\\??\\.[A-Za-z_$][\\w$]*)*\\.(?:' + FIELDS + '))\\s*(?=\\+\\s*\'|\\+\\s*"|\\))', 'g');
const insideEsc = (ln, idx) => { const pre = ln.slice(0, idx); let best = -1; for (const m of pre.matchAll(/\b(?:_xe|escH|esc|e)\(/g)) best = m.index + m[0].length;
  if (best < 0) return false; let d = 1; for (const ch of pre.slice(best)) { if (ch === '(') d++; else if (ch === ')') d--; if (d === 0) return false; } return d > 0; };
const rawHits = (text, file = 'x') => { const out = []; text.split('\n').forEach((ln, i) => { if (!TAG.test(ln) || JSX.test(ln)) return;
  for (const m of ln.matchAll(RAW_TPL)) out.push(file + ':' + (i + 1) + ' ${' + m[1] + '}');
  for (const m of ln.matchAll(RAW_CAT)) if (!insideEsc(ln, m.index)) out.push(file + ':' + (i + 1) + ' + ' + m[1]); }); return out; };

test('الحارس يكشف الأنماط المعيبة الأصلية ولا يُنذر على المهرَّب أو JSX', () => {
  assert.equal(rawHits("const rows = list.map(e => `<tr><td>${e.no}</td><td>${e.title}</td>`)").length, 2, 'نمط دفتر اليومية الأصلي');
  assert.equal(rawHits("map(t => `<tr><td>${t.date}</td><td>${t.desc}</td>`)").length, 1, 'نمط كشف المورد الأصلي (البيان)');
  assert.equal(rawHits("'<tr><td>' + c.note + '</td></tr>'").length, 1, 'تجميع نصوص');
  assert.equal(rawHits("`<tr><td>${p.name || '—'}</td>`").length, 1, 'مع قيمة بديلة');
  assert.equal(rawHits("`<tr><td>${_xe(e.title)}</td><td>${escH(p.name || '—')}</td>`").length, 0, 'المهرَّب لا يُنذر');
  assert.equal(rawHits("'<div>' + _xe(c.date + ' · ' + c.title + ')') + '</div>'").length, 0, 'داخل _xe( … )');
  assert.equal(rawHits("<td className=\"x\">{p.name}</td>").length, 0, 'JSX');
});

test('حارس ثابت: لا قالب طباعة في المنصة يُدرج حقلًا نصيًا بلا _xe', () => {
  const files = ['App.jsx', ...fs.readdirSync(path.join(root, 'mods')).flatMap(d => fs.readdirSync(path.join(root, 'mods', d)).filter(f => f.endsWith('.jsx')).map(f => 'mods/' + d + '/' + f))];
  const hits = files.flatMap(f => rawHits(fs.readFileSync(path.join(root, f), 'utf8'), f));
  assert.deepEqual(hits, [], 'حقول نصية بلا تهريب في قوالب HTML:\n' + hits.join('\n'));
});

test('عارض المستندات معزول: sandbox بلا allow-scripts، والطباعة داخل الصفحة تنزع المحتوى النشط', () => {
  assert.equal(E.DOC_SANDBOX, 'allow-same-origin allow-modals');
  assert.doesNotMatch(E.DOC_SANDBOX, /allow-scripts/, 'لا سكربتات داخل المستند المعروض');
  const app = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8');
  const od = app.slice(app.indexOf('function openDocWin('), app.indexOf('function docTables('));
  assert.match(od, /ifr\.setAttribute\('sandbox', DOC_SANDBOX\)[\s\S]*ifr\.srcdoc = buf/, 'السمة تُضبط قبل وضع المستند في srcdoc');
  const pb = app.slice(app.indexOf('function printBuild('), app.indexOf('function preparePrint('));
  assert.match(pb, /docDefang\(new DOMParser\(\)\.parseFromString/, 'printBuild ينقّي المستند قبل نقله لصفحة المنصة');
  assert.doesNotMatch(pb, /innerHTML\s*=\s*doc\.body/, 'لا إعادة تحليل HTML (تحوّر mXSS)');
  assert.match(pb, /document\.importNode\(n, true\)/);
});

/* ===== CSV / Excel: حقن الصيغ ===== */
test('csvSafe: النص الذي يبدأ بـ = + - @ Tab CR يُسبق بفاصلة عليا، والأرقام والنص الرقمي بلا تغيير', () => {
  assert.equal(E.csvSafe('=HYPERLINK("http://x","a")'), '\'=HYPERLINK("http://x","a")');
  for (const s of ['+cmd', '-2+3', '@SUM(A1)', '\tx', '\rx', '=1+1']) assert.equal(E.csvSafe(s), "'" + s, s);
  assert.equal(E.csvSafe(-5), -5, 'الرقم السالب يبقى رقمًا');
  assert.equal(E.csvSafe(12.5), 12.5);
  for (const s of ['-5', '-1,234.50', '+966500000000', '-', '+', '-5%', 'عادي', '', 'a=b']) assert.equal(E.csvSafe(s), s, 'بلا تغيير: ' + JSON.stringify(s));
  assert.equal(E.csvSafe(null), null); assert.equal(E.csvSafe(undefined), undefined);
});

test('rptCsv و docCsv: الصيغة تُحيَّد، والرقم السالب يبقى -5', () => {
  const spec = { columns: [{ key: 'n', label: 'البيان' }, { key: 'v', label: 'المبلغ', type: 'money' }], rows: [{ n: '=HYPERLINK("http://x","a")', v: -5 }, { n: '@cmd', v: 3 }] };
  const csv = E.rptCsv(spec);
  assert.ok(csv.includes('"\'=HYPERLINK(""http://x"",""a"")"'), 'rptCsv: \'=HYPERLINK… مقتبسة');
  assert.ok(csv.includes(',-5'), 'rptCsv: -5 رقم كما هو'); assert.ok(csv.includes("'@cmd,3"));
  const d = E.docCsv([{ name: '=cmd', rows: [['=HYPERLINK("http://x","a")', -5], ['-5', '+1']] }]);
  assert.equal(d.split('\r\n')[0], "'=cmd", 'اسم الجدول');
  assert.equal(d.split('\r\n')[1], '"\'=HYPERLINK(""http://x"",""a"")",-5');
  assert.equal(d.split('\r\n')[2], '-5,+1', 'النص الرقمي بلا تغيير');
});

test('exportExcel (HTML-xls): الخلايا النصية تُحيَّد والأرقام تبقى أرقامًا، والنص مهرَّب', async () => {
  let blob = null; const a = { click() { }, set href(v) { }, set download(v) { } };
  const saved = { document: globalThis.document, cou: URL.createObjectURL, rou: URL.revokeObjectURL };
  globalThis.document = { createElement: () => a }; URL.createObjectURL = (b) => { blob = b; return 'blob:x'; }; URL.revokeObjectURL = () => { };
  try { E.exportExcel('t', 'ورقة', ['البيان', 'المبلغ'], [['=HYPERLINK("http://x","a")', -5], [IMG, 3]], { meta: ['=meta'], totals: ['@tot', 1] }); }
  finally { if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document; URL.createObjectURL = saved.cou; URL.revokeObjectURL = saved.rou; }
  const html = await blob.text();
  assert.ok(html.includes('<td class="t">\'=HYPERLINK("http://x","a")</td>'), 'الصيغة نص بفاصلة عليا');
  assert.ok(html.includes('<td class="n">-5</td>'), '-5 رقم');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'النص مهرَّب'); assert.doesNotMatch(html, /<img\b/i);
  assert.ok(html.includes("'@tot") && html.includes("'=meta"));
});

test('xlsx (inlineStr): النص لا يصير صيغة أبدًا — الصيغ فقط من الكود (SUM)', async () => {
  const blob = E.makeXlsx([{ name: 'S', rows: [['=HYPERLINK("http://x","a")', -5]] }]);
  const buf = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert.ok(buf.includes('t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;http://x&quot;,&quot;a&quot;)</t></is>'), 'خلية نصية inlineStr');
  assert.doesNotMatch(buf, /<f>=?HYPERLINK/, 'لا عنصر صيغة <f> من النص');
  assert.ok(buf.includes('<v>-5</v>'), '-5 رقم');
});
