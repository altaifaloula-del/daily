/**
 * v56.67 — قرارات المجلس: (1) سند الصرف على فاتورة سدادها قديم مجمّع (paidAmount بلا payments — قبل v29.4) يحوّل القديم إلى دفعة legacy أولًا؛
 * (2) فحص قراءة فقط للفواتير المتأثرة قبل الإصلاح؛ (3) المتبقي في التنبيهات واللوحات وقائمة الإغلاق يخصم الإشعارات الدائنة المطبّقة. كل الأرقام وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false }, suppliers: [{ id: 's1', name: 'مورد أ' }] };
const me = { name: 'ب', id: 'b', role: 'accountant' };
const legacyInv = { id: 'L1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'OLD-1', date: '2026-01-05', dueDate: '2026-01-20', amount: 1150, paidAmount: 300, paidDate: '2026-01-10', payFund: '1201', branchId: 'b1' };
const pv = (id, amt, extra) => ({ id, no: 'PV-' + id, kind: 'pv', date: '2026-03-02', amount: amt, fund: '1101', pm: 'cash', party: { t: 'sup', key: 'sup:s1', name: 'مورد أ' }, alloc: [{ id: 'L1', no: 'OLD-1', amount: amt }], by: 'أ', byId: 'a', at: '2026-03-02T10:00:00Z', ...(extra || {}) });
const ent = (A, id) => A.entries.find(e => e.id === id);
const dr = (e, c) => Math.round(e.lines.filter(l => l.code === c).reduce((t, l) => t + (l.debit || 0), 0) * 100) / 100;
const cr = (e, c) => Math.round(e.lines.filter(l => l.code === c).reduce((t, l) => t + (l.credit || 0), 0) * 100) / 100;

test('(1) سيناريو المراجع: فاتورة 1,150 مسدَّد منها قديمًا 300 ثم سند 200 ⇐ المسدَّد 500، قيد invp: القديم 300 كما هو، وقيد جديد 200', () => {
  const A0 = E.buildAccounting(org, { invoices: [legacyInv] });
  const old0 = ent(A0, 'invp:L1'); assert.ok(old0); assert.equal(dr(old0, '2101'), 300); assert.equal(old0.date, '2026-01-10');
  const d = E.applyCashVoucher({ invoices: [legacyInv], cashVouchers: [] }, pv('v1', 200), me);
  const i = d.invoices[0];
  assert.deepEqual(i.payments[0], { id: 'legacy', amount: 300, date: '2026-01-10', fund: '1201' }, 'القديم دفعة legacy بشكل شاشة المشتريات');
  assert.equal(i.payments[1].id, 'cvv1'); assert.equal(i.payments[1].amount, 200);
  assert.equal(i.paidAmount, 300, 'paidAmount لا يتغيّر (السند لا يرفعه — كما كان)');
  assert.equal(E.invPaidSum(i), 500);
  const A = E.buildAccounting(org, d);
  const old = ent(A, 'invp:L1'); assert.deepEqual([old.date, dr(old, '2101'), cr(old, '1201')], ['2026-01-10', 300, 300], 'القيد القديم لم يتغيّر');
  const nw = ent(A, 'invp:L1:cvv1'); assert.deepEqual([nw.date, dr(nw, '2101'), cr(nw, '1101')], ['2026-03-02', 200, 200]);
  const all2101 = A.entries.filter(e => /^invp:L1/.test(e.id)).reduce((t, e) => t + dr(e, '2101'), 0);
  assert.equal(all2101, 500, '2101 مدين 500');
  for (const e of A.entries) assert.equal(Math.round(e.lines.reduce((t, l) => t + l.debit - l.credit, 0) * 100), 0, e.id);
  // المتبقي في partyOpenDocs = 650 لا 850
  const docs = E.partyOpenDocs(org, d, { t: 'sup', key: 'sup:s1' }); assert.equal(docs[0].rem, 650);
  assert.equal(E.partyOpenDocs(org, { invoices: [legacyInv] }, { t: 'sup', key: 'sup:s1' })[0].rem, 850);
  assert.equal(E.legacyPayScan(org, d).length, 0, 'المعالجة الجديدة ليست «متأثرة»');
});

test('(1) سند ثانٍ لا يكرّر legacy، وسند يتجاوز المتبقي الحقيقي يُرفض عند الاعتماد', () => {
  const d1 = E.applyCashVoucher({ invoices: [legacyInv], cashVouchers: [] }, pv('v1', 200), me);
  const d2 = E.applyCashVoucher(d1, pv('v2', 100), me);
  assert.deepEqual(d2.invoices[0].payments.map(p => [p.id, p.amount]), [['legacy', 300], ['cvv1', 200], ['cvv2', 100]]);
  assert.equal(E.invPaidSum(d2.invoices[0]), 600);
  // اعتماد سند معلّق على فاتورة قديمة: المتبقي الحقيقي 850 ⇒ سند 900 يُرفض، و850 يُقبل ويحوّل القديم
  const p900 = E.applyCashVoucher({ invoices: [legacyInv], cashVouchers: [] }, pv('p', 900, { status: 'pending' }), me);
  assert.equal(p900.invoices[0].payments, undefined, 'المعلّق بلا أثر');
  assert.match(E.cvApprove(p900, 'p', me).err, /متبقي الفاتورة/);
  const p850 = E.applyCashVoucher({ invoices: [legacyInv], cashVouchers: [] }, pv('p', 850, { status: 'pending' }), me);
  const r = E.cvApprove(p850, 'p', me); assert.ok(r.next, r.err);
  assert.deepEqual(r.next.invoices[0].payments.map(p => [p.id, p.amount]), [['legacy', 300], ['cvp', 850]]);
  assert.equal(E.invPaidSum(r.next.invoices[0]), 1150);
});

test('(1) توافق رجعي: فاتورة بلا سداد قديم، أو بدفعات مسجّلة، أو legacy قائم — كما كانت حرفيًا', () => {
  const fresh = { ...legacyInv, id: 'L1', paidAmount: 0, paidDate: undefined };
  assert.deepEqual(E.applyCashVoucher({ invoices: [fresh], cashVouchers: [] }, pv('v1', 200), me).invoices[0].payments.map(p => p.id), ['cvv1']);
  const listed = { ...legacyInv, paidAmount: 300, payments: [{ id: 'legacy', amount: 300, date: '2026-01-10', fund: '1201' }] };
  assert.deepEqual(E.applyCashVoucher({ invoices: [listed], cashVouchers: [] }, pv('v1', 200), me).invoices[0].payments.map(p => p.id), ['legacy', 'cvv1']);
  const ipay = { ...legacyInv, paidAmount: 300, payments: [{ id: 'ipay1', amount: 300, date: '2026-01-10' }] };
  assert.deepEqual(E.applyCashVoucher({ invoices: [ipay], cashVouchers: [] }, pv('v1', 200), me).invoices[0].payments.map(p => p.id), ['ipay1', 'cvv1']);
  // فاتورة متأثرة فعلًا (سند سابق للإصلاح) لا تُصحَّح آليًا — التصحيح يحتاج موافقة المالك
  const hit = { ...legacyInv, payments: [{ id: 'cvold', cv: 'PV-OLD', amount: 200, date: '2026-02-01' }] };
  assert.deepEqual(E.invPaysWithLegacy(hit), hit.payments, 'لا تحويل على المتأثرة');
  // سجل غير مخصص لفاتورة المورد لا يتغيّر
  const other = { ...legacyInv, id: 'X' };
  assert.equal(E.applyCashVoucher({ invoices: [legacyInv, other], cashVouchers: [] }, pv('v1', 200), me).invoices[1], other);
  // كتّاب payments الآخرون: شاشة المشتريات تحوّل القديم بنفس الشكل (Suppliers.jsx)
  const src = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(src, /i\.paidAmount > 0 \? \[\{ id: 'legacy', amount: i\.paidAmount, date: \(i\.paidDate \|\| i\.date \|\| ''\)\.slice\(0, 10\), fund: i\.payFund \|\| '' \}\]/);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const fn = app.slice(app.indexOf('function applyCashVoucher('), app.indexOf('function cashVoucherHtml('));
  assert.match(fn, /payments: \[\.\.\.invPaysWithLegacy\(i\), \{ id: 'cv' \+ v\.id/);
});

test('(2) فحص قراءة فقط: الفواتير المتأثرة قبل الإصلاح — القديم المتقلّص، المعروض والمرجّح، والسداد الزائد والفترة المقفلة', () => {
  const lockedOrg = { ...org, periodLocks: { lockedThrough: '2026-01' } };
  const ops = { invoices: [
    { ...legacyInv, id: 'A', invoiceNo: 'A-1', payments: [{ id: 'cvv1', cv: 'PV-1', amount: 200, date: '2026-03-02' }] },                        // متقلّص: يظهر 100 بدل 300
    { ...legacyInv, id: 'B', invoiceNo: 'B-1', amount: 400, paidAmount: 300, paidDate: '2026-02-10', payments: [{ id: 'cvv2', cv: 'PV-2', amount: 350, date: '2026-03-02' }] },   // اختفى القديم كله + زائد محتمل
    { ...legacyInv, id: 'C', invoiceNo: 'C-1', payments: [{ id: 'legacy', amount: 300, date: '2026-01-10' }, { id: 'cvv3', cv: 'PV-3', amount: 200 }] },   // سليمة (بعد الإصلاح)
    { ...legacyInv, id: 'D', invoiceNo: 'D-1', paidAmount: 500, payments: [{ id: 'ipay', amount: 300 }, { id: 'cvv4', cv: 'PV-4', amount: 200 }] },   // متأثرة: قديم 200 (500 − دفعة الشاشة 300) لا يظهر
    { ...legacyInv, id: 'E', invoiceNo: 'E-1' },                                                                                                        // قديم بلا سند — سليم
    { id: 'CN', creditNote: true, appliesTo: 'A', amount: -50, paidAmount: 0, payments: [] }] };
  const snap = JSON.stringify(ops);
  const R = E.legacyPayScan(lockedOrg, ops);
  assert.equal(JSON.stringify(ops), snap, 'قراءة فقط');
  const by = Object.fromEntries(R.map(r => [r.id, r]));
  assert.deepEqual(Object.keys(by).sort(), ['A', 'B', 'D']);
  assert.deepEqual([by.A.legacy, by.A.legacyShown, by.A.cvSum, by.A.displayed, by.A.probable, by.A.diff, by.A.over, by.A.locked, by.A.supplier],
    [300, 100, 200, 300, 500, 200, false, true, 'مورد أ']);
  assert.deepEqual([by.B.legacy, by.B.legacyShown, by.B.displayed, by.B.probable, by.B.over, by.B.locked], [300, 0, 350, 650, true, false]);
  // D: paidAmount 500 − غير السندي 300 = 200 قديم حقيقي، يظهر 0 (500 − 500)
  assert.deepEqual([by.D.legacy, by.D.legacyShown, by.D.displayed, by.D.probable], [200, 0, 500, 700]);
  const rows = E.legacyScanRows(R); assert.equal(rows.length, 3); assert.equal(rows[0].length, E.LEGACY_SCAN_HEAD.length);
  assert.deepEqual(rows.find(x => x[0] === 'A-1').slice(-2), ['لا', 'نعم']);
  assert.deepEqual(E.legacyPayScan(org, {}), []);
  // الواجهة: بطاقة صيانة النظام قراءة فقط مع ملاحظة موافقة المالك ولا تكتب
  const ui = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  const card = ui.slice(ui.indexOf('function LegacyPayCard('), ui.indexOf('/* v56.35 (الدفعة 4'));
  assert.match(card, /التصحيح يحتاج موافقة المالك/); assert.match(card, /exportExcel\(/);
  assert.doesNotMatch(card, /commit|setDoc|updateDoc/, 'لا كتابة');
  assert.match(ui, /<LegacyPayCard org=\{org\} ops=\{ops\} \/>/);
});

test('(3) المتبقي يخصم الإشعارات الدائنة المطبّقة: التنبيهات، homeKpis، roleDash، والتنبيهات الذكية، وقائمة الإغلاق', () => {
  const base = { supplierId: 's1', supplierName: 'مورد أ', amount: 100, date: '2026-01-01', dueDate: '2026-01-10', paidAmount: 0, branchId: 'b1' };
  const ops = { invoices: [
    { ...base, id: 'full', invoiceNo: 'F-1' },                                                                   // مرتجع كامل ⇒ لا متبقٍ
    { ...base, id: 'part', invoiceNo: 'P-1', payments: [{ id: 'cv1', amount: 30, date: '2026-01-05' }] },         // 100 − 30 − 20 = 50
    { ...base, id: 'open', invoiceNo: 'O-1' },                                                                   // 100
    { id: 'cn1', creditNote: true, appliesTo: 'full', supplierId: 's1', amount: -100, date: '2026-01-06', branchId: 'b1', paidAmount: 0 },
    { id: 'cn2', creditNote: true, appliesTo: 'part', supplierId: 's1', amount: -20, date: '2026-01-06', branchId: 'b1', paidAmount: 0 }] };
  const ix = E.invCnIdx(ops.invoices);
  assert.deepEqual(ix, { full: 100, part: 20 });
  assert.deepEqual(ops.invoices.map(i => E.invOpenRem(i, E.invRemCtx(ops))), [0, 50, 100, 0, 0]);
  assert.equal(E.invOpenRem({ ...base, id: 'z', amount: 100 }, null), 100, 'بلا فهرس = بلا إشعارات');
  const td = '2026-01-20';
  const D = E.roleDash(org, ops, 'purchasing', { td, allowed: ['purchasing'] }); const k = Object.fromEntries(D.kpis.map(x => [x.id, x]));
  assert.deepEqual([k.due.v, k.dueAmt.v], [2, 150]);
  const H = E.homeKpis(org, ops, ops, org.branches, { role: 'system_admin' }, td).find(x => x.id === 'due');
  assert.ok(H); assert.equal(H.v, '2');
  const A = E.computeSmartAlerts(org, ops, org.branches).filter(a => /^(ovd|due|dtm)-/.test(a.id)).map(a => a.id).sort();
  assert.deepEqual(A, ['ovd-open', 'ovd-part']);
  assert.match(E.computeSmartAlerts(org, ops, org.branches).find(a => a.id === 'ovd-part').msg, /متبقٍّ 50\.00/);
  const N = E.buildNotifEvents(org, ops, { role: 'system_admin', name: 'م' }, org.branches).find(e => /^fin:due:/.test(e.id));
  assert.ok(N); assert.match(N.title, /^2 فاتورة/); assert.match(N.body, /150\.00/);
  const cf = fs.readFileSync(new URL('../mods/closing/ClosingForm.jsx', import.meta.url), 'utf8');
  assert.match(cf, /^import React, \{[^}]*\buseMemo\b[^}]*\} from 'react';/m, 'useMemo مستورد');
  assert.match(cf, /const invCnIx = useMemo\(\(\) => invRemCtx\(\{ invoices, closings: existing\.filter\(c => !\(initial && initial\.id\) \|\| c\.id !== initial\.id\), closingInvPays: invPays \}\)/);
  assert.equal((cf.match(/invOpenRem\(i, invCnIx\)/g) || []).length, 3, 'القائمة والشرط والمبلغ');
  assert.doesNotMatch(cf, /i\.amount - invPaidSum\(i\)/);
});

test('(ب، سيناريو AF) منع سند صرف جديد أو اعتماد معلّق على فاتورة متأثرة — والسليمة كما هي', () => {
  const hit = { ...legacyInv, payments: [{ id: 'cvold', cv: 'PV-OLD', amount: 200, date: '2026-02-01' }] };
  const ok = { ...legacyInv, id: 'K1', invoiceNo: 'OK-1' };
  assert.equal(E.LEGACY_HIT_MSG, 'فاتورة متأثرة بخلل السداد القديم — تحتاج تصحيحًا معتمدًا قبل سداد جديد');
  assert.deepEqual([E.invLegacyHit(hit), E.invLegacyHit(ok), E.invLegacyHit(null)], [true, false, false]);
  const d = { invoices: [hit, ok], cashVouchers: [] };
  assert.equal(E.cvLegacyBlock(d, pv('n1', 100)), E.LEGACY_HIT_MSG + ' (OLD-1)');
  assert.equal(E.cvLegacyBlock(d, pv('n2', 100, { alloc: [{ id: 'K1', no: 'OK-1', amount: 100 }] })), '', 'السليمة');
  assert.equal(E.cvLegacyBlock(d, pv('n3', 100, { alloc: [] })), '', 'على الحساب بلا توزيع');
  assert.equal(E.cvLegacyBlock(d, { ...pv('n4', 100), kind: 'rv' }), '', 'غير سند الصرف');
  // الاعتماد: المعلّق على فاتورة متأثرة يُرفض، وعلى السليمة يُقبل
  const p1 = E.applyCashVoucher(d, pv('p1', 100, { status: 'pending' }), me);
  assert.equal(E.cvApprove(p1, 'p1', me).err, E.LEGACY_HIT_MSG + ' (OLD-1)');
  const p2 = E.applyCashVoucher(d, pv('p2', 100, { status: 'pending', alloc: [{ id: 'K1', no: 'OK-1', amount: 100 }] }), me);
  const r = E.cvApprove(p2, 'p2', me); assert.ok(r.next, r.err);
  assert.deepEqual(r.next.invoices.find(i => i.id === 'K1').payments.map(p => [p.id, p.amount]), [['legacy', 300], ['cvp2', 100]]);
  // شاشة السندات تفحص قبل الحفظ وعلى أحدث نسخة داخل الحفظ
  const src = fs.readFileSync(new URL('../mods/acct/CashVouchers.jsx', import.meta.url), 'utf8');
  assert.match(src, /\{ const lb = cvLegacyBlock\(ops, v\); if \(lb\) return say\(lb, 'no'\); \}/);
  assert.match(src, /commit\(d => \{ lbErr = ''; const lb = cvLegacyBlock\(d, v\); if \(lb\) \{ lbErr = lb; return d; \}/);
  assert.match(src, /if \(lbErr\) return say\(lbErr, 'no'\);/);
});

test('(ج) التدفق النقدي المتوقع (Accounting.jsx) والالتزامات المتأخرة (AiCenter.jsx) تخصم الإشعارات الدائنة', () => {
  const acc = fs.readFileSync(new URL('../mods/acct/Accounting.jsx', import.meta.url), 'utf8');
  assert.match(acc, /const cnIx = invRemCtx\(ops\);[^\n]*\n\s*const outstanding = [^\n]*rem: invOpenRem\(i, cnIx\) \}\)/);
  const ai = fs.readFileSync(new URL('../mods/acct/AiCenter.jsx', import.meta.url), 'utf8');
  assert.match(ai, /الالتزامات_المتأخرة: \(\(\) => \{ const cnIx = invRemCtx\(ops\); return \(ops\.invoices \|\| \[\]\)\.filter\(i => invOpenRem\(i, cnIx\) > 0\.004 && i\.dueDate < today\(\)\)\.length; \}\)\(\)/);
  for (const s of [acc, ai]) assert.doesNotMatch(s, /i\.amount \|\| 0\) - invPaidSum|i\.amount - invPaidSum/);
});

test('(8) partyOpenDocs وcvApprove يخصمان الإشعار الدائن: فاتورة 1,000 مسدَّد 200 وإشعار 300 ⇒ متبقٍ 500، وسند فوقه يُرفض', () => {
  const inv = { id: 'Q1', supplierId: 's1', supplierName: 'مورد أ', invoiceNo: 'Q-1', date: '2026-02-01', amount: 1000, paidAmount: 0, payments: [{ id: 'ip1', amount: 200, date: '2026-02-05' }] };
  const cn = { id: 'QC', creditNote: true, appliesTo: 'Q1', supplierId: 's1', invoiceNo: 'QC-1', date: '2026-02-06', amount: -300, paidAmount: 0 };
  const d = { invoices: [inv, cn], cashVouchers: [] };
  const docs = E.partyOpenDocs(org, d, { t: 'sup', key: 'sup:s1' });
  assert.deepEqual(docs.map(x => [x.id, x.rem]), [['Q1', 500]], 'الإشعار نفسه ليس مستندًا مفتوحًا');
  const v = (id, amt) => pv(id, amt, { status: 'pending', alloc: [{ id: 'Q1', no: 'Q-1', amount: amt }] });
  assert.match(E.cvApprove(E.applyCashVoucher(d, v('a', 501), me), 'a', me).err, /تغيّر متبقي الفاتورة Q-1/);
  const r = E.cvApprove(E.applyCashVoucher(d, v('b', 500), me), 'b', me); assert.ok(r.next, r.err);
  assert.equal(E.invOpenRem(r.next.invoices.find(i => i.id === 'Q1'), E.invRemCtx(r.next)), 0);
});

test('(9) معادلة موحّدة: invOpenRem = invRem شاشة الموردين (الدفعات + سداد الفروع المحتسب + المخصّص + الإشعارات)، وكل الشاشات تستدعيها', () => {
  const inv = { id: 'U1', supplierId: 's1', invoiceNo: 'U-1', date: '2026-02-01', amount: 1000, paidAmount: 100 };
  const ops = { invoices: [inv, { id: 'UC', creditNote: true, appliesTo: 'U1', amount: -50 }],
    closings: [{ id: 'c1', status: 'approved', supplierPayments: [{ invoiceId: 'U1', cash: 120 }] }, { id: 'c2', status: 'submitted', supplierPayments: [{ invoiceId: 'U1', card: 30 }] },
      { id: 'c3', status: 'draft', supplierPayments: [{ invoiceId: 'U1', cash: 999 }] }, { id: 'c4', status: 'rejected', supplierPayments: [{ invoiceId: 'U1', cash: 999 }] }],
    closingInvPays: [{ id: 'x', alloc: [['U1', 200], ['other', 5]] }] };
  const c = E.invRemCtx(ops);
  assert.deepEqual([c.cn.U1, c.br.U1, c.al.U1], [50, 150, 200], 'المسودة والمرفوض لا يُحتسبان');
  assert.equal(E.invOpenRem(inv, c), 500, '1000 − 100 − 150 − 200 − 50');
  assert.equal(E.invOpenRem(inv, null), 900, 'بلا سياق: الدفعات فقط');
  assert.equal(E.invOpenRem({ ...inv, amount: -10 }, c), 0); assert.equal(E.invOpenRem({ ...inv, paidAmount: 2000 }, c), 0, 'لا سالب');
  assert.equal(E.partyOpenDocs(org, ops, { t: 'sup', key: 'sup:s1' })[0].rem, 500, 'سند الصرف يرى المتبقي نفسه');
  const sup = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(sup, /const remCtx = useMemo\(\(\) => invRemCtx\(ops\)/); assert.match(sup, /const invRem = \(i\) => invOpenRem\(i, remCtx\);/);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /const invBranchPaid = /, 'computeSmartAlerts بلا معادلة خاصة');
  assert.equal((app.match(/x\.creditNote && x\.appliesTo === i\.id/g) || []).length, 0, 'لا cnOf محلي في المحرك');
  for (const f of ['mods/closing/ClosingForm.jsx', 'mods/acct/Accounting.jsx', 'mods/acct/AiCenter.jsx', 'mods/inv/Suppliers.jsx'])
    assert.match(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /invRemCtx\(/, f);
  const cl = fs.readFileSync(new URL('../mods/closing/Closing.jsx', import.meta.url), 'utf8');
  assert.match(cl, /invPays=\{ops\.closingInvPays \|\| \[\]\}/);
});

test('(ب) المنع نفسه في «سدّد» بشاشة الموردين وربط سداد الوردية بفاتورة (لا يُحفظ شيء)', () => {
  const hit = { ...legacyInv, payments: [{ id: 'cvold', cv: 'PV-OLD', amount: 200, date: '2026-02-01' }] };
  assert.equal(E.invLegacyBlockMsg(hit), E.LEGACY_HIT_MSG + ' (OLD-1)');
  assert.equal(E.invLegacyBlockMsg(legacyInv), ''); assert.equal(E.invLegacyBlockMsg(null), '');
  const sup = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  const st = sup.slice(sup.indexOf('const settle = async () => {'), sup.indexOf('const togglePaid = async'));
  assert.match(st, /if \(inv\.source !== 'closing'\) \{ const lb = invLegacyBlockMsg\(inv\); if \(lb\) return say\(lb, 'no'\); \}/, 'قبل الحفظ');
  assert.match(st, /await commit\(d => \{ const li = \(d\.invoices \|\| \[\]\)\.find\(x => x\.id === inv\.id\); const lb = li \? invLegacyBlockMsg\(li\) : ''; if \(lb\) \{ lbErr = lb; return d; \}/, 'على أحدث نسخة');
  assert.match(st, /if \(lbErr\) return say\(lbErr, 'no'\);/);
  const cf = fs.readFileSync(new URL('../mods/closing/ClosingForm.jsx', import.meta.url), 'utf8');
  assert.match(cf, /\{ const lb = inv \? invLegacyBlockMsg\(inv\) : ''; if \(lb\) return say\(lb, 'no'\); \}/, 'اختيار الفاتورة');
  const br = cf.slice(cf.indexOf('const buildRecord = (status) => {'), cf.indexOf('const save = (status) => {'));
  assert.match(br, /const lp = \(f\.supplierPayments \|\| \[\]\)\.find\(pm => pm\.invoiceId && payTotal\(pm\) > 0 && invLegacyBlockMsg\(/, 'عند الحفظ (ولو مسودة)');
});
