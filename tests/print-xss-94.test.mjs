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
import { scanSource, scanRepo } from './html-guard.mjs';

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
  // v56.205: سند القيد وعرض السعر
  clean(E.jvHtml(ORG, { accounts: [{ code: '5201', name: EVIL }] }, { no: EVIL, date: EVIL, title: EVIL, src: EVIL, ref: EVIL, lines: [{ code: EVIL, debit: 5, credit: 0, branchId: 'x' }, { code: '5201', debit: 0, credit: 5 }] }, { by: EVIL, approvedBy: EVIL, note: EVIL }), 'jvHtml');
  // v56.300: إذن التسليم
  clean(E.dnHtml({ ...ORG, items: [{ id: 'i1', name: EVIL, unit: EVIL }] }, { no: EVIL, quoteNo: EVIL, buyer: { name: EVIL, vat: EVIL, phone: EVIL }, lines: [{ i: 0, desc: EVIL, qty: EVIL }] }, { no: EVIL, kind: 'return', fromNo: EVIL, date: EVIL, whId: EVIL, note: EVIL, by: EVIL, receiver: EVIL, lines: [{ soLine: 0, itemId: 'i1', qty: EVIL }] }), 'dnHtml');
  clean(E.sqHtml(ORG, { no: EVIL, date: EVIL, validUntil: EVIL, buyer: { name: EVIL, vat: EVIL, phone: EVIL }, event: EVIL, terms: EVIL, lines: [{ desc: EVIL, qty: EVIL, price: 1, net: 1, vatRate: EVIL, vat: 0 }], net: 1, vat: 0, total: 1 }), 'sqHtml');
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

/* ===== الحارس الثابت (AST): كل ${…} داخل قالب HTML مهرَّب أو رقمي أو ثابت أو HTML مفحوص ===== */
test('حارس AST — اختبار ذاتي: يكشف الأنماط المعيبة ولا يُنذر على الآمن', () => {
  const bad = (code) => scanSource(code, 't.jsx').hits.length;
  // الأنماط الأصلية (دفتر اليومية وكشف المورد) والقيم «الرقمية» الخام
  assert.ok(bad("const f = (list) => list.map(e => `<tr><td>${e.no}</td><td>${e.title}</td>`).join('');") >= 2, 'e.title/e.no خام');
  assert.equal(bad("const f = (l) => `<td class=\"n\">${l.qty}</td>`;"), 1, 'qty خام');
  assert.equal(bad("const f = (ly) => `<div>${ly.earned || 0}</div>`;"), 1, 'ولاء خام');
  assert.equal(bad("const f = (c) => '<tr><td>' + c.note + '</td></tr>';"), 1, 'تجميع نصوص');
  assert.equal(bad("const f = (a) => `<div>${a.map(x => x.t).join(' · ')}</div>`;"), 1, 'map بلا تهريب');
  assert.equal(bad("const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`; const g = (p) => row('الاسم', p.name);"), 1, 'وسيط خام لدالة HTML مساعدة');
  assert.equal(bad("function sig(s) { return '<svg viewBox=\"0 0 ' + s.w + '\"><path d=\"' + s.d + '\"/></svg>'; }"), 2, 'أبعاد/مسار SVG خام');
  assert.equal(bad("const p = (w, x) => w.document.write(x.html);"), 1, 'مصرف document.write');
  assert.equal(bad("const p = (ifr, x) => { ifr.srcdoc = x.html; };"), 1, 'مصرف srcdoc');
  assert.equal(bad("import { printA4 } from './App.jsx'; const p = (org, x) => printA4(org, 't', '', x.body);"), 1, 'جسم printA4 من بيانات');
  assert.equal(bad("const nm = (x) => x; const f = (a) => `<td>${nm(a.b)}</td>`;"), 1, 'تمرير عبر دالة وسيطة');
  // الآمن
  assert.equal(bad("import { _xe, money } from './App.jsx'; const f = (e, r) => `<tr><td>${_xe(e.title)}</td><td class=\"n\">${money(r.v)}</td><td>${(r.n || 0).toFixed(2)}</td><td>${r.a * 2}</td></tr>`;"), 0, 'مهرَّب/رقمي');
  assert.equal(bad("import { _xe } from './App.jsx'; const row = (k, v) => `<tr><td>${_xe(k)}</td><td>${_xe(v)}</td></tr>`; const g = (p) => row('الاسم', p.name);"), 0, 'مساعد يهرّب معاملاته');
  assert.equal(bad("import { _xe } from './App.jsx'; const L = { a: 'أ', b: 'ب' }; const f = (list) => `<table>${list.map((x, i) => `<tr><td>${i + 1}</td><td>${L[x.k]}</td><td>${_xe(x.n)}</td></tr>`).join('')}</table>`;"), 0, 'فهرس وخريطة ثابتة');
  assert.equal(bad("const C = (p) => <td className=\"x\">{p.name}</td>;"), 0, 'JSX يهرّب بنفسه');
  const pr = scanSource("const f = (x) => `<div>${/* html-safe: سبب موثّق للاستثناء */ x.html}</div>`;", 't.jsx');
  assert.equal(pr.hits.length, 0); assert.equal(pr.pragmas.length, 1, 'الاستثناء يُعدّ ويُعرض');
  assert.equal(scanSource("const f = (x) => `<div>${/* html-safe: */ x.html}</div>`;", 't.jsx').hits.length, 1, 'استثناء بلا سبب لا يُقبل');
});

test('حارس AST على المنصة: صفر تعبير غير مثبت الأمان في قوالب HTML، والاستثناءات محدودة وموثقة', () => {
  const r = scanRepo(root);
  // v56.277: بانيات HTML خارج mods/ المسموح ندائها كمنسّق آمن تُفحص هنا بالحارس نفسه
  for (const f of ['closing-report-core.js']) { const x = scanSource(fs.readFileSync(path.join(root, f), 'utf8'), f); r.hits.push(...x.hits); r.pragmas.push(...x.pragmas); }
  assert.deepEqual(r.hits, [], 'تعبيرات بلا تهريب في قوالب HTML:\n' + r.hits.join('\n'));
  assert.ok(r.pragmas.length <= 12, 'استثناءات html-safe جديدة تحتاج مراجعة:\n' + r.pragmas.join('\n'));
  r.pragmas.forEach(x => assert.match(x, /⟵ html-safe: .{8,}/));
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
  assert.match(pb, /docCssSafe\(P\.rest\)/, 'CSS المستند يُنقّى قبل حقنه'); assert.match(pb, /filter\(docFaceSafe\)/); assert.match(pb, /filter\(docPageSafe\)/);
  assert.doesNotMatch(pb, /st\.textContent = imports/, 'لا @import من المستند في رأس صفحة المنصة');
  assert.match(app.slice(app.indexOf('function docDefang('), app.indexOf('function docCssSafe(')), /_EP\.getAttributeNames\.call\(el\)[\s\S]*_EP\.removeAttribute\.call\(el, name\)/, 'دوال Element.prototype (ضد DOM clobbering)');
});

test('docCssSafe/docFaceSafe/docPageSafe: لا :host ولا ::slotted ولا حركات ولا @import ولا محارف هروب', () => {
  const c = E.docCssSafe(':host{display:block!important;position:fixed} :ho\\st{display:block} ::slotted(*){color:red} #a#a{animation:x 1s!important;transition:all 1s} @keyframes x{from{opacity:0}to{opacity:1}} @import url(http://x/a.css); /*:host*/ .t td{color:#000;padding:4px}');
  assert.doesNotMatch(c, /:host|slotted|animation|transition|@keyframes|@import|\\/i, c);
  assert.match(c, /\.t td\{color:#000;padding:4px\}/, 'القواعد العادية تبقى كما هي');
  assert.equal(E.docFaceSafe("@font-face{font-family:'X';src:url('fonts/a.woff2') format('woff2')}"), true, 'خط محلي نسبي');
  assert.equal(E.docFaceSafe("@font-face{font-family:'X';src:url(https://evil.test/a.woff2)}"), false, 'خط خارجي');
  assert.equal(E.docFaceSafe("@font-face{font-family:'X';src:url(data:font/woff2;base64,AAAA)}"), true);
  assert.equal(E.docPageSafe('@page{size:A4 portrait;margin:10mm;@bottom-center{content:"صفحة " counter(page);font-size:9px}}'), true);
  assert.equal(E.docPageSafe('@page{margin:0; body>*{display:block}}'), false, 'قاعدة متداخلة');
  assert.equal(E.docPageSafe('@page{margin:0} #mz-print{display:block}'), false);
});

test('التوقيع (sigSvg/signDocHtml): قيم sig.s وsig.w/h غير الرقمية تُسقط — لا وسم ولا سمة', () => {
  const evil = '"/></svg><img src=x onerror=alert(1)><svg>';
  const sig = { w: '300"><img src=x onerror=alert(2)>', h: { toString: () => '<script>' }, s: [[evil, 1, 2, 3, 4, 5], [10, 20, '30', 40, NaN, 7]] };
  const svg = E.sigSvg(sig, { width: '150"><script>' });
  assert.doesNotMatch(svg, /<img|<script|onerror/i, svg);
  assert.match(svg, /viewBox="0 0 \d+(\.\d+)? \d+(\.\d+)?" width="\d+" height="\d+"/, 'أبعاد رقمية فقط (الافتراضية عند غير الرقمي)');
  assert.match(svg, /d="M2 3 L4 5 M10 20 L30 40"/, 'النقاط الرقمية فقط — زوج غير رقمي يُسقط');
  const h = E.signDocHtml({ docType: 'payslip', employeeName: 'موظف', month: '2026-11', status: 'signed', signedAt: '2026-11-01T10:00:00Z', amount: 1, sig }, false);
  assert.doesNotMatch(h, /<img|<script|onerror=alert/i);
  assert.equal(E.sigSvg({ s: 'x' }), '', 'بنية غير صالحة ⇒ لا توقيع');
});

test('قيم «رقمية» نصية: الكمية والولاء في الإيصال والإشعار، وتقرير الوردية، وQR', () => {
  const o = { no: 'R-1', at: '2026-11-01T10:00:00Z', total: 115, vat: 15, net: 100, lines: [{ name: 'وجبة', qty: IMG, price: 10 }], payments: [{ m: 'cash', amount: 115 }],
    loyalty: { name: 'عميل', earned: IMG, redeemed: SCR, redeemAmt: 1, balAfter: IMG } };
  clean(E.posReceiptHtml(ORG, o, { name: 'فرع' }), 'posReceiptHtml qty/loyalty');
  const r = { no: 'CN-1', at: '2026-11-01T10:00:00Z', refNo: 'R-1', reason: 'other', total: -10, vat: -1.3, net: -8.7, retLines: [{ name: 'وجبة', qty: IMG, amount: 10 }], payments: [{ m: 'cash' }], loyalty: { ded: IMG } };
  clean(E.posReturnHtml(ORG, r, { name: 'فرع' }), 'posReturnHtml qty/loyalty');
  const sh = { devName: 'جهاز', dev: 'd1', openedAt: '2026-11-01T08:00:00Z', closedAt: '2026-11-01T20:00:00Z', openingCash: 100, counted: 100, diff: 0 };
  const z = E.posShiftHtml({ ...ORG, deliveryApps: [{ id: 'a1', n: 'تطبيق ' + IMG }] }, sh, [{ no: 'A1', status: 'paid', total: 10, vat: 1.3, payments: [{ m: 'app', app: 'a1', appName: IMG, amount: 10 }], lines: [] }], { name: 'فرع' }, 'Z');
  assert.doesNotMatch(z, /<img|<script/i); assert.match(z, /<b>الفرق<\/b>/, 'سطر الفرق عريض كما كان');
  const q = E.qrSvg('x', { px: '1"><img src=x onerror=alert(1)>', dark: 'red"><script>', light: '#fff' });
  assert.doesNotMatch(q, /<img|<script/i); assert.match(q, /width="220"/, 'الأبعاد غير الرقمية ⇒ الافتراضي'); assert.match(q, /fill="#111"/);
});


/* ===== CSV / Excel: حقن الصيغ ===== */
test('csvCell الموحّدة: تحييد ثم اقتباس عند , ; " وسطر جديد — «x,=HYPERLINK» لا تنشق', () => {
  assert.equal(E.csvCell('x,=HYPERLINK("http://x","a")'), '"x,=HYPERLINK(""http://x"",""a"")"', 'نص بفاصلة: خلية واحدة مقتبسة');
  assert.equal(E.csvCell('=a,b'), '"\'=a,b"'); assert.equal(E.csvCell('a;b'), '"a;b"'); assert.equal(E.csvCell('a\rb'), '"a\rb"'); assert.equal(E.csvCell('a\nb'), '"a\nb"');
  assert.equal(E.csvCell(-5), '-5'); assert.equal(E.csvCell('عادي'), 'عادي'); assert.equal(E.csvCell(null), ''); assert.equal(E.csvCell(undefined), '');
  // كل مصدّرات CSV تستعمل csvCell (لا join خام)
  for (const f of ['mods/acct/Reports.jsx', 'mods/acct/FinancialReports.jsx', 'mods/acct/IncomeStatement.jsx', 'mods/acct/ReportBuilder.jsx', 'mods/acct/Accounting.jsx']) {
    const t = fs.readFileSync(path.join(root, f), 'utf8'); assert.match(t, /map\(csvCell\)/, f); assert.doesNotMatch(t, /const csvCell =/, f + ': لا نسخة محلية'); assert.doesNotMatch(t, /\.map\(r => r\.join\(','\)\)/, f); }
});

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
  assert.ok(html.includes('<td class="t">\'=HYPERLINK(&quot;http://x&quot;,&quot;a&quot;)</td>'), 'الصيغة نص بفاصلة عليا');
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

test('v56.277 تقرير الإغلاقات (PDF): نص خبيث في الفرع والبحث والحالة يظهر نصًا ولا يصير وسمًا', async () => {
  const { clsPdfBody } = await import('../closing-report-core.js');
  const html = clsPdfBody([{ id: 'x', date: '2026-11-01', branchId: IMG, branchName: IMG, status: IMG, totalRevenue: 1 }, { id: 'y', date: '2026-11-02', branchId: 'b2', branchName: 'ب', status: 'approved', totalRevenue: 2 }],
    null, { q: IMG, st: IMG, bid: IMG, branchName: IMG, period: { mode: 'range', from: IMG, to: '2026-11-30' }, dateFmt: (d) => d });
  assert.ok(!html.includes('<img'), 'لا وسم img'); assert.ok(html.includes('&lt;img src=x'));
});

