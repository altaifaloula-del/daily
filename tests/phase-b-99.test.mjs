/**
 * v56.124 — المرحلة ب (قرارات المالك 2026-12-07): كل التغييرات مطفأة افتراضيًا ولا تغيّر ما قبل شهر التفعيل.
 * FA-01 ضريبة بيع الأصل الثابت · HR-01 الرواتب لكل فرع · HR-02 حصة صاحب العمل من التأمينات عند الاستحقاق
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a}`);
const tb = (A, pred = () => true) => { const t = {}; A.entries.filter(pred).forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const strip = (A) => JSON.stringify(A.entries.map(e => ({ id: e.id, date: e.date, br: e.branchId || '', lines: e.lines.map(l => [l.code, l.debit, l.credit]), vat: e.vat || null })));
const brs = [{ id: 'b1', name: 'العليا', isActive: true }, { id: 'b2', name: 'النخيل', isActive: true }];
const base = (x = {}) => ({ company: { name: 'اختبار' }, branches: brs, taxCfg: { enabled: true, rate: 15 }, ...x });

// أصل تكلفته 12,000، عمره 5 سنوات (200 شهريًا)، اشتُري 2025-01-10 وبيع 2025-07-15 → الإهلاك من الشهر التالي للشراء حتى ما قبل شهر البيع
// (فبراير–يونيو) = 5 × 200 = 1,000، فالقيمة الدفترية 11,000
const asset = { id: 'a1', name: 'فرن', cost: 12000, lifeYears: 5, buyDate: '2025-01-10', fund: '1201', disposedDate: '2025-07-15', saleFund: '1201' };

test('FA-01 مطفأ (الافتراضي): قيد البيع كما كان حرفيًا', () => {
  const org = base({ assets: [{ ...asset, salePrice: 11500 }] });
  const off = E.buildAccounting(org, {}), off2 = E.buildAccounting({ ...org, assetSaleVat: { from: '2025-08' } }, {});
  assert.equal(strip(off), strip(off2), 'تفعيل من شهر لاحق لا يمس بيعًا قبله');
  const d = off.entries.find(e => e.id === 'disp:a1'); assert.ok(!d.lines.some(l => l.code === '2301'));
});

test('FA-01 مفعّل والسعر شامل الضريبة: 11,500 = صافي 10,000 + ضريبة 1,500، خسارة 1,000', () => {
  const A = E.buildAccounting(base({ assetSaleVat: { from: '2025-07' }, assets: [{ ...asset, salePrice: 11500 }] }), {});
  assert.equal(A.balanced, true);
  const d = A.entries.find(e => e.id === 'disp:a1'); const t = tb(A, e => e.id === 'disp:a1');
  near(t['1201'], 11500, 'المقبوض'); near(t['2301'], -1500, 'ضريبة المخرجات'); near(t['5801'], 1000, 'خسارة البيع على الصافي');
  near(d.vat.out, 1500); near(d.vat.netSales, 10000);
  const row = A.assetRows ? A.assetRows.find(r => r.id === 'a1') : null; if (row) near(row.salePrice, 11500, 'السعر المعروض لا يتغير');
});

test('FA-01 مفعّل والسعر قبل الضريبة: 11,500 + 1,725 = 13,225 مقبوض، ربح 500', () => {
  const A = E.buildAccounting(base({ assetSaleVat: { from: '2025-07' }, assets: [{ ...asset, salePrice: 11500, saleVatIncl: false }] }), {});
  assert.equal(A.balanced, true);
  const t = tb(A, e => e.id === 'disp:a1');
  near(t['1201'], 13225); near(t['2301'], -1725); near(t['4201'], -500);
});

test('FA-01: الضريبة غير مفعّلة أو استبعاد بلا سعر → لا ضريبة', () => {
  const A = E.buildAccounting(base({ taxCfg: { enabled: false }, assetSaleVat: { from: '2025-01' }, assets: [{ ...asset, salePrice: 11500 }] }), {});
  assert.ok(!A.entries.find(e => e.id === 'disp:a1').lines.some(l => l.code === '2301'));
  const B = E.buildAccounting(base({ assetSaleVat: { from: '2025-01' }, assets: [{ ...asset, salePrice: 0 }] }), {});
  assert.ok(!B.entries.find(e => e.id === 'disp:a1').lines.some(l => l.code === '2301'));
  assert.equal(E.asvFrom({ assetSaleVat: { from: 'x' } }), '');
});

// رواتب: موظفان في فرعين + موظف بلا فرع؛ صرف شهر مارس فقط، وفبراير مستحق غير مصروف
const emps = [{ id: 'e1', name: 'أ', branchId: 'b1' }, { id: 'e2', name: 'ب', branchId: 'b2' }, { id: 'e3', name: 'ج' }];
const acc = (eid, m, gross, er, brId) => ({ id: 'acc-' + eid + m, partnerKey: 'emp:' + eid, kind: 'salary_accrual', month: m, date: m + '-28', credit: gross, debit: 0, ...(er != null ? { gosiEr: er } : {}), ...(brId != null ? { brId } : {}) });
const payout = (eid, m, net, er) => ({ id: 'pay-' + eid + m, partnerKey: 'emp:' + eid, kind: 'salary_payout', month: m, date: '2025-04-02', debit: net, credit: 0, gosi: 0, gosiEr: er, fund: '1201' });
const ledger = [
  acc('e1', '2025-02', 5000, 600, 'b1'), acc('e2', '2025-02', 4000, 480, 'b2'), acc('e3', '2025-02', 3000, 360),
  acc('e1', '2025-03', 5000, 600, 'b1'), acc('e2', '2025-03', 4000, 480, 'b2'), acc('e3', '2025-03', 3000, 360),
  payout('e1', '2025-03', 5000, 600), payout('e2', '2025-03', 4000, 480), payout('e3', '2025-03', 3000, 360)];

test('HR-01/HR-02 مطفأ (الافتراضي): القيود كما كانت — حصة صاحب العمل لفبراير غائبة لأنه لم يُصرف', () => {
  const A = E.buildAccounting(base({ employees: emps }), { ledgerEntries: ledger });
  assert.ok(A.entries.some(e => e.id === 'sal-acc:2025-02'));
  assert.ok(!A.entries.some(e => e.id.startsWith('gosi-er:2025-02')), 'السلوك القديم: لا تأمينات بلا صرف');
  const g3 = A.entries.find(e => e.id === 'gosi-er:2025-03'); near(g3.lines[0].debit, 1440); assert.equal(g3.date, '2025-04-02');
  const B = E.buildAccounting(base({ employees: emps, payrollGl: { from: '2025-04' } }), { ledgerEntries: ledger });
  assert.equal(strip(A), strip(B), 'تفعيل من أبريل لا يمس فبراير ومارس');
});

test('HR-01/HR-02 مفعّل من فبراير: استحقاق لكل فرع، والتأمينات تُستحق يوم 28 حتى بلا صرف، بلا ازدواج', () => {
  const A = E.buildAccounting(base({ employees: emps, payrollGl: { from: '2025-02' } }), { ledgerEntries: ledger });
  assert.equal(A.balanced, true);
  const byId = (id) => A.entries.find(e => e.id === id);
  assert.equal(byId('sal-acc:2025-02:b1').branchId, 'b1'); near(byId('sal-acc:2025-02:b1').lines[0].debit, 5000);
  assert.equal(byId('sal-acc:2025-02:b2').branchId, 'b2'); near(byId('sal-acc:2025-02:b2').lines[0].debit, 4000);
  assert.ok(!byId('sal-acc:2025-02').branchId); near(byId('sal-acc:2025-02').lines[0].debit, 3000, 'بلا فرع → المركز الرئيسي');
  const er2 = A.entries.filter(e => e.id.startsWith('gosi-er:2025-02'));
  near(er2.reduce((s, e) => s + e.lines[0].debit, 0), 1440, 'حصة فبراير تُستحق رغم عدم الصرف'); assert.ok(er2.every(e => e.date === '2025-02-28'));
  const er3 = A.entries.filter(e => e.id.startsWith('gosi-er:2025-03'));
  near(er3.reduce((s, e) => s + e.lines[0].debit, 0), 1440, 'مارس مرة واحدة فقط'); assert.ok(er3.every(e => e.date === '2025-03-28'));
  const t = tb(A); near(t['5201'], 24000, 'مجموع الفروع = الإجمالي'); near(t['5202'], 2880);
});

test('HR-01: فرع الموظف المسجّل وقت الاستحقاق يُقدَّم على فرعه الحالي؛ وقيد قديم بلا حصة يبقى على الصرف', () => {
  const moved = [{ ...emps[0], branchId: 'b2' }, emps[1], emps[2]];
  const A = E.buildAccounting(base({ employees: moved, payrollGl: { from: '2025-02' } }), { ledgerEntries: ledger });
  near(A.entries.find(e => e.id === 'sal-acc:2025-03:b1').lines[0].debit, 5000, 'b1 كما سُجّل');
  const old = [acc('e1', '2025-03', 5000), payout('e1', '2025-03', 5000, 600)];
  const B = E.buildAccounting(base({ employees: emps, payrollGl: { from: '2025-01' } }), { ledgerEntries: old });
  assert.equal(B.entries.find(e => e.id === 'sal-acc:2025-03:b1').branchId, 'b1', 'بلا brId → فرعه في ملفه');
  const g = B.entries.find(e => e.id === 'gosi-er:2025-03'); assert.ok(g, 'بلا gosiEr على الاستحقاق → السلوك القديم'); assert.equal(g.date, '2025-04-02');
});

/* ===== POS-03 (قرار المالك): فرق الإغلاق عن نقطة البيع ===== */
const ps0 = { n: 3, total: 1000, cash: 600, card: 300, transfer: 0, apps: { hs: { amount: 100 } } };
const cl0 = { date: '2026-03-05', cashSales: 600, cardSales: 300, bankTransferSales: 0, totalDeliverySales: 100, createdBy: 'أحمد', managerName: 'أحمد' };

test('POS-03 — المفتاح مطفأ: لا منع مهما كان الفرق', () => {
  const c = { ...cl0, cashSales: 590 };
  assert.equal(E.pdgNeed({}, c, ps0), null);
  assert.equal(E.pdgCloserBlock({}, c, ps0), null);
  assert.equal(E.pdgAuditBlock({}, c, ps0, { name: 'سارة' }, false), '');
  // يوم قبل شهر التفعيل: بلا تغيير
  assert.equal(E.pdgNeed({ posDiffGate: { from: '2026-04' } }, c, ps0), null);
});

test('POS-03 — مطابق: لا منع؛ هللة واحدة فرق: يمنع المُغلِق بلا سبب', () => {
  const org = { posDiffGate: { from: '2026-03' } };
  assert.equal(E.pdgNeed(org, cl0, ps0), null);
  const c = { ...cl0, cardSales: 299.99 };
  const d = E.pdgCloserBlock(org, c, ps0);
  assert.ok(d && d.any); assert.equal(d.card, -0.01); assert.equal(d.cash, 0);
  assert.equal(E.pdgCloserBlock(org, { ...c, posDiffReason: '  ' }, ps0) != null, true, 'المسافات ليست سببًا');
  assert.equal(E.pdgCloserBlock(org, { ...c, posDiffReason: 'فاتورة شبكة سُجّلت خطأ' }, ps0), null);
  // فرق التطبيقات من مجموع بنود التوصيل عند غياب الإجمالي
  const { totalDeliverySales, ...noTot } = cl0;
  assert.equal(E.pdgDiff({ ...noTot, deliverySales: [{ amount: 80 }] }, ps0).apps, -20);
  // بلا فواتير نقطة بيع لليوم: لا مقارنة
  assert.equal(E.pdgNeed(org, c, { n: 0 }), null);
});

test('POS-03 — المدقق: سبب مكتوب + شخص آخر + اعتماد صريح', () => {
  const org = { posDiffGate: { from: '2026-03' } };
  const c = { ...cl0, cashSales: 595 };
  assert.match(E.pdgAuditBlock(org, c, ps0, { name: 'سارة' }, true), /بلا سبب/);
  const cr = { ...c, posDiffReason: 'باقي عميل' };
  assert.match(E.pdgAuditBlock(org, cr, ps0, { name: 'أحمد' }, true), /غير من أغلق/);
  assert.match(E.pdgAuditBlock(org, cr, ps0, { name: 'سارة' }, false), /أعتمد تفسير/);
  assert.equal(E.pdgAuditBlock(org, cr, ps0, { name: 'سارة' }, true), '');
});

/* ===== GOV-02 (قرار المالك): «اعتماد ذاتي» وتقريره الشهري ===== */
const L2 = (a) => [{ code: '5101', debit: a, credit: 0 }, { code: '1101', debit: 0, credit: a }];
const jes = [
  { id: 'a', date: '2026-03-02', title: 'قيد مالك', by: 'المالك', byId: 'u1', status: 'posted', approvedBy: 'المالك', lines: L2(100) },
  { id: 'b', date: '2026-03-09', title: 'قيد محاسب', by: 'محاسب', byId: 'u2', status: 'posted', approvedBy: 'المالك', approvedById: 'u1', lines: L2(50) },
  { id: 'c', date: '2026-03-15', title: 'معلّق', by: 'المالك', status: 'pending', lines: L2(70) },
  { id: 'd', date: '2026-04-01', title: 'سند مباشر', by: 'المالك', status: 'posted', approvedBy: 'المالك', selfPosted: true, lines: L2(30.5) },
  { id: 'e', date: '2026-02-20', title: 'قبل التفعيل', by: 'المالك', status: 'posted', approvedBy: 'المالك', lines: L2(10) },
  { id: 'f', date: '2026-03-20', title: 'قديم بلا اعتماد', by: 'المالك', lines: L2(5) },
];

test('GOV-02 — التمييز: من أدخل القيد واعتمده هو نفسه', () => {
  assert.equal(E.jeSelfAppr(jes[0]), true);
  assert.equal(E.jeSelfAppr(jes[1]), false);
  assert.equal(E.jeSelfAppr(jes[2]), false);
  assert.equal(E.jeSelfAppr(jes[3]), true);
  assert.equal(E.jeSelfAppr(jes[5]), false, 'القيد القديم بلا حالة ليس اعتمادًا ذاتيًا موثّقًا');
  assert.equal(E.jeSelfAppr({ ...jes[0], approvedById: 'u9' }), false, 'المعرّف يغلب الاسم');
});

test('GOV-02 — التقرير: مطفأ فارغ، ومشغّل بالشهر من شهر التفعيل، ولا يغيّر القيود', () => {
  assert.deepEqual(E.sarReport({}, jes), []);
  const snap = JSON.stringify(jes);
  const R = E.sarReport({ selfApprRpt: { from: '2026-03' } }, jes);
  assert.deepEqual(R.map(g => [g.ym, g.n, g.total]), [['2026-04', 1, 30.5], ['2026-03', 1, 100]]);
  assert.equal(R[1].rows[0].id, 'a');
  assert.equal(JSON.stringify(jes), snap);
});
