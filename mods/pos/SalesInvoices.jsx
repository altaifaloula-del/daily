import { DeferredRevenueRegister } from '../acct/DeferredRevenueRegister.jsx';
import { DeferredRevenuePreview } from '../acct/DeferredRevenuePreview.jsx';
import { deferredRevenueAccounts, deferredRevenuePreview, deferredJournalProgress, nextDeferredJournal } from '../acct/deferred-revenue-preview.mjs';
import { PeriodDistribution } from '../acct/PeriodDistribution.jsx';
import { distributeMonths } from '../acct/period-distribution.mjs';
/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useMemo, useState, useRef } from 'react';
import { FileText, Wallet, AlertTriangle, ShieldCheck, Plus, Printer, Check, X, Banknote } from 'lucide-react';
import { DocLink, RowGrip, moveIdx, projList, Field, Kpi, LOCK_MSG, Modal, Num, ROLES, branchBanks, buildAccounting, buildPartners, entityList, isoD, money, naMissing, nowISO, periodLocked, printSalesInvoice, roleHasTab, rolePost, siCredited, siRem, siSorted, siStamp, siVerify, sum, today, uid } from '../../App.jsx';
import { eclWoOf } from '../../App.jsx';   // v56.40
import { arDocs, posCreditExceptionsApi } from '../../App.jsx';   // v56.46 ذمم الكاشير (للاطلاع) وفحص التفويض
import { siConvOn, siConvOf, siConvCheck, siConvert, SI_CONV_REASON } from '../../App.jsx';   // v56.51 (3) تحويل المبسّطة إلى ضريبية

import { siTabOk } from '../../App.jsx';
import { siItemsOn, siDefWh, siStockPlan, siCnHasLinked, siNegCheck, siNegAudit, siItemFill, ItemPick, isStocked, whOf, whOn, whName } from '../../App.jsx';   // v56.269 ربط البنود بالأصناف (org.siItems، مُطفأ افتراضيًا)
import { QuickAddPartner } from '../inv/QuickAddPartner.jsx';   // v56.217 «+ عميل جديد» من نموذج الفاتورة
import { PartyBalNote } from '../inv/PartyBalNote.jsx';   // v56.217 رصيد الطرف في النموذج
import { dpOn } from '../../App.jsx';   // v56.205 عروض الأسعار
import { SalesQuotes } from './SalesQuotes.jsx';
import { SalesOrders } from './SalesOrders.jsx';   // v56.300 أوامر البيع والتسليم (org.soFlow، مُطفأ افتراضيًا)
import { soOn, soInvoiceDraft, soInvoiceCheck, soInvLines } from '../../App.jsx';
import { soAdvBal, soAdvSuggest, soIsLastInv, soAdvAlloc, soAdvApply, siAdvUse, siGross, siMonthSales } from '../../App.jsx';   // v56.326 الدفعات المقدمة على أوامر البيع (org.soAdv، مُطفأ افتراضيًا)   // v56.63 قرار المالك: الشاشة للمركز فقط
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { PartyPick } from '../ui/PartyPick.jsx';
import { partyPickOn } from '../../party-pick.js';   // v56.286 خانة واحدة للعميل في المبسّطة (الاسم الحر بدل خانة «اسم العميل» المنفصلة)   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)
import { ActLogButton } from '../ui/ActLog.jsx';   // v56.316 سجل النشاط لكل مستند (org.actLog.sales، مُفعّل افتراضيًا منذ v56.322)

// v56.63 (قرار المالك): «فواتير المبيعات» للأدوار ذات النطاق الكامل فقط — حساب الفرع (مدير فرع، إقليمي، كاشير، أي نطاق ≠ all)
// لا يرى الشاشة ولا زر الإنشاء، حتى لو وصلها بأي طريق. حفظه أصلًا مرفوض في مسار الفرع (CORE_COLS) وفي قواعد fin_docs.
export function SalesInvoices(props) {
  if (!siTabOk(props.me && props.me.role)) return <div className="note" data-sinv-denied>فواتير المبيعات يصدرها ويديرها المركز (المالية أو الإدارة) — غير متاحة لحساب الفرع.</div>;
  return <SalesInvoicesIn {...props} />;
}
// v56.300 (مراجعة التصميم 9): بند الفاتورة من الأمر — البيان والسعر للقراءة فقط بمظهر غير قابل للتحرير (الكمية وحدها تُعدَّل؛ صفر يستبعد البند)
const RO = { background: "var(--ink3, transparent)", borderStyle: "dashed", color: "var(--dim)", cursor: "default" };
function SalesInvoicesIn({ org, ops, me, myBranches, commit, commitOrg, say, pulse }) {
  const all = ops.salesInvoices || [];
  const alCtx = { invoices: all, quotes: ops.salesQuotes || [] };   // v56.316
  const central = ROLES[me.role]?.scope === 'all';
  const brIds = (myBranches || []).map(b => b.id);
  const list = all.filter(x => central || brIds.includes(x.branchId));
  const [crx, setCrx] = useState(() => ({ from: today().slice(0, 8) + '01', to: today(), busy: false, res: null }));   // v56.46 فحص تفويض الآجل
  const runCrx = async () => { setCrx(x => ({ ...x, busy: true, res: null })); const r = await posCreditExceptionsApi(crx.from, crx.to); setCrx(x => ({ ...x, busy: false, res: r })); };
  const posAr = useMemo(() => arDocs(ops, org).filter(x => x.kind === 'posar' && (central || brIds.includes(x.branchId))).sort((a, b) => String(b.date).localeCompare(String(a.date))), [ops, org, central, brIds.join(',')]);   // eslint-disable-line react-hooks/exhaustive-deps
  const canIssue = rolePost(me.role);
  const tax = org.taxCfg || {}; const vatRate = tax.enabled ? (Number(tax.rate) || 15) : 0;
  const customers = useMemo(() => buildPartners(org, ops).filter(p => p.type === 'customer'), [org, ops]);
  const ents = entityList(org);
  const chain = useMemo(() => siVerify(all), [all]);
  const [q, setQ] = useState(''); const [flt, setFlt] = useState('all');
  const [f, setF] = useState(null); const [rc, setRc] = useState(null); const [cn, setCn] = useState(null); const [dn, setDn] = useState(null);
  const [traceId, setTraceId] = useState(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const deferredBusy = useRef(false);
  const [cv, setCv] = useState(null);   // v56.51 (3) { id, key, date }
  const [cvDone, setCvDone] = useState(null);   // (مراجعة المجلس 5) طباعة الإشعار والفاتورة بعد التحويل
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  // v56.269: ربط البنود بالأصناف — مُطفأ افتراضيًا؛ مطفأ ⇒ النموذج والحفظ كما كانا حرفيًا
  const itOn = siItemsOn(org);
  const sItems = useMemo(() => (org.items || []).filter(it => it && it.isActive !== false && isStocked(it)), [org.items]);
  const itName = (id) => ((org.items || []).find(it => it.id === id) || {}).name || '';
  const fWh = (x) => (x && x.whId) || siDefWh(org, x && x.branchId);
  const siRootWh = (o) => { let cur = o, n = 0; while (cur && cur.convFrom && n < 10) { const p = all.find(y => y.id === cur.convFrom); if (!p) break; cur = p; n++; } return (cur && (cur.whId || (cur.soId && ((cur.lines || []).find(l => l.dnWh) || {}).dnWh))) || ''; };   // v56.300 فاتورة من أمر: مستودع التسليم
  // اختيار الصنف يعبّئ البيان والسعر قبل الضريبة والنسبة من بيانات الصنف متى وُجدت (siItemFill) — والمستخدم يعدّل؛ السعر المكتوب يدويًا لا يُستبدل
  const pickItem = (i, id) => setF(x => ({ ...x, lines: x.lines.map((z, j) => { if (j !== i) return z; const F = id ? siItemFill(org, id) : null;
    const autoP = !String(z.price || '').trim() || (z._ap != null && String(z.price) === String(z._ap));
    return { ...z, itemId: id, desc: (!String(z.desc || '').trim() || z.desc === itName(z.itemId)) ? itName(id) : z.desc,
      ...(F && F.price != null && autoP ? { price: String(F.price), _ap: String(F.price), vatRate: String(F.vatRate) } : {}) }; }) }));
  const byId = (id) => all.find(x => x.id === id);
  const custOf = (key) => customers.find(c => c.key === key);
  const custOwed = (key) => { const c = custOf(key); return c ? Math.max(0, -c.balance) : 0; };
  const fundOpts = (<><option value="1101">نقدًا — الخزينة الرئيسية</option><option value="1201">البنك التجميعي</option>{branchBanks(org).map(bb => <option key={bb.code} value={bb.code}>{bb.name}</option>)}</>);
  const lineCalc = (l) => { const qty = Number(l.qty) || 0, pr = Number(l.price) || 0, net = r2(qty * pr), vt = r2(net * (Number(l.vatRate) || 0) / 100); return { net, vat: vt }; };
  const totals = (lines) => { const L = lines.map(lineCalc); return { net: r2(sum(L, x => x.net)), vat: r2(sum(L, x => x.vat)), total: r2(sum(L, x => x.net + x.vat)) }; };
  // v56.326: خصم المقدم في «فاتورة من الأمر» — المقترح نسبيًا (والأخيرة الباقي بالضبط) ما لم يعدّله المستخدم؛ { net, vat, sug, bal, last }
  const advOf = (x, T0) => { const so0 = x && x.soId ? (ops.salesOrders || []).find(o => o.id === x.soId) : null; if (!so0) return { net: 0, vat: 0, sug: 0, bal: null };
    const bal = soAdvBal(ops, so0.id); if (!(bal.remaining.net > 0.004)) return { net: 0, vat: 0, sug: 0, bal };
    const qtys = {}; (x.lines || []).forEach(l => { if (l.soLine != null) qtys[l.soLine] = (qtys[l.soLine] || 0) + (Number(l.qty) || 0); });
    const last = soIsLastInv(org, ops, so0, qtys), sug = soAdvSuggest(so0, bal, T0.net, last);
    const net = x.advNet != null ? r2(x.advNet) : sug; const U = soAdvAlloc(bal, net);
    return { net, vat: r2(U.reduce((t, u) => t + u.vat, 0)), sug, bal, last }; };
  const newInv = () => setF({ type: 'simplified', entityId: (ents[0] || {}).id || 'primary', branchId: central ? '' : (brIds[0] || ''), date: today(), time: new Date().toTimeString().slice(0, 5), customerKey: '', buyerName: '', terms: 'cash', fund: '1101', inClosing: false, lines: [{ desc: '', qty: '1', price: '', vatRate: String(vatRate) }] });

  // v47.8 — نسخة مطابقة من فاتورة مبيعات (نفس العميل والبنود والأسعار) بتاريخ اليوم ورقم جديد في السلسلة
  const copySi = (x) => setF({ type: x.type, entityId: x.entityId, branchId: x.branchId || '', date: today(), time: new Date().toTimeString().slice(0, 5), customerKey: x.customerKey || '', buyerName: x.customerKey ? '' : ((x.buyer || {}).name || ''),
    terms: x.terms || 'cash', fund: x.fund || '1101', inClosing: false, copyOf: x.id, ...(x.projectId ? { projectId: x.projectId } : {}),
    lines: (x.lines || []).map(l => ({ desc: l.desc, qty: String(l.qty), price: String(l.price), vatRate: String(l.vatRate ?? vatRate), ...(l.itemId ? { itemId: l.itemId } : {}) })), ...(x.whId ? { whId: x.whId } : {}) });
  // v56.205: تحويل عرض سعر مقبول إلى نموذج فاتورة بالبنود نفسها؛ يُعلَّم العرض «حُوّل» عند حفظ الفاتورة في الحفظ نفسه
  const fromQuote = (q) => setF({ type: q.customerKey && (q.buyer || {}).vat ? 'standard' : 'simplified', entityId: (ents[0] || {}).id || 'primary', branchId: central ? '' : (brIds[0] || ''), date: today(), time: new Date().toTimeString().slice(0, 5),
    customerKey: q.customerKey || '', buyerName: q.customerKey ? '' : ((q.buyer || {}).name || ''), terms: 'cash', fund: '1101', inClosing: false, fromQuote: q.id,
    lines: (q.lines || []).map(l => ({ desc: l.desc, qty: String(l.qty), price: String(l.price), vatRate: String(l.vatRate), ...(l.itemId ? { itemId: l.itemId } : {}) })) });   // v56.269: ربط الصنف ينتقل من العرض
  // v56.300: «فاتورة من الأمر» — بنود الأمر بالكمية المسلَّمة غير المفوترة (والخدمات بالمطلوبة)؛ السعر والصنف من الأمر، والفرع فرعه، ولا حركة مخزون (التسليم حرّكه)
  const fromSo = (so) => { const c = so.customerKey ? custOf(so.customerKey) : null;
    setF({ type: c && (c.tax || '').trim() ? 'standard' : 'simplified', entityId: so.entityId || (ents[0] || {}).id || 'primary', branchId: so.branchId || '', date: today(), time: new Date().toTimeString().slice(0, 5),
      customerKey: so.customerKey || '', buyerName: so.customerKey ? '' : ((so.buyer || {}).name || ''), terms: c ? 'credit' : 'cash', fund: '1101', inClosing: false, soId: so.id, soNo: so.no,
      lines: soInvoiceDraft(org, ops, so).map(l => ({ soLine: l.soLine, desc: l.desc, qty: String(l.qty), max: l.qty, price: String(l.price), vatRate: String(l.vatRate), ...(l.itemId ? { itemId: l.itemId } : {}) })) }); };
  const save = async () => {
    const x = f; const lines = (x.lines || []).filter(l => (l.desc || '').trim() && (Number(l.qty) || 0) > 0 && (Number(l.price) || 0) > 0);
    if (!lines.length) return say('أضف بندًا واحدًا على الأقل (بيان وكمية وسعر)', 'no');
    if (periodLocked(org, x.date)) return say(LOCK_MSG(x.date), 'no');
    const c = x.customerKey ? custOf(x.customerKey) : null;
    if (x.type === 'standard') {
      if (!c) return say('الفاتورة الضريبية تتطلب عميلًا من جهات الاتصال', 'no');
      if (!(c.tax || '').trim()) return say('العميل بلا رقم ضريبي — أكمله من جهات الاتصال أو أصدر فاتورة مبسّطة', 'no');
      const miss = naMissing(c.na); if (miss.length && !c.address) return say('العنوان الوطني للعميل ناقص: ' + miss.join('، '), 'no');
    }
    if (x.terms === 'credit' && !c) return say('البيع الآجل يتطلب عميلًا من جهات الاتصال', 'no');
    if (x.terms === 'credit' && x.inClosing) return say('البيع الآجل لا يكون ضمن إغلاق وردية نقدي', 'no');
    const L0 = lines.map(l => { const k = lineCalc(l); return { desc: l.desc.trim(), qty: Number(l.qty), price: r2(l.price), vatRate: Number(l.vatRate) || 0, net: k.net, vat: k.vat, ...(itOn && l.itemId ? { itemId: l.itemId } : {}), ...(x.soId ? { soLine: l.soLine, ...(l.itemId ? { itemId: l.itemId } : {}) } : {}) }; });
    const soRec = x.soId ? (ops.salesOrders || []).find(o => o.id === x.soId) : null;
    const L = soRec ? soInvLines(org, ops, soRec, L0, x.date) : L0;   // v56.300 مرجع حركة التسليم لكل بند (للإرجاع بعد الفاتورة بتكلفته)
    const whId = !x.soId && itOn && L.some(l => l.itemId) ? fWh(x) : '';   // v56.269: المستودع على الفاتورة متى رُبط بند بصنف
    const T = totals(lines);
    // v56.326 (قرار المالك 2): الخصم من الدفعة المقدمة — صافٍ يوزَّع على فواتير الدفعة الأقدم أولًا، وضريبة كل سطر = الصافي × النسبة مقرّبة (لا تعديل)
    const AO = x.soId ? advOf(x, T) : null, advNet = AO ? r2(AO.net) : 0;
    // v56.326 (A1): آخر فاتورة تخصم أقل من المتبقي ⇒ سبب مكتوب يُحفظ على الفاتورة (والمحرك يرفض بدونه)
    const advShort = !!(AO && AO.last && AO.bal && r2(AO.bal.remaining.net - advNet) > 0.004), advWhy = advShort ? String(x.advShortWhy || '').trim().slice(0, 300) : '';
    if (advNet > 0 && x.inClosing) return say('الفاتورة المخصوم منها مقدم لا تكون ضمن إغلاق وردية', 'no');
    if (advShort && !advWhy) { setF(y => ({ ...y, advTried: true })); return say('اكتب سبب عدم خصم باقي المقدم', 'no'); }
    const withAdv = (b, ops0) => advNet > 0 ? soAdvApply(b, soAdvAlloc(soAdvBal(ops0, x.soId), advNet)) : b;
    if (x.distribution && distributeMonths(x.distribution.from, x.distribution.to, T.net).error)
      return say('أكمل نطاق تواريخ التوزيع وصافي الفاتورة.', 'no');
    if (x.terms === 'credit') { const lim = Number(c.creditLimit) || 0; const owed = custOwed(c.key); const dueT = r2(T.total - (advNet > 0 ? advNet + advOf(x, T).vat : 0));
      if (lim > 0 && owed + dueT > lim + 0.004) { if (!ROLES[me.role]?.admin) return say('تتجاوز حد ائتمان العميل (' + money(lim) + ') — المستحق الحالي ' + money(owed) + '. يلزم اعتماد مسؤول النظام', 'no');
        if (!window.confirm('الفاتورة تتجاوز حد ائتمان العميل ' + money(lim) + ' (المستحق ' + money(owed) + '). تجاوز الحد باعتمادك؟')) return; } }
    const due = (() => { const dd = new Date(x.date + 'T12:00:00'); dd.setDate(dd.getDate() + (Number(c && c.terms) || 0)); return isoD(dd); })();
    const base = { id: uid('si'), kind: 'invoice', type: x.type, entityId: x.entityId || 'primary', branchId: x.branchId || '', date: x.date, time: x.time || '',
      customerKey: c ? c.key : '', buyer: c ? { name: c.name, vat: c.tax || '', address: c.address || '', crNo: c.crNo || '' } : { name: (x.buyerName || '').trim() },
      ...(x.distribution ? { serviceAllocation: { ...x.distribution } } : {}),
      lines: L, net: T.net, vat: T.vat, total: T.total, terms: x.terms, ...(x.soId ? { soId: x.soId, soNo: x.soNo || '' } : {}), ...(advWhy ? { advShortWhy: advWhy } : {}), ...(x.terms === 'cash' ? { fund: x.fund || '1101' } : { dueDate: due }), inClosing: !!x.inClosing, ...(x.projectId ? { projectId: x.projectId } : {}), receipts: [], by: me.name, at: nowISO(), ...(whId ? { whId } : {}) };
    if (x.soId) { const e0 = soInvoiceCheck(org, ops, withAdv(base, ops)); if (e0) return say(e0, 'no'); }   // v56.300 الحارس: لا فوترة أكثر من المسلَّم
    // v56.269 (بعد المراجعة المحاسبية): سياسة الرصيد السالب org.siItems.negStock — تُفحص هنا ثم تُعاد على أحدث نسخة داخل الحفظ
    const NC = whId && !x.inClosing ? siNegCheck(org, ops, whId, L, me, !!x.negOk) : { neg: [], block: false };
    if (NC.block) return say(NC.canOverride ? 'الكمية أكبر من المتاح في ' + whName(org, whId) + ' — أكّد التجاوز في النموذج (مسؤول النظام) أو سجّل التوريد أولًا' : 'لم تُصدر: الكمية أكبر من المتاح في ' + whName(org, whId) + ' — سجّل التوريد أو الجرد أولًا، أو اطلب من مسؤول النظام', 'no');
    let made = null, nMv = 0, negLive = NC.neg, blockLive = '';
    const ok = await commit(d => { blockLive = ''; made = null;
      let baseLive = base;   // v56.300 (F1/F2): تخصيص شرائح التسليم يُعاد على أحدث نسخة ثم يُفحص (لا فوترة قبل التسليم ولا شريحة مرتين)
      if (x.soId) { const soLive = (d.salesOrders || []).find(o => o.id === x.soId); if (soLive) baseLive = { ...base, lines: soInvLines(org, d, soLive, L0, x.date) }; baseLive = withAdv(baseLive, d);
        const e1 = soInvoiceCheck(org, d, baseLive); if (e1) { blockLive = 'لم تُصدر: ' + e1 + ' (تغيّر الأمر من جهاز آخر)'; return d; } }
      if (whId && !x.inClosing) { const N2 = siNegCheck(org, d, whId, L, me, !!x.negOk); negLive = N2.neg; if (N2.block) { blockLive = 'لم تُصدر: الرصيد تغيّر من جهاز آخر وصارت الكمية أكبر من المتاح في ' + whName(org, whId); return d; } }
      const rec = siStamp(d.salesInvoices || [], baseLive, org); made = rec; const mv = siStockPlan(org, d.salesInvoices || [], rec).moves; nMv = mv.length;
      return { ...d, salesInvoices: [...(d.salesInvoices || []), rec], ...(mv.length ? { stockMoves: [...(d.stockMoves || []), ...mv] } : {}), ...(x.fromQuote ? { salesQuotes: (d.salesQuotes || []).map(q => q.id === x.fromQuote ? { ...q, convertedTo: rec.id, convertedNo: rec.no, convertedAt: nowISO() } : q) } : {}) }; },
      { skip: () => !!blockLive, actionType: 'create', targetType: 'sales_invoice', targetId: base.id, need: 'post', title: 'أصدر فاتورة مبيعات',
        get details() { return (base.buyer.name || 'عميل نقدي') + ' · ' + money(T.total) + (advNet > 0 ? ' · يُخصم مقدم ' + money(r2(advNet + advOf(x, T).vat)) : '') + (x.terms === 'credit' ? ' · آجل' : '') + (x.negOk && negLive.length ? ' · ' + siNegAudit(org, negLive) : ''); } });
    if (ok && blockLive) return say(blockLive, 'no');
    if (ok && made) { setF(null); say(['صدرت ' + made.no + ' ✓', ...(nMv ? ['عدد البنود المخصومة من ' + whName(org, whId) + ': ' + nMv] : []), ...(negLive.length ? [(x.negOk ? 'تجاوز الرصيد السالب للأصناف: ' : 'تنبيه: صار الرصيد سالبًا للأصناف: ') + negLive.length] : [])].join(' · ')); printSalesInvoice(org, made); }
  };
  const saveRc = async () => {
    const x = byId(rc.id); const a = r2(rc.amount); const rem = siRem(ops, x); const dsc = r2(rc.disc);   // v47.4 خصم تعجيل السداد الممنوح (شامل الضريبة)
    if (!(a > 0) && !(dsc > 0)) return say('أدخل مبلغ التحصيل', 'no'); if (r2(a + dsc) > rem + 0.004) return say('التحصيل والخصم أكبر من المتبقي ' + money(rem), 'no');
    if (periodLocked(org, rc.date)) return say(LOCK_MSG(rc.date), 'no');
    const r = a > 0 ? { id: uid('rc'), date: rc.date, amount: a, fund: rc.fund || '1201', by: me.name, at: nowISO() } : null;
    // الخصم بعد الفاتورة يعدّل قيمة التوريد ⇒ إشعار دائن ضريبي مرتبط بالفاتورة (المادة 40 و54 من اللائحة) — الضريبة بنسبة الفاتورة نفسها
    const dVat = dsc > 0 && x.total > 0 ? r2(dsc * (Number(x.vat) || 0) / x.total) : 0, dNet = r2(dsc - dVat);
    const cnBase = dsc > 0 ? { id: uid('si'), kind: 'credit', disc: true, refId: x.id, type: x.type, entityId: x.entityId, branchId: x.branchId, date: rc.date, time: new Date().toTimeString().slice(0, 5), customerKey: x.customerKey, buyer: x.buyer,
      lines: [{ desc: 'خصم تعجيل سداد', qty: 1, price: dNet, vatRate: dNet > 0 ? r2(dVat / dNet * 100) : 0, net: dNet, vat: dVat }], net: dNet, vat: dVat, total: dsc, terms: 'credit', inClosing: false, reason: 'خصم تعجيل سداد', receipts: [], by: me.name, at: nowISO() } : null;
    let made = null;
    const ok = await commit(d => { let list = (d.salesInvoices || []).map(y => y.id === x.id && r ? { ...y, receipts: [...(y.receipts || []), r] } : y);
      if (cnBase) { made = siStamp(list, cnBase, org); list = [...list, made]; } return { ...d, salesInvoices: list }; },
      { actionType: 'create', targetType: 'sales_invoice', targetId: x.id, need: 'post', title: 'تحصيل من عميل', details: x.no + ' · ' + money(a) + (dsc > 0 ? ' · خصم ممنوح ' + money(dsc) : '') });
    if (ok) { setRc(null); say(made ? 'سُجّل التحصيل' + (a > 0 ? ' ' + money(a) : '') + ' وخصم ممنوح ' + money(dsc) + ' بإشعار دائن ' + made.no + ' ✓' : 'سُجّل التحصيل ✓'); if (made) printSalesInvoice(org, made, x); }
  };
  const saveCn = async () => {
    const o = byId(cn.id); const reason = (cn.reason || '').trim(); if (!reason) return say('اكتب سبب الإشعار الدائن', 'no');
    if (periodLocked(org, cn.date)) return say(LOCK_MSG(cn.date), 'no');
    if (eclWoOf(ops, o.id) > 0.004) return say('على الفاتورة شطب دين معدوم — لا إشعار دائن عليها (أثره الضريبي لم يُقرَّر)', 'no');   // v56.40 (التحقق المحاسبي)
    const already = all.filter(c => c.kind === 'credit' && c.refId === o.id);
    const L = o.lines.map((l, i) => { const back = sum(already, c => ((c.lines || []).find(z => z.src === i) || {}).qty || 0); const can = Math.max(0, l.qty - back); const q2 = Math.min(Number(cn.qtys[i]) || 0, can);
      if (!(q2 > 0)) return null; const net = r2(q2 * l.price), vt = r2(net * l.vatRate / 100); return { src: i, desc: l.desc, qty: q2, price: l.price, vatRate: l.vatRate, net, vat: vt, ...(l.itemId ? { itemId: l.itemId } : {}) }; }).filter(Boolean);
    if (!L.length) return say('أدخل كمية مرتجعة', 'no');
    const T = { net: r2(sum(L, l => l.net)), vat: r2(sum(L, l => l.vat)) }; T.total = r2(T.net + T.vat);
    const settle = o.terms === 'credit' ? (cn.settle || 'credit') : 'cash';
    const base = { id: uid('si'), kind: 'credit', refId: o.id, type: o.type, entityId: o.entityId, branchId: o.branchId, date: cn.date, time: new Date().toTimeString().slice(0, 5), customerKey: o.customerKey, buyer: o.buyer,
      lines: L, net: T.net, vat: T.vat, total: T.total, terms: settle, ...(settle === 'cash' ? { fund: cn.fund || o.fund || '1101' } : {}), inClosing: !!o.inClosing, reason, receipts: [], by: me.name, at: nowISO(),
      ...(siCnHasLinked(org, all, o) ? { restock: cn.restock !== false } : {}) };   // v56.269: «إرجاع البضاعة للمستودع» يُخزَّن متى كان في الأصل بنود مربوطة فقط
    // v56.269: الإشعار على فاتورة مربوطة بالأصناف يُعيد الكمية لمستودعها بتكلفة البيع الأصلية — ولا يسبق تاريخ الفاتورة (يفرضه المحرك siStockPlan)
    { const P0 = siStockPlan(org, all, base); if (P0.err) return say(P0.err, 'no'); }
    let made = null, nMv = 0, errLive = '';
    const ok = await commit(d => { made = null; const P = siStockPlan(org, d.salesInvoices || [], base); errLive = P.err; if (P.err) return d;
      const rec = siStamp(d.salesInvoices || [], base, org); made = rec; const mv = siStockPlan(org, d.salesInvoices || [], rec).moves; nMv = mv.length;
      return { ...d, salesInvoices: [...(d.salesInvoices || []), rec], ...(mv.length ? { stockMoves: [...(d.stockMoves || []), ...mv] } : {}) }; },
      { skip: () => !!errLive, actionType: 'create', targetType: 'sales_invoice', targetId: base.id, need: 'post', title: 'أصدر إشعارًا دائنًا للمبيعات', details: 'عن ' + o.no + ' · ' + money(T.total) + ' · ' + reason + (base.restock === false ? ' · بلا إرجاع بضاعة للمستودع' : '') });
    if (ok && errLive) return say(errLive, 'no');
    if (ok && made) { setCn(null); say(['صدر ' + made.no + ' (إشعار دائن) ✓', ...(nMv ? ['عدد البنود المعادة إلى المخزون: ' + nMv] : [])].join(' · ')); printSalesInvoice(org, made, o); }
  };

  // v56.51 (3) تحويل المبسّطة إلى ضريبية: إشعار دائن كامل + فاتورة ضريبية جديدة ذريًا على أحدث نسخة — الأصل لا يُعدَّل
  const convOn = siConvOn(org);
  const saveCv = async () => {
    const x = byId(cv.id); const c = custOf(cv.key); const date = cv.date || today(), time = new Date().toTimeString().slice(0, 5);
    const e0 = siConvCheck(org, ops, x, c, date); if (e0) return say(e0, 'no');
    let made = null, err = '';
    const ok = await commit(d => { const r = siConvert(org, d, x.id, c, me, { date, time }); if (r.err) { err = r.err; return d; } made = r; return r.next; },
      { actionType: 'create', targetType: 'sales_invoice', targetId: x.id, need: 'post', title: 'حوّل فاتورة مبسّطة إلى ضريبية', details: x.no + ' · ' + money(x.total) + ' · ' + (c.name || '') + ' (' + (c.tax || '') + ')' });
    if (err) return say(err, 'no');
    if (ok && made) { setCv(null); setCvDone({ cn: made.cn, inv: made.inv, orig: x }); say('صدر الإشعار الدائن ' + made.cn.no + ' والفاتورة الضريبية ' + made.inv.no + ' ✓'); printSalesInvoice(org, made.inv); }
  };

  // v47.3 الإشعار المدين: زيادة على فاتورة صادرة (فرق سعر، رسوم إضافية، خطأ بالنقص) — يرفع الإيراد والضريبة والذمة أو يُحصَّل نقدًا
  const saveDn = async () => {
    const o = byId(dn.id); const reason = (dn.reason || '').trim(); if (!reason) return say('اكتب سبب الإشعار المدين', 'no');
    if (periodLocked(org, dn.date)) return say(LOCK_MSG(dn.date), 'no');
    if (dn.date < o.date) return say('تاريخ الإشعار قبل تاريخ الفاتورة ' + o.date, 'no');
    const L = dn.lines.map(l => { const net = r2(l.amount); if (!(net > 0)) return null; const rate = Number(l.vatRate) || 0; return { desc: String(l.desc || '').trim() || reason, qty: 1, price: net, vatRate: rate, net, vat: r2(net * rate / 100) }; }).filter(Boolean);
    if (!L.length) return say('أدخل مبلغ الزيادة', 'no');
    const T = { net: r2(sum(L, l => l.net)), vat: r2(sum(L, l => l.vat)) }; T.total = r2(T.net + T.vat);
    const settle = o.customerKey ? (dn.settle || 'credit') : 'cash';
    const c = o.customerKey ? custOf(o.customerKey) : null;
    const due = (() => { const dd = new Date(dn.date + 'T12:00:00'); dd.setDate(dd.getDate() + (Number(c && c.terms) || 0)); return isoD(dd); })();
    const base = { id: uid('si'), kind: 'debit', refId: o.id, type: o.type, entityId: o.entityId, branchId: o.branchId, date: dn.date, time: new Date().toTimeString().slice(0, 5), customerKey: o.customerKey, buyer: o.buyer,
      lines: L, net: T.net, vat: T.vat, total: T.total, terms: settle, ...(settle === 'cash' ? { fund: dn.fund || o.fund || '1101' } : { dueDate: due }), inClosing: false, reason, receipts: [], by: me.name, at: nowISO() };
    let made = null;
    const ok = await commit(d => { const rec = siStamp(d.salesInvoices || [], base, org); made = rec; return { ...d, salesInvoices: [...(d.salesInvoices || []), rec] }; },
      { actionType: 'create', targetType: 'sales_invoice', targetId: base.id, need: 'post', title: 'أصدر إشعارًا مدينًا للمبيعات', details: 'عن ' + o.no + ' · ' + money(T.total) + ' · ' + reason });
    if (ok && made) { setDn(null); say('صدر ' + made.no + ' (إشعار مدين) ✓'); printSalesInvoice(org, made, o); }
  };

  const mth = today().slice(0, 7);
  const invs = list.filter(x => x.kind !== 'credit');
  const kMonth = siMonthSales(list, mth);   // v56.326 (A3): بلا فواتير الدفعة المقدمة وردّها، والمخصوم منها مقدم بإجماليها الشامل (siGross)
  const kOpen = r2(sum(invs, x => siRem(ops, x)));
  const kOver = r2(sum(invs.filter(x => x.dueDate && x.dueDate < today()), x => siRem(ops, x)));
  const FLT = { all: () => true, open: x => x.kind !== 'credit' && siRem(ops, x) > 0, credit: x => x.kind === 'invoice' && x.terms === 'credit', cash: x => x.kind === 'invoice' && x.terms !== 'credit', cn: x => x.kind === 'credit', dn: x => x.kind === 'debit' };
  const shown = siSorted(list).reverse().filter(x => (FLT[flt] || FLT.all)(x)
    && (!q.trim() || [x.no, (x.buyer || {}).name, (x.buyer || {}).vat].some(v => v && String(v).toLowerCase().includes(q.trim().toLowerCase()))));
  const trace = list.find(x => x.id === traceId);
  const related = trace ? siSorted(list.filter(x =>
    x.id !== trace.id && (x.id === trace.refId || x.id === trace.convFrom || x.id === trace.convTo ||
      x.refId === trace.id || x.convFrom === trace.id || x.convTo === trace.id))) : [];
  const traceSchedule = trace?.serviceAllocation
    ? distributeMonths(trace.serviceAllocation.from, trace.serviceAllocation.to, trace.net).periods : null;
  const deferredDraft = trace?.serviceAllocation
    ? deferredRevenuePreview(trace, related, date => periodLocked(org, date)) : null;
  const getDeferredAccounts = () => roleHasTab(me, 'acct')
    ? deferredRevenueAccounts(buildAccounting(org, ops), trace.id, deferredDraft.total) : null;
  const submitDeferred = async code => {
    if (deferredBusy.current || !trace || !canIssue || !roleHasTab(me, 'acct')) return;
    deferredBusy.current = true;
    try {
      const prepare = data => {
        const invoices = data.salesInvoices || [];
        const source = invoices.find(x => x.id === trace.id);
        if (!source) return { error: 'تعذّر العثور على الفاتورة.' };
        const links = invoices.filter(x => x.id !== source.id && (x.refId === source.id || x.convFrom === source.id || x.convTo === source.id));
        const draft = deferredRevenuePreview(source, links, date => periodLocked(org, date));
        const accounts = draft.entries ? deferredRevenueAccounts(buildAccounting(org, data), source.id, draft.total) : null;
        return nextDeferredJournal({ invoice: source, draft, accounts, code, ops: data, today: today(), me, createdAt: nowISO() });
      };
      const initial = prepare(ops);
      if (initial.error) return say(initial.error, 'no');
      let failure;
      const ok = await commit(data => {
        const latest = prepare(data);
        failure = latest.error || (latest.record.id !== initial.record.id ? 'تغيّرت حالة الجدول. أعد المراجعة.' : '');
        return failure ? data : { ...data, journalManual: [latest.record, ...(data.journalManual || [])] };
      }, Object.assign(() => failure ? null : { actionType: 'create', targetType: 'journal_entry', targetId: initial.record.id,
        need: 'post', title: 'أرسل قيد إيراد مؤجل للاعتماد', details: trace.no }, { need: 'post' }));
      if (failure) say(failure, 'no');
      else if (ok) say('أُرسل قيد الفترة المستحقة للاعتماد من مستخدم آخر.');
    } finally { deferredBusy.current = false; }
  };
  const T = f ? totals(f.lines || []) : null;
  const invoicePlan = f?.distribution ? distributeMonths(f.distribution.from, f.distribution.to,
    totals(f.lines.filter(l => (l.desc || '').trim() && Number(l.qty) > 0 && Number(l.price) > 0)).net) : null;
  const fc = f && f.customerKey ? custOf(f.customerKey) : null;

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="grid g4">
        <Kpi label="مبيعات الفواتير هذا الشهر" value={money(kMonth)} sub="بعد الإشعارات الدائنة" icon={FileText} color="#D9A83E" />
        <Kpi label="ذمم العملاء المفتوحة" value={money(kOpen)} sub="فواتير آجلة لم تُحصَّل" icon={Wallet} color="#5B93C4" />
        <Kpi label="متأخرة السداد" value={money(kOver)} sub="تجاوزت تاريخ الاستحقاق" icon={AlertTriangle} color="#D9544D" />
        <Kpi label="سلامة السجل" value={chain.ok ? 'سليم ✓' : 'خلل!'} sub={chain.ok ? (chain.n || 0) + ' مستند بسلسلة بصمات متصلة' : chain.why} icon={ShieldCheck} color={chain.ok ? '#4FB286' : '#D9544D'} />
      </div>
      {(posAr.length > 0 || (central && !!(org.posCfg || {}).credit)) && <div className="card" data-posar>
        <div className="card-t" style={{ marginBottom: 6 }}><Wallet size={15} color="var(--brass)" />ذمم الكاشير (بيع آجل من نقطة البيع) — للاطلاع</div>
        {central && <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }} data-crx>
          <input type="date" className="inp" style={{ width: 150 }} aria-label="من تاريخ" value={crx.from} onChange={e => setCrx(x => ({ ...x, from: e.target.value }))} />
          <input type="date" className="inp" style={{ width: 150 }} aria-label="إلى تاريخ" value={crx.to} onChange={e => setCrx(x => ({ ...x, to: e.target.value }))} />
          <button className="btn sm" disabled={crx.busy} onClick={runCrx}><ShieldCheck size={13} />فحص تفويض الآجل</button>
          {crx.res && !crx.res.err && <span className={'badge ' + (crx.res.exceptions.length ? 'b-rose' : 'b-mint')}>{crx.res.exceptions.length ? crx.res.exceptions.length + ' استثناء من ' + crx.res.checked : 'كل الفواتير الآجلة (' + crx.res.checked + ') مفوَّضة ✓'}</span>}
          {crx.res && crx.res.err && <span className="badge b-rose">{crx.res.err}</span>}</div>}
        {crx.res && !crx.res.err && crx.res.exceptions.length > 0 && <div className="tw" style={{ marginBottom: 8 }}><table className="tb"><thead><tr><th>فاتورة الكاشير</th><th>الفرع</th><th>التاريخ</th><th>العميل</th><th>الآجل</th><th>المفوَّض</th><th>السبب</th></tr></thead><tbody>
          {crx.res.exceptions.map(x => <tr key={x.orderId}><td className="num">{x.no || x.orderId}</td><td>{((org.branches || []).find(b => b.id === x.branchId) || {}).name || x.branchId}</td><td className="num">{x.date}</td><td>{x.customerKey}</td><td className="num">{money(x.amount)}</td><td className="num">{money(x.authAmount)}</td><td><span className="badge b-rose">{x.whyAr}</span></td></tr>)}
        </tbody></table></div>}
        <InfoNote t="ذمم الكاشير" className="hint" style={{ marginBottom: 6 }}>فواتير الكاشير ذات الجزء الآجل بعد ترحيل إغلاق يومها. ليست فواتير مبيعات جديدة ولا تُطبع هنا — التحصيل بسند قبض مخصّص لها، والكشف من «جهات الاتصال».</InfoNote>
        <div className="tw"><table className="tb"><thead><tr><th>فاتورة الكاشير</th><th>العميل</th><th>التاريخ</th><th>الاستحقاق</th><th>الآجل</th><th>المتبقي</th></tr></thead><tbody>
          {posAr.slice(0, 200).map(x => <tr key={x.id}><td className="num">{x.no}</td><td>{(x.buyer || {}).name || x.customerKey}</td><td className="num">{x.date}</td><td className="num">{x.dueDate}</td><td className="num">{money(x.total)}</td><td className="num">{money(siRem(ops, x))}</td></tr>)}
        </tbody></table></div></div>}
      {cvDone && <div className="note row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }} data-siconv-done>
        <span>حُوّلت {cvDone.orig.no}: الإشعار الدائن <b className="num">{cvDone.cn.no}</b> والفاتورة الضريبية <b className="num">{cvDone.inv.no}</b> — سلّم الاثنين للعميل.</span>
        <button className="btn sm" data-siconv-printcn onClick={() => printSalesInvoice(org, cvDone.cn, cvDone.orig)}><Printer size={12} />طباعة الإشعار الدائن</button>
        <button className="btn sm" onClick={() => printSalesInvoice(org, cvDone.inv)}><Printer size={12} />طباعة الفاتورة الضريبية</button>
        <button className="btn sm gh" aria-label="إخفاء" onClick={() => setCvDone(null)}><X size={12} /></button></div>}
      {dpOn(org) && <SalesQuotes org={org} ops={ops} me={me} pulse={pulse} commit={commit} say={say} customers={customers} vatRate={vatRate} canIssue={canIssue} onConvert={fromQuote} branches={myBranches} />}
      {(soOn(org) || (ops.salesOrders || []).length > 0) && <SalesOrders org={org} ops={ops} me={me} commit={commit} say={say} canIssue={canIssue} branches={myBranches} onInvoice={fromSo} />}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {[['all', 'الكل'], ['open', 'مفتوحة'], ['credit', 'آجلة'], ['cash', 'نقدية'], ['cn', 'إشعارات دائنة'], ['dn', 'إشعارات مدينة']].map(([k, t]) => (
          <button key={k} className={'btn sm' + (flt === k ? ' pri' : ' gh')} onClick={() => setFlt(k)}>{t}</button>))}
        <input className="inp" style={{ width: 220, marginInlineStart: 'auto' }} placeholder="ابحث بالرقم أو العميل أو الرقم الضريبي…" value={q} onChange={e => setQ(e.target.value)} />
        {roleHasTab(me, 'acct') && <button type="button" className="btn sm" onClick={() => setRegisterOpen(true)}>سجل الإيراد المؤجل</button>}
        {canIssue && <button className="btn sm pri" onClick={newInv}><Plus size={14} />فاتورة مبيعات</button>}
      </div>
      <div className="card"><div className="tw"><table className="tb">
        <thead><tr><th>الرقم</th><th>العميل</th><th>النوع</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th style={{ textAlign: 'end' }}>المتبقي</th><th>الحالة</th><th></th></tr></thead>
        <tbody>
          {shown.map(x => { const rem = siRem(ops, x), crd = siCredited(ops, x), o = x.kind === 'credit' || x.kind === 'debit' ? byId(x.refId) : null; return (
            <tr key={x.id}>
              <td><DocLink to={{ si: x.id }} title="استعراض الفاتورة"><span className="num" style={{ fontSize: 11.5, fontWeight: 700 }}>{x.no}</span></DocLink><div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{x.date} · {x.by}</div></td>
              <td style={{ fontSize: 12.5 }}>{(x.buyer || {}).name || <span style={{ color: 'var(--faint)' }}>عميل نقدي</span>}{(x.buyer || {}).vat ? <div className="num" style={{ fontSize: 9.5, color: 'var(--faint)' }}>{x.buyer.vat}</div> : null}</td>
              <td>{(x.convFrom || x.convTo || siConvOf(all, x.id)) && <div><span className="badge b-sky" data-siconv-tag style={{ marginBottom: 3 }}>{x.convFrom ? 'ضريبية بدل ' + ((byId(x.convFrom) || {}).no || '') : x.convTo ? 'إلغاء للتحويل إلى ' + ((byId(x.convTo) || {}).no || '') : 'حُوّلت إلى ' + (siConvOf(all, x.id).no || '')}</span></div>}<span className="badge b-dim">{x.kind === 'credit' ? 'إشعار دائن' + (o ? ' عن ' + o.no : '') : x.kind === 'debit' ? 'إشعار مدين' + (o ? ' عن ' + o.no : '') + (x.terms === 'credit' ? ' · آجل' : ' · نقدي') : (x.type === 'standard' ? 'ضريبية' : 'مبسّطة') + ' · ' + (x.terms === 'credit' ? 'آجل' : 'نقدي')}</span>{x.adv && <div><span className="badge b-sky" data-si-adv style={{ marginTop: 3 }}>{'دفعة مقدمة · ' + (x.soNo || '')}</span></div>}{siAdvUse(x) && <div><span className="badge b-sky" data-si-advuse style={{ marginTop: 3 }}>{'يُخصم مقدم ' + money(x.prepaid)}</span></div>}{x.inClosing && <div><span className="badge b-dim" style={{ marginTop: 3 }}>ضمن إغلاق وردية</span></div>}</td>
              <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: x.kind === 'credit' ? 'var(--rose)' : undefined }}>{x.kind === 'credit' ? '−' : ''}{money(x.total)}</td>
              <td className="num" style={{ textAlign: 'end' }}>{x.kind !== 'credit' && x.terms === 'credit' ? money(rem) : '—'}</td>
              <td>{x.kind === 'credit' ? <span className="badge b-amber">{x.reason || 'مرتجع'}</span>
                : x.kind === 'debit' && x.terms !== 'credit' ? <span className="badge b-mint">{x.reason || 'زيادة'} ✓</span>
                : x.terms !== 'credit' ? <span className="badge b-mint">{crd > 0 ? 'نقدية — عليها إشعار' : 'نقدية ✓'}</span>
                : rem <= 0.004 ? <span className="badge b-mint">محصّلة ✓</span>
                : x.dueDate && x.dueDate < today() ? <span className="badge b-rose">متأخرة منذ {x.dueDate}</span>
                : <span className="badge b-sky">مستحقة {x.dueDate}</span>}</td>
              <td><div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                <button type="button" className="btn sm" data-sales-trace={x.id} onClick={() => setTraceId(x.id)}>تتبّع المستند</button>
                <ActLogButton org={org} me={me} pulse={pulse} kind="si" rec={x} ctx={alCtx} title={x.no} />
                <button className="btn sm gh" title="طباعة" onClick={() => printSalesInvoice(org, x, o)}><Printer size={12} /></button>
                {canIssue && x.kind !== 'credit' && x.terms === 'credit' && rem > 0.004 && <button className="btn sm" onClick={() => setRc({ id: x.id, amount: String(rem), date: today(), fund: '1201' })}>تحصيل</button>}
                {canIssue && x.kind === 'invoice' && !x.adv && crd < siGross(x) - 0.004 && <button className="btn sm gh" onClick={() => setCn({ id: x.id, date: today(), reason: '', settle: 'credit', fund: x.fund || '1101', qtys: x.lines.map(() => '') })}>إشعار دائن</button>}
                {convOn && canIssue && x.kind === 'invoice' && !x.adv && !siAdvUse(x) && x.type === 'simplified' && crd < 0.005 && !siConvOf(all, x.id) && <button className="btn sm gh" data-siconv onClick={() => setCv({ id: x.id, key: x.terms === 'credit' ? (x.customerKey || '') : ((custOf(x.customerKey) || {}).tax ? x.customerKey : ''), date: today() })}>تحويل إلى ضريبية</button>}
                {canIssue && x.kind === 'invoice' && !x.adv && <button className="btn sm gh" data-copysi title="نسخة مطابقة بتاريخ اليوم" onClick={() => copySi(x)}>⧉ نسخ</button>}
                {canIssue && x.kind === 'invoice' && !x.adv && <button className="btn sm gh" data-dn onClick={() => setDn({ id: x.id, date: today(), reason: '', settle: x.customerKey ? (x.terms === 'credit' ? 'credit' : 'cash') : 'cash', fund: x.fund || '1101', lines: [{ desc: '', amount: '', vatRate: String((x.lines[0] || {}).vatRate ?? 15) }] })}>إشعار مدين</button>}
              </div></td>
            </tr>); })}
          {shown.length === 0 && <tr><td colSpan={7}><div className="empty">لا فواتير بعد — كل فاتورة تصدر هنا تُرقَّم تلقائيًا ولا تُحذف، وتُصحَّح بإشعار دائن.</div></td></tr>}
        </tbody>
      </table></div></div>
      <div className="note">سجل دائم: الترقيم متسلسل لكل سنة («فاتورة-السنة-الرقم» للفواتير و«إشعار-السنة-الرقم» للإشعارات الدائنة)، ولكل مستند بصمة مرتبطة بسابقه فيُكشف أي تعديل أو حذف. الفاتورة الآجلة تُقيَّد على ذمم العملاء وتظهر في كشف العميل وأعمار الذمم، والنقدية على الصندوق أو البنك؛ أما المسجّلة ضمن إغلاق وردية فتُرقَّم وتُطبع فقط دون قيد ثانٍ.</div>

      {registerOpen && roleHasTab(me, 'acct') && <Modal title="سجل الإيراد المؤجل" icon={Wallet} wide onClose={() => setRegisterOpen(false)}
        foot={<button type="button" className="btn gh" onClick={() => setRegisterOpen(false)}>إغلاق</button>}>
        <DeferredRevenueRegister invoices={list} journal={ops.journalManual || []} branches={org.branches || []} today={today()}
          isLocked={date => periodLocked(org, date)} money={money} onOpen={id => { setRegisterOpen(false); setTraceId(id); }} />
      </Modal>}

      {trace && <Modal title={'تتبّع المستند · ' + trace.no} icon={FileText} wide onClose={() => setTraceId(null)}
        foot={<button type="button" className="btn gh" onClick={() => setTraceId(null)}>إغلاق</button>}>
        <section data-sales-trace-panel>
          <div className="grid g3" style={{ marginBottom: 12 }}>
            <div className="mono-b"><span>تاريخ الإصدار</span><bdi className="num">{trace.date}</bdi></div>
            <div className="mono-b"><span>إجمالي المستند (ر.س)</span><b className="num">{money(trace.total)}</b></div>
            {trace.terms === 'credit' && trace.kind !== 'credit' &&
              <div className="mono-b"><span>المتبقي (ر.س)</span><b className="num">{money(siRem(ops, trace))}</b></div>}
          </div>
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <DocLink to={{ si: trace.id }} title="فتح المستند والقيود المرتبطة" style={{ minHeight: 44 }}>
              المستند والقيود المرتبطة
            </DocLink>
            <ActLogButton org={org} me={me} pulse={pulse} kind="si" rec={trace} ctx={alCtx} title={trace.no} />
            {trace.inClosing && <span className="badge b-dim">ضمن إغلاق وردية</span>}
          </div>
          <h3>التحصيلات المسجّلة</h3>
          {trace.receipts?.length ? <div className="tw"><table className="tb"><thead><tr><th>التاريخ</th><th>المبلغ (ر.س)</th></tr></thead>
            <tbody>{trace.receipts.map(r => <tr key={r.id}><td><bdi>{r.date}</bdi></td><td className="num">{money(r.amount)}</td></tr>)}</tbody>
          </table></div> : <p className="hint">لا تحصيلات منفصلة لهذا المستند.</p>}
          <h3>المستندات المرتبطة</h3>
          {related.length ? <div className="tw"><table className="tb"><thead><tr><th>المستند</th><th>التاريخ</th><th>الإجمالي (ر.س)</th></tr></thead>
            <tbody>{related.map(x => <tr key={x.id}><td><DocLink to={{ si: x.id }} title="فتح المستند المرتبط" style={{ minHeight: 44 }}><bdi>{x.no}</bdi></DocLink></td>
              <td><bdi>{x.date}</bdi></td><td className="num">{money(x.total)}</td></tr>)}</tbody></table></div> : <p className="hint">لا مستندات مرتبطة.</p>}
          {trace.serviceAllocation && <DeferredRevenuePreview key={trace.id} money={money}
            preview={deferredDraft} getAccounts={getDeferredAccounts} onSubmit={canIssue && roleHasTab(me, 'acct') ? submitDeferred : null}
            progress={roleHasTab(me, 'acct') ? deferredJournalProgress(trace.id, deferredDraft, ops.journalManual || [], today()) : null} />}
          {traceSchedule && <>
            <h3>جدول التغطية لصافي الفاتورة</h3>
            <p className="hint">جدول داخلي للتغطية حسب تاريخ الخدمة. لا ينشئ قيود اعتراف بالإيراد.</p>
            <div className="tw" style={{ maxHeight: 240, overflow: 'auto' }}><table className="tb">
              <thead><tr><th>تاريخ الفترة</th><th>المبلغ قبل الضريبة (ر.س)</th></tr></thead>
              <tbody>{traceSchedule.map(period => <tr key={period.date}><td><bdi>{period.date}</bdi></td><td className="num">{money(period.cents / 100)}</td></tr>)}</tbody>
            </table></div>
          </>}
        </section>
      </Modal>}

      {f && (
        <Modal title={f.soId ? 'فاتورة من أمر البيع ' + f.soNo : 'فاتورة مبيعات جديدة'} icon={FileText} wide onClose={() => setF(null)}
          foot={<><button className="btn gh" onClick={() => setF(null)}>إلغاء</button><button className="btn pri" disabled={!!invoicePlan?.error} onClick={save}><Check size={14} />إصدار وطباعة</button></>}>
          <div className="grid g4">
            <Field label="النوع"><select className="sel" value={f.type} onChange={e => setF(x => ({ ...x, type: e.target.value }))}><option value="simplified">مبسّطة (أفراد)</option><option value="standard">ضريبية (منشآت)</option></select></Field>
            {ents.length > 1 && <Field label="المنشأة البائعة"><select className="sel" value={f.entityId} onChange={e => setF(x => ({ ...x, entityId: e.target.value }))}>{ents.map(en => <option key={en.id} value={en.id}>{en.name}</option>)}</select></Field>}
            <Field label="الفرع"><select className="sel" disabled={!!f.soId} value={f.branchId} onChange={e => setF(x => ({ ...x, branchId: e.target.value }))}>{central && <option value="">المركز الرئيسي</option>}{(myBranches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="التاريخ"><input type="date" className="inp" value={f.date} onChange={e => setF(x => ({ ...x, date: e.target.value }))} /></Field>
            <Field label="الوقت"><input type="time" className="inp" value={f.time} onChange={e => setF(x => ({ ...x, time: e.target.value }))} /></Field>
          </div>
          <div className="grid g3">
            <Field label="العميل (من جهات الاتصال)"><PartyPick org={org} parties={customers} value={f.customerKey} freeText={f.type === 'simplified'} textValue={f.buyerName} onChange={_k => setF(x => ({ ...x, customerKey: _k, buyerName: '' }))} onText={_t => setF(x => ({ ...x, customerKey: '', buyerName: _t }))} placeholder={f.type === 'simplified' ? 'اسم العميل — ابحث في المسجّلين أو اكتب اسمًا جديدًا' : undefined} showVat ariaLabel="عميل الفاتورة" emptyLabel={f.type === 'standard' ? '— اختر العميل —' : 'عميل نقدي (بلا بطاقة)'} dataTag="si"><select className="sel" value={f.customerKey} onChange={e => setF(x => ({ ...x, customerKey: e.target.value }))}>
              <option value="">{f.type === 'standard' ? '— اختر العميل —' : 'عميل نقدي (بلا بطاقة)'}</option>{customers.map(c => <option key={c.key} value={c.key}>{c.name}{c.tax ? ' — ' + c.tax : ''}</option>)}</select></PartyPick>{partyPickOn(org) && f.type === 'simplified' && !f.customerKey && !!String(f.buyerName || '').trim() && <span className="badge b-amber" data-si-unreg style={{ marginTop: 6 }}>عميل غير مسجّل</span>}<PartyBalNote org={org} ops={ops} kind="cust" partnerKey={f.customerKey} /><QuickAddPartner org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} kind="cust" onCreated={(k) => setF(x => ({ ...x, customerKey: k }))} /></Field>
            {!partyPickOn(org) && !f.customerKey && f.type === 'simplified' && <Field label="اسم العميل (اختياري)"><input className="inp" value={f.buyerName} onChange={e => setF(x => ({ ...x, buyerName: e.target.value }))} /></Field>}
            {projList(org).length > 0 && <Field label="المشروع (اختياري)"><select className="sel" aria-label="مشروع الفاتورة" value={f.projectId || ''} onChange={e => setF(x => ({ ...x, projectId: e.target.value }))}><option value="">—</option>{projList(org).map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></Field>}
            <Field label="طريقة البيع"><select className="sel" value={f.terms} onChange={e => setF(x => ({ ...x, terms: e.target.value, inClosing: e.target.value === 'credit' ? false : x.inClosing }))}><option value="cash">نقدي / شبكة</option><option value="credit">آجل على حساب العميل</option></select></Field>
            {f.terms === 'cash' && !f.inClosing && <Field label="المتحصَّل في"><select className="sel" value={f.fund} onChange={e => setF(x => ({ ...x, fund: e.target.value }))}>{fundOpts}</select></Field>}
          </div>
          {fc && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
            {fc.tax ? <span className="badge b-dim">الرقم الضريبي {fc.tax}</span> : <span className="badge b-amber">بلا رقم ضريبي</span>}
            {f.terms === 'credit' && <span className="badge b-dim">مهلة {fc.terms || 0} يوم</span>}
            <span className="badge b-dim">المستحق عليه {money(custOwed(fc.key))}</span>
            {Number(fc.creditLimit) > 0 && <span className={'badge ' + (custOwed(fc.key) + (T ? T.total : 0) > Number(fc.creditLimit) ? 'b-rose' : 'b-dim')}>حد الائتمان {money(fc.creditLimit)}</span>}
            {f.type === 'standard' && naMissing(fc.na).length > 0 && <span className="badge b-amber">العنوان الوطني ناقص: {naMissing(fc.na).join('، ')}</span>}
          </div>}
          {f.terms === 'cash' && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '4px 0 8px' }}>
            <input type="checkbox" checked={!!f.inClosing} onChange={e => setF(x => ({ ...x, inClosing: e.target.checked }))} />هذا البيع مسجّل في إغلاق الوردية (تُصدر الفاتورة وتُرقَّم فقط دون قيد ثانٍ)</label>}
          {f.terms === 'cash' && f.inClosing && <div className="note" data-inclosing-warn style={{ margin: '0 0 8px', borderColor: 'var(--amber)' }}>تنبيه: إن كان هذا البيع صدرت له فاتورة من نقطة البيع (الكاشير) فهذا الخيار يُصدر <b>رقم فاتورة ثانيًا</b> لنفس التوريد. فاتورة الكاشير هي الفاتورة — والبيع الآجل من الكاشير يُتابَع من «ذمم الكاشير» أدناه وسندات القبض، لا من هنا.</div>}
          <div className="lbl" style={{ margin: '4px 0 6px' }}>البنود — السعر قبل الضريبة</div>
          {f.soId && <div className="hint" data-si-fromso style={{ marginBottom: 6 }}>{'فاتورة من أمر البيع ' + f.soNo + ': الأصناف بالكمية المسلَّمة غير المفوترة والخدمات بالمطلوبة — لا تمس المخزون (التسليم خصمه وقيّد تكلفته).'}</div>}
          {itOn && !f.inClosing && !f.soId && <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }} data-si-wh>
            {whOn(org) ? <Field label="المستودع (للبنود المربوطة بأصناف)"><select className="sel" aria-label="مستودع الفاتورة" value={fWh(f)} onChange={e => setF(x => ({ ...x, whId: e.target.value }))}>
              {whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field> : null}
            <span className="hint">اختر الصنف لبند يُخصم من المخزون؛ البند بلا صنف (خدمة أو نص حر) لا يمس المخزون.</span></div>}
          {itOn && f.inClosing && <div className="hint" data-si-noinv style={{ marginBottom: 6 }}>البيع المسجّل في إغلاق الوردية لا يُخصم من المخزون هنا.</div>}
          {itOn && !f.inClosing && !f.soId && (() => { const NC = siNegCheck(org, ops, fWh(f), f.lines, me, !!f.negOk); const W = NC.neg; if (!W.length) return null; const warnOnly = NC.mode === 'warn';
            return <div className="note" data-si-neg data-si-neg-mode={NC.mode} role={warnOnly ? undefined : 'alert'} style={{ marginBottom: 6, borderColor: warnOnly ? 'var(--amber)' : 'var(--rose)' }}>
              <div><b>{warnOnly ? 'تنبيه (لا يمنع الإصدار): الكمية أكبر من المتاح في' : 'لا يُصدر: الكمية أكبر من المتاح في'}</b> <span>{whName(org, fWh(f))}</span></div>
              <ul style={{ margin: '4px 0', paddingInlineStart: 18 }}>{W.map(w => <li key={w.itemId}><b>{itName(w.itemId)}</b><span>: المطلوب</span> <span className="num">{w.need}</span> <span>والمتاح</span> <span className="num">{w.avail}</span></li>)}</ul>
              <div style={{ fontSize: 11.5 }}>{warnOnly ? 'سيصبح الرصيد سالبًا حتى تُسجَّل التوريدات أو الجرد.' : NC.canOverride ? 'سجّل التوريد أو الجرد أولًا، أو أكّد التجاوز أدناه.' : 'سجّل التوريد أو الجرد أولًا، أو اطلب من مسؤول النظام.'}</div>
              {NC.canOverride && <label style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'flex-start', marginTop: 6, fontSize: 12, cursor: 'pointer' }} data-si-negok>
                <input type="checkbox" style={{ flex: 'none', marginTop: 2 }} checked={!!f.negOk} onChange={e => setF(x => ({ ...x, negOk: e.target.checked }))} /><span style={{ flex: 1, minWidth: 0 }}>أؤكد الإصدار رغم نقص الرصيد (مسؤول النظام — يُسجَّل في سجل التدقيق)</span></label>}
            </div>; })()}
          {f.copyOf && <div className="hint" data-copyhint style={{ marginBottom: 6 }}>نسخة من فاتورة سابقة — راجع البنود والتاريخ قبل الإصدار</div>}
          {(f.lines || []).map((l, i) => { const k = lineCalc(l); return (
            <div key={i} className="row" style={{ gap: 7, marginBottom: 7, flexWrap: 'wrap', alignItems: 'center' }} data-rowgrp="si" data-rowi={i}>
              {!f.soId && <RowGrip grp="si" i={i} n={f.lines.length} onMove={(a, b) => setF(z => ({ ...z, lines: moveIdx(z.lines, a, b) }))} />}
              {itOn && !f.soId && <ItemPick items={sItems} value={l.itemId || ''} label={'صنف البند ' + (i + 1)} onChange={(id) => pickItem(i, id)} style={{ flex: '2 1 240px' }} />}
              <input className="inp" style={{ flex: 2, minWidth: 170, ...(f.soId ? RO : {}) }} readOnly={!!f.soId} data-si-ro={f.soId ? '1' : undefined} placeholder="البيان (وجبات، تموين حفل…)" value={l.desc} onChange={e => setF(x => ({ ...x, lines: x.lines.map((z, j) => j === i ? { ...z, desc: e.target.value } : z) }))} />
              <input className="inp n" style={{ width: 80 }} inputMode="decimal" placeholder="الكمية" data-si-qty={i} title={f.soId ? 'الحد ' + l.max : undefined} value={l.qty} onChange={e => setF(x => ({ ...x, lines: x.lines.map((z, j) => j === i ? { ...z, qty: e.target.value.replace(/[^\d.]/g, '') } : z) }))} />
              {itOn && l.itemId && (() => { const F = siItemFill(org, l.itemId) || {}; return (F.unit || F.img) ? <span className="row" data-si-unit style={{ gap: 4, alignItems: 'center', fontSize: 11.5, color: 'var(--faint)' }}>
                {F.img ? <img src={F.img} alt="" width={28} height={28} data-si-thumb style={{ borderRadius: 6, objectFit: 'cover' }} /> : null}{F.unit ? <span>{F.unit}</span> : null}</span> : null; })()}
              <input className="inp n" style={{ width: 100, ...(f.soId ? RO : {}) }} inputMode="decimal" readOnly={!!f.soId} placeholder="سعر الوحدة" value={l.price} onChange={e => setF(x => ({ ...x, lines: x.lines.map((z, j) => j === i ? { ...z, price: e.target.value.replace(/[^\d.]/g, '') } : z) }))} />
              <select className="sel" style={{ width: 90 }} disabled={!!f.soId} value={l.vatRate} onChange={e => setF(x => ({ ...x, lines: x.lines.map((z, j) => j === i ? { ...z, vatRate: e.target.value } : z) }))}>
                {[...new Set([String(vatRate), '15', '0'])].map(v => <option key={v} value={v}>{v}%</option>)}</select>
              <span className="num" style={{ fontSize: 12, minWidth: 90, textAlign: 'end' }}>{money(k.net + k.vat)}</span>
              {f.lines.length > 1 && !f.soId && <button className="btn sm gh" onClick={() => setF(x => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))}><X size={13} /></button>}
            </div>); })}
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            {f.soId ? <span /> : <button className="btn sm" onClick={() => setF(x => ({ ...x, lines: [...x.lines, { desc: '', qty: '1', price: '', vatRate: String(vatRate) }] }))}><Plus size={13} />بند</button>}
            <span className="badge b-brass">قبل الضريبة {money(T.net)} · الضريبة {money(T.vat)} · الإجمالي {money(T.total)}</span>
          </div>
          {f.soId && (() => { const A = advOf(f, T); if (!A.bal || !(A.bal.remaining.net > 0.004)) return null; const pre = r2(A.net + A.vat);
            const left = A.last ? r2(A.bal.remaining.net - A.net) : 0, short = left > 0.004, whyErr = short && f.advTried && !String(f.advShortWhy || '').trim();   // v56.326 (A1/D3)
            return <div className="note" data-si-adv-box style={{ marginTop: 8 }}>
              <div className="lbl" style={{ marginBottom: 6 }}>{'الخصم من الدفعة المقدمة — المتبقي غير المخصوم ' + money(A.bal.remaining.net) + ' قبل الضريبة'}</div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <Field label="الصافي المخصوم (قبل الضريبة)"><input className="inp n" inputMode="decimal" aria-label="صافي الخصم من المقدم" data-si-adv-net value={f.advNet != null ? f.advNet : String(A.sug)} onChange={e => { const v = e.target.value.replace(/[^\d.]/g, ''); setF(x => ({ ...x, advNet: v })); }} style={{ width: 140, minHeight: 44 }} /></Field>
                {f.advNet != null && <button type="button" className="btn sm gh" data-si-adv-sug style={{ minHeight: 44 }} onClick={() => setF(x => { const { advNet, ...y } = x; return y; })}>{'المقترح ' + money(A.sug)}</button>}
                {!short && <span className="hint">{A.last ? 'آخر فاتورة على الأمر: تُخصم بقية المقدم بالضبط.' : 'المقترح: نسبة المقدم من الأمر × صافي هذه الفاتورة.'}</span>}
              </div>
              {short && <div data-si-adv-short style={{ marginTop: 8 }}>
                <div className="row" role="alert" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap', fontWeight: 700, fontSize: 12.5 }}><AlertTriangle size={15} color="var(--amber)" style={{ flexShrink: 0, marginTop: 3 }} /><span style={{ flex: 1, minWidth: 0 }}>{'آخر فاتورة على الأمر ويبقى من المقدم ' + money(left) + ' قبل الضريبة غير مخصوم — يبقى في 2108 حتى يُرد أو يُنقل.'}</span></div>
                <Field label="سبب عدم خصم الباقي (إلزامي)"><input className="inp" aria-label="سبب عدم خصم باقي المقدم" data-si-adv-why aria-invalid={whyErr} aria-describedby={whyErr ? 'si-adv-why-err' : undefined} value={f.advShortWhy || ''} onChange={e => setF(x => ({ ...x, advShortWhy: e.target.value }))} style={{ minHeight: 44, ...(whyErr ? { borderColor: 'var(--rose)' } : {}) }} /></Field>
                {whyErr && <div id="si-adv-why-err" role="alert" style={{ color: 'var(--rose)', fontSize: 12, marginTop: 4 }}>اكتب السبب</div>}
              </div>}
              <div data-si-adv-sum style={{ marginTop: 6, display: 'grid', gap: 2, fontSize: 12.5, maxWidth: 360, marginInlineStart: 'auto' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><span>الإجمالي شامل الضريبة</span><span className="num">{money(T.total)}</span></div>
                <div className="row" style={{ justifyContent: 'space-between' }}><span>{'يُخصم: دفعة مقدمة (الضريبة ' + money(A.vat) + ')'}</span><span className="num" data-si-adv-ded>{'(' + money(pre) + ')'}</span></div>
                <div className="row" style={{ justifyContent: 'space-between', fontWeight: 700 }}><span>المبلغ المستحق</span><span className="num" data-si-adv-due>{money(r2(T.total - pre))}</span></div>
              </div>
            </div>; })()}
          <PeriodDistribution invoice value={f.distribution} plan={invoicePlan} money={money}
            onChange={distribution => setF(x => ({ ...x, distribution }))} />
          {!tax.enabled && <div className="note" style={{ marginTop: 8 }}>ضريبة القيمة المضافة غير مفعّلة في المنصة — تُصدر الفاتورة بنسبة 0% ما لم تختر نسبة للبند.</div>}
        </Modal>
      )}

      {rc && (() => { const x = byId(rc.id); return (
        <Modal title={'تحصيل — ' + x.no + ' · ' + ((x.buyer || {}).name || '')} icon={Banknote} onClose={() => setRc(null)}
          foot={<><button className="btn gh" onClick={() => setRc(null)}>إلغاء</button><button className="btn pri" onClick={saveRc}><Check size={14} />تسجيل التحصيل</button></>}>
          <div className="mono-b" style={{ marginBottom: 10 }}><span>المتبقي</span><span className="num">{money(siRem(ops, x))}</span></div>
          <div className="grid g3">
            <Num label="المبلغ" value={rc.amount} onChange={v => setRc(r => ({ ...r, amount: v }))} />
            <Field label="التاريخ"><input type="date" className="inp" value={rc.date} onChange={e => setRc(r => ({ ...r, date: e.target.value }))} /></Field>
            <Field label="أُودِع في"><select className="sel" value={rc.fund} onChange={e => setRc(r => ({ ...r, fund: e.target.value }))}>{fundOpts}</select></Field>
          </div>
          <Field label="خصم تعجيل سداد ممنوح (اختياري، شامل الضريبة)"><input className="inp n" inputMode="decimal" aria-label="خصم ممنوح" value={rc.disc || ''} onChange={e => { const v = e.target.value.replace(/[^\d.]/g, ''); setRc(r => ({ ...r, disc: v, amount: String(Math.max(0, r2(siRem(ops, x) - (Number(v) || 0)))) })); }} />
            {Number(rc.disc) > 0 && <div className="hint" data-rcdisc>يصدر إشعار دائن ضريبي بالخصم مرتبط بالفاتورة، ويخفض ضريبة المخرجات {money(r2(Number(rc.disc) * (Number(x.vat) || 0) / (x.total || 1)))}.</div>}</Field>
        </Modal>); })()}

      {cn && (() => { const o = byId(cn.id); const already = all.filter(c => c.kind === 'credit' && c.refId === o.id); return (
        <Modal title={'إشعار دائن عن ' + o.no} icon={FileText} onClose={() => setCn(null)}
          foot={<><button className="btn gh" onClick={() => setCn(null)}>إلغاء</button><button className="btn pri" onClick={saveCn}><Check size={14} />إصدار الإشعار</button></>}>
          <div className="grid g2">
            <Field label="التاريخ"><input type="date" className="inp" value={cn.date} onChange={e => setCn(r => ({ ...r, date: e.target.value }))} /></Field>
            <Field label="السبب"><input className="inp" value={cn.reason} placeholder="مرتجع، خطأ في السعر، إلغاء…" onChange={e => setCn(r => ({ ...r, reason: e.target.value }))} /></Field>
            {o.terms === 'credit' && <Field label="التسوية"><select className="sel" value={cn.settle} onChange={e => setCn(r => ({ ...r, settle: e.target.value }))}><option value="credit">تخفيض ذمة العميل</option><option value="cash">رد نقدي للعميل</option></select></Field>}
            {(o.terms !== 'credit' || cn.settle === 'cash') && !o.inClosing && <Field label="يُرد من"><select className="sel" value={cn.fund} onChange={e => setCn(r => ({ ...r, fund: e.target.value }))}>{fundOpts}</select></Field>}
          </div>
          {siCnHasLinked(org, all, o) && <div data-cn-stock style={{ marginBottom: 8 }}>
            <label style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'center', fontSize: 12.5, cursor: 'pointer' }}><input type="checkbox" style={{ flex: 'none' }} data-cn-restock checked={cn.restock !== false} onChange={e => setCn(r => ({ ...r, restock: e.target.checked }))} /><span>إرجاع البضاعة للمستودع</span></label>
            <div className="hint">{cn.restock !== false ? 'الكمية المرتجعة من البنود المربوطة بأصناف تعود إلى' : 'بلا إرجاع: الإشعار يعكس البيع والضريبة فقط ولا يمس المخزون (خطأ في السعر، أو بضاعة تالفة لم تُستلم).'}{cn.restock !== false && <> <span>{whName(org, siRootWh(o))}</span> <span>بتكلفة البيع الأصلية.</span></>}</div></div>}
          {o.lines.map((l, i) => { const back = sum(already, c => ((c.lines || []).find(z => z.src === i) || {}).qty || 0); const can = Math.max(0, l.qty - back); return (
            <div key={i} className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 2, minWidth: 150, fontSize: 12.5 }}>{l.desc}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>الكمية {l.qty} · أُشعر سابقًا {back} · المتاح {can} · بسعر {money(l.price)}</div></div>
              <input className="inp n" style={{ width: 110 }} inputMode="decimal" placeholder="الكمية" disabled={can <= 0} value={cn.qtys[i]} onChange={e => setCn(r => ({ ...r, qtys: r.qtys.map((z, j) => j === i ? e.target.value.replace(/[^\d.]/g, '') : z) }))} />
              <button className="btn sm gh" disabled={can <= 0} onClick={() => setCn(r => ({ ...r, qtys: r.qtys.map((z, j) => j === i ? String(can) : z) }))}>الكل</button>
            </div>); })}
          <div className="note">الإشعار الدائن يعكس البيع والضريبة بالكميات المختارة، ولا يتجاوز ما لم يُشعَر به سابقًا.</div>
        </Modal>); })()}

      {dn && (() => { const o = byId(dn.id); const DT = (() => { const n = r2(sum(dn.lines, l => r2(l.amount))), v = r2(sum(dn.lines, l => r2(r2(l.amount) * (Number(l.vatRate) || 0) / 100))); return { n, v, t: r2(n + v) }; })(); return (
        <Modal title={'إشعار مدين عن ' + o.no} icon={FileText} onClose={() => setDn(null)}
          foot={<><button className="btn gh" onClick={() => setDn(null)}>إلغاء</button><button className="btn pri" data-dn-save onClick={saveDn}><Check size={14} />إصدار الإشعار</button></>}>
          <div className="grid g2">
            <Field label="التاريخ"><input type="date" className="inp" value={dn.date} onChange={e => setDn(r => ({ ...r, date: e.target.value }))} /></Field>
            <Field label="السبب"><input className="inp" aria-label="سبب الإشعار المدين" value={dn.reason} placeholder="فرق سعر، رسوم توصيل، خطأ بالنقص…" onChange={e => setDn(r => ({ ...r, reason: e.target.value }))} /></Field>
            {o.customerKey && <Field label="التسوية"><select className="sel" value={dn.settle} onChange={e => setDn(r => ({ ...r, settle: e.target.value }))}><option value="credit">على ذمة العميل (آجل)</option><option value="cash">تحصيل فوري</option></select></Field>}
            {(!o.customerKey || dn.settle === 'cash') && <Field label="يُحصَّل إلى"><select className="sel" value={dn.fund} onChange={e => setDn(r => ({ ...r, fund: e.target.value }))}>{fundOpts}</select></Field>}
          </div>
          {dn.lines.map((l, i) => (
            <div key={i} className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }} data-rowgrp="dn" data-rowi={i}>
              <RowGrip grp="dn" i={i} n={dn.lines.length} onMove={(a, b) => setDn(r => ({ ...r, lines: moveIdx(r.lines, a, b) }))} />
              <input className="inp" style={{ flex: 2, minWidth: 150 }} placeholder="البيان" value={l.desc} onChange={e => setDn(r => ({ ...r, lines: r.lines.map((z, j) => j === i ? { ...z, desc: e.target.value } : z) }))} />
              <input className="inp n" style={{ width: 120 }} inputMode="decimal" aria-label="مبلغ الزيادة قبل الضريبة" placeholder="قبل الضريبة" value={l.amount} onChange={e => setDn(r => ({ ...r, lines: r.lines.map((z, j) => j === i ? { ...z, amount: e.target.value.replace(/[^\d.]/g, '') } : z) }))} />
              <select className="sel" style={{ width: 90 }} value={l.vatRate} onChange={e => setDn(r => ({ ...r, lines: r.lines.map((z, j) => j === i ? { ...z, vatRate: e.target.value } : z) }))}><option value="15">15%</option><option value="0">0%</option></select>
              {dn.lines.length > 1 && <button className="btn sm gh" onClick={() => setDn(r => ({ ...r, lines: r.lines.filter((_, j) => j !== i) }))}><X size={12} /></button>}
            </div>))}
          <button className="btn sm gh" onClick={() => setDn(r => ({ ...r, lines: [...r.lines, { desc: '', amount: '', vatRate: '15' }] }))}><Plus size={12} />بند</button>
          <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}><span className="badge b-dim">قبل الضريبة {money(DT.n)}</span><span className="badge b-dim">الضريبة {money(DT.v)}</span><span className="badge b-sky" data-dn-total>الإجمالي {money(DT.t)}</span></div>
          <div className="note">الإشعار المدين يزيد قيمة الفاتورة الأصلية (إيراد + ضريبة مخرجات) ويُرقَّم في سجل الفواتير المتسلسل نفسه.</div>
        </Modal>); })()}
      {cv && (() => { const x = byId(cv.id); const c = custOf(cv.key); const e0 = x ? siConvCheck(org, ops, x, c, cv.date) : 'الفاتورة غير موجودة'; return (
        <Modal title={'تحويل ' + (x ? x.no : '') + ' إلى فاتورة ضريبية'} icon={FileText} onClose={() => setCv(null)}
          foot={<><button className="btn gh" onClick={() => setCv(null)}>إلغاء</button><button className="btn pri" data-siconv-save disabled={!!e0} onClick={saveCv}><Check size={14} />إصدار الإشعار والفاتورة</button></>}>
          <div className="grid g2">
            <Field label="العميل المسجّل (رقم ضريبي وعنوان وطني)"><PartyPick org={org} parties={customers.filter(c0 => (c0.tax || '').trim() || c0.key === cv.key)} value={cv.key} disabled={!!(x && x.terms === 'credit')} onChange={_k => setCv(z => ({ ...z, key: _k }))} showVat ariaLabel="عميل الفاتورة الضريبية" emptyLabel="— اختر العميل —" dataTag="si-conv"><select className="sel" aria-label="عميل الفاتورة الضريبية" value={cv.key} disabled={x && x.terms === 'credit'} onChange={e => setCv(z => ({ ...z, key: e.target.value }))}>
              <option value="">— اختر العميل —</option>{customers.filter(c0 => (c0.tax || '').trim() || c0.key === cv.key).map(c0 => <option key={c0.key} value={c0.key}>{c0.name}{c0.tax ? ' — ' + c0.tax : ''}</option>)}</select></PartyPick></Field>
            <Field label="تاريخ الإصدار"><input type="date" className="inp" aria-label="تاريخ التحويل" value={cv.date} onChange={e => setCv(z => ({ ...z, date: e.target.value }))} /></Field>
          </div>
          {x && <div className="note" data-siconv-note>يصدر <b>إشعار دائن كامل</b> عن المبسّطة {x.no} بسبب «{SI_CONV_REASON}»، و<b>فاتورة ضريبية جديدة</b> بالبنود والمبالغ نفسها ({money(x.total)}) و{x.terms === 'credit' ? 'آجلة على العميل نفسه بالاستحقاق نفسه' : 'نقدية على الحساب نفسه'} — مرتبطتان، وصافي الأثر على الإيراد والضريبة صفر. المبسّطة نفسها لا تُعدَّل.</div>}
          {e0 && cv.key && <div className="badge b-rose" style={{ whiteSpace: 'normal', marginTop: 6 }} data-siconv-err>{e0}</div>}
          {x && x.terms === 'credit' && <div className="hint">الفاتورة الآجلة تُحوَّل للعميل نفسه فقط (أكمل رقمه الضريبي وعنوانه من جهات الاتصال).</div>}
          {x && x.terms !== 'credit' && !customers.some(c0 => (c0.tax || '').trim()) && <div className="hint" data-siconv-nocust>لا يوجد عميل مسجّل برقم ضريبي بعد، لذلك القائمة فارغة. أضف العميل ببطاقته (الرقم الضريبي والعنوان الوطني)، أو أكمل بياناته من «جهات الاتصال».</div>}
          {x && x.terms !== 'credit' && <QuickAddPartner org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} kind="cust" onCreated={(k) => setCv(z => ({ ...z, key: k }))} />}
        </Modal>); })()}
    </div>
  );
}
