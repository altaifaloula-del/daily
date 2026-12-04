/**
 * اختبارات انحدار — الدفعة الأولى من إصلاحات فحص النواة المحاسبية (A-3، A-5، A-4 الجزء غير الخلافي).
 * كل اختبار يعيد إنتاج الخلل كما وُثّق في الفحص (يفشل قبل الإصلاح وينجح بعده). كل الأرقام والأسماء وهمية.
 *   A-3: حارس الإقفال يرى تغيير نوع الحساب وموضعه في قائمة الدخل لحساب له حركة في شهر مقفل.
 *   A-5: قائمة الدخل من الدفاتر (التقارير المالية) تعرض الحساب العكسي بإشارته — Σ البنود = الإجمالي، شاشةً وتصديرًا.
 *   A-4: الطباعة وExcel وCSV في «التقارير المالية» تتبع المصدر المعروض (الدفاتر أو الإغلاقات).
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let E;
before(async () => { E = await buildEngine(); });

const r2 = (n) => Math.round(n * 100) / 100;
const base = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 }, ...x });
const je = (id, date, lines) => ({ id, date, title: 'قيد', status: 'posted', lines: lines.map(([code, debit, credit]) => ({ code, debit, credit })) });

/* ===================== A-3 ===================== */
const LK = { periodLocks: { lockedThrough: '2026-03' } };
const RENT = (kind, x = {}) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind }], ...LK, ...x });
const OPS3 = { journalManual: [je('j1', '2026-03-10', [['6100', 1000, 0], ['1201', 0, 1000]])] };
const netOf = (A) => r2(A.accounts.filter(a => a.kind === 'rev').reduce((t, a) => t + a.balance, 0) - A.accounts.filter(a => a.kind === 'exp').reduce((t, a) => t + a.balance, 0));

test('A-3: تغيير نوع حساب له حركة في شهر مقفل يُكشف (كان يمرّ ويغيّر صافي ربح الشهر المقفل)', () => {
  const o1 = RENT('exp'), o2 = RENT('asset');
  // الأثر الموثّق: صافي ربح مارس المقفل −1,000 ← 0 والقيود نفسها حرفيًا
  assert.equal(netOf(E.buildAccounting(o1, OPS3)), -1000); assert.equal(netOf(E.buildAccounting(o2, OPS3)), 0);
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o2, OPS3), true, 'تحويل مصروف إلى أصل في شهر مقفل يجب أن يُرفض');
  assert.equal(E.lockedLedgerChanged(o2, OPS3, o1, OPS3), true, 'والعكس');
  assert.equal(E.lockedLedgerChanged(RENT('liab'), OPS3, RENT('equity'), OPS3), true);
});

test('A-3: تغيير تصنيف الحساب (accCls) الذي ينقله بين تكلفة المبيعات ومصروفات التشغيل في شهر مقفل يُكشف', () => {
  const o1 = RENT('exp'), o3 = RENT('exp', { accCls: { '6100': 'pur' } });
  const g = (o) => { const A = E.buildAccounting(o, OPS3); return E.isLayout(A.accounts, a => a.balance).gross; };
  assert.equal(g(o1), 0); assert.equal(g(o3), -1000);   // الأثر الموثّق: مجمل ربح مارس 0 ← −1,000
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o3, OPS3), true);
  assert.equal(E.lockedLedgerChanged(o3, OPS3, o1, OPS3), true);
});

test('A-3: لا رفض كاذب — ما لا يبدّل قوائم الشهر المقفل يمرّ كما كان', () => {
  const o1 = RENT('exp');
  // تصنيف الحساب بما هو عليه أصلًا (مصروف تشغيل) لا يبدّل القائمة
  assert.equal(E.lockedLedgerChanged(o1, OPS3, RENT('exp', { accCls: { '6100': 'exp' } }), OPS3), false);
  // تغيير الاسم وحده
  assert.equal(E.lockedLedgerChanged(o1, OPS3, base({ customAccounts: [{ code: '6100', name: 'إيجار المحل', kind: 'exp' }], ...LK }), OPS3), false);
  // حساب حركته كلها بعد الشهر المقفل: تغيير نوعه مسموح
  const open = { journalManual: [je('j1', '2026-04-10', [['6100', 1000, 0], ['1201', 0, 1000]])] };
  assert.equal(E.lockedLedgerChanged(o1, open, RENT('asset'), open), false);
  // حساب بلا حركة أصلًا، مع حركة مقفلة لحساب آخر
  const two = (k) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind: 'exp' }, { code: '6200', name: 'آخر', kind: k }], ...LK });
  assert.equal(E.lockedLedgerChanged(two('exp'), OPS3, two('asset'), OPS3), false);
  // بلا إقفال: الحارس لا يعمل
  const nl = (k) => base({ customAccounts: [{ code: '6100', name: 'إيجار', kind: k }] });
  assert.equal(E.lockedLedgerChanged(nl('exp'), OPS3, nl('asset'), OPS3), false);
});

test('A-3: التوافق — البيانات نفسها لا تُعدّ «متغيّرة» بعد الترقية، وجزء القيود من البصمة بصيغته القديمة حرفيًا', () => {
  const o1 = RENT('exp');
  assert.equal(E.lockedLedgerChanged(o1, OPS3, JSON.parse(JSON.stringify(o1)), JSON.parse(JSON.stringify(OPS3))), false);
  const sig = E.lockedLedgerSig(o1, OPS3, '2026-03');
  const old = E.buildAccounting(o1, OPS3).entries.filter(e => e.date && String(e.date).slice(0, 7) <= '2026-03')
    .map(e => e.id + '|' + e.date + (e.branchId ? '|b:' + e.branchId : '') + '|' + e.lines.map(l => l.code + ':' + Math.round((l.debit || 0) * 100) + ':' + Math.round((l.credit || 0) * 100) + (l.branchId ? '@' + l.branchId : '')).join(',')).sort().join('\n');
  assert.ok(old.length > 0);
  assert.ok(sig.startsWith(old + '\n#'), 'القيود أولًا بالصيغة القديمة ثم أسطر الحسابات');
  assert.deepEqual(sig.slice(old.length + 1).split('\n'), ['#1201=asset/cash', '#6100=exp/opex'], 'حسابات الحركة المقفلة فقط');
  // حذف قيد مقفل ما زال يُكشف (السلوك القائم)
  assert.equal(E.lockedLedgerChanged(o1, OPS3, o1, { journalManual: [] }), true);
  // دفتر بلا قيود مقفلة: البصمة كما كانت (فارغة)
  assert.equal(E.lockedLedgerSig(base(LK), {}, '2026-03'), '');
});

/* ============ A-3 (تكملة التحقق المستقل): علامة «نقد» وحفظ حساب الدليل ============ */
// حساب بنكي مخصّص موسوم «نقد» (كالمستورد من ميزان) له حركة في مارس المقفل: إيداع 500 من الصندوق الرئيسي
const BANKA = (x = {}, o = {}) => base({ customAccounts: [{ code: '1250', name: 'بنك تجريبي', kind: 'asset', cash: true, mizanBatch: 'mz1', ...x }], ...LK, ...o });
const OPSC = { journalManual: [je('c1', '2026-03-12', [['1250', 500, 0], ['6100', 0, 500]])] };
const cashNet = (o) => { const A = E.buildAccounting(o, OPSC); const cs = new Set(A.accounts.filter(a => a.cash).map(a => a.code));
  return r2(A.entries.reduce((t, e) => t + e.lines.filter(l => cs.has(l.code)).reduce((x, l) => x + l.debit - l.credit, 0), 0)); };

test('A-3/نقد: إزالة علامة «نقد» (أو إضافتها) عن حساب له حركة في شهر مقفل تُكشف — كانت تبدّل قائمة التدفقات للشهر المقفل', () => {
  const on = BANKA(), off = BANKA({ cash: false });
  assert.equal(cashNet(on), 500); assert.equal(cashNet(off), 0);   // الأثر: صافي التدفق النقدي لمارس المقفل 500 ← 0 والقيود نفسها
  assert.equal(E.lockedLedgerChanged(on, OPSC, off, OPSC), true);
  assert.equal(E.lockedLedgerChanged(off, OPSC, on, OPSC), true);
  assert.match(E.lockedLedgerSig(on, OPSC, '2026-03'), /\n#1250=asset\/cash(\n|$)/);
  assert.match(E.lockedLedgerSig(off, OPSC, '2026-03'), /\n#1250=asset(\n|$)/);
});

test('A-3/نقد: لا رفض كاذب — حركة بعد الإقفال، أو حساب بلا حركة، أو البيانات نفسها', () => {
  const on = BANKA(), off = BANKA({ cash: false });
  const open = { journalManual: [je('c1', '2026-04-12', [['1250', 500, 0], ['6100', 0, 500]])] };
  assert.equal(E.lockedLedgerChanged(on, open, off, open), false, 'حركته كلها في شهر مفتوح');
  assert.equal(E.lockedLedgerChanged(on, OPS3, off, OPS3), false, 'لا حركة له، وحركة مقفلة لحساب آخر');
  assert.equal(E.lockedLedgerChanged(on, OPSC, JSON.parse(JSON.stringify(on)), OPSC), false);
  assert.equal(E.lockedLedgerChanged(on, OPSC, BANKA({ name: 'بنك تجريبي — جارٍ' }), OPSC), false, 'تعديل الاسم وحده');
});

test('A-3/نقد: تعديل اسم حساب مستورد لا يُسقط علامة «نقد» ولا رقم دفعة الاستيراد (كان يُحفظ الرمز والاسم والنوع فقط)', () => {
  const on = BANKA();
  const list = E.coaUpsert(on.customAccounts, '1250', { code: '1250', name: 'بنك تجريبي — جارٍ', kind: 'asset' });
  assert.deepEqual(list, [{ code: '1250', name: 'بنك تجريبي — جارٍ', kind: 'asset', cash: true, mizanBatch: 'mz1' }]);
  // فالحفظ لا يبدّل قائمة شهر مقفل ولا يُرفض؛ والصيغة القديمة ({code,name,kind}) كانت تُسقط العلامة
  assert.equal(E.lockedLedgerChanged(on, OPSC, { ...on, customAccounts: list }, OPSC), false);
  assert.equal(E.lockedLedgerChanged(on, OPSC, { ...on, customAccounts: [{ code: '1250', name: 'بنك تجريبي — جارٍ', kind: 'asset' }] }, OPSC), true);
  // إضافة حساب جديد، وحساب بلا حقول إضافية: كما كان حرفيًا
  assert.deepEqual(E.coaUpsert([{ code: '6100', name: 'إيجار', kind: 'exp' }], '', { code: '6200', name: 'صيانة', kind: '' }), [{ code: '6100', name: 'إيجار', kind: 'exp' }, { code: '6200', name: 'صيانة', kind: 'exp' }]);
  assert.deepEqual(E.coaUpsert([{ code: '6100', name: 'إيجار', kind: 'exp' }, { code: '6200', name: 'ص', kind: 'exp' }], '6100', { code: '6100', name: 'إيجار المحل', kind: 'exp' }), [{ code: '6200', name: 'ص', kind: 'exp' }, { code: '6100', name: 'إيجار المحل', kind: 'exp' }]);
  assert.deepEqual(E.coaUpsert(undefined, '', { code: '6200', name: 'صيانة', kind: 'liab' }), [{ code: '6200', name: 'صيانة', kind: 'liab' }]);
});

/* ============ A-3 (تكملة التحقق المستقل): سبب الرفض ورسالته، ولا رسالة نجاح بعد الرفض ============ */
test('A-3/رسالة: سبب الرفض — قيد تغيّر (entries) أم تبويب حساب والقيود كما هي (accounts)', () => {
  const o1 = RENT('exp');
  assert.equal(E.lockedLedgerWhy(o1, OPS3, RENT('asset'), OPS3), 'accounts');
  assert.equal(E.lockedLedgerWhy(o1, OPS3, RENT('exp', { accCls: { '6100': 'pur' } }), OPS3), 'accounts');
  assert.equal(E.lockedLedgerWhy(BANKA(), OPSC, BANKA({ cash: false }), OPSC), 'accounts');
  assert.equal(E.lockedLedgerWhy(o1, OPS3, o1, { journalManual: [] }), 'entries');
  // القيد والتبويب معًا: السبب القيد (الرسالة القائمة)
  assert.equal(E.lockedLedgerWhy(o1, OPS3, RENT('asset'), { journalManual: [] }), 'entries');
  assert.equal(E.lockedLedgerWhy(o1, OPS3, o1, OPS3), '');
  assert.equal(E.lockedLedgerWhy(base(), OPS3, base(), { journalManual: [] }), '', 'بلا إقفال');
  // lockedLedgerChanged = وجود سبب
  for (const [a, b, c, d] of [[o1, OPS3, RENT('asset'), OPS3], [o1, OPS3, o1, { journalManual: [] }], [o1, OPS3, o1, OPS3]]) assert.equal(E.lockedLedgerChanged(a, b, c, d), !!E.lockedLedgerWhy(a, b, c, d));
  assert.match(E.LOCK_ACC_MSG, /^لم يُحفظ: هذا التعديل يغيّر تبويب حساب له حركة في شهر مقفل/);
});

test('A-3/رسالة: commitOrg يسمّي السبب، والرسالة مترجمة، والمستدعون لا يعرضون نجاحًا بعد الرفض', async () => {
  const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  assert.match(rd('App.jsx'), /if \(lkWhy\) \{ say\(lkWhy === 'accounts' \? LOCK_ACC_MSG : 'لم يُحفظ: هذا التعديل يغيّر قيودًا في شهر مقفل محاسبيًا[^']*', 'no'\); return false; \}/);
  const D = (await import('../i18n-en/index.js')).default;
  assert.match(D[E.LOCK_ACC_MSG], /classification of an account/);
  assert.match(D['لم يُحفظ: هذا التعديل يغيّر قيودًا في شهر مقفل محاسبيًا 🔒 — الفتح الاستثنائي من المحاسبة ← الإقفال'], /alters entries/, 'المفتاح القائم لم يُستبدل');
  // بند المصروف، وحساب الدليل (حفظ وحذف)، وكرت الفرع: قيمة commitOrg تُفحص قبل رسالة النجاح
  assert.match(rd('mods/admin/CategoriesPanel.jsx'), /const ok = await commitOrg\([\s\S]{0,600}?if \(ok === false\) return;[^\n]*\n\s*say\('تم حفظ البند'\)/);
  const acc = rd('mods/acct/Accounting.jsx');
  assert.match(acc, /ok = await commitOrg\([\s\S]{0,900}?if \(ok === false\) return;[^\n]*\n\s*setCoaF\(null\); say\('حُفظ الحساب ✓'\)/);
  assert.match(acc, /if \(ok !== false\) say\('حُذف الحساب ✓'\)/);
  assert.match(rd('mods/admin/Admin.jsx'), /ok = await commitOrg\([\s\S]{0,700}?if \(ok === false\) return;[^\n]*\n\s*say\(isNew \? 'تمت إضافة الفرع'/);
});

/* ===================== A-5 ===================== */
// مشتريات 1,000 وبضاعة آخر المدة 400 (5150 دائن)، ومبيعات 2,000 يقابلها خصم مبيعات 50 (حساب إيراد مدين)، ومصروف تشغيل 300
const ORG5 = base({ customAccounts: [{ code: '4190', name: 'خصم مسموح به', kind: 'rev' }, { code: '6100', name: 'إيجار', kind: 'exp' }] });
const OPS5 = { journalManual: [
  je('s1', '2026-03-05', [['1201', 2000, 0], ['4101', 0, 2000]]), je('s2', '2026-03-06', [['4190', 50, 0], ['1201', 0, 50]]),
  je('p1', '2026-03-10', [['5198', 1000, 0], ['1201', 0, 1000]]), je('p2', '2026-03-31', [['1601', 400, 0], ['5150', 0, 400]]),
  je('x1', '2026-03-15', [['6100', 300, 0], ['1201', 0, 300]])] };
const Y5 = () => { const A = E.buildAccounting(ORG5, OPS5); return E.isLayout(A.accounts, a => a.balance); };
const amtOf = (rows, k) => rows.find(r => r.k === k).amt;

test('A-5: بنود قائمة الدفاتر بإشارتها — بضاعة آخر المدة موجبة وخصم المبيعات سالب، ومجموع بنود كل قسم = إجماليه', () => {
  const Y = Y5(), R = E.glPnlRows(Y);
  assert.equal(amtOf(R, '5198'), -1000); assert.equal(amtOf(R, '5150'), 400, 'كانت تُعرض −400 (قيمة مطلقة سالبة)');
  assert.equal(amtOf(R, '4101'), 2000); assert.equal(amtOf(R, '4190'), -50, 'كان يُعرض +50 كأنه مبيعات');
  assert.equal(amtOf(R, '6100'), -300);
  const sumOf = (codes) => r2(codes.reduce((t, c) => t + amtOf(R, c), 0));
  assert.equal(sumOf(['4101', '4190']), amtOf(R, 'NS')); assert.equal(amtOf(R, 'NS'), 1950);
  assert.equal(sumOf(['5198', '5150']), amtOf(R, 'CG')); assert.equal(amtOf(R, 'CG'), -600);
  assert.equal(sumOf(['6100']), amtOf(R, 'OX')); assert.equal(amtOf(R, 'OX'), -300);
  assert.equal(r2(amtOf(R, 'NS') + amtOf(R, 'CG')), amtOf(R, 'GP')); assert.equal(amtOf(R, 'GP'), 1350);
  assert.equal(r2(amtOf(R, 'GP') + amtOf(R, 'OX')), amtOf(R, 'OP')); assert.equal(amtOf(R, 'NP'), 1050);
});

test('A-5: الإجماليات لم تتغير، والبنود تطابق قائمة الدخل في المحاسبة (isRowsOf) حسابًا حسابًا', () => {
  const Y = Y5(), R = E.glPnlRows(Y);
  assert.deepEqual([amtOf(R, 'NS'), amtOf(R, 'CG'), amtOf(R, 'GP'), amtOf(R, 'OX'), amtOf(R, 'OP'), amtOf(R, 'OT'), amtOf(R, 'NP')], [Y.netSales, Y.cogsT, Y.gross, Y.opexT, Y.oper, Y.otherT, Y.net]);
  const acc = (rows) => Object.fromEntries(rows.filter(r => r.t === 'line').map(r => [r.k, r.amt]));
  assert.deepEqual(acc(R), acc(E.isRowsOf(Y)));
  assert.equal(Object.keys(acc(R)).length, 5);
});

test('A-5: صفوف Excel تحمل الإشارة نفسها (كان الملف يحمل البنود بالقيمة المطلقة)', () => {
  const X = Object.fromEntries(E.glPnlXRows(Y5()));
  assert.equal(X['  5150 بضاعة آخر المدة (تُخفّض تكلفة المشتريات)'], 400);
  assert.equal(X['  5198 مشتريات فواتير التوريد الآجلة'], -1000);
  assert.equal(X['  4190 خصم مسموح به'], -50);
  assert.equal(X['تكلفة المبيعات'], -600); assert.equal(X['صافي المبيعات'], 1950); assert.equal(X['صافي الربح'], 1050);
});

/* ===================== A-4 ===================== */
test('A-4: CSV والمطبوع لقائمة الدفاتر يحملان صفوف الشاشة نفسها رقمًا برقم', () => {
  const Y = Y5(), R = E.glPnlRows(Y);
  const csv = E.glPnlCsv(Y, ['قائمة الدخل من الدفاتر', 'شهرية', '2026-03', 'كل الفروع']);
  assert.ok(csv.startsWith('﻿'), 'BOM ليقرأ Excel العربية');
  const L = csv.slice(1).split('\n');
  assert.equal(L[0], 'قائمة الدخل من الدفاتر,شهرية,2026-03,كل الفروع');
  assert.equal(L.length, R.length + 1);
  R.forEach((r, i) => assert.equal(L[i + 1], (r.ind ? '  ' : '') + r.label + ',' + r.amt, 'الصف ' + r.k));
  const html = E.glPnlHtml(ORG5, Y, { periodType: 'شهرية', periodLabel: '2026-03', scopeLabel: 'كل الفروع' });
  assert.match(html, /قائمة الدخل من الدفاتر \(شهرية\)/); assert.match(html, /المصدر: الدفاتر المحاسبية/);
  assert.doesNotMatch(html, /عدد الإغلاقات/, 'ليست قائمة الإغلاقات');
  const f = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), m = (n) => n < 0 ? '(' + f(-n) + ')' : f(n);   // المطبوع: السالب بين قوسين
  R.forEach(r => assert.ok(html.includes('>' + r.label + '</td><td class="num">' + m(r.amt) + '</td>'), 'صف المطبوع ' + r.k));
});

test('A-4/مطبوع: السالب بين قوسين (قرار المالك 2026-12-04) وأرقام بطاقات المؤشرات معزولة LTR — حالة خسارة، والقيم نفسها', () => {
  // مبيعات 100,000.00 ومشتريات 1,000,000.00 ومصروف 347,068.39 ⇒ صافي خسارة 1,247,068.39 — أرقام وهمية
  const org = base({ customAccounts: [{ code: '6100', name: 'إيجار', kind: 'exp' }] });
  const A = E.buildAccounting(org, { journalManual: [je('s', '2026-03-05', [['1201', 100000, 0], ['4101', 0, 100000]]), je('p', '2026-03-06', [['5198', 1000000, 0], ['1201', 0, 1000000]]), je('x', '2026-03-07', [['6100', 347068.39, 0], ['1201', 0, 347068.39]])] });
  const Y = E.isLayout(A.accounts, a => a.balance); assert.equal(Y.net, -1247068.39);
  const html = E.glPnlHtml(org, Y, { periodType: 'شهرية', periodLabel: '2026-03', scopeLabel: 'كل الفروع' });
  assert.ok(html.includes('<span>صافي الربح</span><b><bdi dir="ltr">(1,247,068.39)</bdi> ر.س</b>'), 'بطاقة صافي الربح: قوسان وعزل LTR');
  assert.ok(html.includes('<span>صافي المبيعات</span><b class="brass"><bdi dir="ltr">100,000.00</bdi> ر.س</b>'));
  assert.ok(html.includes('<span>إجمالي التكاليف</span><b class="rose"><bdi dir="ltr">1,347,068.39</bdi> ر.س</b>'));
  assert.ok(html.includes('>صافي الربح</td><td class="num">(1,247,068.39)</td>')); assert.ok(html.includes('<td class="num">(1,000,000.00)</td>')); assert.ok(html.includes('<td class="num">(347,068.39)</td>'));
  const nums = [...html.matchAll(/<td class="num">([^<]*)<\/td>|<bdi dir="ltr">([^<]*)<\/bdi>/g)].map(x => x[1] ?? x[2]);
  assert.ok(nums.length >= 12); nums.forEach(n => assert.match(n, /^(\(\d[\d,]*\.\d\d\)|\d[\d,]*\.\d\d)$/, 'لا علامة سالب: ' + n));
  // القيم نفسها: المطبوع = صفوف الشاشة بعد نزع القوسين
  const val = (t) => (t.startsWith('(') ? -1 : 1) * Number(t.replace(/[(),]/g, ''));
  const R = E.glPnlRows(Y); const tds = [...html.matchAll(/<td class="num">([^<]*)<\/td>/g)].map(x => val(x[1]));
  assert.deepEqual(tds, R.map(r => r.amt));
  // CSV وExcel بلا تغيير: رقم خام بإشارته
  assert.match(E.glPnlCsv(Y, []), /\nصافي الربح,-1247068\.39$/); assert.equal(Object.fromEntries(E.glPnlXRows(Y))['صافي الربح'], -1247068.39);
  // صفر لا يظهر سالبًا
  const Z = E.isLayout(E.buildAccounting(org, {}).accounts, a => a.balance); const hz = E.glPnlHtml(org, Z, {});
  assert.doesNotMatch(hz, /-0\.00|\(0\.00\)/);
});

test('A-4: نصوص المطبوع وCSV مهرَّبة (اسم حساب يحمل HTML أو صيغة)', () => {
  const org = base({ customAccounts: [{ code: '6100', name: '<img src=x onerror=alert(1)>', kind: 'exp' }, { code: '6200', name: '=HYPERLINK("http://x")', kind: 'exp' }] });
  const A = E.buildAccounting(org, { journalManual: [je('x1', '2026-03-15', [['6100', 300, 0], ['6200', 20, 0], ['1201', 0, 320]])] });
  const Y = E.isLayout(A.accounts, a => a.balance);
  const html = E.glPnlHtml(org, Y, { periodType: '<b>', periodLabel: '"><script>', scopeLabel: '<i>' });
  assert.doesNotMatch(html, /<img src=x|<script>|<b>\)|<i> ·/); assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  const csv = E.glPnlCsv(Y, ['=1+1']);
  assert.doesNotMatch(csv, /(^|\n|,)\s*=/, 'لا خلية تبدأ بصيغة');
});

test('A-4: أزرار «التقارير المالية» مربوطة بالمصدر المعروض (useGl) لا بقائمة الإغلاقات دائمًا', () => {
  const s = fs.readFileSync(path.join(root, 'mods/acct/FinancialReports.jsx'), 'utf8');
  assert.match(s, /const doPrint = \(\) => useGl \? printGlPnlA4\(org, gl,/);
  assert.match(s, /const exportCsv = \(\) => \{\s*if \(useGl\) return saveCsv\(glPnlCsv\(gl,/);
  assert.match(s, /const exportXlsx = \(\) => \{\s*if \(useGl\) \{ glXlsx\(\);/);
  // زر Excel داخل قائمة الدفاتر والزر العلوي يخرجان الملف نفسه
  assert.match(s, /<GlPnl [^>]*xls=\{glXlsx\}/);
});
