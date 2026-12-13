/* v56.91 (قرار المالك 2026-12-01، 1): حذف فاتورة مورد مربوطة باستلام أمر شراء يفك ربطها (invDelUnlink) في الحفظ نفسه مع الحذف،
   فيعود الاستلام «مستلم لم يُفوتر» (grnsToBill / poRecvNotBilled) ويتفق مع رصيد 2105 (بضاعة مستلمة لم تُفوتر) في buildAccounting.
   الأرقام وهمية ومحسوبة يدويًا: استلام 10 × 100 = 1,000 قبل الضريبة (ضريبة 150، فاتورة 1,150). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';
import { poRecvNotBilled, poGrnsNotBilled } from '../ui-shell.js';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const tb = (A) => { const t = {}; A.entries.forEach(e => e.lines.forEach(l => { t[l.code] = Math.round(((t[l.code] || 0) + l.debit - l.credit) * 100) / 100; })); return t; };
const near = (a, b, msg) => assert.ok(Math.abs((a || 0) - b) < 0.011, (msg || '') + ` — المتوقع ${b} والفعلي ${a || 0}`);

// نسخة حرفية من شرط grnsToBill في mods/inv/Suppliers.jsx (الشاشة القائمة) — وفحص نصي أدناه يضمن بقاءها مطابقة.
// legacyVal = عمود «القيمة بسعر الأمر» في القائمة كما كان في v56.91 (Σ المقبول × السعر على grnsToBill). منذ v56.93 صار العمود poRecvNotBilled نفسها؛ وتطابقهما هنا (بلا فاتورة فرق معلّقة) يبقى صحيحًا
const grnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));
const legacyVal = (p2) => grnsToBill(p2).reduce((s, g) => s + g.lines.reduce((t, l, k) => t + (((g.qc.lines[k] || {}).acc || 0) * (Number(l.price) || 0)), 0), 0);

const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  items: [{ id: 'i1', name: 'زيت', unit: 'لتر', type: 'stock' }, { id: 'i2', name: 'أرز', unit: 'كجم', type: 'stock' }], suppliers: [{ id: 's1', name: 'مورد' }],
  purchaseCfg: { perpetualFrom: '2026-01', inspect: true }, warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }] };
const grn = (id, no, itemId, qty, price, x = {}) => ({ id, grn: no, status: 'done', whId: 'wh-main', supplierId: 's1', lines: [{ li: 0, itemId, desc: 'صنف', qty, factor: 1, price }],
  qc: { lines: [{ acc: qty, rej: 0, why: '' }] }, ...x });
const mv = (id, g, itemId, qty, unitCost, date = '2026-03-02') => ({ id, whId: 'wh-main', itemId, kind: 'purchase', qty, unitCost, grnRef: g, date, at: date + 'T08:00:00Z' });
const invOf = (id, no, grnRefs, net, x = {}) => ({ id, invoiceNo: no, supplierId: 's1', supplierName: 'مورد', amount: Math.round(net * 1.15 * 100) / 100, vatAmt: Math.round(net * 0.15 * 100) / 100, taxable: true,
  date: '2026-03-05', paidAmount: 0, whId: 'wh-main', poId: 'po1', poNo: 'PO-1', grnRefs, lines: [{ itemId: 'i1', qty: 10, unitCost: 100, net, poNet: net, stock: true, grnRef: grnRefs[0] }], ...x });
// محاكاة delInv: الحذف + فك الربط في الحفظ نفسه (نفس ترتيب الكود في mods/inv/Suppliers.jsx)
const del = (d, invId) => ({ ...E.invDelUnlink(d, invId).next, invoices: (d.invoices || []).filter(x => x.id !== invId) });
const kpi = (d) => (d.purchaseOrders || []).reduce((t, p) => t + poRecvNotBilled(p), 0);
const gl2105 = (d) => -(tb(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }))['2105'] || 0);   // رصيد دائن موجب = مفتوح

const base = () => ({
  stockMoves: [mv('m1', 'g1', 'i1', 10, 100)],
  invoices: [invOf('inv1', 'F-1', ['g1'], 1000)],
  purchaseOrders: [{ id: 'po1', poNo: 'PO-1', supplierId: 's1', status: 'received', invoiceId: 'inv1', invoiceIds: ['inv1'],
    lines: [{ itemId: 'i1', qty: 10, price: 100, received: 10 }], grns: [grn('g1', 'GRN-1', 'i1', 10, 100, { invoiceId: 'inv1' })] }],
});

test('قبل الحذف: الاستلام مفوتر — المؤشر 0 والقائمة القديمة فارغة و2105 مقفل', () => {
  const d = base();
  assert.equal(kpi(d), 0); assert.equal(grnsToBill(d.purchaseOrders[0]).length, 0); near(gl2105(d), 0, '2105 مقفل بالفاتورة');
  assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
});

test('بلا توأم: الحذف يفك الربط ⇒ الاستلام «مستلم لم يُفوتر» بـ 1,000 في المؤشر والقائمة القديمة، و2105 مفتوح بـ 1,000 (متفقان)', () => {
  const d0 = base(); const r = E.invDelUnlink(d0, 'inv1');
  assert.deepEqual(r.hits, [{ poId: 'po1', poNo: 'PO-1', grns: ['GRN-1'] }]);
  assert.equal(E.invDelUnlinkTxt(r.hits), 'PO-1 (GRN-1)');
  const d = del(d0, 'inv1'); const p = d.purchaseOrders[0];
  assert.equal('invoiceId' in p.grns[0], false, 'g.invoiceId أُزيل'); assert.equal('invoiceId' in p, false, 'po.invoiceId أُزيل'); assert.deepEqual(p.invoiceIds, []);
  assert.deepEqual(poGrnsNotBilled(p).map(g => g.id), ['g1']); assert.deepEqual(grnsToBill(p).map(g => g.id), ['g1']);
  assert.equal(kpi(d), 1000); assert.equal(legacyVal(p), 1000);
  near(gl2105(d), 1000, '2105 عاد مفتوحًا'); near(gl2105(d), kpi(d), 'المؤشر = 2105');
  assert.equal(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }).balanced, true);
  // لا تعديل على المدخل (دالة نقية)
  assert.equal(d0.purchaseOrders[0].grns[0].invoiceId, 'inv1'); assert.deepEqual(d0.purchaseOrders[0].invoiceIds, ['inv1']);
});

test('مع توأم (المورد والتاريخ والمبلغ نفسها) بلا grnRefs: الربط لا يُنقل (معلّق على قرار المالك) — يُفك، فالمؤشر و2105 كلاهما 1,000', () => {
  const d0 = base(); d0.invoices.push({ id: 'twin', invoiceNo: 'IMP-1', supplierId: 's1', supplierName: 'مورد', amount: 1150, vatAmt: 150, taxable: true, date: '2026-03-05', paidAmount: 0, mizanId: 'mz1' });
  // ما قبل الحذف: الأصل يقفل 2105، والتوأم مصروف 5198 (مشتريات) — قيد التوأم لا يقرأ روابط الأمر/الاستلام
  let t = tb(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d0 })); near(-(t['2105'] || 0), 0); near(t['5198'], 1000, 'التوأم بلا grnRefs يُقيَّد مصروفًا');
  const d = del(d0, 'inv1');
  assert.equal(d.purchaseOrders[0].grns[0].invoiceId, undefined, 'لا نقل للتوأم');
  t = tb(E.buildAccounting(org, { whMoves: [], whTransfers: [], ...d }));
  near(-(t['2105'] || 0), 1000, 'قيد التوأم لا يقفل 2105'); near(t['5198'], 1000, 'والتوأم يبقى مصروفًا');
  assert.equal(kpi(d), 1000); near(gl2105(d), kpi(d), 'المؤشر = 2105');
  // البرهان على عدم النقل: لو نُقل g.invoiceId إلى التوأم لصار المؤشر 0 و2105 مفتوحًا بـ 1,000 (عدم اتفاق)
  const moved = { ...d, purchaseOrders: d.purchaseOrders.map(p => ({ ...p, invoiceId: 'twin', invoiceIds: ['twin'], grns: p.grns.map(g => ({ ...g, invoiceId: 'twin' })) })) };
  assert.equal(kpi(moved), 0); near(gl2105(moved), 1000, 'النقل يُبقي 2105 مفتوحًا — لذلك لم يُنفَّذ');
});

test('فاتورة مربوطة باستلامين عبر أمرين: يُفك الاثنان، والأمر غير المرتبط لا يُمس، ويبقى invoiceId الآخر على الأمر', () => {
  const inv = invOf('invX', 'F-X', ['g1', 'g2'], 1500, { poId: 'po1', lines: [{ itemId: 'i1', qty: 10, unitCost: 100, net: 1000, stock: true, grnRef: 'g1' }, { itemId: 'i2', qty: 50, unitCost: 10, net: 500, stock: true, grnRef: 'g2' }] });
  const other = { id: 'po3', poNo: 'PO-3', supplierId: 's1', status: 'received', invoiceId: 'invZ', invoiceIds: ['invZ'], lines: [], grns: [grn('g9', 'GRN-9', 'i1', 1, 5, { invoiceId: 'invZ' })] };
  const d0 = { stockMoves: [mv('m1', 'g1', 'i1', 10, 100), mv('m2', 'g2', 'i2', 50, 10)], invoices: [inv],
    purchaseOrders: [
      { id: 'po1', poNo: 'PO-1', supplierId: 's1', status: 'received', invoiceId: 'invX', invoiceIds: ['invX'], lines: [], grns: [grn('g1', 'GRN-1', 'i1', 10, 100, { invoiceId: 'invX' })] },
      { id: 'po2', poNo: 'PO-2', supplierId: 's1', status: 'received', invoiceId: 'invA', invoiceIds: ['invA', 'invX'], lines: [],
        grns: [grn('g0', 'GRN-0', 'i2', 5, 10, { invoiceId: 'invA' }), grn('g2', 'GRN-2', 'i2', 50, 10, { invoiceId: 'invX' })] },
      other] };
  near(gl2105(d0), 0); assert.equal(kpi(d0), 0);
  const r = E.invDelUnlink(d0, 'invX');
  assert.deepEqual(r.hits, [{ poId: 'po1', poNo: 'PO-1', grns: ['GRN-1'] }, { poId: 'po2', poNo: 'PO-2', grns: ['GRN-2'] }]);
  assert.equal(E.invDelUnlinkTxt(r.hits), 'PO-1 (GRN-1) · PO-2 (GRN-2)');
  const d = del(d0, 'invX'); const [p1, p2, p3] = d.purchaseOrders;
  assert.equal(p1.grns[0].invoiceId, undefined); assert.equal(p2.grns[1].invoiceId, undefined);
  assert.equal(p2.grns[0].invoiceId, 'invA', 'استلام آخر في الأمر نفسه بفاتورة أخرى لا يُمس'); assert.equal(p2.invoiceId, 'invA'); assert.deepEqual(p2.invoiceIds, ['invA']);
  assert.equal(p3, other, 'الأمر غير المرتبط هو الكائن نفسه بلا تعديل');
  assert.equal(kpi(d), 1500); near(gl2105(d), 1500); near(gl2105(d), kpi(d), 'المؤشر = 2105');
});

test('invoiceId على الأمر هو المحذوف ومعه فواتير أخرى ⇒ يصير التالي الباقي؛ وفاتورة بلا ربط ⇒ d نفسه بلا تغيير', () => {
  const d0 = { purchaseOrders: [{ id: 'po1', poNo: 'PO-1', invoiceId: 'a', invoiceIds: ['a', 'b'], grns: [] }] };
  const r = E.invDelUnlink(d0, 'a'); assert.equal(r.next.purchaseOrders[0].invoiceId, 'b'); assert.deepEqual(r.next.purchaseOrders[0].invoiceIds, ['b']);
  assert.deepEqual(r.hits, [{ poId: 'po1', poNo: 'PO-1', grns: [] }]); assert.equal(E.invDelUnlinkTxt(r.hits), 'PO-1');
  const n = E.invDelUnlink(d0, 'zzz'); assert.equal(n.next, d0); assert.deepEqual(n.hits, []); assert.equal(E.invDelUnlinkTxt(n.hits), '');
  assert.equal(E.invDelUnlink({}, 'a').next.purchaseOrders, undefined, 'بيانات قديمة بلا أوامر شراء');
  assert.equal(E.invDelUnlink(d0, '').next, d0);
});

test('الكود: delInv يفك الربط داخل commit الحذف نفسه، والحراسات القائمة كما هي، وgrnsToBill مطابقة لنسخة الاختبار', () => {
  const s = rd('mods/inv/Suppliers.jsx');
  const a = s.indexOf('const delInv = async'), b = s.indexOf('// ===== م4', a); const f = s.slice(a, b);
  assert.ok(a > 0 && b > a);
  assert.match(f, /commit\(d => \{[\s\S]{0,1200}?return \{\s*\.\.\.invDelUnlink\(d, inv\.id\)\.next,\s*invoices: \(d\.invoices \|\| \[\]\)\.filter\(x => x\.id !== inv\.id\)/, 'فك الربط والحذف في commit واحد (v56.234: بعد إعادة الفحص على البيانات الحية)');
  for (const g of ["if (!canDelInv(inv))", 'invPaidSum(inv) > 0 || branchPaid(inv.id) > 0', 'periodLocked(org, d0)', 'finImmutOn(org) && invAllocPaid(inv)', "(typed || '').trim() !== String(inv.invoiceNo || '').trim()", "need: 'edit', perm: { kind: 'inv', rec: inv }"])
    assert.ok(f.includes(g), 'الحراسة باقية: ' + g);
  assert.ok(f.includes("details: snapshot + (ulk ? ' · فُكّ الربط: ' + ulk + (twin ? ' (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)' : '') : '') + (twin ? ' · السدادات الموزّعة إلى الفاتورة المطابقة: ' + (twin.invoiceNo || twin.id) : '')"), 'السجل يذكر الأوامر والاستلامات المفكوكة وأن الربط لا ينتقل للتوأم');
  assert.ok(f.includes("+ ulk + (twin ? ' (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)' : '') : '')"), 'التأكيد لا يوحي بنقل الربط للتوأم');
  assert.ok(f.includes('(تنتقل إليه السدادات الموزّعة على هذه)'), 'السدادات تنتقل للتوأم كما كانت');
  assert.ok(f.includes('p.alloc.map(([id, v]) => [id === inv.id ? twin.id : id, v])'), 'نقل التخصيص للتوأم كما هو');
  // قرار المالك 3: حارس الاستلام المباشر المطابق قبل التأكيد المكتوب ومع الحراسات الأخرى
  const gi = f.indexOf("if (invHasStockLink(ops, inv.id)) return say(invStockLinkMsg(inv), 'no');");
  assert.ok(gi > f.indexOf('finImmutOn(org) && invAllocPaid(inv)') && gi < f.indexOf('window.prompt('), 'الحارس قبل التأكيد المكتوب');
  // v56.93 (قرار المالك — توحيد القائمة مع المؤشر): عمود القيمة صار poRecvNotBilled نفسها (تمرر الفهرس k عبر poGrnAccVal) بدل sum على grnsToBill — tests/grni-unify-93.test.mjs
  assert.ok(s.includes("const gs = grnsToBill(p2); const gd = poGrnsNotBilled(p2); const v = poRecvNotBilled(p2);"), 'عمود القيمة = المؤشر (يمرر الفهرس)');
  assert.ok(!s.includes('sum(g.lines, (l, k) =>'), 'لا sum بفهرس في Suppliers.jsx');
  assert.ok(s.includes("const grnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));"));
  const en = rd('i18n-en/b55-inv-unlink.js'); for (const k of ['مربوطة بأمر شراء — يُفك ربطها فتعود استلاماتها «مستلم لم يُفوتر»:', 'وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»:', 'فُكّ الربط:', '(لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)', 'السدادات الموزّعة إلى الفاتورة المطابقة:']) { assert.ok(f.includes(k.replace(/:$/, '')), k); assert.ok(en.includes('"' + k + '"'), 'ترجمة: ' + k); }
  assert.ok(rd('i18n-en/index.js').includes("import * as P59 from './b55-inv-unlink.js'"));
  assert.ok(en.includes('"' + E.INV_STOCK_LINK_MSG + '"'), 'ترجمة رسالة المنع');
});

test('قرار المالك 3 (موسَّع) — invHasStockLink: كل فاتورة تحمل حركاتُ المخزون رقمَها ممنوعة (استلام مباشر مطابق، يدوية بأصناف مخزنية)؛ المصروفات والمستوردة والفحص ⇒ مسموحة', () => {
  // استلام مباشر مطابق (saveRecv): الفاتورة بـ poId بلا grnRefs، وحركة الشراء في stockMoves (المستودع الرئيسي) أو whMoves (مستودع الفرع) تحمل invoiceId
  const dm = { invoices: [{ id: 'invD', invoiceNo: 'SUP-1', supplierId: 's1', supplierName: 'مورد', poId: 'po1', amount: 460, vatAmt: 60, taxable: true, date: '2026-03-02', paidAmount: 0, whId: 'wh-main', auto: 'match', lines: [{ itemId: 'i1', qty: 10, unitCost: 40, net: 400, stock: true }] }], stockMoves: [{ id: 'm1', whId: 'wh-main', kind: 'purchase', itemId: 'i1', qty: 10, unitCost: 40, invoiceId: 'invD', date: '2026-03-02', at: '2026-03-02T08:00:00Z' }], whMoves: [] };
  assert.equal(E.invHasStockLink(dm, 'invD'), true, 'المستودع الرئيسي');
  assert.equal(E.invHasStockLink({ ...dm, stockMoves: [], whMoves: dm.stockMoves.map(m => ({ ...m, branchId: 'b1' })) }, 'invD'), true, 'مستودع الفرع');
  assert.equal(E.INV_STOCK_LINK_MSG, 'الفاتورة مرتبطة بحركات مخزون — لا تُحذف. صحّحها بإشعار دائن');
  // البرهان المحاسبي: حذفها يُسقط رسملة المخزون كليًا (لا قيد للحركة لأن عليها invoiceId)
  const org0 = { ...org, purchaseCfg: { perpetualFrom: '2026-01' } };
  let t = tb(E.buildAccounting(org0, { ...dm, whTransfers: [] })); near(t['160101'] || t['1601'], 400, 'المخزون مرسمل بقيد الفاتورة');
  t = tb(E.buildAccounting(org0, { ...dm, invoices: [], whTransfers: [] })); near((t['160101'] || 0) + (t['1601'] || 0), 0, 'بعد الحذف: لا رسملة رغم بقاء الحركة');
  // فاتورة الفحص/التحويل (grnRefs، حركاتها grnRef بلا invoiceId) ⇒ مسموحة وتفك الربط
  const d = base(); assert.equal(E.invHasStockLink(d, 'inv1'), false); assert.equal(kpi(del(d, 'inv1')), 1000);
  // مستوردة بلا روابط ⇒ مسموحة، والحذف لا يمس شيئًا
  const imp = { invoices: [{ id: 'imp', mizanId: 'mz', amount: 115 }], stockMoves: [], purchaseOrders: [] };
  assert.equal(E.invHasStockLink(imp, 'imp'), false); assert.equal(E.invDelUnlink(imp, 'imp').next, imp);
  // فاتورة يدوية بأصناف مخزنية (saveInv: بلا poId، حركتها تحمل invoiceId) ⇒ ممنوعة — وحذفها يُسقط الرسملة بالطريقة نفسها
  const man = { invoices: [{ id: 'man', invoiceNo: 'M-1', supplierId: 's1', supplierName: 'مورد', amount: 230, vatAmt: 30, taxable: true, date: '2026-03-03', paidAmount: 0, whId: 'wh-main', lines: [{ itemId: 'i1', qty: 5, unitCost: 40, net: 200, stock: true }] }],
    stockMoves: [{ id: 'mm', whId: 'wh-main', kind: 'purchase', itemId: 'i1', qty: 5, unitCost: 40, invoiceId: 'man', date: '2026-03-03', at: '2026-03-03T08:00:00Z' }], whMoves: [] };
  assert.equal(E.invHasStockLink(man, 'man'), true, 'يدوية بأصناف مخزنية');
  assert.equal(E.invHasStockLink({ ...man, stockMoves: [], whMoves: man.stockMoves.map(m => ({ ...m, branchId: 'b1' })) }, 'man'), true, 'يدوية في مستودع فرع');
  t = tb(E.buildAccounting(org0, { ...man, whTransfers: [] })); near(t['160101'] || t['1601'], 200);
  t = tb(E.buildAccounting(org0, { ...man, invoices: [], whTransfers: [] })); near((t['160101'] || 0) + (t['1601'] || 0), 0, 'اليدوية: الحذف يُسقط الرسملة أيضًا');
  assert.equal(E.invHasStockLink({ invoices: [], stockMoves: man.stockMoves }, 'man'), true, 'الحكم بالحركات وحدها ولو غابت الفاتورة من القائمة');
  // فاتورة يدوية بلا أصناف مخزنية (مصروف/خدمات ببنود) ⇒ لا حركات ⇒ مسموحة
  const exp = { invoices: [{ id: 'svc', kind: 'svc', amount: 115, expLines: [{ accCode: '5199', net: 100 }] }, { id: 'nst', amount: 50, lines: [{ itemId: 'c1', net: 50, stock: false }] }], stockMoves: [{ kind: 'purchase', invoiceId: 'other' }], whMoves: [] };
  assert.equal(E.invHasStockLink(exp, 'svc'), false); assert.equal(E.invHasStockLink(exp, 'nst'), false);
  // بيانات قديمة ناقصة
  assert.equal(E.invHasStockLink({}, 'x'), false); assert.equal(E.invHasStockLink(null, 'x'), false); assert.equal(E.invHasStockLink(dm, ''), false);
});

test('قرار المالك 2: عمود «القيمة بسعر الأمر» في القائمة القديمة = poRecvNotBilled لكل أمر (بلا فاتورة فرق معلّقة)', () => {
  const g2 = { id: 'p', grn: 'GRN-p', status: 'done', lines: [{ li: 0, qty: 10, price: 100 }, { li: 0, qty: 4, price: 2.5 }], qc: { lines: [{ acc: 6, rej: 4 }, { acc: 4, rej: 0 }] } };
  const P = [{ id: 'a', grns: [g2, grn('x', 'GRN-x', 'i1', 3, 40)] }, { id: 'b', grns: [grn('y', 'GRN-y', 'i1', 5, 7, { invoiceId: 'z' })] }, del(base(), 'inv1').purchaseOrders[0]];
  assert.deepEqual(P.map(legacyVal), [730, 0, 1000], '6×100 + 4×2.5 + 3×40 = 730');
  assert.deepEqual(P.map(p => poRecvNotBilled(p)), P.map(legacyVal));
});

test('v56.91 مراجعة التصميم: رسالة الحذف الإنجليزية مع الفاتورة المطابقة بلا تسرّب عربي، وبلاها كما هي', async () => {
  const { RX } = await import('../i18n-en/b55-inv-unlink.js');
  const tr = (t) => { for (const [re, to] of RX) if (re.test(t)) return t.replace(re, to); return t; };
  const twin = 'حُذفت الفاتورة TW-1 ونُقلت سداداتها الموزّعة إلى TW-2 وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: PO-0077 (GRN-77) (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة) ✓';
  const e1 = tr(twin);
  assert.equal(e1, 'Invoice TW-1 deleted, its allocated payments moved to TW-2, and unlinked from the receipt, which returned to "Received, not invoiced": PO-0077 (GRN-77) (the receipt link does not move to the matching invoice) ✓');
  assert.doesNotMatch(e1, /[؀-ۿ]/, 'لا عربية');
  const e2 = tr('حُذفت الفاتورة IMP-77 وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: PO-0077 (GRN-77) ✓');
  assert.equal(e2, 'Invoice IMP-77 deleted and unlinked from the receipt, which returned to "Received, not invoiced": PO-0077 (GRN-77) ✓');
});

test('v56.91 قرار المالك: رسالة المنع حسب نوع المستند، وإرشاد التسوية مع الفاتورة المطابقة', () => {
  assert.equal(E.invStockLinkMsg({ id: 'i1' }), 'الفاتورة مرتبطة بحركات مخزون — لا تُحذف. صحّحها بإشعار دائن');
  assert.equal(E.invStockLinkMsg({ id: 'c1', creditNote: true }), 'الإشعار الدائن مرتبط بحركات مخزون — لا يُحذف. صحّحه بإشعار مدين');
  const en = rd('i18n-en/b55-inv-unlink.js'); assert.ok(en.includes('"' + E.INV_STOCK_LINK_CN_MSG + '"'), 'ترجمة رسالة الإشعار');
  const f = rd('mods/inv/Suppliers.jsx');
  assert.ok(f.includes("(ulk && twin ? '\\nللتسوية بعد الحذف: قيد يدوي مدين 2105 (بضاعة مستلمة لم تُفوتر) / دائن حساب الفاتورة المطابقة — توجيه فقط، لا قيد آلي' : '')"), 'إرشاد التسوية في التأكيد مع التوأم والربط فقط');
});
