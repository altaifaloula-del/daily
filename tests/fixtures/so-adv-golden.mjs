/**
 * v56.326 — سيناريو «ما قبل الدفعات المقدمة» (أوامر البيع v56.300 بلا أي دفعة مقدمة) لاختبار التوافق الرجعي حرفيًا.
 * goldenDigest(E, org) يعيد بصمات مختصرة لمخرجات المحرك: الحسابات والقيود (مع vat وreg)، وسجل الضريبة، وكشوف العملاء،
 * وطباعة الفواتير وQR (بعد حذف ختم وقت الطباعة)، وفحوص الإقفال، وسلسلة البصمات. البصمات المثبّتة في الاختبار حُسبت بمحرك
 * v56.323 (قبل هذا الإصدار) — فتطابقها يعني أن المفتاح المطفأ لا يغيّر شيئًا. بيانات اصطناعية فقط.
 */
import crypto from 'node:crypto';

export const goldenOrg = () => ({ company: { name: 'منشأة اختبار' }, items: [{ id: 'sofa', name: 'كنبة', unit: 'حبة', type: 'stock' }], branches: [{ id: 'b1', name: 'فرع 1' }],
  taxCfg: { enabled: true, rate: 15 }, siItems: { on: true }, soFlow: { on: true }, docPlus: { on: true }, purchaseCfg: { perpetualFrom: '2026-01' } });

export function goldenOps(E, O) {
  const me = { name: 'م', id: 'u1' }, TD = '2026-03-31';
  const q = E.sqApprove({ id: 'q1', no: 'QT-2026-0001', date: '2026-01-02', status: 'sent', customerKey: 'c1', buyer: { name: 'عميل', vat: '399999999800003' }, lines: [{ desc: 'كنبة', qty: 10, price: 1000, vatRate: 15, net: 10000, vat: 1500, itemId: 'sofa' }], net: 10000, vat: 1500, total: 11500 }, { date: '2026-01-03', method: 'email' }, me, '2026-01-03T09:00:00.000Z');
  let d = { stockMoves: [{ id: 'o1', itemId: 'sofa', kind: 'in', qty: 10, unitCost: 600, date: '2026-01-01', at: '2026-01-01T08:00:00.000Z' }], salesQuotes: [q], salesInvoices: [] };
  d = E.soCreate(O, d, 'q1', { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: 'so1', at: '2026-01-05T09:00:00.000Z', td: TD }, me).next;
  d = E.dnPlan(O, d, 'so1', { date: '2026-02-05', qtys: { 0: 4 }, id: 'dn1', at: '2026-02-05T10:00:00.000Z', td: TD }, me).next;
  const so = d.salesOrders[0];
  const L = E.soInvLines(O, d, so, [{ soLine: 0, desc: 'كنبة', qty: 4, price: 1000, vatRate: 15, net: 4000, vat: 600, itemId: 'sofa' }], '2026-02-06');
  const inv = E.siStamp([], { id: 'si1', kind: 'invoice', type: 'standard', soId: 'so1', soNo: so.no, entityId: 'primary', branchId: 'b1', date: '2026-02-06', time: '10:00', customerKey: 'c1', buyer: { name: 'عميل', vat: '399999999800003' }, lines: L, net: 4000, vat: 600, total: 4600, terms: 'credit', dueDate: '2026-03-06', inClosing: false, receipts: [], by: 'م', at: '2026-02-06T10:00:00.000Z' }, O);
  const cash = E.siStamp([inv], { id: 'si2', kind: 'invoice', type: 'simplified', entityId: 'primary', branchId: 'b1', date: '2026-02-07', time: '11:00', customerKey: '', buyer: { name: 'نقدي' }, lines: [{ desc: 'خدمة', qty: 1, price: 0.43, vatRate: 15, net: 0.43, vat: 0.06 }], net: 0.43, vat: 0.06, total: 0.49, terms: 'cash', fund: '1101', inClosing: false, receipts: [], by: 'م', at: '2026-02-07T10:00:00.000Z' }, O);
  const cn = E.siStamp([inv, cash], { id: 'si3', kind: 'credit', refId: 'si1', type: 'standard', entityId: 'primary', branchId: 'b1', date: '2026-02-20', time: '09:00', customerKey: 'c1', buyer: inv.buyer, lines: [{ src: 0, desc: 'كنبة', qty: 1, price: 1000, vatRate: 15, net: 1000, vat: 150, itemId: 'sofa' }], net: 1000, vat: 150, total: 1150, terms: 'credit', inClosing: false, reason: 'إرجاع', receipts: [], by: 'م', at: '2026-02-20T09:00:00.000Z', restock: true }, O);
  return { ...d, salesInvoices: [inv, cash, cn] };
}

export function goldenDigest(E, org) {
  const O = org || goldenOrg(), d = goldenOps(E, goldenOrg());
  const h = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
  const A = E.buildAccounting(O, d);
  const [inv, cash, cn] = d.salesInvoices;
  const stamp = (s) => s.replace(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/g, 'T').replace(/مُكتسَب v\d+\.\d+/g, 'مُكتسَب V');   // ختم وقت الطباعة ورقم الإصدار في التذييل
  return {
    acc: h({ accounts: A.accounts.map(a => [a.code, a.name, a.kind]), entries: A.entries.map(e => [e.id, e.date, e.title, e.lines.map(l => [l.code, l.debit, l.credit]), e.vat || null, e.reg || null, e.advDed || null]) }),
    reg: h(E.vatRegister(O, d)), partners: h(E.buildPartners(O, d).filter(p => p.type === 'customer')),
    html: h(stamp(E.salesInvoiceHtml(O, inv) + E.salesInvoiceHtml(O, cash) + E.salesInvoiceHtml(O, cn, inv))),
    close: h(E.closeAutoChecks(A, d, '2026-02', O)), chain: E.siVerify(d.salesInvoices).ok, hashes: d.salesInvoices.map(x => String(x.hash).slice(0, 12)).join(','),
  };
}
