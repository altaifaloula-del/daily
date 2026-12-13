/* v56.93 (قرار المالك 2026-12-01 — البند المؤجَّل لهذا الإصدار): توحيد قائمة «مستلم لم يُفوتر» في الشاشة القائمة (mods/inv/Suppliers.jsx، billOnly)
   مع مؤشر «مستلَم غير مفوتر» في واجهة العمل الجديدة (ui-shell.js poRecvNotBilled):
   • استلامات فاتورة فرق السعر المعلّقة (po.pinv، varHold) تظهر في القائمة بقيمتها الفعلية (المقبول × سعر الأمر قبل الضريبة) وتدخل في الإجمالي، مع شارة «بانتظار اعتماد الفرق».
   • عرض ومجاميع فقط: اختيار الاستلامات للتحويل لفاتورة (grnsToBill) كما هو — لا تُعرض للتحويل مرة ثانية.
   الأرقام وهمية ومحسوبة يدويًا: R1 = 10 × 40 = 400 بلا فاتورة، R2 = 5 × 50 = 250 بفاتورة فرق معلّقة، R3 = 6 × 50 = 300 مفوترة ⇒ القائمة 650 = المؤشر 650. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';
import { poRecvNotBilled, poGrnsNotBilled, poGrnAccVal } from '../ui-shell.js';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const tb = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const near = (a, b, msg) => assert.ok(Math.abs((a || 0) - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a || 0}`);

// نسخة حرفية من grnsToBill (التحويل لفاتورة) في الشاشة القائمة — وفحص نصي أدناه يضمن بقاءها بلا تغيير.
const grnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));
// محاكاة قائمة billOnly كما تبنيها الشاشة بعد v56.93 (الصفوف والقيمة والإجمالي وزر التحويل) — وفحص نصي أدناه يضمن المطابقة.
const legacyList = (pos, canBill = true) => {
  const rowsB = pos.filter(p2 => poGrnsNotBilled(p2).length > 0 || p2.pinv);
  const rows = rowsB.map(p2 => ({ poNo: p2.poNo, grns: poGrnsNotBilled(p2).map(g => g.grn), v: poRecvNotBilled(p2), pend: !!p2.pinv, cv: !!(canBill && grnsToBill(p2).length > 0 && !p2.pinv) }));
  return { rows, total: Math.round(rowsB.reduce((t, p2) => t + poRecvNotBilled(p2), 0) * 100) / 100 };
};
const kpi = (pos) => Math.round(pos.reduce((t, p) => t + poRecvNotBilled(p), 0) * 100) / 100;

const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'i1', name: 'صنف أ', unit: 'كجم', type: 'stock' }, { id: 'i2', name: 'صنف ب', unit: 'كجم', type: 'stock' }], suppliers: [{ id: 's1', name: 'مورد' }],
  purchaseCfg: { perpetualFrom: '2026-01', inspect: true }, warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }] };
const grn = (id, no, itemId, qty, price, x = {}) => ({ id, grn: no, status: 'done', whId: 'wh-main', supplierId: 's1', lines: [{ li: 0, itemId, desc: 'صنف', qty, factor: 1, price }],
  qc: { lines: [{ acc: qty, rej: 0, why: '' }] }, ...x });
const mv = (id, g, itemId, qty, unitCost) => ({ id, whId: 'wh-main', itemId, kind: 'purchase', qty, unitCost, grnRef: g, date: '2026-03-02', at: '2026-03-02T08:00:00Z' });
const inv = (id, no, poId, grnRef, itemId, qty, poPrice, price, x = {}) => { const net = qty * price, poNet = qty * poPrice;
  return { id, invoiceNo: no, supplierId: 's1', supplierName: 'مورد', amount: Math.round(net * 1.15 * 100) / 100, vatAmt: Math.round(net * 0.15 * 100) / 100, taxable: true,
    date: '2026-03-05', paidAmount: 0, whId: 'wh-main', poId, grnRefs: [grnRef], lines: [{ itemId, qty, unitCost: price, price, poPrice, net, poNet, stock: true, grnRef }], poNet, varPct: Math.round((net - poNet) / poNet * 10000) / 100, ...x }; };

// PO-A: R1 (400) بلا فاتورة + R3 (300) مفوترة بـ F-3. PO-B: R2 (250) فاتورتها F-2 بسعر 56 (فرق 12%) معلّقة على الأمر بانتظار اعتماد الفرق.
const pinvB = { ...inv('invP', 'F-2', 'poB', 'R2', 'i2', 5, 50, 56), varHold: true };
const base = () => ({
  stockMoves: [mv('m1', 'R1', 'i1', 10, 40), mv('m2', 'R2', 'i2', 5, 50), mv('m3', 'R3', 'i1', 6, 50)],
  invoices: [inv('inv3', 'F-3', 'poA', 'R3', 'i1', 6, 50, 50)],
  purchaseOrders: [
    { id: 'poA', poNo: 'PO-A', supplierId: 's1', supplierName: 'مورد', status: 'received', invoiceId: 'inv3', invoiceIds: ['inv3'], lines: [{ itemId: 'i1', qty: 16, price: 40, received: 16 }],
      grns: [grn('R1', 'GRN-1', 'i1', 10, 40), grn('R3', 'GRN-3', 'i1', 6, 50, { invoiceId: 'inv3' })] },
    { id: 'poB', poNo: 'PO-B', supplierId: 's1', supplierName: 'مورد', status: 'received', lines: [{ itemId: 'i2', qty: 5, price: 50, received: 5 }],
      grns: [grn('R2', 'GRN-2', 'i2', 5, 50)], pinv: pinvB }],
});
// محاكاة decidePinv في الشاشة القائمة: الاعتماد = postInv (الفاتورة إلى الفواتير وinvoiceId على الاستلام وpinv يُزال)، والرفض = إزالة pinv فقط
const approve = (d) => { const { varHold, ...rec } = d.purchaseOrders[1].pinv;
  return { ...d, invoices: [rec, ...d.invoices], purchaseOrders: d.purchaseOrders.map(x => x.id !== 'poB' ? x : { ...x, pinv: undefined, invoiceId: x.invoiceId || rec.id, invoiceIds: [...new Set([...(x.invoiceIds || []), rec.id])],
    grns: x.grns.map(g => rec.grnRefs.includes(g.id) ? { ...g, invoiceId: rec.id } : g) }) }; };
const reject = (d) => ({ ...d, purchaseOrders: d.purchaseOrders.map(x => x.id !== 'poB' ? x : { ...x, pinv: undefined, pinvRejected: [{ no: 'F-2', note: 'سعر خاطئ' }] }) });
const gl2105 = (d) => -(tb(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }))['2105'] || 0);

test('v56.93 grni: R1 400 بلا فاتورة + R2 250 بفاتورة فرق معلّقة + R3 300 مفوترة ⇒ إجمالي القائمة 650 = المؤشر 650 = رصيد 2105', () => {
  const d = base(); const L = legacyList(d.purchaseOrders);
  assert.equal(L.total, 650); assert.equal(kpi(d.purchaseOrders), 650); assert.equal(L.total, kpi(d.purchaseOrders), 'القائمة = Σ poRecvNotBilled');
  assert.deepEqual(L.rows, [{ poNo: 'PO-A', grns: ['GRN-1'], v: 400, pend: false, cv: true }, { poNo: 'PO-B', grns: ['GRN-2'], v: 250, pend: true, cv: false }],
    'R2 يظهر بقيمته 250 مع الشارة، وR3 المفوتر لا يظهر');
  assert.equal(poGrnAccVal(d.purchaseOrders[1].grns[0]), 250, 'المقبول × سعر الأمر قبل الضريبة (5 × 50) لا سعر الفاتورة المعلّقة (56)');
  near(gl2105(d), 650, '2105 مفتوح بـ R1 وR2 (فاتورة الفرق غير مرحّلة)'); near(gl2105(d), L.total, 'القائمة = 2105');
  assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
});

test('v56.93 grni: R2 (فاتورة الفرق المعلّقة) لا يُعرض للتحويل لفاتورة — grnsToBill بلا تغيير', () => {
  const [A, B] = base().purchaseOrders;
  assert.deepEqual(grnsToBill(A).map(g => g.id), ['R1'], 'R1 وحده قابل للتحويل في PO-A');
  assert.deepEqual(grnsToBill(B).map(g => g.id), [], 'R2 مستبعد من التحويل لأن له فاتورة معلّقة');
  assert.deepEqual(poGrnsNotBilled(B).map(g => g.id), ['R2'], 'لكنه في العرض');
  assert.equal(legacyList([B]).rows[0].cv, false, 'لا زر «تحويل لفاتورة» على صف الفرق المعلّق');
  // حتى لو كان في الأمر نفسه استلام آخر قابل للتحويل، يبقى الزر مخفيًا ما دامت فاتورة الفرق معلّقة (كما قبل v56.93)
  const B2 = { ...B, grns: [...B.grns, grn('R4', 'GRN-4', 'i2', 2, 50)] };
  assert.deepEqual(grnsToBill(B2).map(g => g.id), ['R4']); assert.equal(legacyList([B2]).rows[0].cv, false); assert.equal(legacyList([B2]).rows[0].v, 350, 'الصف = 250 + 100');
  assert.equal(legacyList([A], false).rows[0].cv, false, 'بلا صلاحية التحويل لا زر');
});

test('v56.93 grni: بعد اعتماد الفرق وترحيل الفاتورة ⇒ 400 (القائمة = المؤشر = 2105)', () => {
  const d = approve(base()); const L = legacyList(d.purchaseOrders);
  assert.equal(L.total, 400); assert.equal(kpi(d.purchaseOrders), 400); assert.deepEqual(L.rows.map(r => r.poNo), ['PO-A'], 'PO-B خرج من القائمة');
  near(gl2105(d), 400); assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
});

test('v56.93 grni: بعد رفض فاتورة الفرق ⇒ 650 مرة أخرى، ويعود R2 قابلًا للتحويل بلا شارة', () => {
  const d = reject(base()); const L = legacyList(d.purchaseOrders);
  assert.equal(L.total, 650); assert.equal(kpi(d.purchaseOrders), 650);
  assert.deepEqual(L.rows[1], { poNo: 'PO-B', grns: ['GRN-2'], v: 250, pend: false, cv: true });
  near(gl2105(d), 650);
});

test('v56.93 grni: بيانات قديمة ناقصة لا تكسر القائمة', () => {
  assert.deepEqual(legacyList([]), { rows: [], total: 0 });
  const L = legacyList([{ id: 'x', poNo: 'PO-X' }, { id: 'y', poNo: 'PO-Y', grns: [{ id: 'q', status: 'qc', lines: [{ qty: 3, price: 5 }] }] }, { id: 'z', poNo: 'PO-Z', pinv: { invoiceNo: 'F-9', grnRefs: [] } }]);
  assert.deepEqual(L.rows, [{ poNo: 'PO-Z', grns: [], v: 0, pend: true, cv: false }], 'فاتورة معلّقة بلا استلامات تبقى ظاهرة كما كانت'); assert.equal(L.total, 0);
});

test('v56.93 grni الكود: القائمة تُبنى من دوال المؤشر، والتحويل يبقى على grnsToBill في كل مواضعه', () => {
  const s = rd('mods/inv/Suppliers.jsx');
  assert.ok(s.includes("import { poGrnsNotBilled, poRecvNotBilled } from '../../ui-shell.js';"));
  assert.ok(s.includes("const grnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));"), 'grnsToBill كما هي');
  const a = s.indexOf('if (billOnly) {'), b = s.indexOf('{cvModalEl}', a); const f = s.slice(a, b); assert.ok(a > 0 && b > a);
  assert.ok(f.includes('const rowsB = pos.filter(p2 => poGrnsNotBilled(p2).length > 0 || p2.pinv);'), 'الصفوف بتعريف المؤشر');
  assert.ok(f.includes('const totB = rowsB.reduce((t, p2) => t + poRecvNotBilled(p2), 0);'), 'الإجمالي = Σ المؤشر');
  assert.ok(f.includes('const gs = grnsToBill(p2); const gd = poGrnsNotBilled(p2); const v = poRecvNotBilled(p2);'), 'القيمة = المؤشر، وgs للتحويل');
  assert.ok(f.includes('{gd.map(g => g.grn'), 'الاستلامات المعروضة بتعريف المؤشر');
  assert.ok(f.includes('{canBill && gs.length > 0 && !p2.pinv && <button className="btn sm pri" data-cv onClick={() => openCv(p2)}>تحويل لفاتورة</button>}'), 'زر التحويل بشرطه القديم');
  assert.ok(f.includes('بانتظار اعتماد الفرق'), 'الشارة باقية');
  assert.ok(f.includes('data-unbilled-total>{money(totB)}'), 'سطر الإجمالي');
  // مواضع التحويل الأخرى لم تتغير
  for (const k of ['const openCv = (p2) => { const gs = grnsToBill(p2);', "const retOpen = (p2) => { if (poGrnsNotBilled(p2).length)"  /* v56.234 (قرار المالك بعد المراجعة): حارس المرتجع على كل استلام غير مفوتر لا مع الفحص فقط */, "canBill && grnsToBill(p2).length > 0 && !p2.pinv && { k: 'cv'", 'toBill: grnsToBill(p2).length', '{canBill && grnsToBill(p2).length > 0 && !p2.pinv && <button className="btn sm pri" data-cv onClick={() => openCv(p2)}>تحويل لفاتورة</button>}'])
    assert.ok(s.includes(k), 'موضع التحويل باقٍ: ' + k);
  const outside = s.slice(0, a).split('\n').filter(x => !x.startsWith('import ')).join('\n') + s.slice(b);
  // v56.234 (قرار المالك بعد المراجعة): المؤشر يُستعمل أيضًا حارسًا للمرتجع (retOpen وإعادة فحصه داخل saveRet) — لا يمس مسارات التحويل
  const outside2 = outside.replace("const retOpen = (p2) => { if (poGrnsNotBilled(p2).length)", '').replace('if (poGrnsNotBilled(P).length) { retErr', '');
  assert.doesNotMatch(outside2, /poGrnsNotBilled|poRecvNotBilled/, 'دوال المؤشر في قائمة billOnly وحارس المرتجع وحدهما (لا تمس مسارات التحويل)');
  assert.ok(rd('ui-shell.js').includes('إجمالي القائمة = Σ المؤشر على الأوامر حرفيًا'), 'تعليق ui-shell.js محدَّث');
  assert.ok(rd('package.json').includes('tests/grni-unify-93.test.mjs'), 'ضمن npm test');
});
