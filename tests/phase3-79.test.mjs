/**
 * v56.79 — قرار المالك O1 (2026-11-29): «ثابتة بعد الإنشاء» — مفتاح org.finImmut.on (مطفأ افتراضيًا):
 *   ١) المطفأ ⇒ السلوك القائم حرفيًا (لا حارس، المحرك نفسه بالهللة، المراجع نفسها).
 *   ٢) المفعّل: حذف/تعديل دفتر الشركاء والرواتب والسداد المركزي وتسويات التطبيقات والسلف النقدية مرفوض في حارس الحفظ المركزي،
 *      والإلغاء (status void + من/متى/السبب) لأدوار OPST_VOID_ROLES وحدها، والملغى لا يُمس.
 *   ٣) الخصوم والإضافي والمكافآت تُعدَّل حتى صرف رواتب شهر الموظف ثم تثبت.
 *   ٤) الملغى خارج المحرك (buildAccounting، كشوف الجهات، المسير، المتبقي على الفواتير، المخصصات) بالهللة، والقيد العكسي لحركة الشريك.
 *   ٥) كل مسار في الواجهة: الإلغاء بدل الحذف، ومسار يتجاوزها يمسكه الحارس. ٦) بوابة النسخ ↔ الثبات. ٧) النسخ: الإلغاء ⇒ إلغاء السجل بسببه.
 *   ٨) سبب فشل حفظ الإعدادات (بلاغ الإنتاج). ٩) ملاحظات المراجعة: amtH خارج orShape العام، زر إعادة المحاولة، side في التحميل الكامل.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const J = (x) => JSON.stringify(x);
const FI = (o) => ({ ...o, finImmut: { on: true, since: '2026-11-29T00:00:00Z' } });
const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }], taxCfg: { enabled: false, rate: 15 },
  employees: [{ id: 'e1', name: 'موظف', branchId: 'b1', baseSalary: 4000, isActive: true }, { id: 'e2', name: 'موظف2', branchId: 'b1', baseSalary: 3000, isActive: true }],
  suppliers: [{ id: 's1', name: 'مورد' }], deliveryApps: [{ id: 'ap1', n: 'تطبيق' }] });
const ops0 = () => ({
  advances: [{ id: 'ad1', employeeId: 'e1', employeeName: 'موظف', branchId: 'b1', type: 'advance', amount: 500, date: '2026-11-05', month: '2026-11', reason: 'سلفة', paymentMethod: 'bank' },
    { id: 'ad2', employeeId: 'e1', employeeName: 'موظف', branchId: 'b1', type: 'discipline_penalty', amount: 50, date: '2026-11-28', month: '2026-11', reason: 'جزاء', correctiveId: 'cr1' },
    { id: 'ad3', employeeId: 'e2', employeeName: 'موظف2', branchId: 'b1', type: 'overtime', amount: 120, date: '2026-11-28', month: '2026-11', reason: 'إضافي' },
    { id: 'ad4', employeeId: 'e1', employeeName: 'موظف', branchId: 'b1', type: 'salary_draw', amount: 200, date: '2026-11-10', month: '2026-11', reason: 'مسحوبة', paymentMethod: 'bank' }],
  ledgerEntries: [{ id: 'le1', partnerKey: 'emp:e1', date: '2026-11-28', month: '2026-11', kind: 'salary_accrual', desc: 'استحقاق', src: 'salary', debit: 0, credit: 4000 },
    { id: 'le2', partnerKey: 'emp:e2', date: '2026-11-28', month: '2026-11', kind: 'salary_accrual', desc: 'استحقاق', src: 'salary', debit: 0, credit: 3120 },
    { id: 'pm1', partnerKey: 'sup:s1', date: '2026-11-03', desc: 'حركة يدوية', src: 'manual', debit: 0, credit: 250 }],
  closingInvPays: [{ id: 'cip1', refId: 'inv1', supplierId: 's1', amount: 120, date: '2026-11-06', by: 'م', at: '2026-11-06T09:00:00Z', fund: '1201' }],
  appSettlements: [{ id: 'as1', appId: 'ap1', date: '2026-11-07', deposit: 900, deductions: 100, note: '', by: 'م', createdAt: '2026-11-07T09:00:00Z' }],
  fixedExpenses: [{ id: 'fx1', branchId: 'b1', month: '2026-11', rentAmount: 3000 }],
  productSales: [{ id: 'psl1', branchId: 'b1', from: '2026-11-01', to: '2026-11-07', lines: [] }] });
const payout = (emp, amt) => ({ id: 'po_' + emp, partnerKey: 'emp:' + emp, date: '2026-12-01', month: '2026-11', kind: 'salary_payout', desc: 'صرف', src: 'salary', debit: amt, credit: 0, fund: '1201' });
const voidOf = (x, by = 'مالية') => ({ ...x, status: 'void', voidBy: by, voidAt: '2026-11-29T10:00:00Z', voidReason: 'إدخال خاطئ مكرر' });
const del = (o, k, id) => ({ ...o, [k]: o[k].filter(x => x.id !== id) });
const edit = (o, k, id, p) => ({ ...o, [k]: o[k].map(x => x.id === id ? { ...x, ...p } : x) });
const why = (L) => L.map(x => x.kind + ':' + x.id + ':' + x.why);

// ═══ ١) المطفأ ═══
test('المطفأ (الافتراضي) ⇒ لا حارس لأي حذف أو تعديل، والمحرك والمراجع نفسها بالهللة', () => {
  const org = org0(), B = ops0();
  for (const g of [org, { ...org, finImmut: {} }, { ...org, finImmut: { on: false } }, { ...org, opsRecords: { trs: { on: true } } }]) {
    assert.equal(E.finImmutOn(g), false);
    for (const k of E.FI_KINDS) { const id = B[k][0].id;
      assert.deepEqual(E.fiBlock(g, 'cashier', B, del(B, k, id)), [], k + ' حذف');
      assert.deepEqual(E.fiBlock(g, 'cashier', B, edit(B, k, id, { amount: 1 })), [], k + ' تعديل'); }
    assert.equal(E.fiHeld(g, B, 'advances', B.advances[0]), false); }
  assert.equal(E.fiLive(B), B, 'بلا ملغى ⇒ المرجع نفسه');
  ['advances', 'ledgerEntries'].forEach(k => assert.equal(E.fiLive(B)[k], B[k]));
  const acc = (g) => J(E.buildAccounting(g, B));
  assert.equal(acc(FI(org)), acc(org), 'المحرك لا يقرأ المفتاح');
  assert.equal(J(E.buildPartners(FI(org), B)), J(E.buildPartners(org, B)));
  assert.equal(J(E.payrollRowsOf(org, B.advances, org.employees, '2026-11')), J(E.payrollRowsOf(FI(org), B.advances, org.employees, '2026-11')));
  // الاستحقاق التلقائي بالمعرّفات نفسها (لا ملغى ⇒ لا لاحقة)
  const pa = E.payrollAccrualApply({ advances: B.advances, ledgerEntries: [] }, org, '2026-11');
  assert.deepEqual(pa.entries.map(e => e.id), ['le_acc_e1_2026-11', 'le_acc_e2_2026-11']);
  // الحارس في مسار الحفظ بعد opstVoidBlock وتحت المفتاح وحده
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /opstVoidBlock\(orgNow\.current[^\n]*\n[^\n]*\n\s*\{ const fb = fiBlock\(orgNow\.current, meNow\.current && meNow\.current\.role, latest, next\); if \(fb\.length\) \{ lastWriteErr\.current = 'fiblock';/);
  assert.match(src, /else if \(k === 'fiblock'\) say\('لم يُحفظ — ' \+ lastFiMsg\.current, 'no'\);/);
});

// ═══ ٢) المفعّل: الثابت بعد إنشائه ═══
test('المفعّل: حذف/تعديل الثابت مرفوض لكل الأدوار، والإلغاء للمالك والمالية والإدارة العليا وحدهم، والملغى لا يُمس', () => {
  const org = FI(org0()), B = ops0();
  const fixed = [['ledgerEntries', 'le1'], ['ledgerEntries', 'pm1'], ['closingInvPays', 'cip1'], ['appSettlements', 'as1'], ['advances', 'ad1'], ['advances', 'ad4']];
  for (const role of ['system_admin', 'head_office', 'accountant', 'finance_department', 'general_management', 'branch_manager', undefined])
    for (const [k, id] of fixed) {
      assert.deepEqual(why(E.fiBlock(org, role, B, del(B, k, id))), [k + ':' + id + ':delete'], role + ' ' + id + ' حذف');
      assert.deepEqual(why(E.fiBlock(org, role, B, edit(B, k, id, { note: 'تعديل' }))), [k + ':' + id + ':edit'], role + ' ' + id + ' تعديل'); }
  // قيد الرواتب لا يُلغى منفردًا (قرار المالك 3: الشهر كاملًا معًا)
  assert.deepEqual(why(E.fiBlock(org, 'system_admin', B, edit(B, 'ledgerEntries', 'le1', voidOf(B.ledgerEntries[0])))), ['ledgerEntries:le2:partial']);
  for (const [k, id] of fixed.filter(([, i]) => i !== 'le1')) { const V = edit(B, k, id, voidOf(B[k].find(x => x.id === id)));
    for (const role of E.OPST_VOID_ROLES) assert.deepEqual(E.fiBlock(org, role, B, V), [], role + ' يلغي ' + id);
    for (const role of ['head_office', 'accountant', 'cost_controller', 'branch_manager']) assert.deepEqual(why(E.fiBlock(org, role, B, V)), [k + ':' + id + ':role'], role + ' لا يلغي');
    // إلغاء ناقص: بلا سبب كافٍ أو مع تغيير مبلغ ⇒ تعديل
    assert.deepEqual(why(E.fiBlock(org, 'system_admin', B, edit(B, k, id, { ...voidOf(B[k].find(x => x.id === id)), voidReason: 'خطأ' }))), [k + ':' + id + ':edit']);
    assert.deepEqual(why(E.fiBlock(org, 'system_admin', B, edit(B, k, id, { ...voidOf(B[k].find(x => x.id === id)), amount: 9 }))), [k + ':' + id + ':edit']);
    // الملغى: لا تعديل ولا حذف ولا «إعادة تفعيل» — لأي دور
    const VV = V, back = edit(VV, k, id, { status: undefined });
    for (const role of ['system_admin', 'accountant']) {
      assert.deepEqual(why(E.fiBlock(org, role, VV, del(VV, k, id))), [k + ':' + id + ':voided']);
      assert.deepEqual(why(E.fiBlock(org, role, VV, back)), [k + ':' + id + ':voided']); }
    assert.deepEqual(E.fiBlock(org, 'accountant', VV, { ...VV }), [], 'بلا تغيير ⇒ لا شيء'); }
  // الإنشاء مسموح، وترتيب المصفوفة لا يهم، والنسخة المكررة بالمعرّف نفسه (تصحيح خطأ حفظ) لا تُعد حذفًا
  assert.deepEqual(E.fiBlock(org, 'accountant', B, { ...B, ledgerEntries: [{ id: 'new', partnerKey: 'sup:s1', date: '2026-11-29', src: 'manual', debit: 1, credit: 0 }, ...B.ledgerEntries] }), []);
  assert.deepEqual(E.fiBlock(org, 'accountant', B, { ...B, ledgerEntries: [...B.ledgerEntries].reverse() }), []);
  assert.deepEqual(E.fiBlock(org, 'system_admin', { ...B, closingInvPays: [B.closingInvPays[0], B.closingInvPays[0]] }, B), [], 'إزالة المكرر بالمعرّف نفسه');
  // خارج النطاق: الالتزامات الثابتة ومبيعات المنتجات (قرار المالك)
  assert.deepEqual(E.fiBlock(org, 'cashier', B, { ...B, fixedExpenses: [], productSales: [] }), []);
  // علامات العرض (_*) ليست محتوى
  assert.deepEqual(E.fiBlock(org, 'accountant', B, edit(B, 'ledgerEntries', 'le1', { _flag: 1 })), []);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'accountant', B, del(B, 'ledgerEntries', 'le1'))), /^قيد في دفتر الشركاء والرواتب: السجل ثابت بعد إنشائه/);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'accountant', B, edit(B, 'advances', 'ad1', voidOf(B.advances[0])))), /للمالك أو المالية أو الإدارة العليا/);
});

// ═══ ٣) قاعدة شهر الرواتب ═══
test('الخصم/الإضافي/المكافأة: يُعدَّل ويُحذف حتى صرف رواتب الشهر ثم يثبت لكل الموظفين (قرار المالك 2)، ولا يُلغى بأثر رجعي — تسوية في الشهر التالي (قرار المالك 1)', () => {
  const org = FI(org0()), B = ops0();
  assert.equal(E.fiClass('advances', B.advances[1]), 'month'); assert.equal(E.fiClass('advances', B.advances[0]), 'fixed'); assert.equal(E.fiClass('advances', B.advances[3]), 'fixed');
  assert.deepEqual(E.fiBlock(org, 'head_office', B, del(B, 'advances', 'ad2')), [], 'قبل الصرف: الحذف كما كان');
  assert.deepEqual(E.fiBlock(org, 'head_office', B, edit(B, 'advances', 'ad3', { amount: 150 })), []);
  const P = { ...B, ledgerEntries: [payout('e1', 3250), ...B.ledgerEntries] };
  assert.equal(E.fiPaidMonth(P, '2026-11'), true); assert.equal(E.fiPaidMonth(P, '2026-12'), false);
  assert.deepEqual(why(E.fiBlock(org, 'head_office', P, del(P, 'advances', 'ad2'))), ['advances:ad2:delete'], 'بعد صرف الشهر');
  assert.deepEqual(why(E.fiBlock(org, 'head_office', P, edit(P, 'advances', 'ad2', { amount: 10 }))), ['advances:ad2:edit']);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'head_office', P, del(P, 'advances', 'ad2'))), /صُرفت رواتب شهره — .*يُصحَّح بتسوية في مسير الشهر التالي/);
  assert.deepEqual(why(E.fiBlock(org, 'head_office', P, edit(P, 'advances', 'ad3', { amount: 150 }))), ['advances:ad3:edit'], 'e2 بلا قيد صرف (صافيه صفر مثلًا) ⇒ ثابت أيضًا (مستوى الشهر)');
  assert.equal(E.fiHeld(org, P, 'advances', P.advances[1]), true); assert.equal(E.fiHeld(org, P, 'advances', P.advances[2]), true);
  // لا إلغاء بأثر رجعي لبند شهر مصروف — ولا للسلفة النقدية فيه (للأدوار الثلاثة أيضًا)
  for (const [i, id] of [[1, 'ad2'], [0, 'ad1']]) assert.deepEqual(why(E.fiBlock(org, 'finance_department', P, edit(P, 'advances', id, voidOf(P.advances[i])))), ['advances:' + id + ':paid']);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'system_admin', P, edit(P, 'advances', 'ad2', voidOf(P.advances[1])))), /لا يُلغى بأثر رجعي؛ يُصحَّح بتسوية في مسير الشهر التالي/);
  // التسوية: بند جديد في أول شهر غير مصروف بمرجع الأصل — إضافة = مكافأة، خصم = discount، والأصل كما هو
  const adj = E.fiAdjItem(P, P.advances[1], 'add', 50, 'جزاء بالخطأ', 'مالية', 'adj1', '2026-12-02T08:00:00Z');
  assert.deepEqual([adj.type, adj.amount, adj.month, adj.date, adj.adjOf, adj.employeeId], ['bonus', 50, '2026-12', '2026-12-01', 'ad2', 'e1']);
  assert.equal(E.fiAdjItem(P, P.advances[2], 'cut', 20, 'x', 'م', 'adj2').type, 'discount');
  const P2 = { ...P, ledgerEntries: [{ ...payout('e1', 1), id: 'po_dec', month: '2026-12' }, ...P.ledgerEntries] };
  assert.equal(E.fiAdjMonth(P2, '2026-11'), '2027-01', 'الشهر التالي مصروف أيضًا ⇒ أول شهر غير مصروف');
  assert.deepEqual(E.fiBlock(org, 'head_office', P, { ...P, advances: [adj, ...P.advances] }), [], 'التسوية إنشاء');
  const r2 = E.payrollRowsOf(org0(), [adj, ...P.advances], org0().employees, '2026-12')[0];
  assert.equal(r2.bonus, 50, 'تدخل مسير الشهر التالي إضافةً');
  const PV = { ...P, ledgerEntries: P.ledgerEntries.map(x => x.id === 'po_e1' ? voidOf(x) : x) };
  assert.equal(E.fiPaidMonth(PV, '2026-11'), false, 'الصرف الملغى لا يُثبّت الشهر');
  assert.deepEqual(E.fiBlock(org, 'head_office', PV, del(PV, 'advances', 'ad2')), []);
});

// ═══ ٤) الملغى خارج المحرك ═══
test('الملغى خارج المحرك بالهللة: الدفاتر وكشوف الجهات والمسير والمتبقي على الفواتير والاستحقاق التلقائي', () => {
  const org = org0(), B = ops0();
  const kinds = [['advances', 'ad1'], ['ledgerEntries', 'le1'], ['closingInvPays', 'cip1'], ['appSettlements', 'as1'], ['advances', 'ad2']];
  for (const [k, id] of kinds) {
    const V = edit(B, k, id, voidOf(B[k].find(x => x.id === id))), D = del(B, k, id);
    const A = E.buildAccounting(org, V), A0 = E.buildAccounting(org, D);
    assert.deepEqual(A.entries, A0.entries, k + ' الملغى = غير المسجَّل'); assert.equal(A.balanced, true);
    const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); }));
    assert.equal(Object.values(t).reduce((a, b) => a + b, 0), 0, k + ' متوازن بالهللة');
    assert.equal(J(E.buildPartners(org, V)), J(E.buildPartners(org, D)), k + ' كشوف الجهات'); }
  // المسير: الجزاء الملغى لا يُخصم
  const V2 = edit(B, 'advances', 'ad2', voidOf(B.advances[1]));
  assert.equal(E.payrollRowsOf(org, V2.advances, org.employees, '2026-11')[0].cuts, 0);
  assert.equal(E.payrollRowsOf(org, B.advances, org.employees, '2026-11')[0].cuts, 50);
  // المتبقي على الفاتورة: السداد المركزي الملغى لا يُخصم
  const cip = [{ id: 'c1', alloc: [['inv1', 300]] }];
  assert.equal(E.invRemCtx({ closingInvPays: cip }).al.inv1, 300); assert.equal(E.invRemCtx({ closingInvPays: [voidOf(cip[0])] }).al.inv1, undefined);
  // الاستحقاق الملغى لا يمنع إعادة الترحيل التلقائي، والمعرّف الجديد لا يصطدم بالملغى
  const led = [voidOf({ id: 'le_acc_e1_2026-11', partnerKey: 'emp:e1', kind: 'salary_accrual', month: '2026-11', date: '2026-11-28', credit: 4000, debit: 0 })];
  const pa = E.payrollAccrualApply({ advances: [], ledgerEntries: led }, org, '2026-11');
  assert.deepEqual(pa.entries.map(e => e.id), ['le_acc_e1_2026-11_v2', 'le_acc_e2_2026-11']);
  assert.equal(E.payrollAccrualApply({ advances: [], ledgerEntries: [{ ...led[0], status: undefined }] }, org, '2026-11').entries.length, 0, 'غير الملغى يمنع كما كان');
  // مخصص نهاية الخدمة: الترحيل الملغى خارج الرصيد
  const eo = { id: 'eo1', kind: 'eos_open', month: '2026-01', date: '2026-01-01', lines: [{ empId: 'e1', amt: 1000 }] }, ea = { id: 'ea1', kind: 'eos_accrual', month: '2026-02', date: '2026-02-28', lines: [{ empId: 'e1', amt: 100 }] };
  assert.equal(E.eosState({ ledgerEntries: [eo, ea] }).bal.e1, 1100); assert.equal(E.eosState({ ledgerEntries: [eo, voidOf(ea)] }).bal.e1, 1000);
  assert.equal(E.eosState({ ledgerEntries: [eo, voidOf(ea)] }).months.has('2026-02'), false, 'الشهر الملغى يُعاد ترحيله');
});

test('القيد العكسي لحركة الشريك: حركة معاكسة بمرجع الأصل، مرة واحدة، وللحركات بلا نوع فقط', () => {
  const B = ops0(), e = B.ledgerEntries[2];
  const rv = E.fiReversal(e, '2026-12-02', 'مالية', 'تصحيح', '2026-12-02T08:00:00Z', B);
  assert.deepEqual(rv, { id: 'rev_pm1_1', partnerKey: 'sup:s1', date: '2026-12-02', desc: 'قيد عكسي: حركة يدوية — تصحيح', src: 'manual', revOf: 'pm1', debit: 250, credit: 0, by: 'مالية', at: '2026-12-02T08:00:00Z' });
  assert.equal(E.fiRevOk(B, e), true); assert.equal(E.fiRevOk({ ledgerEntries: [rv, ...B.ledgerEntries] }, e), false, 'مرة واحدة');
  assert.equal(E.fiRevOk(B, B.ledgerEntries[0]), false, 'قيد الرواتب لا يُعكس بحركة شريك — إلغاء/قيد يدوي');
  assert.equal(E.fiRevOk(B, rv), false, 'العكس لا يُعكس');
  assert.deepEqual(E.fiBlock(FI(org0()), 'accountant', B, { ...B, ledgerEntries: [rv, ...B.ledgerEntries] }), [], 'العكس إنشاء — لا يمسه الحارس');
  // (مجلس 6) إلغاء العكس ثم عكس جديد: معرّف حر rev_<id>_2 بلا اصطدام، والحارس يقبل
  const B1 = { ...B, ledgerEntries: [voidOf(rv), ...B.ledgerEntries] };
  assert.equal(E.fiRevOk(B1, e), true, 'العكس الملغى ⇒ يُعكس من جديد');
  const rv2 = E.fiReversal(e, '2026-12-03', 'مالية', 'تصحيح ثانٍ', '2026-12-03T08:00:00Z', B1);
  assert.equal(rv2.id, 'rev_pm1_2');
  assert.deepEqual(E.fiBlock(FI(org0()), 'system_admin', B1, { ...B1, ledgerEntries: [rv2, ...B1.ledgerEntries] }), []);
  assert.match(fs.readFileSync('mods/inv/Partners.jsx', 'utf8'), /return le && le\.revOf \? null : fiRevOk\(ops, le\)/, 'لا «معكوسة» على صف العكس نفسه');
});

// ═══ ٥) مسارات الواجهة + تجاوزها ═══
test('كل مسار في الواجهة: الإلغاء بدل الحذف مفعّلًا (والحذف كما كان مطفأً)، ومسار يتجاوزها يمسكه الحارس', () => {
  const rd = (f) => fs.readFileSync(f, 'utf8');
  const pt = rd('mods/inv/Partners.jsx');
  assert.match(pt, /canEdit && fiOn && t\.entryId[\s\S]*?reverseEntry\(t\.entryId\)\} data-fi-rev>قيد عكسي[\s\S]*?voidEntry\(t\.entryId\)\} data-fi-void>\{fiVoidLbl\(\)\}[\s\S]*?: \(t\.src === 'manual' \|\| t\.src === 'open'\) && canEdit\n\s*\? <button className="btn sm gh" onClick=\{\(\) => delEntry\(t\.entryId\)\} title="حذف">/, 'Partners: إلغاء/قيد عكسي مفعّلًا، والحذف مطفأً');
  assert.match(pt, /fiVoidApply\(d, 'ledgerEntries', \[entryId\], me\.name, why\)/);
  const py = rd('mods/hr/Payroll.jsx');
  assert.match(py, /fiOn && <td>\{fiAdvPaid\(ops, a\) \? <span[\s\S]*?\{FI_ADJ_HINT\}[\s\S]*?data-fi-adj>تسوية<\/button>\}<\/span>\n\s*: fiHeld\(org, ops, 'advances', a\) \? <button[^>]*onClick=\{\(\) => voidAdv\(a\)\} data-fi-void-adv/);
  for (const [f, re] of [['mods/hr/Leaves.jsx', /fiHeld\(org, ops, 'advances', a\)\)\) return say\(FI_MONTH_MSG/], ['mods/hr/Rewards.jsx', /a\.rewardId === r\.id && fiHeld\(org, ops, 'advances', a\)/],
    ['mods/hr/Corrective.jsx', /a\.correctiveId === r\.id && fiHeld\(org, ops, 'advances', a\)/], ['mods/hr/OvertimeSheet.jsx', /fiHeld\(org, ops, 'advances', a\)\)\) return say\(FI_MONTH_MSG/],
    ['mods/inv/Suppliers.jsx', /if \(finImmutOn\(org\) && invAllocPaid\(inv\)\) return say/], ['mods/acct/MizanMerge.jsx', /closingInvPays: fiOn \? fiVoidApply\(d, 'closingInvPays'/], ['mods/admin/SystemPanel.jsx', /if \(finImmutOn\(org\)\) return say\('إعادة التهيئة المحاسبية/]])
    assert.match(rd(f), re, f);
  // المرشّحات تُبقي الملغى (لا تحذفه بصمت ثم يرفضها الحارس)
  assert.match(rd('mods/hr/Leaves.jsx'), /filter\(a => a\.leaveId !== r\.id \|\| fiVoided\(a\)\) \}\),/);
  assert.match(rd('mods/hr/OvertimeSheet.jsx'), /filter\(a => fiVoided\(a\) \|\| !\(a\.type === 'overtime'/);
  // التجاوز: نداء commit بمُعدِّل الحذف القديم (Partners.delEntry / Leaves.cancel / Suppliers.delInv / Mizan.undo) ⇒ الحارس يرفضه
  const org = FI(org0()), B = ops0(), P = { ...B, ledgerEntries: [payout('e1', 3250), ...B.ledgerEntries] };
  const bypass = [
    ['Partners.delEntry', (d) => ({ ...d, ledgerEntries: (d.ledgerEntries || []).filter(e => e.id !== 'pm1') }), 'ledgerEntries:pm1:delete'],
    ['Corrective.revert', (d) => ({ ...d, advances: (d.advances || []).filter(a => a.correctiveId !== 'cr1') }), 'advances:ad2:delete'],
    ['Suppliers.delInv', (d) => ({ ...d, closingInvPays: (d.closingInvPays || []).map(p => ({ ...p, refId: 'inv2' })) }), 'closingInvPays:cip1:edit'],
    ['MizanMerge.undo', (d) => ({ ...d, closingInvPays: [] }), 'closingInvPays:cip1:delete'],
    ['Accounting.astl', (d) => ({ ...d, appSettlements: d.appSettlements.map(s => ({ ...s, deposit: 1 })) }), 'appSettlements:as1:edit']];
  for (const [n, mut, w] of bypass) assert.deepEqual(why(E.fiBlock(org, 'system_admin', P, mut(JSON.parse(J(P))))), [w], n);
  assert.deepEqual(E.fiBlock(org0(), 'system_admin', P, bypass[0][1](P)), [], 'مطفأ ⇒ الحذف كما كان');
});

// ═══ ٦) بوابة النسخ ↔ الثبات ═══
test('بوابة المفتاحين: تفعيل نسخ الخزينة يتطلب الثبات، وإطفاء الثبات يطفئ النسخ معه، والبطاقة لمسؤول النظام بتأكيد وتدقيق', () => {
  const o = org0(), at = '2026-11-29T12:00:00Z';
  assert.equal(E.fiTrsToggleOrg(o, true, at), null, 'الثبات مطفأ ⇒ لا تفعيل للنسخ');
  const f = E.fiToggleOrg(o, true, at); assert.deepEqual(f.finImmut, { on: true, since: at }); assert.equal(E.opstOn(f), false, 'تفعيل الثبات لا يمس النسخ');
  const t = E.fiTrsToggleOrg(f, true, at); assert.equal(E.opstOn(t), true);
  const off = E.fiToggleOrg(t, false, at); assert.equal(E.finImmutOn(off), false); assert.equal(E.opstOn(off), false, 'إطفاء الثبات يطفئ النسخ');
  assert.equal(off.opsRecords.trs.since, t.opsRecords.trs.since); assert.equal(off.opsRecords.trs.offAt, at);
  assert.equal(E.opstOn(E.fiTrsToggleOrg(t, false, at)), false, 'إطفاء النسخ وحده مسموح'); assert.equal(E.finImmutOn(E.fiTrsToggleOrg(t, false, at)), true);
  assert.deepEqual(E.fiToggleOrg(org0(), false, at).opsRecords, undefined, 'إطفاء بلا نسخ لا يضيف حقلًا');
  const sm = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8');
  assert.match(sm, /export function FinImmutCard\(\{ org, commitOrg, say, isAdm \}\) \{[\s\S]*?if \(!isAdm\) return null;[\s\S]*?window\.confirm\([\s\S]*?commitOrg\(o => fiToggleOrg\(o, !on\),\s*\{ actionType: 'settings', targetType: 'system_settings', targetId: 'finImmut'/);
  assert.match(sm, /if \(!on && !finImmutOn\(org\)\) return say\(FI_TRS_NEED_MSG, 'no'\);/); assert.match(sm, /commitOrg\(o => fiTrsToggleOrg\(o, !on\) \|\| o,/);
  assert.match(sm, /<FinImmutCard org=\{org\} commitOrg=\{commitOrg\} say=\{say\} isAdm=\{isAdm\} \/>\n\s*\) \},\n\s*\{ id: 'trsrec'[^\n]*\n\s*<TrsRecordsCard/);   // v56.124: كل بطاقة عنصر في MT_ITEMS بالترتيب نفسه
});

// ═══ ٧) النسخ إلى ops_rec ═══
test('النسخ: الإلغاء في الملف ⇒ إلغاء السجل بسببه (voidData)، والثابت لا يُعدَّل، والسلفة النقدية «fixed»', () => {
  const B = ops0(), c = { f: { serverTimestamp: () => 'T', increment: (n) => ({ inc: n }) }, email: 'u@test.com' };
  const A = edit(B, 'ledgerEntries', 'le1', voidOf(B.ledgerEntries[0]));
  const P = E.opstPlan(B, A);
  assert.deepEqual(P.W.map(w => w.kind + ':' + w.op + ':' + w.x.id), ['ledgerEntries:void:le1']);
  const pl = E.opsrPayload(c, 'ledgerEntries', 'void', P.W[0].x, P.W[0].v);
  assert.deepEqual(JSON.parse(pl.voidData), { why: 'void', at: '2026-11-29T10:00:00Z', by: 'مالية', reason: 'إدخال خاطئ مكرر' });
  assert.equal(JSON.parse(E.opsrPayload(c, 'ledgerEntries', 'void', B.ledgerEntries[0]).voidData).why, 'src-del', 'الحذف القديم كما كان');
  assert.equal(E.opsrStatus('advances', B.advances[0]), 'fixed'); assert.equal(E.opsrStatus('advances', B.advances[3]), 'fixed'); assert.equal(E.opsrStatus('advances', B.advances[1]), 'active');
  assert.equal(E.opsrStatus('ledgerEntries', voidOf(B.ledgerEntries[0])), null);
  assert.equal(E.opstPlan(B, edit(B, 'closingInvPays', 'cip1', { amount: 1 })).skip.length, 1, 'تعديل الثابت يُتخطى');
});

// ═══ ٨) سبب فشل حفظ الإعدادات (بلاغ الإنتاج) ═══
test('حفظ الإعدادات: السبب والإرشاد بالعربية لكل رمز — بدل «أعد المحاولة» وحدها', () => {
  const B = 'تعذّر حفظ الإعدادات سحابياً';
  assert.equal(E.cloudSaveErrMsg(B, { code: 'permission-denied' }), B + ' — السبب: رفض الخادم الحفظ (صلاحية — قد تتطلب القواعد جلسة بالتحقق بخطوتين) (رمز: permission-denied) — سجّل الدخول بالتحقق بخطوتين ثم أعد المحاولة، وإن تكرر فراجع صلاحية حسابك مع مسؤول النظام');
  assert.equal(E.cloudSaveErrMsg(B, { code: 'resource-exhausted' }), B + ' — السبب: نفدت حصة قاعدة البيانات اليومية (رمز: resource-exhausted) — تتجدد قرابة 11:00 صباحًا — أعد المحاولة بعدها');
  assert.equal(E.cloudErrCode({ code: 'invalid-argument', msg: 'Document exceeds the maximum allowed size of 1,048,576 bytes' }), 'too-large');
  assert.match(E.cloudSaveErrMsg(B, { code: 'invalid-argument', msg: 'Document exceeds the maximum allowed size' }), /المستند أكبر من الحد المسموح في قاعدة البيانات \(رمز: too-large\)/);
  assert.match(E.cloudSaveErrMsg(B, { code: 'unavailable' }), /لا اتصال بالخادم \(رمز: unavailable\) — تحقق من الاتصال/);
  assert.match(E.cloudSaveErrMsg(B, { code: 'firestore/permission-denied' }), /\(رمز: permission-denied\)/);
  assert.equal(E.cloudSaveErrMsg(B, { code: 'weird' }), B + ' — (رمز: weird) — أعد المحاولة');
  assert.equal(E.cloudSaveErrMsg(B, null), B + ' — أعد المحاولة');
  const app = fs.readFileSync('App.jsx', 'utf8'), st = fs.readFileSync('storage.js', 'utf8');
  assert.match(app, /else if \(r === 'fail'\) \{ failErr = cloud\.lastError; break; \}\n\s*\}\n\s*if \(!saved\) \{ say\(cloudSaveErrMsg\('تعذّر حفظ الإعدادات سحابياً', failErr\), 'no'\); return false; \}/);
  assert.match(st, /msg: String\(\(e && e\.message\) \|\| ''\)\.slice\(0, 200\) \};/);
});

// ═══ ٩) ملاحظات المراجعة ═══
test('ملاحظات المراجعة: amtH خارج orShape العام، و«إعادة المحاولة» لا ترسل أثناء تحميل جارٍ، والتحميل الكامل يمرّر side', async () => {
  for (const f of ['firestore.rules', 'firestore.tenant.rules']) { const s = fs.readFileSync(f, 'utf8'), g = s.slice(s.indexOf('function orShape('), s.indexOf('function orShapeDs('));
    assert.ok(!/hasOnly\(\[[^\]]*'amtH'/.test(g) && !g.includes("d.amtH"), f + ': orShape العام بلا amtH'); assert.match(s.slice(s.indexOf('function orShapeDs(')), /hasOnly\(\[[^\]]*'amtH'/, f + ': أمر الصرف يحمله'); }
  // التحميل الكامل: سجل خارج النطاق يطلبه المستدعي (side) يعود كما في التزايدي
  globalThis.localStorage = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } };
  const docs = [{ id: 'a', kind: 'k', in: true }, { id: 'b', kind: 'k', in: false, pin: true }, { id: 'c', kind: 'k', in: false }];
  const snap = { docs: docs.map(d => ({ id: d.id, data: () => d })) };
  const c = { f: { getDocs: async () => snap, Timestamp: { fromMillis: (n) => n } } };
  const R = await E.p3IncLoad(c, { key: 'k79', full: [{}], since: () => [], keep: (r) => r.in, side: (r) => !!r.pin, forceFull: true });
  assert.deepEqual(R.list.map(r => r.id), ['a']); assert.deepEqual((R.side || []).map(r => r.id), ['b']);
  const R2 = await E.p3IncLoad(c, { key: 'k79b', full: [{}], since: () => [], keep: (r) => r.in, forceFull: true }); assert.equal(R2.side, undefined, 'بلا side ⇒ بلا حقل');
  delete globalThis.localStorage;
  assert.equal(E.opsrBusy(), false);
  let kicked = 0; E.opsrOnKick(() => { kicked++; }); assert.equal(E.opsrRetry(), true); assert.equal(kicked, 1); E.opsrOnKick(null);
  const app = fs.readFileSync('App.jsx', 'utf8');
  assert.match(app, /const opsrRetry = \(\) => \{ if \(_opsrBusy\) return false;/);
  assert.match(app, /if \(_opsrBusy\) return \{ busy: true, err: 'busy' \};/); assert.match(app, /\} finally \{ _opsrBusy = false; \}/);
  assert.match(app, /if \(V && V\.busy\) return;/, 'التحميل المتداخل لا يمسح العرض');
});

// ═══ ١٠) بعد المراجعتين: قرارات المالك 3 و4 والمجلس 5 و7 والأمان 8 ═══
const bal = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = (t[l.code] || 0) + Math.round((l.debit - l.credit) * 100); })); Object.keys(t).forEach(k => { if (!t[k]) delete t[k]; }); return t; };
test('(قرار المالك 3) إلغاء رواتب الشهر كاملًا: الأدوار الثلاثة، فترة مفتوحة، بلا تسوية بنكية بعد الصرف؛ لا إلغاء لموظف واحد؛ والإلغاء ثم إعادة الترحيل = الأصل بالهللة', () => {
  const org = FI(org0()), B = { ...ops0(), ledgerEntries: [payout('e1', 3950), ...ops0().ledgerEntries] };
  assert.deepEqual(E.fiPayMonthIds(B, '2026-11'), ['po_e1', 'le1', 'le2']);
  assert.equal(E.fiPayMonthBlock(org, B, '2026-11', 'accountant'), E.FI_ROLE_MSG);
  assert.equal(E.fiPayMonthBlock(org, B, '2026-11', 'head_office'), E.FI_ROLE_MSG);
  for (const r of E.OPST_VOID_ROLES) assert.equal(E.fiPayMonthBlock(org, B, '2026-11', r), '', r);
  assert.match(E.fiPayMonthBlock(org, B, '2026-10', 'system_admin'), /لا قيود رواتب/);
  assert.match(E.fiPayMonthBlock({ ...org, periodLocks: { lockedThrough: '2026-11' } }, B, '2026-11', 'system_admin'), /مقفل محاسبيًا/);
  const V = E.fiPayMonthVoid(B, '2026-11', 'مالية', 'خطأ في المسير', '2026-12-03T08:00:00Z');
  assert.deepEqual(V.ledgerEntries.filter(E.fiVoided).map(x => x.id), ['po_e1', 'le1', 'le2']); assert.equal(V.ledgerEntries.find(x => x.id === 'pm1').status, undefined, 'حركة الشريك لا تُمس');
  assert.deepEqual(E.fiBlock(org, 'system_admin', B, V), []);
  assert.deepEqual(why(E.fiBlock(org, 'accountant', B, V)).map(x => x.split(':')[2]), ['role', 'role', 'role']);
  // لا إلغاء لموظف واحد (ولا للصرف وحده)
  assert.deepEqual(why(E.fiBlock(org, 'system_admin', B, edit(B, 'ledgerEntries', 'po_e1', voidOf(B.ledgerEntries[0])))).sort(), ['ledgerEntries:le1:partial', 'ledgerEntries:le2:partial']);
  // بعد الإلغاء: الشهر غير مصروف (البنود تُعدَّل)، والمحرك كأن لا رواتب
  assert.equal(E.fiPaidMonth(V, '2026-11'), false);
  const noPay = { ...B, ledgerEntries: B.ledgerEntries.filter(x => x.id === 'pm1') };
  assert.deepEqual(bal(E.buildAccounting(org0(), V)), bal(E.buildAccounting(org0(), noPay)));
  // إعادة الترحيل بمعرّفات جديدة = الأصل حرفيًا بالهللة (قيود المحرك مجمّعة بالشهر)
  const RE = { ...V, ledgerEntries: [{ ...B.ledgerEntries[0], id: 'po_e1b' }, { ...B.ledgerEntries[1], id: 'le1b' }, { ...B.ledgerEntries[2], id: 'le2b' }, ...V.ledgerEntries] };
  assert.deepEqual(E.buildAccounting(org0(), RE).entries, E.buildAccounting(org0(), B).entries, 'إعادة الترحيل = الأصل');
  assert.deepEqual(E.fiBlock(org, 'head_office', V, RE), [], 'إعادة الترحيل إنشاء');
  // حارس التسوية البنكية: تسوية لحساب الصرف بتاريخ الصرف أو بعده ⇒ لا إلغاء (في الشاشة والحارس)
  const BR = { ...B, bankRecs: [{ id: 'br1', acc: '1201', date: '2026-12-05' }] };
  assert.match(E.fiPayMonthBlock(org, BR, '2026-11', 'system_admin'), /داخل تسوية بنكية معتمدة للحساب 1201 حتى 2026-12-05/);
  assert.deepEqual(why(E.fiBlock(org, 'system_admin', BR, { ...E.fiPayMonthVoid(BR, '2026-11', 'م', 'خطأ في المسير'), bankRecs: BR.bankRecs })), ['ledgerEntries:po_e1:rec']);
  for (const br of [[{ acc: '1201', date: '2026-11-30' }], [{ acc: '1101', date: '2026-12-31' }]]) assert.equal(E.fiPayMonthBlock(org, { ...B, bankRecs: br }, '2026-11', 'system_admin'), '', J(br));
  assert.equal(E.fiPayMonthBlock(org, { ...B, bankRecs: [{ date: '2026-12-01' }] }, '2026-11', 'system_admin') !== '', true, 'تسوية بلا حساب = البنك التجميعي 1201');
  const src = fs.readFileSync('mods/hr/Payroll.jsx', 'utf8');
  assert.match(src, /fiOn && fiCanVoid\(me\.role\) && \(accrualPosted \|\| payoutPosted\) && <button[^>]*onClick=\{voidPayMonth\} data-fi-paymonth/);
  assert.match(src, /const why0 = fiPayMonthBlock\(org, ops, month, me\.role\); if \(why0\) return say\(why0, 'no'\);[\s\S]*?commit\(d => fiPayMonthVoid\(d, month, me\.name, why\)/);
});

test('(مجلس 7) حارس التسوية البنكية: لا إلغاء لحركة نقدية مؤرخة في/قبل آخر تسوية لحسابها — السداد المركزي والتسويات والسلفة البنكية', () => {
  const org = FI(org0()), B = { ...ops0(), bankRecs: [{ id: 'r1', acc: '1201', date: '2026-11-30' }] };
  for (const [k, id] of [['closingInvPays', 'cip1'], ['appSettlements', 'as1'], ['advances', 'ad1']])
    assert.deepEqual(why(E.fiBlock(org, 'system_admin', B, edit(B, k, id, voidOf(B[k].find(x => x.id === id))))), [k + ':' + id + ':rec'], k);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'system_admin', B, edit(B, 'closingInvPays', 'cip1', voidOf(B.closingInvPays[0])))), /داخل تسوية بنكية معتمدة/);
  assert.match(E.fiRecMsg(B, 'closingInvPays', B.closingInvPays[0]), /^الحركة بتاريخ 2026-11-06 داخل تسوية بنكية معتمدة للحساب 1201 حتى 2026-11-30/);
  const O = { ...B, bankRecs: [{ acc: '1201', date: '2026-11-05' }, { acc: '1202', date: '2026-12-31' }] };
  for (const [k, id] of [['closingInvPays', 'cip1'], ['appSettlements', 'as1']]) assert.deepEqual(E.fiBlock(org, 'system_admin', O, edit(O, k, id, voidOf(O[k].find(x => x.id === id)))), [], k + ' بعد التسوية/حساب آخر');
  assert.equal(E.fiCashAcc('advances', { type: 'advance', paymentMethod: 'cash' }), '', 'صندوق الفرع بلا تسوية بنكية');
  assert.equal(E.fiCashAcc('advances', { type: 'discount' }), ''); assert.equal(E.fiCashAcc('ledgerEntries', { kind: 'salary_accrual' }), '');
  assert.equal(E.fiCashAcc('closingInvPays', { fund: '1101' }), '1101');
});

test('(قرار المالك 4) «إعادة تخصيص» السداد المركزي: إلغاء + مثله على الفاتورة المختارة في حفظ واحد — الدفاتر نفسها بالهللة، ولأدوار السداد', () => {
  const org = FI(org0()), at = '2026-12-02T08:00:00Z';
  const B = { invoices: [{ id: 'i1', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'A1', amount: 300, date: '2026-11-02' }, { id: 'i2', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'A2', amount: 300, date: '2026-11-03' }],
    closingInvPays: [{ id: 'mzp-1', refId: 'mizan:1', supplierId: 's1', amount: 120, date: '2026-11-06', fund: '1201', alloc: [['i1', 100], ['iX', 20]], by: 'م', at: '2026-11-06T09:00:00Z' }] };
  const R = E.fiReallocApply(B, 'i1', 'i2', 'محاسب', at, 'A2');
  assert.equal(R.n, 1); const nw = R.next.closingInvPays[0], old = R.next.closingInvPays[1];
  assert.deepEqual([nw.id, nw.amount, nw.date, nw.fund, nw.reOf, nw.supplierId], ['mzp-1_r_1', 120, '2026-11-06', '1201', 'mzp-1', 's1']);
  assert.deepEqual(nw.alloc, [['i2', 100], ['iX', 20]]); assert.deepEqual([old.status, old.voidReason], ['void', 'إعادة تخصيص إلى A2']);
  for (const role of E.OPST_VOID_ROLES) assert.deepEqual(E.fiBlock(org, role, B, R.next), [], role + ': صافي نقدي صفر');
  for (const role of ['head_office', 'accountant']) assert.deepEqual(why(E.fiBlock(org, role, B, R.next)), ['closingInvPays:mzp-1:role'], role + ' — قرار المجلس (ج): الأدوار الثلاثة وحدها');
  assert.deepEqual(E.fiBlock(org, 'finance_department', { ...B, bankRecs: [{ acc: '1201', date: '2026-12-31' }] }, { ...R.next, bankRecs: [{ acc: '1201', date: '2026-12-31' }] }), [], 'ولو داخل تسوية بنكية');
  // الدفاتر بالهللة نفسها، والمتبقي ينتقل
  assert.deepEqual(bal(E.buildAccounting(org0(), R.next)), bal(E.buildAccounting(org0(), B)));
  const c0 = E.invRemCtx(B), c1 = E.invRemCtx(R.next); assert.deepEqual([c0.al.i1, c0.al.i2, c1.al.i1, c1.al.i2, c1.al.iX], [100, undefined, undefined, 100, 20]);
  // بديل يختلف مبلغه/تاريخه ليس إعادة تخصيص ⇒ إلغاء عادي بقيوده
  const bad = { ...R.next, closingInvPays: [{ ...nw, amount: 119 }, old] };
  assert.deepEqual(why(E.fiBlock(org, 'head_office', B, bad)), ['closingInvPays:mzp-1:role']);
  assert.equal(E.fiReallocApply(B, 'iNone', 'i2', 'م', at).n, 0);
  const sp = fs.readFileSync('mods/inv/Suppliers.jsx', 'utf8');
  assert.match(fs.readFileSync('mods/hr/Payroll.jsx', 'utf8'), /\{FI_ADJ_HINT\}\{\['advance', 'salary_draw'\]\.includes\(a\.type\) \? ' — ' \+ FI_CASH_HINT : ''\}/);
  assert.equal(E.FI_CASH_HINT, 'وإن كان مبلغ النقد نفسه خطأً: سند قبض/صرف مستقل');
  assert.match(sp, /fiCanVoid\(me\.role\) && finImmutOn\(org\) && invAllocPaid\(i\) && <button[^>]*onClick=\{\(\) => reallocInv\(i\)\}>إعادة تخصيص/);
  assert.match(sp, /commit\(d => \{ const r = fiReallocApply\(d, inv\.id, tgt\.id, me\.name, undefined, tgt\.invoiceNo\);/);
});

test('(مجلس 5) دمج ميزان بعد إلغائه: إعادة الاستيراد تعيد السدادات بمعرّف حر، والتكرار مقابل غير الملغى، والعدد = ما حُفظ فعلًا', () => {
  const org = FI(org0()), p0 = { id: 'mzp-1', mizanId: '1', mizanBatch: 'b1', supplierId: 's1', amount: 50, date: '2026-11-06', fund: '1201', alloc: [] };
  const voided = [voidOf(p0)];
  const r = E.fiAddNew(voided, [{ ...p0, mizanBatch: 'b2' }]);
  assert.equal(r.n, 1); assert.equal(r.list[0].id, 'mzp-1_1'); assert.equal(r.list[1].status, 'void');
  assert.deepEqual(E.fiBlock(org, 'system_admin', { closingInvPays: voided }, { closingInvPays: r.list }), [], 'الملغى كما هو');
  assert.equal(E.fiAddNew([p0], [p0]).n, 0, 'غير الملغى بالمعرّف نفسه يُتخطى');
  assert.equal(E.fiAddNew([], [p0, p0]).n, 1, 'لا تكرار داخل الدفعة');
  assert.deepEqual(bal(E.buildAccounting(org0(), { closingInvPays: r.list })), bal(E.buildAccounting(org0(), { closingInvPays: [p0] })), 'الدفاتر = سداد واحد');
  const app = fs.readFileSync('App.jsx', 'utf8'), mz = fs.readFileSync('mods/acct/MizanMerge.jsx', 'utf8');
  assert.match(app, /const has = \(arr\) => new Set\(\(arr \|\| \[\]\)\.filter\(x => x && x\.mizanId && !fiVoided\(x\)\)/, 'mizanPlan: الملغى لا يمنع إعادة الاستيراد');
  assert.match(mz, /const I = fiAddNew\(d\.invoices, plan\.invoices\), P = fiAddNew\(d\.closingInvPays, plan\.payments\), Jr = fiAddNew\(d\.journalManual, plan\.journals\);/);
  assert.match(mz, /say\('تم الدمج ✓ — ' \+ cnt\.i \+ ' فاتورة و' \+ cnt\.p \+ ' سدادًا و' \+ cnt\.j \+ ' قيدًا'/);
});

test('(أمان 8) ترقية السلف النقدية المنسوخة قبل v56.79 من «نشط» إلى «ثابت»: الحالة وحدها، الفترة المفتوحة، والمطابقة بلا فرق حالة بعدها', async () => {
  const B = ops0(), S = E.OPST_SPECS.advances, k = S.key(B.advances[0]), k4 = S.key(B.advances[3]);
  const rec = (x, st) => ({ id: S.key(x), ...E.recRecord(S, x), status: st });
  const recs = [rec(B.advances[0], 'active'), rec(B.advances[3], 'fixed'), rec(B.advances[1], 'active'), rec(B.advances[2], 'active')];
  assert.equal(E.opsrCompare('advances', B.advances, recs).ok, false, 'قبل: فرق حالة');
  const P = E.opstFixPlan(B, recs, '2026-10-31'); assert.deepEqual(P, { todo: [k], locked: [], differ: [] });
  assert.deepEqual(E.opstFixPlan(B, recs, '2026-11-30'), { todo: [], locked: [k], differ: [] }, 'المقفل لا يُكتب');
  // (أمان — اختياري) سجل يختلف بغير الحالة (المحتوى) في آخر مطابقة لا يُرقّى — يُراجع أولًا
  const recsX = recs.map(x => x.id === k ? { ...x, data: x.data.replace('500', '501'), digest: '0'.repeat(64) } : x);
  assert.deepEqual(E.opstFixPlan(B, recsX, '2026-10-31'), { todo: [], locked: [], differ: [k] });
  const ops = []; const c = { email: 'a@test.com', f: { db: {}, doc: (db, col, id) => ({ col, id }), increment: (n) => ({ inc: n }), serverTimestamp: () => 'T',
    updateDoc: async (r, d) => { ops.push([r.id, d]); } } };
  const r = await E.opstFixExec(P.todo, c); assert.deepEqual([r.ok, r.fail], [1, 0]);
  assert.deepEqual(ops.map(([id, d]) => [id, Object.keys(d).sort().join(','), d.status]), [[k, 'cv,rev,status,upd,updBy', 'fixed']]);
  const after = recs.map(x => x.id === k ? { ...x, status: 'fixed' } : x);
  assert.equal(E.opsrCompare('advances', B.advances, after).ok, true, 'بعد: بلا فرق');
  assert.deepEqual(E.opsrDiffFields('advances', B.advances, after).groups, []);
  assert.ok(k4 !== k);
  const sm = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8');
  assert.match(sm, /const fixP = on && rep \? opstFixPlan\(ops, rep\.recs, lt\) : null;/);
  assert.match(sm, /\{fixP && fixP\.todo\.length > 0 && <button[^>]*onClick=\{fixRun\} data-opst-fix>/);
});

test('(مجلس بعد إعادة التحقق) إعادة الصرف بعد إلغاء الشهر بتاريخ الصرف الأصلي، والشهر الملغى غير المعاد يمنع القفل', () => {
  const org = FI(org0()), B = { ...ops0(), ledgerEntries: [payout('e1', 3950), ...ops0().ledgerEntries] };
  const V = E.fiPayMonthVoid(B, '2026-11', 'مالية', 'خطأ في المسير', '2026-12-03T08:00:00Z');
  assert.deepEqual(E.fiRepostDate(org, V, '2026-11', '2026-12-09'), { date: '2026-12-01', orig: '2026-12-01', why: '' });
  assert.deepEqual(E.fiRepostDate(org, E.fiLive(V), '2026-11', '2026-12-09').date, '2026-12-01', 'من عرض fiLive أيضًا (_fiAll)');
  assert.equal(Object.keys(E.fiLive(V)).includes('_fiAll'), false, 'غير قابل للعدّ — لا يُحفظ');
  const lk = E.fiRepostDate({ ...org, periodLocks: { lockedThrough: '2026-12' } }, V, '2026-11', '2027-01-05');
  assert.deepEqual([lk.date, lk.orig], ['', '2026-12-01']); assert.match(lk.why, /تاريخ الصرف الأصلي 2026-12-01 في فترة مقفلة — اختر تاريخ صرف في فترة مفتوحة/);
  assert.deepEqual(E.fiRepostDate(org, B, '2026-11', '2026-12-09'), { date: '2026-12-09', orig: '', why: '' }, 'بلا إلغاء ⇒ اليوم كما كان');
  // إعادة الترحيل بالتاريخ المقترح ⇒ sal-pay وsal-set بتاريخهما الأصلي، والدفاتر = الأصل
  const d = E.fiRepostDate(org, V, '2026-11').date;
  const RE = { ...V, ledgerEntries: [{ ...B.ledgerEntries[0], id: 'po2', date: d }, { ...B.ledgerEntries[1], id: 'a1b' }, { ...B.ledgerEntries[2], id: 'a2b' }, ...V.ledgerEntries] };
  const dt = (A) => A.entries.filter(e => /^sal-(pay|set):/.test(e.id)).map(e => e.id + '@' + e.date);
  assert.deepEqual(dt(E.buildAccounting(org0(), RE)), dt(E.buildAccounting(org0(), B))); assert.deepEqual(dt(E.buildAccounting(org0(), B)).sort(), ['sal-pay:2026-11@2026-12-01', 'sal-set:2026-11@2026-12-01']);
  assert.deepEqual(E.buildAccounting(org0(), RE).entries, E.buildAccounting(org0(), B).entries);
  // الشهر الملغى غير المعاد يمنع القفل — بالشهر والمبلغ
  assert.deepEqual(E.fiPayVoidRows(V, '2026-11'), [{ month: '2026-11', acc: true, pay: true, amount: 7120 }]);
  assert.match(E.fiPayVoidBlock(V, '2026-11'), /^رواتب شهر ملغاة لم يُعَد ترحيلها: 2026-11 · الاستحقاق 7,120(\.00)? ر\.س — أعد الترحيل والصرف من مسير الرواتب$/);
  assert.equal(E.fiPayVoidBlock(V, '2026-10'), '', 'شهر سابق لا يتأثر'); assert.equal(E.fiPayVoidBlock(B, '2026-11'), '');
  const accOnly = { ...V, ledgerEntries: [{ ...B.ledgerEntries[1], id: 'a1b' }, { ...B.ledgerEntries[2], id: 'a2b' }, ...V.ledgerEntries] };
  assert.deepEqual(E.fiPayVoidRows(accOnly, '2026-11'), [{ month: '2026-11', acc: false, pay: true, amount: 3950 }], 'الصرف وحده لم يُعَد');
  assert.deepEqual(E.fiPayVoidRows(RE, '2026-12'), []);
  const ck = E.closeAutoChecks(E.buildAccounting(org0(), V), V, '2026-11', org).find(c => c.k === 'payvoid');
  assert.deepEqual([ck.ok, ck.n, ck.amt], [false, 1, 7120]);
  assert.equal(E.closeAutoChecks(E.buildAccounting(org0(), RE), RE, '2026-11', org).find(c => c.k === 'payvoid').ok, true);
  const ac = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8'), py = fs.readFileSync('mods/hr/Payroll.jsx', 'utf8');
  assert.match(ac, /const pv = fiPayVoidBlock\(ops, m\); if \(pv\) return pv;/);   // v56.248: في lockGate
  assert.match(ac, /const g = lockGate\(m\); if \(g\) return say\(\/\^لا قفل\/\.test\(g\) \? g : 'لا قفل — ' \+ g, 'no'\);/);
  assert.match(ac, /closeAutoChecks\(A, \{ \.\.\.ops, _fiAll: fiRaw\(ops\),/);
  assert.match(py, /const RP = fiRepostDate\(org, ops, month\);[\s\S]*?if \(periodLocked\(org, v\)\) return say\(LOCK_MSG\(v\), 'no'\); payD = v;[\s\S]*?date: payD, month, kind: 'salary_payout'/);
});

test('(قرار المالك) لا بند خصم/مكافأة/إضافي جديد في شهر صُرفت رواتبه — أول شهر غير مصروف؛ والسلفة النقدية والتسوية كما هما', () => {
  const org = FI(org0()), B = { ...ops0(), ledgerEntries: [payout('e1', 3950), ...ops0().ledgerEntries] };
  const nw = (type, month) => ({ id: 'n_' + type + month, employeeId: 'e2', type, amount: 10, month, date: month + '-10', reason: 'جديد' });
  for (const t of ['discount', 'bonus', 'overtime', 'discipline_penalty', 'unpaid_leave'])
    assert.deepEqual(E.fiBlock(org, 'system_admin', B, { ...B, advances: [nw(t, '2026-11'), ...B.advances] }).map(x => x.why + ':' + x.to), ['newpaid:2026-12'], t);
  assert.match(E.fiBlockMsg(E.fiBlock(org, 'head_office', B, { ...B, advances: [nw('discount', '2026-11'), ...B.advances] })), /صُرفت رواتب شهر 2026-11 — لا يُضاف إليه خصم أو مكافأة أو إضافي؛ سجّله في أول شهر غير مصروف \(2026-12\)/);
  assert.deepEqual(E.fiBlock(org, 'head_office', B, { ...B, advances: [nw('discount', '2026-12'), ...B.advances] }), [], 'الشهر غير المصروف');
  assert.deepEqual(E.fiBlock(org, 'head_office', B, { ...B, advances: [nw('advance', '2026-11'), ...B.advances] }), [], 'السلفة النقدية بتاريخها كما كانت');
  assert.deepEqual(E.fiBlock(org, 'head_office', B, { ...B, advances: [E.fiAdjItem(B, B.advances[1], 'add', 5, 'تسوية', 'م', 'aj'), ...B.advances] }), [], 'التسوية في أول شهر غير مصروف');
  assert.deepEqual(E.fiBlock(org0(), 'head_office', B, { ...B, advances: [nw('discount', '2026-11'), ...B.advances] }), [], 'مطفأ ⇒ كما كان');
  const app = fs.readFileSync('App.jsx', 'utf8');
  assert.match(app, /function AdvanceForm\(\{ emps, org, ops, me, commit, say, onClose \}\)[\s\S]*?if \(finImmutOn\(org\) && ops && fiClass\('advances', f\) === 'month' && fiPaidMonth\(ops, mo\)\) \{ const to = fiAdjMonth\(ops, mo\);[\s\S]*?mo = to; dt = to \+ '-01'; \}/);
  assert.match(fs.readFileSync('mods/hr/Payroll.jsx', 'utf8'), /<AdvanceForm emps=\{emps\} org=\{org\} ops=\{ops\}/);
});

test('الإصدار v56.79 أو أحدث في App.jsx وpackage.json معًا (متطابقان)', () => {
  const pv = JSON.parse(fs.readFileSync('package.json', 'utf8')).version; assert.match(E.APP_VER, /^v56\.(79|[89]\d|\d{3,})/);
  assert.equal(pv, E.APP_VER.slice(1) + '.0');   // v56.80: الإصدار التالي لا يكسر هذا الاختبار، والتطابق بين الملفين باقٍ
});
