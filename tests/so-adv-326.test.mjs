/**
 * v56.326 — الدفعات المقدمة من العملاء على أوامر البيع (org.soAdv.on — مُطفأ افتراضيًا). بيانات اصطناعية فقط.
 * التصميم: docs/design/SALES_ADVANCES_SPEC.md — قرارات المالك 2026-12-16:
 *   فاتورة الدفعة عند الاستلام فعلًا (مدين النقد / دائن 2108 / دائن 2301)، الخصم بنسبة المقدم والأخيرة بالمتبقي، ضريبة كل خصم = round(الصافي × النسبة)،
 *   الإلغاء برد نقدي (إشعار دائن على 386 — مدين 2108 لا 4102) أو بنقل إلى أمر جديد للعميل نفسه، الرد الجزئي بحد المتبقي.
 * قبل الإصلاح (v56.323): الفاتورة المغطاة بالمقدم 100% (total = 0) لا تُقيَّد إطلاقًا (الشرط x.total > 0) فلا يُعترف بإيرادها،
 *   والإشعار الدائن على فاتورة الدفعة كان يُقيَّد على 4102، وQR والطباعة بالمستحق لا بالإجمالي الشامل — وكلها مغطاة هنا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { goldenDigest, goldenOrg } from './fixtures/so-adv-golden.mjs';

let E;
before(async () => { E = await buildEngine(); });

const C = { key: 'cust:c1', name: 'شركة العميل', vat: '399999999800003' };
const org = (x = {}) => ({ company: { name: 'منشأة اختبار', taxNumber: '399999999900003' }, items: [{ id: 'sofa', name: 'كنبة', unit: 'حبة', type: 'stock' }], branches: [{ id: 'b1', name: 'الفرع 1' }],
  partners: [{ id: 'c1', name: C.name, tax: C.vat }, { id: 'c2', name: 'عميل آخر' }],
  taxCfg: { enabled: true, rate: 15 }, siItems: { on: true }, soFlow: { on: true }, docPlus: { on: true }, soAdv: { on: true }, purchaseCfg: { perpetualFrom: '2026-01' }, ...x });
const me = { name: 'المحاسب', id: 'u1' };
const TD = '2026-12-31';
const r2 = (n) => Math.round(n * 100) / 100;

/** عرض معتمد ← أمر بيع (qty × price، النسبة rate) */
function withOrder(O, d0 = {}, o = {}) {
  const soId = o.soId || 'so1', qId = 'q' + soId, qty = o.qty ?? 10, price = o.price ?? 1000, rate = o.rate ?? 15, ck = o.customerKey ?? C.key;
  const net = r2(qty * price), vat = r2(net * rate / 100);
  const q = E.sqApprove({ id: qId, no: 'QT-' + soId, date: '2026-01-02', status: 'sent', customerKey: ck, buyer: { name: ck === C.key ? C.name : 'عميل', ...(ck === C.key ? { vat: C.vat } : {}) },
    lines: [{ desc: 'كنبة', qty, price, vatRate: rate, net, vat, itemId: 'sofa' }], net, vat, total: r2(net + vat) }, { date: '2026-01-03', method: 'email' }, me, '2026-01-03T09:00:00.000Z');
  const d = { stockMoves: [{ id: 'o1', itemId: 'sofa', kind: 'in', qty: 40, unitCost: 600, date: '2026-01-01', at: '2026-01-01T08:00:00.000Z' }], salesInvoices: [], ...d0 };
  const r = E.soCreate(O, { ...d, salesQuotes: [...(d.salesQuotes || []), q] }, qId, { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: soId, at: '2026-01-05T09:00:00.000Z', td: TD }, me);
  assert.ok(!r.err, r.err); return r.next;
}
const advance = (O, d, amount, o = {}) => { const r = E.soAdvMake(O, d, o.soId || 'so1', { amount, date: o.date || '2026-01-10', time: '09:00', fund: '1201', id: o.id || 'adv1', at: (o.date || '2026-01-10') + 'T09:00:00.000Z', td: TD }, me);
  assert.ok(!r.err, r.err); return r; };
const deliver = (O, d, qty, date, id, soId = 'so1') => { const r = E.dnPlan(O, d, soId, { date, qtys: { 0: qty }, id, at: date + 'T08:00:00.000Z', td: TD }, me); assert.ok(!r.err, r.err); return r.next; };
/** فاتورة من الأمر بخصم مقترح (أو ded صافيًا) — تُفحص وتُختم في السلسلة */
function invoice(O, d, qty, date, id, o = {}) {
  const soId = o.soId || 'so1', so = d.salesOrders.find(x => x.id === soId), price = so.lines[0].price, rate = so.lines[0].vatRate;
  const net = r2(qty * price), vat = r2(net * rate / 100);
  const lines = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty, price, vatRate: rate, net, vat, itemId: 'sofa' }], date);
  const terms = o.terms || 'credit';
  const base = { id, kind: 'invoice', type: 'standard', soId, soNo: so.no, entityId: 'primary', branchId: 'b1', date, time: '10:00', customerKey: C.key, buyer: { name: C.name, vat: C.vat }, lines, net, vat, total: r2(net + vat), terms,
    ...(terms === 'credit' ? { dueDate: date } : { fund: '1201' }), inClosing: false, receipts: [], by: 'م', at: date + 'T10:00:00.000Z', ...(o.why ? { advShortWhy: o.why } : {}) };
  const bal = E.soAdvBal(d, soId);
  const ded = o.ded != null ? o.ded : E.soAdvSuggest(so, bal, net, E.soIsLastInv(O, d, so, { 0: qty }));
  const inv = E.soAdvApply(base, E.soAdvAlloc(bal, ded));
  assert.equal(E.soInvoiceCheck(O, d, inv), '');
  const rec = E.siStamp(d.salesInvoices, inv, O);
  return { d: { ...d, salesInvoices: [...d.salesInvoices, rec] }, inv: rec };
}
const ent = (A, id) => A.entries.find(e => e.id === 'si:' + id);
const lines = (e) => e.lines.map(l => [l.code, l.debit, l.credit]);
const bal = (A, code) => r2(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((a, l) => a + l.credit - l.debit, 0), 0));
const balanced = (A) => A.entries.every(e => Math.abs(r2(e.lines.reduce((t, l) => t + l.debit - l.credit, 0))) < 0.005);

/** السيناريو المرجعي (القسم 7): أمر 10 × 1,000 + 15%؛ مقدم 3,450 يناير؛ تسليم 4 وفاتورة فبراير؛ تسليم 6 وفاتورة أخيرة مارس */
function scenario(O = org()) {
  let d = withOrder(O);
  const a = advance(O, d, 3450); d = a.next;
  d = deliver(O, d, 4, '2026-02-05', 'dn1');
  const i1 = invoice(O, d, 4, '2026-02-06', 'si-f1'); d = i1.d;
  d = deliver(O, d, 6, '2026-03-05', 'dn2');
  const i2 = invoice(O, d, 6, '2026-03-06', 'si-f2'); d = i2.d;
  return { d, adv: a.inv, f1: i1.inv, f2: i2.inv };
}

test('المفتاح مُطفأ افتراضيًا، ويتطلب أوامر البيع وتفعيل الضريبة', () => {
  assert.equal(E.soAdvOn({}), false);
  assert.equal(E.soAdvOn(org({ soAdv: undefined })), false);
  assert.equal(E.soAdvOn(org({ soAdv: { on: false } })), false);
  assert.equal(E.soAdvOn(org({ soFlow: { on: false } })), false, 'بلا أوامر البيع');
  assert.equal(E.soAdvOn(org({ taxCfg: { enabled: false } })), false, 'بلا الضريبة');
  assert.equal(E.soAdvOn(org()), true);
  assert.equal(E.SO_ADV_ACC, '2108');
});

test('المفتاح مطفأ ⇒ القيود والحسابات وسجل الضريبة وكشف العميل والطباعة وQR وفحوص الإقفال والبصمات مطابقة لـ v56.323 حرفيًا', () => {
  // البصمات المثبّتة حُسبت بمحرك v56.323 (قبل الإصدار) على السيناريو نفسه — tests/fixtures/so-adv-golden.mjs
  const G = { acc: '8ec6a0afd2eb3651', reg: 'e83bb37a3a8fdc0c', partners: '4f53cda18c2baa0c', html: '53fefec2bb311e06', close: '0f230f97f81631e8', chain: true, hashes: '7eec4ad3438c,11c465073e54,7bd4d90a340b' };
  assert.deepEqual(goldenDigest(E), G);
  assert.deepEqual(goldenDigest(E, { ...goldenOrg(), soAdv: { on: false } }), G);
  const A = E.buildAccounting(goldenOrg(), {});
  assert.ok(!A.accounts.some(a => a.code === '2108'), 'لا حساب 2108 مطفأً وبلا مستندات');
  assert.ok(E.buildAccounting(org(), {}).accounts.some(a => a.code === '2108' && a.kind === 'liab'), 'مفعّل ⇒ 2108 التزام');
});

test('الإدخال شاملًا: الصافي أولًا ثم الضريبة من الصافي (والإجمالي قد يختلف بهللة ويُعرض قبل الحفظ)', () => {
  assert.deepEqual(E.soAdvCalc(3450, 15), { net: 3000, vat: 450, total: 3450 });
  assert.deepEqual(E.soAdvCalc(1000, 15), { net: 869.57, vat: 130.44, total: 1000.01 });
  assert.deepEqual(E.soAdvCalc(2300, 15), { net: 2000, vat: 300, total: 2300 });
});

test('السيناريو المرجعي (القسم 7): القيود بأرقامها، و2108 = صفر، و2301 = 1,500، و4102 = 10,000، و1380 = 8,050، والتكلفة 6,000', () => {
  const O = org(), { d, adv, f1, f2 } = scenario(O);
  // الترقيم: 386 في سلسلة الفواتير نفسها
  assert.equal(adv.no, 'فاتورة-2026-00001'); assert.equal(f1.no, 'فاتورة-2026-00002'); assert.equal(f2.no, 'فاتورة-2026-00003');
  assert.equal(adv.adv, true); assert.equal(adv.advSo, 'so1'); assert.equal(adv.customerKey, C.key); assert.equal(adv.terms, 'cash'); assert.equal(adv.type, 'standard');
  assert.equal(adv.soId, undefined, 'الربط بـ advSo لا soId');
  assert.deepEqual(E.siVerify(d.salesInvoices), { ok: true, n: 3 });
  // الخصم المقترح: 30% من 4,000 = 1,200 + 180؛ والأخيرة المتبقي 1,800 + 270
  assert.deepEqual(f1.advUse, [{ advId: adv.id, advNo: adv.no, advDate: '2026-01-10', advTime: '09:00', rate: 15, net: 1200, vat: 180 }]);
  assert.deepEqual([f1.gross, f1.prepaid, f1.total], [4600, 1380, 3220]);
  assert.deepEqual([f2.advUse[0].net, f2.advUse[0].vat, f2.gross, f2.prepaid, f2.total], [1800, 270, 6900, 2070, 4830]);
  const A = E.buildAccounting(O, d);
  assert.deepEqual(lines(ent(A, adv.id)), [['1201', 3450, 0], ['2108', 0, 3000], ['2301', 0, 450]]);
  assert.deepEqual(ent(A, adv.id).vat, { out: 450, inn: 0, netSales: 3000, netPurch: 0 });
  assert.deepEqual(lines(ent(A, f1.id)), [['1380', 3220, 0], ['2108', 1200, 0], ['4102', 0, 4000], ['2301', 0, 420]]);
  assert.deepEqual(ent(A, f1.id).vat, { out: 420, inn: 0, netSales: 2800, netPurch: 0 });
  assert.equal(ent(A, f1.id).advDed, true);
  assert.deepEqual([ent(A, f1.id).reg.net, ent(A, f1.id).reg.vat, ent(A, f1.id).reg.gross], [2800, 420, 3220]);
  assert.deepEqual(lines(ent(A, f2.id)), [['1380', 4830, 0], ['2108', 1800, 0], ['4102', 0, 6000], ['2301', 0, 630]]);
  assert.deepEqual(ent(A, f2.id).vat, { out: 630, inn: 0, netSales: 4200, netPurch: 0 });
  assert.equal(bal(A, '2108'), 0); assert.equal(bal(A, '2301'), 1500); assert.equal(bal(A, '4102'), 10000); assert.equal(bal(A, '1380'), -8050); assert.equal(bal(A, '5505'), -6000);
  assert.ok(balanced(A), 'كل قيد متوازن');
  // سجل الضريبة: الإقرار بالفرق فقط
  const R = E.vatRegister(O, d);
  assert.deepEqual(R.sales.map(r => [r.no, r.net, r.vat]), [[adv.no, 3000, 450], [f1.no, 2800, 420], [f2.no, 4200, 630]]);
  // الرصيد بعد الخصم صفر
  const B = E.soAdvBal(d, 'so1');
  assert.deepEqual([B.received.net, B.used.net, B.remaining.net, B.remaining.vat], [3000, 3000, 0, 0]);
  // تقدم الأمر لا يعدّ 386 فاتورة بضاعة
  assert.equal(E.soProgress(O, d, d.salesOrders[0]).invs.length, 2);
  assert.equal(E.soProgress(O, d, d.salesOrders[0]).status, 'done');
});

test('فاتورة الدفعة لا تمس 1380 ولا كشف العميل الجاري: arAdvAt قبلها وبعدها الرقم نفسه، والمقدم في صندوق منفصل', () => {
  const O = org(); const d0 = withOrder(O); const { next: d1, inv } = advance(O, d0, 3450);
  assert.deepEqual(E.arAdvAt(O, d1, TD), E.arAdvAt(O, d0, TD));
  const p0 = E.buildPartners(O, d0).find(p => p.key === C.key), p1 = E.buildPartners(O, d1).find(p => p.key === C.key);
  assert.deepEqual(p1.txns, p0.txns, 'كشف العميل الجاري لا يتغير');
  const S = E.soAdvCust(d1, C.key);
  assert.deepEqual([S.received.gross, S.used.gross, S.remaining.net, S.remaining.vat, S.remaining.gross], [3450, 0, 3000, 450, 3450]);
  assert.deepEqual(S.rows.map(r => r.soNo), ['SO-2026-0001']);
  assert.equal(E.soAdvCust(d0, C.key), null);
  assert.equal(inv.total, 3450);
});

test('رفض فاتورة الدفعة: أمر غير مفتوح، بلا عميل، مجموع أكبر من الأمر، تاريخ مقفل أو مستقبلي أو قبل الأمر، ضريبة غير مفعّلة، دفعة آجلة، نسب مختلفة، ضغط مكرر', () => {
  const O = org(); const d = withOrder(O);
  const chk = (o, dd = d, OO = O) => E.soAdvCheck(OO, dd, { soId: 'so1', amount: 1150, date: '2026-01-10', ...o }, TD);
  assert.equal(chk({}), '');
  assert.match(chk({}, d, org({ taxCfg: { enabled: false } })), /غير مفعّلة/);
  assert.match(chk({}, d, org({ soAdv: { on: false } })), /غير مفعّلة/);
  assert.match(chk({ soId: 'x' }), /غير موجود/);
  const cancelled = E.soEnd(O, d, 'so1', 'cancel', 'طلب العميل', me, '2026-01-06T09:00:00.000Z').next;
  assert.match(chk({}, cancelled), /غير مفتوح/);
  assert.match(chk({}, withOrder(O, {}, { customerKey: '' })), /بلا عميل/);
  assert.match(chk({ amount: 11500.01 }), /أكبر من إجمالي الأمر/);
  assert.equal(chk({ amount: 11500 }), '');
  const { next: d2 } = advance(O, d, 11000);
  assert.match(chk({ amount: 600 }, d2), /أكبر من إجمالي الأمر/);
  assert.match(chk({}, d, org({ periodLocks: { lockedThrough: '2026-01' } })), /مقفل/);
  assert.match(chk({ date: '2027-01-01' }), /مستقبلي/);
  assert.match(chk({ date: '2026-01-04' }), /قبل تاريخ الأمر/);
  assert.match(chk({ terms: 'credit' }), /آجلة/);
  assert.match(chk({ amount: 0 }), /أدخل مبلغ/);
  const mixed = { ...d, salesOrders: d.salesOrders.map(s => ({ ...s, lines: [...s.lines, { i: 1, desc: 'تصدير', qty: 1, price: 10, vatRate: 0, net: 10, vat: 0 }] })) };
  assert.match(chk({}, mixed), /نسب ضريبة مختلفة/);
  const { next: d3 } = advance(O, d, 1150);
  assert.match(E.soAdvMake(O, d3, 'so1', { amount: 1150, date: '2026-01-10', id: 'adv1', td: TD }, me).err, /محفوظة من قبل/, 'إعادة المحاولة لا تكرر');
});

test('حارس الخصم: لا يتجاوز المتبقي ولا صافي الفاتورة، وضريبة الخصم = round(الصافي × النسبة) (BR-KSA-79)، والمبالغ متسقة', () => {
  const O = org(); let d = withOrder(O); const { next, inv: a } = advance(O, d, 3450); d = deliver(O, next, 4, '2026-02-05', 'dn1');
  const so = d.salesOrders[0], L = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty: 4, price: 1000, vatRate: 15, net: 4000, vat: 600, itemId: 'sofa' }], '2026-02-06');
  const base = { id: 'x', kind: 'invoice', type: 'standard', soId: 'so1', branchId: 'b1', date: '2026-02-06', customerKey: C.key, lines: L, net: 4000, vat: 600, total: 4600, terms: 'credit' };
  const u = (net, vat) => [{ advId: a.id, advNo: a.no, rate: 15, net, vat }];
  assert.equal(E.soInvoiceCheck(O, d, E.soAdvApply(base, u(1200, 180))), '');
  assert.match(E.soInvoiceCheck(O, d, E.soAdvApply(base, u(3000.01, 450))), /BR-KSA-79|أكبر من المتبقي/);
  assert.match(E.soInvoiceCheck(O, d, E.soAdvApply(base, u(1200, 181))), /BR-KSA-79/);
  assert.match(E.soInvoiceCheck(O, d, { ...E.soAdvApply(base, u(1200, 180)), total: 4600 }), /لا تطابق الخصم/);
  assert.match(E.soInvoiceCheck(O, d, E.soAdvApply({ ...base, lines: L.map(l => ({ ...l, qty: 1, net: 1000, vat: 150 })), net: 1000, vat: 150, total: 1150 }, u(1200, 180))), /أكبر من صافي بنود الفاتورة/);
  assert.match(E.soInvoiceCheck(O, d, { ...base, soId: undefined, advUse: u(100, 15), gross: 4600, prepaid: 115, total: 4485 }), /أمر البيع فقط/);
  assert.match(E.soInvoiceCheck(O, d, E.soAdvApply(base, [{ advId: 'nope', advNo: 'X', rate: 15, net: 100, vat: 15 }])), /ليست على هذا الأمر/);
  assert.equal(E.soAdvApply(base, []), base, 'بلا خصم ⇒ الفاتورة كما هي');
  assert.equal(E.soAdvSuggest(so, E.soAdvBal(d, 'so1'), 4000, false), 1200);
  assert.equal(E.soAdvSuggest(so, E.soAdvBal(d, 'so1'), 4000, true), 3000, 'الأخيرة: المتبقي بحد صافي الفاتورة');
});

test('7-أ (إصلاح حرج): فاتورة مغطاة بالمقدم 100% — مستحقها صفر وتُقيَّد مدين 2108 / دائن 4102 بلا 1380 ولا ضريبة جديدة', () => {
  const O = org(); let d = withOrder(O, {}, { qty: 2 }); const { next, inv: a } = advance(O, d, 2300); d = deliver(O, next, 2, '2026-02-05', 'dn1');
  const { d: d2, inv } = invoice(O, d, 2, '2026-02-06', 'si-100');
  assert.deepEqual([inv.gross, inv.prepaid, inv.total], [2300, 2300, 0]);
  const A = E.buildAccounting(O, d2), e = ent(A, inv.id);
  assert.ok(e, 'القيد موجود رغم total = 0 (قبل الإصلاح: لا قيد ولا إيراد)');
  assert.deepEqual(lines(e), [['2108', 2000, 0], ['4102', 0, 2000]]);
  assert.deepEqual(e.vat, { out: 0, inn: 0, netSales: 0, netPurch: 0 }, 'صف بصفر للتتبع — لا «مبيعات بلا ضريبة»');
  assert.equal(e.advDed, true);
  assert.equal(bal(A, '4102'), 2000); assert.equal(bal(A, '2108'), 0); assert.equal(bal(A, '2301'), 300);
  assert.equal(E.siRem(d2, inv), 0); assert.ok(balanced(A));
  assert.equal(a.total, 2300);
});

test('QR والطباعة: الوسم 4 = الإجمالي شامل الضريبة للتوريد كاملًا (4,600) والوسم 5 = ضريبته (600)، والطباعة بالأسطر الثلاثة', () => {
  const O = org(), { f1, adv } = scenario(O);
  assert.equal(E.siGross(f1), 4600); assert.equal(E.siGross(adv), 3450); assert.equal(E.siGross({ total: 115, net: 100, vat: 15 }), 115);
  const html = E.salesInvoiceHtml(O, f1);
  const ts = f1.date + 'T' + f1.time + ':00Z';
  const qr = (tot, vat) => E.qrSvg(E.zatcaTLV('منشأة اختبار', '399999999900003', ts, tot, vat), { ecl: 1, px: 140 });
  assert.ok(html.includes(qr(4600, 600)), 'QR بالإجمالي الشامل');
  assert.ok(!html.includes(qr(3220, 600)), 'لا QR بالمستحق');
  const txt = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(txt, /الإجمالي شامل الضريبة 4,600\.00/);
  assert.ok(txt.includes('يُخصم: دفعة مقدمة رقم ' + adv.no), 'رقم فاتورة 386');
  assert.match(txt, /1,380\.00/); assert.match(txt, /المبلغ المستحق 3,220\.00/);
  const pro = E.salesInvoiceHtml({ ...O, branding: { invoiceTpl: 'pro' } }, f1);
  assert.ok(pro.includes('4,600.00'));
  assert.ok(E.salesInvoiceHtml(O, adv).includes('فاتورة دفعة مقدمة عن أمر البيع'));
  // D2/D5 (مراجعة التصميم): المبلغ المخصوم بين قوسين في القالبين، والقالب ثنائي اللغة يحمل رقم 386 وتاريخها والصافي/الضريبة وسطر أمر البيع على فاتورة الدفعة
  assert.match(txt, /\(1,380\.00\)/, 'الكلاسيكي: الخصم بين قوسين');
  assert.ok(pro.includes('data-pro-bar'), 'القالب ثنائي اللغة فعلًا');
  const ptxt = pro.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(ptxt.includes('يُخصم: دفعة مقدمة رقم ' + adv.no + ' '), 'رقم 386');
  assert.ok(ptxt.includes('بتاريخ ' + adv.date) && /صافي 1,200\.00 \+ ضريبة 180\.00/.test(ptxt), 'التاريخ والصافي والضريبة كالكلاسيكي');
  assert.match(ptxt, /\(1,380\.00\)/); assert.match(pro, /<i class="pro-en" style="white-space:nowrap">Less: prepayment<\/i>/);
  const proAdv = E.salesInvoiceHtml({ ...O, branding: { invoiceTpl: 'pro' } }, adv).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(proAdv.includes('فاتورة دفعة مقدمة عن أمر البيع: ' + adv.soNo), 'ثنائي اللغة: سطر أمر البيع على فاتورة الدفعة');
});

test('7-ب الإلغاء برد نقدي كلي: الإلغاء بلا اختيار مرفوض، والإشعار الدائن مدين 2108 / مدين 2301 / دائن البنك (لا 4102)', () => {
  const O = org(); const { next: d, inv: a } = advance(O, withOrder(O), 3450);
  assert.match(E.soEnd(O, d, 'so1', 'cancel', 'طلب العميل', me, '2026-02-01T09:00:00.000Z').err, /دفعة مقدمة متبقية.*رد نقدي.*نقل/);
  const r = E.soEnd(O, d, 'so1', 'cancel', 'طلب العميل', me, '2026-02-01T09:00:00.000Z', { mode: 'refund', date: '2026-02-01', time: '09:00', fund: '1201', td: TD, id: 'rf' });
  assert.ok(!r.err, r.err); assert.equal(r.so.status, 'cancelled'); assert.equal(r.so.end.adv, 'refund');
  const cn = r.cns[0]; assert.equal(cn.kind, 'credit'); assert.equal(cn.refId, a.id); assert.equal(cn.no, 'إشعار-2026-00001'); assert.deepEqual([cn.net, cn.vat, cn.total], [3000, 450, 3450]);
  const A = E.buildAccounting(O, r.next);
  assert.deepEqual(lines(ent(A, cn.id)), [['2108', 3000, 0], ['2301', 450, 0], ['1201', 0, 3450]]);
  assert.deepEqual(ent(A, cn.id).vat, { out: -450, inn: 0, netSales: -3000, netPurch: 0 });
  assert.equal(bal(A, '2108'), 0); assert.equal(bal(A, '2301'), 0); assert.equal(bal(A, '4102'), 0);
  assert.equal(E.soAdvBal(r.next, 'so1').remaining.net, 0);
  assert.deepEqual(E.siVerify(r.next.salesInvoices), { ok: true, n: 2 });
});

test('قرار المالك 6: رد جزئي والأمر مفتوح بحد المتبقي غير المخصوم', () => {
  const O = org(); let d = withOrder(O); const { next, inv: a } = advance(O, d, 3450); d = deliver(O, next, 4, '2026-02-05', 'dn1');
  d = invoice(O, d, 4, '2026-02-06', 'si-f1').d;   // خُصم 1,200
  const o = { soId: 'so1', advId: a.id, date: '2026-02-10', time: '10:00', fund: '1201', reason: 'خفض الطلب', td: TD };
  assert.match(E.soAdvRefundCheck(O, d, { ...o, net: 1800.01 }), /أكبر من المتبقي غير المخصوم \(1800/);
  assert.match(E.soAdvRefund(O, d, { ...o, net: 1000, reason: '' }, me).err, /سبب/);
  const r = E.soAdvRefund(O, d, { ...o, net: 1000, id: 'cn1' }, me); assert.ok(!r.err, r.err);
  const A = E.buildAccounting(O, r.next);
  assert.deepEqual(lines(ent(A, 'cn1')), [['2108', 1000, 0], ['2301', 150, 0], ['1201', 0, 1150]]);
  assert.equal(r.next.salesOrders[0].status, 'open');
  const B = E.soAdvBal(r.next, 'so1'); assert.deepEqual([B.credited.net, B.used.net, B.remaining.net, B.remaining.vat], [1000, 1200, 800, 120]);
  assert.match(E.soAdvRefundCheck(O, r.next, { ...o, net: 800.01 }), /أكبر من المتبقي/);
  assert.match(E.soAdvRefundCheck(O, r.next, { ...o, net: 100, date: '2026-01-09' }), /قبل تاريخ الدفعة/);
});

test('7-ج النقل إلى أمر جديد للعميل نفسه وبالنسبة نفسها: بلا قيد ولا تعديل لفاتورة 386، والنهائية تشير إلى 386 الأصلية', () => {
  const O = org(); let d = withOrder(O); const { next, inv: a } = advance(O, d, 3450); d = withOrder(O, next, { soId: 'so2', qty: 5 });
  const A0 = E.buildAccounting(O, d);
  const xo = { mode: 'xfer', toSo: 'so2', date: '2026-02-01', reason: 'استبدال الطلب', td: TD };
  // رفض: عميل آخر، نسبة أخرى، الأمر نفسه، الهدف غير مفتوح
  const dOther = withOrder(O, d, { soId: 'so3', customerKey: 'cust:c2' });
  assert.match(E.soAdvXferCheck(O, dOther, { soId: 'so1', toSo: 'so3', date: '2026-02-01', reason: 'x', td: TD }), /العميل نفسه/);
  const dRate = withOrder(O, d, { soId: 'so4', rate: 0 });
  assert.match(E.soAdvXferCheck(O, dRate, { soId: 'so1', toSo: 'so4', date: '2026-02-01', reason: 'x', td: TD }), /نسبة الضريبة/);
  assert.match(E.soAdvXferCheck(O, d, { soId: 'so1', toSo: 'so1', date: '2026-02-01', reason: 'x', td: TD }), /نفسه/);
  const dSmall = withOrder(O, d, { soId: 'so5', qty: 1 });
  assert.match(E.soAdvXferCheck(O, dSmall, { soId: 'so1', toSo: 'so5', date: '2026-02-01', reason: 'x', td: TD }), /أكبر من إجمالي الأمر الهدف/);
  const r = E.soEnd(O, d, 'so1', 'cancel', 'استبدال', me, '2026-02-01T09:00:00.000Z', xo); assert.ok(!r.err, r.err);
  assert.deepEqual(r.recs.map(x => [x.advId, x.toSo, x.net, x.vat]), [[a.id, 'so2', 3000, 450]]);
  assert.equal(r.so.status, 'cancelled'); assert.equal(r.so.end.adv, 'xfer');
  const A1 = E.buildAccounting(O, r.next);
  assert.deepEqual(A1.entries.map(e => e.id), A0.entries.map(e => e.id), 'لا قيد للنقل');
  assert.equal(r.next.salesInvoices.find(x => x.id === a.id), d.salesInvoices.find(x => x.id === a.id), 'فاتورة 386 لم تُعدَّل');
  assert.deepEqual([E.soAdvBal(r.next, 'so1').remaining.net, E.soAdvBal(r.next, 'so2').remaining.net, E.soAdvBal(r.next, 'so2').remaining.vat], [0, 3000, 450]);
  let d2 = deliver(O, r.next, 5, '2026-02-10', 'dn9', 'so2');
  const { d: d3, inv } = invoice(O, d2, 5, '2026-02-11', 'si-x', { soId: 'so2' });
  assert.equal(inv.advUse[0].advNo, a.no, 'تشير إلى 386 الأصلية'); assert.deepEqual([inv.advUse[0].net, inv.total], [3000, 2300]);
  const A = E.buildAccounting(O, d3); assert.equal(bal(A, '2108'), 0); assert.equal(bal(A, '4102'), 5000); assert.equal(bal(A, '2301'), 750);
});

test('7-د إرجاع بضاعة بعد فاتورة خُصم منها مقدم: إشعار بقيمة التوريد الكاملة لا يمس 2108، وحد الإشعار على الإجمالي الشامل', () => {
  const O = org(), { d, f1 } = scenario(O);
  const cnB = { id: 'cn-g', kind: 'credit', refId: f1.id, type: 'standard', entityId: 'primary', branchId: 'b1', date: '2026-03-20', time: '10:00', customerKey: C.key, buyer: f1.buyer,
    lines: [{ src: 0, desc: 'كنبة', qty: 1, price: 1000, vatRate: 15, net: 1000, vat: 150, itemId: 'sofa' }], net: 1000, vat: 150, total: 1150, terms: 'credit', inClosing: false, reason: 'إرجاع', receipts: [], by: 'م', at: '2026-03-20T10:00:00.000Z', restock: true };
  const cn = E.siStamp(d.salesInvoices, cnB, O); const d2 = { ...d, salesInvoices: [...d.salesInvoices, cn] };
  const A = E.buildAccounting(O, d2);
  assert.deepEqual(lines(ent(A, cn.id)), [['4102', 1000, 0], ['2301', 150, 0], ['1380', 0, 1150]]);
  assert.equal(bal(A, '2108'), 0, '2108 لا يتحرك');
  assert.equal(E.siGross(f1), 4600, 'حد الإشعار = الإجمالي الشامل لا المستحق 3,220');
  assert.equal(E.siRem(d2, f1), 2070);
});

test('قاعدة التقريب (7-هـ): مبالغ غير مستديرة — الأخيرة تخصم الصافي المتبقي بالضبط فيصفر 2108، وضريبة كل خصم round(الصافي × النسبة) بلا تعديل والفرق ظاهر', () => {
  const O = org(); let d = withOrder(O, {}, { qty: 3, price: 1111.11 });
  const { next, inv: a } = advance(O, d, 1000); d = next;
  assert.deepEqual([a.net, a.vat, a.total], [869.57, 130.44, 1000.01]);
  const used = [];
  for (const [k, day] of [[1, '2026-02-05'], [2, '2026-03-05'], [3, '2026-04-05']]) {
    d = deliver(O, d, 1, day, 'dn' + k); const r = invoice(O, d, 1, day, 'si' + k); d = r.d; used.push(r.inv.advUse[0]); }
  used.forEach(u => assert.equal(u.vat, Math.round(u.net * 15) / 100));
  assert.equal(r2(used.reduce((t, u) => t + u.net, 0)), 869.57, 'مجموع الخصومات = صافي الدفعة');
  const A = E.buildAccounting(O, d); assert.equal(bal(A, '2108'), 0); assert.ok(balanced(A));
  const dv = r2(a.vat - used.reduce((t, u) => t + u.vat, 0));
  const B = E.soAdvBal(d, 'so1'); assert.equal(B.remaining.net, 0); assert.equal(B.remaining.vat, dv, 'فرق الهللة (إن وُجد) ظاهر في رصيد الأمر');
  assert.equal(bal(A, '2301'), r2(3 * 166.67 - (used.reduce((t, u) => t + u.vat, 0)) + a.vat), '2301 = ضرائب الفواتير − الخصومات + الدفعة (بلا تعديل)');
});

test('الحساب الرقابي 2108 ممنوع على القيد اليدوي، وفاتورة الدفعة والمخصوم منها لا تُحوَّلان، والبصمة تكشف تعديل الخصم', () => {
  assert.ok(E.coaCtlCodes({}).has('2108'));
  const O = org({ siConv: { on: true } }), { d, adv, f1 } = scenario(O);
  assert.match(E.siConvCheck(O, d, { ...adv, type: 'simplified' }, { key: C.key, tax: C.vat }, '2026-04-01'), /دفعة مقدمة/);
  assert.match(E.siConvCheck(O, d, { ...f1, type: 'simplified' }, { key: C.key, tax: C.vat }, '2026-04-01'), /دفعة مقدمة|مخصوم/);
  const T = d.salesInvoices.map(x => x.id === f1.id ? { ...x, advUse: [{ ...x.advUse[0], net: 1000 }] } : x);
  assert.equal(E.siVerify(T).ok, false, 'تعديل الخصم يكسر البصمة');
  const T2 = d.salesInvoices.map(x => x.id === adv.id ? { ...x, adv: false } : x);
  assert.equal(E.siVerify(T2).ok, false, 'نزع علامة الدفعة يكسر البصمة');
});

test('ضريبة الدين المعدوم على فاتورة مخصوم منها مقدم: ضريبة المستحق وحده (420 لا 600)', () => {
  const O = org(), { d, f1 } = scenario(O);
  assert.equal(E.bdvDocOf(d, O, f1.id).vat, 420);
  assert.equal(E.bdvDocOf(d, O, f1.id).total, 3220);
});

test('قرار المالك 5: سند قبض «على الحساب» لعميل له أمر مفتوح بلا مقدم ⇒ تنبيه (لا منع)، ويختفي بعد الدفعة أو مع المفتاح مطفأ', () => {
  const O = org(); const d = withOrder(O);
  assert.deepEqual(E.soAdvRvWarn(O, d, C.key), ['SO-2026-0001']);
  assert.deepEqual(E.soAdvRvWarn(O, advance(O, d, 1150).next, C.key), []);
  assert.deepEqual(E.soAdvRvWarn(org({ soAdv: { on: false } }), d, C.key), []);
  assert.deepEqual(E.soAdvRvWarn(O, d, 'cust:c2'), []);
});

test('فحوص الإقفال (تنبيه لا يمنع): 2108 في الأستاذ = المتبقي في السجل الفرعي، ومقدم متبقٍ على أمر ملغى، وعميل له مقدم ورصيد دائن في 1380', () => {
  const O = org(); const { next: d } = advance(O, withOrder(O), 3450);
  let A = E.buildAccounting(O, d);
  let K = E.closeAutoChecks(A, d, '2026-01', O);
  const gl = K.find(k => k.k === 'soadvgl'); assert.ok(gl && gl.soft); assert.equal(gl.n, 0); assert.match(gl.ar, /\(3000\).*\(3000\)/);
  // أمر ملغى بمقدم متبقٍ (بيانات قديمة/خارج المسار) ⇒ تنبيه
  const dEnd = { ...d, salesOrders: d.salesOrders.map(s => ({ ...s, status: 'cancelled' })) };
  K = E.closeAutoChecks(E.buildAccounting(O, dEnd), dEnd, '2026-01', O);
  assert.ok(K.find(k => k.k === 'soadvend' && k.soft && k.n === 1));
  // سند قبض على الحساب للعميل نفسه ⇒ رصيد دائن في 1380 + مقدم في 2108 ⇒ تنبيه
  const dCv = { ...d, cashVouchers: [{ id: 'cv1', no: 'RV-1', kind: 'rv', date: '2026-01-12', amount: 500, fund: '1201', party: { t: 'cust', key: C.key, name: C.name }, status: 'posted', at: '2026-01-12T09:00:00.000Z' }] };
  K = E.closeAutoChecks(E.buildAccounting(O, dCv), dCv, '2026-01', O);
  assert.ok(K.find(k => k.k === 'soadv1380' && k.soft), JSON.stringify(K.map(k => k.k)));
  // مطفأ وبلا مستندات ⇒ لا بنود جديدة
  assert.ok(!E.closeAutoChecks(E.buildAccounting(goldenOrg(), {}), {}, '2026-01', goldenOrg()).some(k => /^soadv/.test(k.k)));
  assert.ok(!K.some(k => !k.soft && /^soadv/.test(k.k)), 'لا يمنع القفل');
});

test('الفاتورة المخصوم منها مقدم لا تكون ضمن إغلاق وردية (لا قيد لها حينئذ فيضيع الإيراد)', () => {
  assert.match(E.soAdvUseCheck({}, {}, { kind: 'invoice', soId: 'so1', inClosing: true, advUse: [{ advId: 'a', net: 1, vat: 0.15, rate: 15 }] }), /إغلاق وردية/);
});

test('A1 (توصية المجلس بانتظار تأكيد المالك): آخر فاتورة تخصم أقل من المتبقي ⇒ سبب مكتوب إلزامي، والأمر المفوتر بالكامل بمقدم متبقٍ ينبَّه عليه في الإقفال', () => {
  const O = org(); let d = withOrder(O); d = advance(O, d, 3450).next;
  d = deliver(O, d, 4, '2026-02-05', 'dn1'); d = invoice(O, d, 4, '2026-02-06', 'si-f1').d;   // خُصم 1,200 والمتبقي 1,800 صافيًا
  d = deliver(O, d, 6, '2026-03-05', 'dn2');
  const so = d.salesOrders[0], L = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty: 6, price: 1000, vatRate: 15, net: 6000, vat: 900, itemId: 'sofa' }], '2026-03-06');
  const base = { id: 'x', kind: 'invoice', type: 'standard', soId: 'so1', soNo: so.no, entityId: 'primary', branchId: 'b1', date: '2026-03-06', customerKey: C.key, lines: L, net: 6000, vat: 900, total: 6900, terms: 'credit' };
  const B = E.soAdvBal(d, 'so1'); assert.equal(B.remaining.net, 1800);
  assert.equal(E.soIsLastInv(O, d, so, { 0: 6 }), true);
  const low = E.soAdvApply(base, E.soAdvAlloc(B, 1000));
  assert.match(E.soInvoiceCheck(O, d, low), /آخر فاتورة على الأمر ويبقى من المقدم 800 قبل الضريبة غير مخصوم/, 'أقل من المتبقي بلا سبب ⇒ مرفوض');
  assert.match(E.soInvoiceCheck(O, d, base), /ويبقى من المقدم 1800/, 'بلا خصم إطلاقًا على الأخيرة ⇒ مرفوض أيضًا');
  assert.match(E.soInvoiceCheck(O, d, { ...low, advShortWhy: '   ' }), /اكتب سبب/, 'سبب فارغ لا يكفي');
  assert.equal(E.soInvoiceCheck(O, d, { ...low, advShortWhy: 'يُرد الباقي نقدًا للعميل' }), '');
  assert.equal(E.soInvoiceCheck(O, d, E.soAdvApply(base, E.soAdvAlloc(B, 1800))), '', 'الخصم الكامل بلا سبب');
  // غير الأخيرة: لا يُطلب سبب
  const part = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty: 2, price: 1000, vatRate: 15, net: 2000, vat: 300, itemId: 'sofa' }], '2026-03-06');
  assert.equal(E.soInvoiceCheck(O, d, { ...base, lines: part, net: 2000, vat: 300, total: 2300 }), '');
  // الإقفال: أمر مفتوح مفوتر بالكامل وعليه 800 متبقٍ ⇒ soadvend (تنبيه لا يمنع)
  const r = invoice(O, d, 6, '2026-03-06', 'si-f2', { ded: 1000, why: 'يُرد الباقي نقدًا للعميل' }); d = r.d;
  assert.equal(r.inv.advShortWhy, 'يُرد الباقي نقدًا للعميل', 'السبب محفوظ على الفاتورة');
  assert.equal(d.salesOrders[0].status, 'open'); assert.equal(E.soProgress(O, d, d.salesOrders[0]).status, 'done');
  const K = E.closeAutoChecks(E.buildAccounting(O, d), d, '2026-03', O);
  const k = K.find(x => x.k === 'soadvend'); assert.ok(k && k.soft && k.n === 1, JSON.stringify(K.map(x => x.k)));
  assert.equal(k.amt, 920); assert.match(k.ar, /مفوترة بالكامل/);
  // بلا مقدم متبقٍ على أمر مفوتر بالكامل ⇒ لا تنبيه
  const ok = scenario(O).d; assert.ok(!E.closeAutoChecks(E.buildAccounting(O, ok), ok, '2026-03', O).some(x => x.k === 'soadvend'));
});

test('A4: حارس الخصم يفحص قفل الفترة بتاريخ الفاتورة النهائية (دفاع إضافي)', () => {
  const O = org(); let d = withOrder(O); const { next, inv: a } = advance(O, d, 3450); d = deliver(O, next, 4, '2026-02-05', 'dn1');
  const so = d.salesOrders[0], L = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty: 4, price: 1000, vatRate: 15, net: 4000, vat: 600, itemId: 'sofa' }], '2026-02-06');
  const inv = E.soAdvApply({ id: 'x', kind: 'invoice', type: 'standard', soId: 'so1', branchId: 'b1', date: '2026-02-06', customerKey: C.key, lines: L, net: 4000, vat: 600, total: 4600, terms: 'credit' }, [{ advId: a.id, advNo: a.no, rate: 15, net: 1200, vat: 180 }]);
  assert.equal(E.soAdvUseCheck(O, d, inv), '');
  const OL = org({ periodLocks: { lockedThrough: '2026-02' } });
  assert.match(E.soAdvUseCheck(OL, d, inv), /مقفل/);
  assert.match(E.soInvoiceCheck(OL, d, inv), /مقفل/);
});

test('A3: مؤشر «مبيعات الفواتير هذا الشهر» بلا فاتورة الدفعة ولا ردها، والمخصوم منها مقدم بالإجمالي الشامل (متسق مع siRev)', () => {
  const O = org(); const { d, f1 } = scenario(O);
  const S = d.salesInvoices;
  assert.equal(E.siMonthSales(S, '2026-01'), 0, 'الدفعة المقدمة ليست مبيعات (كانت 3,450)');
  assert.equal(f1.total, 3220); assert.equal(E.siMonthSales(S, '2026-02'), 4600, 'التوريد كاملًا لا المستحق (كانت 3,220)');
  const rf = { id: 'cn-adv', kind: 'credit', refId: 'adv1', advSo: 'so1', date: '2026-02-20', total: 115 }, cn = { id: 'cn1', kind: 'credit', refId: f1.id, date: '2026-02-21', total: 1150 };
  assert.equal(E.siMonthSales([...S, rf, cn], '2026-02'), 3450, 'إشعار رد المقدم لا يُطرح، والإشعار العادي يُطرح');
  // بلا مستندات مقدم ⇒ الحساب السابق حرفيًا (الفواتير − الإشعارات الدائنة)
  const plain = [{ kind: 'invoice', date: '2026-05-01', total: 115 }, { kind: 'debit', date: '2026-05-02', total: 23 }, { kind: 'credit', date: '2026-05-03', total: 11.5 }, { kind: 'invoice', date: '2026-06-01', total: 999 }];
  assert.equal(E.siMonthSales(plain, '2026-05'), 126.5);
});
