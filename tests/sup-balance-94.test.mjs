/* v56.95 (قرار المالك 2026-12-02) — بطاقة رصيد المورد عند عرض فواتيره (org.purchaseCfg.supBal، معطّلة افتراضيًا).
   الأرقام وهمية ومحسوبة يدويًا. اليوم المرجعي 2026-06-15:
   رصيد افتتاحي 1,000 (دائن) + فاتورة 500 (استحقت 2026-06-01: متأخرة) + فاتورة 300 (تستحق 2026-06-18: بعد 3 أيام) + فاتورة 200 (تستحق 2026-07-15: بعد 30 يومًا)
   − سند صرف 150 على الحساب (غير موزّع) − إشعار دائن 50
   ⇒ رصيد الدفاتر = 1,000 + 500 + 300 + 200 − 150 − 50 = 1,800
   ⇒ المفتوح = 500 + 300 + 200 = 1,000 (متأخرة 500 · مستحقة الآن 300 · لم تستحق 200)
   ⇒ الفرق = 1,800 − 1,000 = 800 = افتتاحي 1,000 − سندات غير موزّعة 150 − إشعار دائن غير مطبّق 50 + أخرى 0 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const DAY = '2026-06-15';
const org = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], suppliers: [{ id: 'S1', name: 'مورد أ', terms: 30 }, { id: 'S2', name: 'مورد ب' }], ...x });
const inv = (id, no, amount, date, dueDate, x = {}) => ({ id, invoiceNo: no, supplierId: 'S1', supplierName: 'مورد أ', branchId: 'b1', amount, date, dueDate, paidAmount: 0, ...x });
const ops = (x = {}) => ({
  ledgerEntries: [{ id: 'le1', partnerKey: 'sup:S1', date: '2026-01-01', desc: 'رصيد افتتاحي', src: 'open', credit: 1000, debit: 0 }],
  invoices: [inv('A', 'F-500', 500, '2026-05-01', '2026-06-01'), inv('B', 'F-300', 300, '2026-06-10', '2026-06-18'), inv('C', 'F-200', 200, '2026-06-14', '2026-07-15'),
    { id: 'CN1', creditNote: true, invoiceNo: 'CN-50', supplierId: 'S1', supplierName: 'مورد أ', amount: -50, vatAmt: 0, date: '2026-06-13', dueDate: '2026-06-13', paidAmount: 0 },
    inv('Z', 'F-OTHER', 999, '2026-06-01', '2026-06-02', { supplierId: 'S2', supplierName: 'مورد ب' })],
  cashVouchers: [{ id: 'cv1', no: 'PV-000001', kind: 'pv', date: '2026-06-12', amount: 150, fund: '1201', pm: 'bank', party: { t: 'sup', key: 'sup:S1', name: 'مورد أ' } }],
  closings: [], closingInvPays: [], ...x });
const near = (a, b, m) => assert.ok(Math.abs((a || 0) - b) < 0.005, (m || '') + ` — المتوقع ${b} والفعلي ${a}`);

test('supBalOn: معطّلة افتراضيًا — true الصريحة وحدها تفعّل', () => {
  for (const o of [{}, null, undefined, { purchaseCfg: {} }, { purchaseCfg: { supBal: 'true' } }, { purchaseCfg: { supBal: 1 } }, { purchaseCfg: { supBal: { on: true } } }, { purchaseCfg: 'x' }]) assert.equal(E.supBalOn(o), false, JSON.stringify(o));
  assert.equal(E.supBalOn({ purchaseCfg: { supBal: true } }), true);
});

test('supBalOf: رصيد الدفاتر وتفصيل الفواتير المفتوحة والفرق بالأرقام المحسوبة يدويًا', () => {
  const b = E.supBalOf(org(), ops(), 'S1', DAY);
  near(b.ledger, 1800, 'رصيد الدفاتر'); near(b.openTot, 1000, 'مجموع المفتوح');
  near(b.overdue, 500, 'متأخرة'); near(b.dueNow, 300, 'مستحقة الآن (خلال 7 أيام)'); near(b.later, 200, 'لم تستحق بعد'); near(b.noDue, 0, 'بلا استحقاق');
  near(b.diff, 800, 'الفرق'); near(b.opening, 1000, 'الافتتاحي'); near(b.unalloc, 150, 'سندات غير موزّعة'); near(b.cnFree, 50, 'إشعار دائن غير مطبّق'); near(b.other, 0, 'أخرى');
  assert.deepEqual(b.n, { overdue: 1, dueNow: 1, later: 1, noDue: 0, open: 3 });
  assert.equal(b.docs[0].id, 'A', 'الأقدم استحقاقًا (المتأخرة) أولًا — الاختيار الافتراضي للسداد'); assert.deepEqual(b.docs.map(d => d.id), ['A', 'B', 'C']);
  assert.equal(b.key, 'sup:S1'); assert.equal(b.name, 'مورد أ');
  // التجميع: الأجزاء = المفتوح، والمفتوح + الفرق = الدفاتر، وتفسير الفرق مكتمل
  near(b.overdue + b.dueNow + b.later + b.noDue, b.openTot); near(b.openTot + b.diff, b.ledger); near(b.opening - b.unalloc - b.cnFree + b.other, b.diff);
});

test('supBalOf يعيد استعمال الدوال القائمة: الرصيد = buildPartners.balance (كشف أعمار الموردين)، والمتبقي = invOpenRem، والسند في الكشف «على الحساب»', () => {
  const o = org(), d = ops(); const P = E.buildPartners(o, d); const p = P.find(x => x.id === 'S1');
  near(E.supBalOf(o, d, 'S1', DAY).ledger, p.balance, 'نفس رصيد buildPartners');
  near(E.supBalOf(o, d, 'S1', DAY, P).ledger, 1800, 'تمرير الجهات المبنية مسبقًا');
  const rc = E.invRemCtx(d); near(E.supBalOf(o, d, 'S1', DAY).openTot, ['A', 'B', 'C'].reduce((s, id) => s + E.invOpenRem(d.invoices.find(i => i.id === id), rc), 0));
  assert.ok(p.txns.some(t => t.src === 'cv' && t.debit === 150 && /على الحساب/.test(t.desc)), 'السند غير الموزّع في الكشف');
  // لا اختلاط بمورد آخر
  const b2 = E.supBalOf(o, d, 'S2', DAY); near(b2.ledger, 999); near(b2.overdue, 999); near(b2.diff, 0);
  assert.equal(E.supBalOf(o, d, 'nope', DAY), null); assert.equal(E.supBalOf(o, d, '', DAY), null);
});

test('supBalOf: الإشعار الدائن المطبّق على فاتورة (appliesTo) يخفض متبقيها ولا يظهر في الفرق', () => {
  const d = ops(); d.invoices = d.invoices.map(i => i.id === 'CN1' ? { ...i, appliesTo: 'C' } : i);
  const b = E.supBalOf(org(), d, 'S1', DAY);
  near(b.ledger, 1800); near(b.later, 150, '200 − 50'); near(b.openTot, 950); near(b.diff, 850); near(b.cnFree, 0); near(b.opening, 1000); near(b.unalloc, 150); near(b.other, 0);
});

test('supBalOf: السند الموزّع على فاتورة يخفض متبقيها (لا فرق)، وفاتورة الوردية الآجلة وسدادها المركزي، والفاتورة بلا استحقاق، وحدود نافذة 7 أيام', () => {
  // سند 150 موزّع على A: applyCashVoucher يضيف الدفعة على الفاتورة — نحاكي الأثر المخزّن (payments) والتخصيص (alloc) على السند
  const d = ops({ cashVouchers: [{ id: 'cv1', no: 'PV-000001', kind: 'pv', date: '2026-06-12', amount: 150, fund: '1201', pm: 'bank', party: { t: 'sup', key: 'sup:S1', name: 'مورد أ' }, alloc: [{ id: 'A', no: 'F-500', amount: 150 }] }] });
  d.invoices = d.invoices.map(i => i.id === 'A' ? { ...i, payments: [{ id: 'cvpay', amount: 150, date: '2026-06-12', cv: 'cv1' }] } : i);
  let b = E.supBalOf(org(), d, 'S1', DAY);
  near(b.ledger, 1800); near(b.overdue, 350, '500 − 150'); near(b.unalloc, 0); near(b.diff, 1000 - 50); near(b.other, 0);
  // فاتورة وردية آجلة (مهلة المورد 30 يومًا) بسداد مركزي جزئي
  const d2 = ops({ closings: [{ id: 'cl1', status: 'approved', branchId: 'b1', branchName: 'فرع', date: '2026-05-10', expenses: [{ id: 'e1', amount: 400, paymentMethod: 'deferred', supplierId: 'S1', categoryName: 'مشتريات' }] }],
    closingInvPays: [{ id: 'cip1', refId: 'clx:cl1:e1', supplierId: 'S1', amount: 100, date: '2026-06-01' }] });
  b = E.supBalOf(org(), d2, 'S1', DAY);
  near(b.ledger, 1800 + 400 - 100); near(b.overdue, 500 + 300, 'الوردية استحقت 2026-06-09: متبقيها 300'); near(b.diff, 800); near(b.other, 0);
  // حدود النافذة: اليوم نفسه و+7 «مستحقة الآن»، و+8 «لم تستحق»، وبلا تاريخ «بلا استحقاق»
  const d3 = ops({ ledgerEntries: [], cashVouchers: [] }); d3.invoices = [inv('T0', 'T0', 10, '2026-06-01', '2026-06-15'), inv('T7', 'T7', 20, '2026-06-01', '2026-06-22'), inv('T8', 'T8', 40, '2026-06-01', '2026-06-23'), inv('TN', 'TN', 80, '2026-06-01', '')];
  b = E.supBalOf(org(), d3, 'S1', DAY);
  near(b.overdue, 0); near(b.dueNow, 30); near(b.later, 40); near(b.noDue, 80); near(b.openTot, 150); near(b.ledger, 150); near(b.diff, 0);
});

test('توصيل الواجهة: المفتاح يحرس البطاقة في الشكلين، وزر «سند صرف» يفتح نافذة السند القائمة، و«كشف الحساب» الطباعة القائمة، والإعداد بسجل تدقيق', () => {
  const S = rd('mods/inv/Suppliers.jsx'), A = rd('mods/shell/SupInvApp.jsx'), C = rd('mods/acct/CashVouchers.jsx'), F = rd('mods/inv/PurchaseCfg.jsx'), K = rd('mods/inv/SupBalCard.jsx');
  assert.match(S, /supBalOn\(org\)/, 'الشاشة القديمة تقرأ المفتاح'); assert.match(S, /supBal=\{/, 'وتمرره للواجهة الجديدة');
  assert.match(A, /supBal && /, 'الواجهة الجديدة لا ترسم البطاقة بلا المفتاح');
  assert.match(K, /data-sbal/); assert.match(K, /printPartnerStatement|onStmt/);
  assert.match(C, /preset/, 'نافذة السند القائمة تقبل جهة مختارة مسبقًا'); assert.match(C, /autoAlloc/, 'التوزيع التلقائي القائم كما هو');
  assert.match(F, /supBal/); assert.match(F, /purchase_settings/, 'الحفظ بوسم التدقيق القائم');
  // لا معادلة رصيد جديدة في الشاشات: الرصيد من supBalOf وحدها
  assert.doesNotMatch(K, /txns\.reduce|invPaidSum/, 'البطاقة عرض فقط');
});

test('الترجمة: P62 مسجّلة (b58-sup-balance.js) ونصوص البطاقة والمفتاح مترجمة بلا استبدال مفتاح قائم', async () => {
  const ix = rd('i18n-en/index.js'); assert.ok(ix.includes("import * as P62 from './b58-sup-balance.js'")); assert.match(ix, /parts\.push\(P62\)/);
  const en = (await import('../i18n-en/b58-sup-balance.js')).default;
  for (const k of ['رصيد المورد في الدفاتر', 'مستحقة الآن (خلال 7 أيام)', 'لم تستحق بعد', 'فرق بين الرصيد والفواتير المفتوحة', 'إشعارات غير مطبّقة على فاتورة', 'كل الموردين', 'سند صرف (دفعة)', 'كشف الحساب', 'بطاقة رصيد المورد عند عرض فواتيره']) assert.ok(en[k], 'P62: ' + k);
  assert.equal(en['سداد فاتورة'], undefined, 'لا يُستبدل مفتاح قائم');
});

/* S5 (قرار المالك بعد المراجعة المستقلة: «أصلحه في كل الشاشات الآن»): السداد المركزي الملغى لا يُخصم من فاتورة الوردية — كما invRemCtx وbuildPartners والقيود (fiLive).
   فاتورة وردية 400 (استحقت 2026-05-31) + سداد مركزي قائم 100 + سداد ملغى 150 ⇒ الدفاتر 300 · المفتوح 300 · متأخرة 300 · أخرى 0 */
const s5 = () => ({ ledgerEntries: [], invoices: [], cashVouchers: [],
  closings: [{ id: 'cl1', status: 'approved', branchId: 'b1', branchName: 'فرع', date: '2026-05-01', expenses: [{ id: 'e1', amount: 400, paymentMethod: 'deferred', supplierId: 'S1', categoryName: 'مشتريات' }] }],
  closingInvPays: [{ id: 'cip1', refId: 'clx:cl1:e1', supplierId: 'S1', amount: 100, date: '2026-05-20' }, { id: 'cip2', refId: 'clx:cl1:e1', supplierId: 'S1', amount: 150, date: '2026-05-25', status: 'void', voidedBy: 'م', voidReason: 'خطأ' }] });
test('S5: السداد المركزي الملغى لا يُخصم من فاتورة الوردية — البطاقة وملخّص الصباح والشاشة (fiLive)', () => {
  const b = E.supBalOf(org(), s5(), 'S1', DAY);
  near(b.ledger, 300, 'الدفاتر'); near(b.openTot, 300, 'المفتوح'); near(b.overdue, 300, 'متأخرة'); near(b.other, 0, 'أخرى'); near(b.diff, 0);
  const md = E.morningData(org(), s5(), { id: 'u1', name: 'م', role: 'system_admin' }, org().branches, s5(), DAY);
  near(md.pay.openT, 300, 'ملخّص الصباح: المفتوح'); near(md.pay.overT, 300, 'ملخّص الصباح: المتأخر');
  // بلا الملغى: كما كان (400 − 100 − 150 = 150 لو خُصم الملغى — الخطأ المصحَّح)
  const d = s5(); d.closingInvPays[1] = { ...d.closingInvPays[1], status: undefined }; near(E.supBalOf(org(), d, 'S1', DAY).openTot, 150, 'السداد القائم يُخصم');
  const S = rd('mods/inv/Suppliers.jsx'); assert.match(S, /const cPaid = \(refId\) => sum\(\(fiLive\(ops\)\.closingInvPays/, 'cRem في الشاشة يستبعد الملغى');
  assert.equal((rd('App.jsx').match(/sum\(\(ops\.closingInvPays \|\| \[\]\)\.filter\(x => x\.refId === refId\)/g) || []).length, 0, 'لا موضع يخصم الملغى من فاتورة الوردية');
});

test('الإشعار المدين الصادر للمورد (debitNote) غير المطبّق يُفسَّر بعنوان محايد «إشعارات غير مطبّقة» لا «إشعارات دائنة»', () => {
  const d = ops(); d.invoices.push({ id: 'PDN1', creditNote: true, debitNote: true, invoiceNo: 'PDN-1', supplierId: 'S1', supplierName: 'مورد أ', amount: -30, vatAmt: 0, date: '2026-06-14', dueDate: '2026-06-14', paidAmount: 0 });
  const b = E.supBalOf(org(), d, 'S1', DAY); near(b.ledger, 1770); near(b.cnFree, 80); near(b.other, 0);
  const K = rd('mods/inv/SupBalCard.jsx'); assert.match(K, /'إشعارات غير مطبّقة على فاتورة'/); assert.doesNotMatch(K, /إشعارات دائنة غير مطبّقة/);
  assert.match(K, /'فرق بين الرصيد والفواتير المفتوحة', 'Difference between balance and open invoices'/, 'عنوان الفرق بقرار المالك');
  assert.match(K, /useId/); assert.doesNotMatch(K, /id="sbal-/, 'معرّفات فريدة لكل بطاقة');
});
