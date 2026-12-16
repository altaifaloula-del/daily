/* v56.328 (طلب المالك 2026-12-16) — دمج عدة أوامر شراء لنفس المورد في فاتورة واحدة + تنبيه الفاتورة اليدوية بلا أمر شراء مستلم.
   قرار المالك (بطاقة): تُسجَّل الكميات المستلمة فقط. توصية معلنة: الفرع نفسه، والتسامح على إجمالي الفاتورة المدمجة.
   الأرقام وهمية ومحسوبة يدويًا:
     PO-A: R1 = 10 × 40 = 400 (مستلم غير مفوتر)      PO-B: R2 = 5 × 50 = 250 (مستلم غير مفوتر)
     ⇒ 2105 قبل الفاتورة = 650. فاتورة مدمجة بسعر الأمر: صافي 650 + ضريبة 97.50 = 747.50 ⇒ 2105 = 0، 2101 دائن 747.50.
     فاتورة مدمجة بسعر 52 لـ R2: صافي 400 + 260 = 660، ضريبة 99 ⇒ 759؛ فرق السعر 10 مدين في 5504، و2105 = 0. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';
import { poRecvNotBilled, applySearch, facetGroups } from '../ui-shell.js';
import { pmOn, pmWarnOn, pmGrnsToBill, pmCandidates, pmCheck, pmInvLink, pmPoIds, pmApply, pmBilledElsewhere, pmHold, pmReject, pmNoPoState, pmNoPoMsg, pmPoVar, pmRefs, pmMatch, pmArchived, pmArchWhy, pmArchApply, pmBulkInvWhy } from '../po-merge-core.js';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const tb = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const near = (a, b, msg) => assert.ok(Math.abs((a || 0) - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a || 0}`);

const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }, { id: 'b2', name: 'فرع 2', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'i1', name: 'صنف أ', unit: 'كجم', type: 'stock' }, { id: 'i2', name: 'صنف ب', unit: 'كجم', type: 'stock' }], suppliers: [{ id: 's1', name: 'مورد' }, { id: 's2', name: 'مورد آخر' }],
  purchaseCfg: { perpetualFrom: '2026-01', mergeInv: true, noPoWarn: true }, warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }] };
const grn = (id, no, itemId, qty, price, x = {}) => ({ id, grn: no, status: 'done', direct: true, whId: 'wh-main', supplierId: 's1', lines: [{ li: 0, itemId, desc: 'صنف', qty, factor: 1, price }],
  qc: { lines: [{ acc: qty, rej: 0, why: '' }] }, ...x });
const mv = (id, g, itemId, qty, unitCost) => ({ id, whId: 'wh-main', itemId, kind: 'purchase', qty, unitCost, grnRef: g, date: '2026-03-02', at: '2026-03-02T08:00:00Z' });
const po = (id, no, g, x = {}) => ({ id, poNo: no, supplierId: 's1', supplierName: 'مورد', status: 'received', lines: [{ itemId: g.lines[0].itemId, qty: g.lines[0].qty, price: g.lines[0].price, received: g.lines[0].qty }], grns: [g], ...x });
const base = () => ({
  stockMoves: [mv('m1', 'R1', 'i1', 10, 40), mv('m2', 'R2', 'i2', 5, 50)], invoices: [],
  purchaseOrders: [po('poA', 'PO-A', grn('R1', 'GRN-1', 'i1', 10, 40)), po('poB', 'PO-B', grn('R2', 'GRN-2', 'i2', 5, 50))],
});
// الفاتورة كما تبنيها invFromCv + pmInvLink في الشاشة: سطر لكل استلام بـ grnRef، وgrnRefs من كل الأوامر
const mergedInv = (d, p2 = 52) => { const [A, B] = d.purchaseOrders;
  const lines = [{ itemId: 'i1', desc: 'صنف', qty: 10, unitCost: 40, price: 40, poPrice: 40, net: 400, poNet: 400, stock: true, grnRef: 'R1' },
    { itemId: 'i2', desc: 'صنف', qty: 5, unitCost: p2, price: p2, poPrice: 50, net: 5 * p2, poNet: 250, stock: true, grnRef: 'R2' }];
  const net = 400 + 5 * p2, vat = Math.round(net * 0.15 * 100) / 100;
  return { id: 'invM', invoiceNo: 'F-100', supplierId: 's1', supplierName: 'مورد', amount: Math.round((net + vat) * 100) / 100, vatAmt: vat, taxable: true, date: '2026-03-05', dueDate: '2026-03-05', paidAmount: 0,
    branchId: '', whId: 'wh-main', grnRefs: ['R1', 'R2'], grn: 'GRN-1، GRN-2', lines, poNet: 650, varPct: Math.round((net - 650) / 650 * 10000) / 100, ...pmInvLink(A, [B]) }; };
const gl = (d) => tb(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }));
const kpi = (d) => Math.round(d.purchaseOrders.reduce((t, p) => t + poRecvNotBilled(p), 0) * 100) / 100;

test('المفتاحان معطّلان افتراضيًا ولا يعملان إلا بـ true صريحة', () => {
  for (const o of [{}, { purchaseCfg: {} }, { purchaseCfg: { mergeInv: 'true', noPoWarn: 1 } }, null]) { assert.equal(pmOn(o), false); assert.equal(pmWarnOn(o), false); }
  assert.equal(pmOn(org), true); assert.equal(pmWarnOn(org), true);
});

test('pmGrnsToBill نسخة حرفية من grnsToBill في الشاشة', () => {
  const s = rd('mods/inv/Suppliers.jsx'), c = rd('po-merge-core.js');
  const body = "(p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));";
  assert.ok(s.includes('const grnsToBill = (p2) => ' + body)); assert.ok(c.includes('export const pmGrnsToBill = (p2) => ' + body));
});

test('المرشحون: المورد نفسه والفرع نفسه، فيه استلام غير مفوتر، بلا فاتورة فرق معلّقة، ومعتمد', () => {
  const d = base(); const [A, B] = d.purchaseOrders;
  const other = { ...po('poC', 'PO-C', grn('R3', 'GRN-3', 'i1', 2, 40)), supplierId: 's2' };
  const brD = po('poD', 'PO-D', grn('R4', 'GRN-4', 'i1', 1, 40, { branchId: 'b2', whId: 'wh-b2' }));
  const pend = po('poE', 'PO-E', grn('R5', 'GRN-5', 'i1', 1, 40), { status: 'pending' });
  const billed = po('poF', 'PO-F', grn('R6', 'GRN-6', 'i1', 1, 40, { invoiceId: 'x' }));
  const held = po('poG', 'PO-G', grn('R7', 'GRN-7', 'i1', 1, 40), { pinv: { id: 'pv', grnRefs: ['zz'] } });
  const C = pmCandidates([A, B, other, brD, pend, billed, held], A);
  assert.deepEqual(C.ok.map(p => p.id), ['poB']);
  assert.deepEqual(C.other.map(o => [o.po.id, o.why]), [['poD', 'استُلم في فرع آخر'], ['poG', 'فاتورة فرق سعر بانتظار الاعتماد']]);
  assert.deepEqual(pmCandidates([A, B], null), { ok: [], other: [] });
});

test('pmCheck يرفض اختلاف المورد أو الفرع أو الفاتورة المعلّقة أو الاستلام المفوتر', () => {
  const d = base(); const P = d.purchaseOrders;
  assert.equal(pmCheck(P, ['poA', 'poB']), '');
  assert.equal(pmCheck(P, ['poA']), '', 'أمر واحد = المسار القائم');
  assert.match(pmCheck(P, ['poA', 'poX']), /لم يعد موجودًا/);
  assert.match(pmCheck([P[0], { ...P[1], supplierId: 's2' }], ['poA', 'poB']), /المورد نفسه/);
  assert.match(pmCheck([P[0], { ...P[1], grns: [{ ...P[1].grns[0], branchId: 'b2' }] }], ['poA', 'poB']), /الفرع نفسه/);
  assert.match(pmCheck([P[0], { ...P[1], pinv: { id: 'pv', grnRefs: [] } }], ['poA', 'poB']), /بانتظار الاعتماد/);
  assert.match(pmCheck([P[0], { ...P[1], grns: [{ ...P[1].grns[0], invoiceId: 'x' }] }], ['poA', 'poB']), /حدّث الشاشة/);
  assert.match(pmCheck([P[0], { ...P[1], status: 'rejected' }], ['poA', 'poB']), /غير معتمد/);
});

test('الفاتورة المدمجة بسعر الأمر: 2105 من 650 إلى 0، والمورد دائن 747.50، والقيد متوازن، والمؤشر = 2105', () => {
  const d0 = base();
  near(-(gl(d0)['2105'] || 0), 650, '2105 قبل الفاتورة'); assert.equal(kpi(d0), 650);
  const inv = mergedInv(d0, 50);
  assert.deepEqual(pmPoIds(inv), ['poA', 'poB']); assert.equal(inv.poId, 'poA'); assert.equal(inv.poNo, 'PO-A، PO-B');
  const { next: d, billed } = pmApply(d0, inv); assert.equal(billed, false);
  const t = gl(d); near(-(t['2105'] || 0), 0, '2105 أُقفل'); near(-t['2101'], 747.5); near(t['1501'], 97.5); near(t['5504'] || 0, 0, 'بلا فرق سعر');
  assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
  assert.equal(kpi(d), 0, 'لا مستلم غير مفوتر');
  for (const p of d.purchaseOrders) { assert.equal(p.grns[0].invoiceId, 'invM'); assert.deepEqual(p.invoiceIds, ['invM']); assert.equal(p.invoiceId, 'invM'); assert.equal(pmGrnsToBill(p).length, 0); }
  assert.equal(d.invoices.length, 1);
  // لا تعديل على المدخل
  assert.equal(d0.purchaseOrders[0].grns[0].invoiceId, undefined); assert.equal(d0.invoices.length, 0);
});

test('الفاتورة المدمجة بفرق سعر: الفرق 10 إلى 5504، و2105 يُقفل بسعر الأمر', () => {
  const d0 = base(); const { next: d } = pmApply(d0, mergedInv(d0, 52));
  const t = gl(d); near(-(t['2105'] || 0), 0); near(t['5504'], 10); near(t['1501'], 99); near(-t['2101'], 759);
  assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
  assert.equal(mergedInv(d0, 52).varPct, 1.54, 'فرق 1.54% على إجمالي الفاتورة المدمجة (ضمن تسامح 2%)');
});

test('لا فوترة مزدوجة: استلام فُوتر من شاشة أخرى (على الأمر أو في فاتورة أخرى) ⇒ لا تغيير', () => {
  const d0 = base(); const inv = mergedInv(d0, 50);
  const d1 = { ...d0, purchaseOrders: d0.purchaseOrders.map(p => p.id === 'poB' ? { ...p, grns: [{ ...p.grns[0], invoiceId: 'other' }] } : p) };
  assert.equal(pmBilledElsewhere(d1, inv), true); const r1 = pmApply(d1, inv); assert.equal(r1.billed, true); assert.equal(r1.next, d1);
  const d2 = { ...d0, invoices: [{ id: 'invX', grnRefs: ['R1'] }] }; const r2 = pmApply(d2, inv); assert.equal(r2.billed, true); assert.equal(r2.next, d2);
  // إعادة الترحيل للفاتورة نفسها لا تكررها
  const { next: d3 } = pmApply(d0, inv); assert.equal(pmApply(d3, inv).next.invoices.length, 1);
});

test('حذف الفاتورة المدمجة (invDelUnlink القائم) يفك الربط من الأمرين ويعيد 2105 إلى 650', () => {
  const d0 = base(); const { next: d1 } = pmApply(d0, mergedInv(d0, 50));
  const u = E.invDelUnlink(d1, 'invM'); assert.deepEqual(u.hits.map(h => h.poId).sort(), ['poA', 'poB']);
  const d = { ...u.next, invoices: u.next.invoices.filter(i => i.id !== 'invM') };
  for (const p of d.purchaseOrders) { assert.equal(p.grns[0].invoiceId, undefined); assert.equal(pmGrnsToBill(p).length, 1); }
  near(-(gl(d)['2105'] || 0), 650); assert.equal(kpi(d), 650);
});

test('فرق فوق التسامح: تُعلَّق على كل الأوامر، والاعتماد يرحّلها ويزيلها من الكل، والرفض يزيلها من الكل', () => {
  const d0 = base(); const pv = { ...mergedInv(d0, 60), varHold: true };
  const h = pmHold(d0, pv); assert.equal(h.held, true);
  for (const p of h.next.purchaseOrders) { assert.equal(p.pinv.id, 'invM'); assert.equal(pmGrnsToBill(p).length, 0, 'لا تُحوَّل مرتين'); }
  assert.equal(pmCandidates(h.next.purchaseOrders, h.next.purchaseOrders[0]).ok.length, 0);
  near(-(gl(h.next)['2105'] || 0), 650, '2105 مفتوح حتى الاعتماد');
  assert.equal(pmHold(h.next, { ...pv, id: 'other' }).held, false, 'لا تعليق فوق فاتورة معلّقة');
  const { varHold, ...rec } = pv; const a = pmApply(h.next, rec); assert.equal(a.billed, false);
  for (const p of a.next.purchaseOrders) { assert.equal(p.pinv, undefined); assert.equal(p.grns[0].invoiceId, 'invM'); }
  near(-(gl(a.next)['2105'] || 0), 0); near(gl(a.next)['5504'], 50);
  const r = pmReject(h.next, pv, { no: 'F-100', note: 'سعر خاطئ' });
  for (const p of r.purchaseOrders) { assert.equal(p.pinv, undefined); assert.equal(p.pinvRejected.length, 1); assert.equal(pmGrnsToBill(p).length, 1); }
});

test('تنبيه الفاتورة اليدوية: استلامات غير مفوترة ⇒ حوّلها؛ لا أمر مستلم ⇒ تأكد من الاستلام', () => {
  const d = base();
  const st = pmNoPoState(d.purchaseOrders, 's1'); assert.deepEqual(st, { kind: 'unbilled', pos: ['PO-A', 'PO-B'] });
  assert.match(pmNoPoMsg(st, 'مورد'), /استلامات غير مفوترة في أوامر الشراء: PO-A، PO-B/);
  assert.deepEqual(pmNoPoState(d.purchaseOrders, 's2'), { kind: 'none', pos: [] });
  assert.match(pmNoPoMsg({ kind: 'none', pos: [] }), /لا يوجد أمر شراء مستلم/);
  const { next } = pmApply(d, mergedInv(d, 50)); assert.equal(pmNoPoState(next.purchaseOrders, 's1').kind, 'none', 'بعد الفوترة لا استلام غير مفوتر');
  assert.deepEqual(pmNoPoState(d.purchaseOrders, ''), { kind: '', pos: [] }); assert.equal(pmNoPoMsg(null), '');
});

test('الشاشة: الدمج والتنبيه خلف المفتاحين، والمسار القائم لأمر واحد بلا تغيير', () => {
  const s = rd('mods/inv/Suppliers.jsx');
  assert.ok(s.includes('const openCv = (p2) => { const gs = grnsToBill(p2);'), 'openCv كما هو');
  assert.ok(s.includes('if (pmPoIds(inv).length > 1) return postInvMulti(inv, extra);'), 'الفاتورة لأمر واحد تمر بـ postInv القائم');
  assert.match(s, /\{pmOn\(org\) && \(\(\) => \{ const C = pmCandidates\(ops\.purchaseOrders, cv\.po\)/, 'اختيار الأوامر يظهر بالمفتاح فقط');
  assert.match(s, /if \(\(c\.more \|\| \[\]\)\.length\) \{ if \(!pmOn\(org\)\) return say/, 'الحفظ يرفض الدمج والمفتاح مطفأ');
  assert.match(s, /pmCheck\(ops\.purchaseOrders, \[p2\.id, \.\.\.c\.more\]\)/, 'الفحص على البيانات الحية قبل الحفظ');
  assert.match(s, /if \(pmWarnOn\(org\) && !f\.replaces && !f\.poId\)/, 'التنبيه للفاتورة اليدوية الجديدة فقط');
  const c = rd('mods/inv/PurchaseCfg.jsx');
  assert.match(c, /f\.mergeInv \|\| \(\(org && org\.purchaseCfg\) \|\| \{\}\)\.mergeInv != null \? \{ mergeInv: !!f\.mergeInv \} : \{\}/, 'لا يُكتب المفتاح إلا عند التفعيل');
  assert.match(c, /f\.noPoWarn \|\| \(\(org && org\.purchaseCfg\) \|\| \{\}\)\.noPoWarn != null \? \{ noPoWarn: !!f\.noPoWarn \} : \{\}/);
});

test('مراجعة مستقلة 1: لا تُمحى فاتورة فرق معلّقة أخرى بصمت، ولا يُرحَّل اعتماد فاتورة رُفضت من شاشة أخرى', () => {
  const d0 = base(); const inv = mergedInv(d0, 50);
  // A: شخص آخر علّق فاتورة لـ PO-B وحده قبل حفظ الدمج
  const dA = { ...d0, purchaseOrders: d0.purchaseOrders.map(p => p.id === 'poB' ? { ...p, pinv: { id: 'invY', grnRefs: ['R2'], invoiceNo: 'Y-1' } } : p) };
  const rA = pmApply(dA, inv); assert.equal(rA.billed, true); assert.equal(rA.next, dA); assert.equal(dA.purchaseOrders[1].pinv.id, 'invY', 'فاتورة الآخر باقية');
  // B: فاتورة مدمجة معلّقة رُفضت من PO-B ثم اعتُمدت من PO-A بشاشة قديمة
  const pv = { ...mergedInv(d0, 60), varHold: true }; const h = pmHold(d0, pv).next;
  const rej = pmReject(h, pv, { no: 'F-100', note: 'خطأ' }); const { varHold, ...rec } = pv; const appr = { ...rec, varApprovedBy: 'معتمد' };
  const rB = pmApply(rej, appr); assert.equal(rB.billed, true, 'الاعتماد بعد الرفض لا يُرحَّل'); assert.equal(rB.next.invoices.length, 0);
  // والاعتماد والفاتورة ما زالت معلّقة على الأمرين ⇒ يُرحَّل
  const ok = pmApply(h, appr); assert.equal(ok.billed, false); assert.equal(ok.next.invoices.length, 1);
});

test('مراجعة مستقلة 2: فرق كل أمر على حدة — +10% في أمر و−10% في آخر لا يختفيان في الإجمالي', () => {
  const rows = [{ qty: 10, poPrice: 40, price: 44 }, { po: 'poB', qty: 8, poPrice: 50, price: 45 }];
  const v = pmPoVar(rows, 'poA');
  assert.deepEqual(v, { poA: { poNet: 400, net: 440, pct: 10 }, poB: { poNet: 400, net: 360, pct: -10 } });
  const s = rd('mods/inv/Suppliers.jsx');
  assert.match(s, /over: Math\.abs\(pct\) > varTol \+ 1e-9 \|\| poOver/, 'التعليق إن تجاوز أي أمر التسامح');
});

test('مراجعة مستقلة 4: استلامات عليها فاتورة فرق معلّقة ⇒ تنبيه «بانتظار الاعتماد» لا «لا أمر مستلم»', () => {
  const d0 = base(); const h = pmHold(d0, { ...mergedInv(d0, 60), varHold: true }).next;
  const st = pmNoPoState(h.purchaseOrders, 's1'); assert.deepEqual(st, { kind: 'held', pos: ['PO-A', 'PO-B'] });
  assert.match(pmNoPoMsg(st, 'مورد'), /بانتظار اعتماد فرق السعر/);
});

test('طلب المالك: البحث في أوامر الضم برقم الأمر أو رقم فاتورة المورد أو أي رقم مرجعي (والأرقام العربية)', () => {
  const p = po('poA', 'PO-0101', grn('R1', 'GRN-20261210-AB1', 'i1', 6, 40, { supInvNo: 'INV-7788', docRef: 'D-55' }), { reqNo: 'REQ-12', note: 'توريد شهر ديسمبر' });
  assert.deepEqual(pmRefs(p).sort(), ['D-55', 'GRN-20261210-AB1', 'INV-7788', 'PO-0101', 'REQ-12', 'توريد شهر ديسمبر'].sort());
  for (const q of ['PO-0101', 'po0101', '0101', 'INV-7788', '7788', '٧٧٨٨', 'REQ 12', 'D-55', 'ab1', 'ديسمبر', '', '  ']) assert.equal(pmMatch(p, q), true, q);
  for (const q of ['PO-0102', '9999', 'INV-7789']) assert.equal(pmMatch(p, q), false, q);
  assert.equal(pmMatch(null, 'x'), false); assert.deepEqual(pmRefs(null), []);
  const s = rd('mods/inv/Suppliers.jsx');
  assert.match(s, /C\.ok\.filter\(p3 => \(cv\.more \|\| \[\]\)\.includes\(p3\.id\) \|\| pmMatch\(p3, cv\.pmq\)\)/, 'المختار يبقى ظاهرًا مع البحث');
});

test('طلب المالك: شارتا بحث على الحقل نفسه تعملان بـ«أو» (0003 و0004 يُظهران الاثنين)، والحقول المختلفة بـ«و»', () => {
  const rows = [{ id: 1, no: 'PO-0003', sup: 'مورد أ' }, { id: 2, no: 'PO-0004', sup: 'مورد ب' }, { id: 3, no: 'PO-0005', sup: 'مورد أ' }];
  const defs = { fields: { no: r => r.no, sup: r => r.sup } };
  const ids = (facets) => applySearch(rows, { facets, flt: [] }, defs).map(r => r.id);
  assert.deepEqual(ids([{ f: 'no', v: '0003' }, { f: 'no', v: '0004' }]), [1, 2], 'الحقل نفسه = أو');
  assert.deepEqual(ids([{ f: 'no', v: '0003' }, { f: 'no', v: '0004' }, { f: 'sup', v: 'مورد أ' }]), [1], 'حقول مختلفة = و');
  assert.deepEqual(ids([{ f: 'no', v: '0003' }]), [1]);
  assert.deepEqual(facetGroups([{ f: 'any', v: 'a' }, { f: 'any', v: 'b' }]).length, 2, 'نص حر = كل شارة شرط مستقل');
});

test('قرار المالك: الأرشفة إخفاء من القائمة فقط — للأوامر المنتهية، بلا أثر على القيود أو مؤشر «مستلم غير مفوتر»', () => {
  const d = base(); const before0 = gl(d), k0 = kpi(d);
  const fin = { id: 'poF', poNo: 'PO-F', supplierId: 's1', status: 'closed', lines: [{ qty: 4, received: 2 }], grns: [] };
  const rej = { id: 'poR', poNo: 'PO-R', supplierId: 's1', status: 'rejected', lines: [{ qty: 1 }], grns: [] };
  const opn = { id: 'poO', poNo: 'PO-O', supplierId: 's1', status: 'open', lines: [{ qty: 1 }], grns: [] };
  d.purchaseOrders.push(fin, rej, opn);
  assert.match(pmArchWhy(d.purchaseOrders[0]), /استلام لم يُفوتر/, 'مستلم غير مفوتر لا يُؤرشف');
  assert.match(pmArchWhy(opn), /المنتهية فقط/); assert.equal(pmArchWhy(fin), ''); assert.equal(pmArchWhy(rej), '');
  assert.match(pmArchWhy({ ...fin, pinv: { invoiceNo: 'X' } }), /فرق سعر/); assert.match(pmArchWhy({ ...fin, lines: [{ inQc: 1 }] }), /تحت الفحص/);
  const R = pmArchApply(d, ['poA', 'poF', 'poR', 'poO'], true, 'مدير', '2026-12-16T19:00:00Z');
  assert.deepEqual(R.done, ['PO-F', 'PO-R'], 'غير المنتهي يُترك');
  assert.ok(pmArchived(R.next.purchaseOrders.find(p => p.id === 'poF')) && !pmArchived(R.next.purchaseOrders.find(p => p.id === 'poA')));
  assert.deepEqual(gl(R.next), before0, 'القيود لا تتغير'); assert.equal(kpi(R.next), k0);
  const U = pmArchApply(R.next, ['poF'], false, 'مدير', 'x');
  assert.deepEqual(U.done, ['PO-F']); assert.equal('archived' in U.next.purchaseOrders.find(p => p.id === 'poF'), false, 'إلغاء الأرشفة يحذف الحقل');
  assert.deepEqual(pmArchApply(R.next, ['poF'], true, 'م', 'y').done, [], 'لا أرشفة مكررة');
});

test('طلب المالك: «فاتورة واحدة من المحدد» تتحقق بقواعد الدمج نفسها', () => {
  const d = base(); const P = d.purchaseOrders;
  assert.equal(pmBulkInvWhy(P, ['poA', 'poB']), ''); assert.equal(pmBulkInvWhy(P, ['poA']), '');
  assert.match(pmBulkInvWhy(P, []), /واحدًا على الأقل/);
  const fin = { id: 'poF', poNo: 'PO-F', supplierId: 's1', status: 'closed', lines: [], grns: [] };
  assert.match(pmBulkInvWhy([...P, fin], ['poA', 'poF']), /لا استلام غير مفوتر في: PO-F/);
  const other = po('poC', 'PO-C', grn('R3', 'GRN-3', 'i1', 2, 40), { supplierId: 's2' });
  assert.equal(pmBulkInvWhy([...P, other], ['poA', 'poC']), 'الدمج لأوامر المورد نفسه فقط');
  const s = rd('mods/inv/Suppliers.jsx'), a = rd('mods/shell/PoApp.jsx'), v = rd('mods/shell/ShellV2.jsx');
  assert.match(s, /const poBulk = pmOn\(org\) \?/, 'التحديد مع مفتاح الدمج فقط (معطّل افتراضيًا)');
  assert.match(s, /bulk=\{poBulk\} archOn=\{pmOn\(org\)\}/);
  assert.match(a, /archOn && !\(st\.flt \|\| \[\]\)\.includes\('arch'\) \? f\.filter\(r => !\(r\.archived && r\.archived\.at\)\)/, 'المؤرشفة مخفية إلا بمرشحها');
  assert.match(v, /const sel = bulk \?/, 'بلا bulk لا تحديد');
});
