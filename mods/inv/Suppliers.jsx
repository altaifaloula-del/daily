/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import { lineVariance, currentInspection } from '../../operations-review.js';
import { OperationsReview } from './OperationsReview.jsx';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ProdBrowseBar } from '../ui/ProductBrowser.jsx';   // v56.371
import { Upload, Truck, FileBarChart, ChevronDown, Printer, FileText, Building2, ClipboardCheck, Users, Plus, AlertTriangle, CalendarDays, Trash2, Check, X, Banknote, Sparkles } from 'lucide-react';
import { coaCtlCodes, aiSvcCtl } from '../../App.jsx';   // v56.234 حسابات الرقابة
import { ui3On } from '../../App.jsx';   // v56.229: «طباعة وتصدير» بدل «التقارير» في مُتوازن (لا يلتبس بقائمة التقارير في الشريط)
import { poNeedsAppr, wfOn, wfState, wfCanAct, wfApprove } from '../../App.jsx';   // v49.5 مسارات الاعتماد
import { deptOn, deptList, DEPT_SHARED } from '../../App.jsx';   // v56.27 E4
import { docNoOn, docNoPer, docNoNext, docCodesOn } from '../../je-core.js';   // v56.144 سياسة الترقيم
import { whtPayBlock } from '../../App.jsx';   // v56.47 (E7) المورد غير المقيم يُسدَّد بسند الصرف فقط
import { rcmSupOf, rcmApply, rcmRate, rcmInvAcc } from '../../App.jsx';
import { aiInvOn, aiInvCheck, aiInvEdited, AI_INV_ROLES, AI_INV_FIELD_AR, aiHeaders } from '../../App.jsx';
import { qrReadOn, zatcaQrParse } from '../../App.jsx';   // v56.345 قراءة رمز QR الضريبي على الجهاز   // v56.55 (البند F) قراءة فاتورة المورد كمقترح
import { aiSvcCheck, aiSvcAccList, aiSvcLinesEdited, whtSupOf } from '../../App.jsx';
import { invRemCtx, invOpenRem, invLegacyBlockMsg, supPayStale, closingPayStale } from '../../App.jsx';
import { payVoidOn, payVoidCheck, payVoidApply, payDateCheck, jeOwner } from '../../App.jsx';   // v56.116 إلغاء دفعة مورد وتعديلها (معطّل افتراضيًا)   // v56.67 (قرار المجلس 9) المتبقي الموحّد
import { finImmutOn, FI_MSG, fiReallocApply, fiCanVoid, FI_ROLE_MSG } from '../../App.jsx';   // v56.79 قرار المالك O1: السداد المركزي ثابت بعد إنشائه
import { invDelUnlink, invDelUnlinkTxt, invHasStockLink, invStockLinkMsg } from '../../App.jsx';   // v56.91 حذف فاتورة مربوطة باستلام يفك الربط
import { invPaidSum } from '../../App.jsx';   // v56.66 كل الدفعات (ومنها سند الصرف) لا paidAmount وحده   // v56.57 قراءة فاتورة الخدمات والمصروفات كمقترح

/** رابط قراءة الفاتورة على خادم المنصة — يُشتق من VITE_AI_ENDPOINT أو VITE_ZATCA_ENDPOINT كبقية مسارات الذكاء الاصطناعي */
const aiInvUrl = () => { const E = import.meta.env || {};
  return (E.VITE_AI_ENDPOINT && /\/analyze\/?$/.test(E.VITE_AI_ENDPOINT) ? String(E.VITE_AI_ENDPOINT).replace(/\/analyze\/?$/, '/invoice-read') : '') || (E.VITE_ZATCA_ENDPOINT ? String(E.VITE_ZATCA_ENDPOINT).replace(/\/+$/, '') + '/api/ai/invoice-read' : ''); };   // v56.51 (1) الاحتساب العكسي على خدمات غير المقيم
import { canEditRec, autoCfgOf, poSuggestions, DocLink, RowGrip, moveIdx, projList, uomOf, uomOk, lineUnits, lineFac, UomSelect, DupInvHint, Field, Kpi, LOCK_MSG, MAIN_WH, Modal, Num, ROLES, SectionNav, arDate, branchBanks, closingInvoices, isStocked, isoD, itemType, money, nowISO, pFactor, payTotal, periodLocked, printA4, purKey, q3, _xe, roleEdit, rolePost, buildAccounting, INV_BILLERS, itemsSeq, vatNoOk, supVatOf, ItemPick, roleHasTab, stockByWh, sum, supplierPrices, today, uid, whName, whOf, whOn, poWhOf, brSigCheck, signoff, signDecision, sigFailMsg, pjBackfill, pjMissing, INV_CLS, invCls } from '../../App.jsx';
import { cloud, bfKey } from '../../storage';
import { ExpImport } from './ExpImport.jsx';   // v53.1
import { PurchaseCfgEditor } from './PurchaseCfg.jsx';   // v56.74 نموذج إعدادات المشتريات (مشترك مع إعدادات التطبيق)
import { SupInvApp } from '../shell/SupInvApp.jsx';
import { BudAlertBox } from './BudAlertBox.jsx';   // v56.211 BU-05
import { apNeedsAppr, apDraftDup, apApprOn } from '../../App.jsx';   // v56.173 (SP-02)
import { apDraftOn, sdList, sdNoTaken, sdMake, sdPosted } from '../../App.jsx';   // v56.232 مسودة فاتورة المورد ثم الترحيل
import { ApDrafts } from './ApDrafts.jsx';   // v56.173
import { pmPoVar, pmMatch, pmArchived, pmArchWhy, pmArchApply, pmBulkInvWhy } from '../../po-merge-core.js';
import { pmOn, pmWarnOn, pmCandidates, pmCheck, pmInvLink, pmPoIds, pmBilledElsewhere, pmApply, pmHold, pmReject, pmNoPoState, pmNoPoMsg } from '../../po-merge-core.js';   // v56.328 دمج أوامر الشراء في فاتورة واحدة (معطّل افتراضيًا)
import { poGrnsNotBilled, poRecvNotBilled } from '../../ui-shell.js';   // v56.93 قائمة «مستلم لم يُفوتر» بتعريف مؤشر «مستلَم غير مفوتر» نفسه (عرض فقط)
import { PoApp } from '../shell/PoApp.jsx';   // v56.90 الدفعة 1 — لا يُرسم إلا مع shell
import { ExplainRow, L as shvL } from '../shell/ShellV2.jsx';   // v56.87 «واجهة العمل v2» (shell-proto-87) — لا يُرسم إلا مع shell
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { supBalOn, supBalOf, buildPartners, printPartnerStatement, fiLive } from '../../App.jsx';   // v56.95 بطاقة رصيد المورد (org.purchaseCfg.supBal، معطّلة افتراضيًا)
import { SupBalCard } from './SupBalCard.jsx';
import { QuickAddPartner } from './QuickAddPartner.jsx';   // v56.217 «+ مورد جديد» من نموذج الفاتورة
import { PartyBalNote } from './PartyBalNote.jsx';   // v56.217 رصيد الطرف في النموذج
import { sodOn } from '../admin/SodCtlCard.jsx';   // v56.130 فصل المهام
import { landedOn } from '../../App.jsx';   // v56.131 التكاليف الإضافية للمشتريات (org.landedCfg.on، معطّلة افتراضيًا)
import { LandedModal } from './LandedCost.jsx';
import { PartyPick } from '../ui/PartyPick.jsx';   // v56.286 البحث بالاسم في قوائم الموردين (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)
import { AcctPick } from '../ui/AcctPick.jsx';   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)
import { curSymOn, fxCurList, curOptLabel } from '../../cur-sym.js';   // v56.342
const CashVouchersLazy = React.lazy(() => import('../acct/CashVouchers.jsx').then(m => ({ default: m.CashVouchers })));   // v56.95 نافذة سند الصرف القائمة نفسها — تُحمَّل عند طلبها فقط

export function Suppliers({ org, ops, me, myBranches, commit, commitOrg, say, setTab: goTab, billOnly, shell, pulse }) {
  // shell (نموذج «واجهة العمل v2» فقط): { tab, onTab } — التبويب من شريط القوائم العلوي. بدونه كما كان حرفيًا.
  const [tab0, setTab0] = useState('inv');
  const tab = (shell && shell.tab) || tab0, setTab = (shell && shell.onTab) || setTab0;
  /** شرح طويل: فقرة كما كانت، ومع shell سطر «عنوان + i» (التحذيرات والمبالغ تبقى ظاهرة دائمًا) */
  const expl = (title, children, style) => { const pk = (x) => (x && typeof x === 'object' && !React.isValidElement(x) && 'ar' in x ? x : { ar: x, en: x });
    const T = pk(title), B = pk(children); return shell ? <ExplainRow title={shvL(T.ar, T.en)}>{shvL(B.ar, B.en)}</ExplainRow> : <div className="note" style={style}>{B.ar}</div>; };
  const [repOpen, setRepOpen] = useState(false);    // v9.4 قائمة تقارير التطبيق
  const [lnd, setLnd] = useState(null); const lndPerpFrom0 = String(((org.purchaseCfg || {}).perpetualFrom) || '').slice(0, 7);   // v56.131
  const [pay, setPay] = useState(null); const [pdn, setPdn] = useState(null); const [disc, setDisc] = useState('');   // v47.4 الإشعار المدين للمشتريات والخصم المكتسب
  const [amt, setAmt] = useState(0);
  const [payDate, setPayDate] = useState('');   // v56.118: تاريخ الدفعة (فارغ = اليوم كما كان) — يظهر مع org.payVoid.on
  const [payFund, setPayFund] = useState('1201');   // v15.19: مصدر السداد — بنك (افتراضي) أو خزينة رئيسية
  const [newInv, setNewInv] = useState(null);        // نموذج فاتورة توريد (م4)
  const [poF, setPoF] = useState(null);              // نموذج أمر شراء
  const [recv, setRecv] = useState(null);            // نموذج استلام أمر
  const [showPrices, setShowPrices] = useState(false);
  const [ret, setRet] = useState(null);              // v30.9 مرتجع لمورد
  const [qc, setQc] = useState(null);                // v43.5 فحص استلام
  const [cv, setCv] = useState(null);                // v43.5 تحويل الاستلامات المفحوصة إلى فاتورة
  const [svc, setSvc] = useState(null);              // v43.5 فاتورة خدمات ومصروفات
  const [fxPay, setFxPay] = useState({ fc: '', rate: '' });   // v43.9 سداد بعملة أجنبية
  const ids = myBranches.map(b => b.id);
  // v28.2: فواتير المركز (بلا فرع، ومنها المستوردة من ميزان) تظهر للأدوار المركزية
  const invoices = (ops.invoices || []).filter(i => ids.includes(i.branchId) || (!i.branchId && ROLES[me.role]?.scope !== 'own'))
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const fixed = (ops.fixedExpenses || []).filter(f => ids.includes(f.branchId));
  const suppliers = org.suppliers || [];
  const canPay = ROLES[me.role]?.scope !== 'own';
  const [xi, setXi] = useState(false);   // v53.1 استيراد فواتير المصروفات
  // v45.1: إضافة صنف من باركود غير معروف — للمركز فقط (كصلاحية نموذج الأصناف: نطاق الكل عدا مراقب التكاليف)
  const canAddItem = ROLES[me.role]?.scope === 'all' && !ROLES[me.role]?.costCtl;

  // سدادات الفروع المرتبطة بالفواتير (من الإغلاقات المرحّلة/المعتمدة) — تُحتسب دون تعديل الفاتورة فلا ازدواج
  const branchPaid = (invId) => sum(
    (ops.closings || []).filter(c => c.status === 'submitted' || c.status === 'approved')
      .flatMap(c => (c.supplierPayments || []).filter(pm => pm.invoiceId === invId)), payTotal);
  // v28.2: سدادات مركزية مخصّصة على الفاتورة (alloc) — من دمج ميزان
  const allocPaid = useMemo(() => { const m = {}; (fiLive(ops).closingInvPays || []).forEach(x => (x.alloc || []).forEach(([id, v]) => { m[id] = (m[id] || 0) + (Number(v) || 0); })); return m; }, [ops.closingInvPays]);   // v56.95 (قرار المالك): الملغى لا يُعد مسدَّدًا — كما invRemCtx (fiLive)
  // v56.66: invPaidSum = paidAmount القديم + دفعات payments (سند الصرف يضيف دفعة فقط) — كان المسدَّد بسند يظهر غير مسدد هنا
  const invPaid = (i) => invPaidSum(i) + branchPaid(i.id) + (allocPaid[i.id] || 0);
  // v56.67 (قرار المجلس 9): المتبقي من دالة المحرك الموحّدة invOpenRem (نفس المعادلة في التنبيهات واللوحات والإغلاق وسند الصرف) فلا تختلف الشاشات
  const remCtx = useMemo(() => invRemCtx(ops), [ops.invoices, ops.closings, ops.closingInvPays]);
  const cnOf = (i) => (remCtx.cn[i.id] || 0);   // v30.9 مرتجعات مطبّقة على الفاتورة
  const invRem = (i) => invOpenRem(i, remCtx);   // v28.2: الإشعار الدائن لا يُعد فاتورة مفتوحة

  // v8.1: الفواتير المشتقة من الورديات (الآجلة المربوطة بموردين) + سداداتها المركزية
  const clInvs = closingInvoices(org, ops).filter(v => ids.includes(v.branchId));
  const cPaid = (refId) => sum((fiLive(ops).closingInvPays || []).filter(x => x.refId === refId), x => x.amount);   // v56.95 (قرار المالك): السداد المركزي الملغى لا يُخصم من متبقي فاتورة الوردية ولا من المسدَّد — كما invRemCtx وbuildPartners (fiLive)
  const cRem = (v) => Math.max(0, v.amount - cPaid(v.id));
  const allInvs = [
    ...invoices.map(i => ({ ...i, source: 'stored' })),
    ...clInvs
  ].sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const remOf = (x) => x.source === 'closing' ? cRem(x) : invRem(x);
  // v56.116: «تعديل» الدفعة = إلغاؤها ثم فتح نافذة السداد معبّأة بمبلغها ومصدرها على أحدث نسخة من الفاتورة (التاريخ تاريخ اليوم كأي سداد)
  const [copyReq, setCopyReq] = useState(null);
  useEffect(() => { if (!pay) setPayDate(''); }, [pay]);   // v56.118
  useEffect(() => { if (!copyReq) return; const fresh = allInvs.find(i => i.id === copyReq.invId); if (fresh && !(fresh.payments || []).some(x => x && x.id === copyReq.payId)) { setPay(fresh); setAmt(copyReq.amount); setPayFund(copyReq.fund || '1201'); setPayDate(copyReq.date || ''); setCopyReq(null); } }, [ops, copyReq]);   // eslint-disable-line
  const paidOf = (x) => x.source === 'closing' ? cPaid(x.id) : invPaid(x);

  const outstanding = sum(invoices, invRem) + sum(clInvs, cRem);
  const overdue = allInvs.filter(i => remOf(i) > 0 && i.dueDate < today());

  // v29.7: بحث في الفواتير (آلاف الفواتير المستوردة كانت تُعرض كلها دفعة واحدة بلا بحث)
  const [invQ, setInvQ] = useState('');
  const INV_CAP = 300;
  const [invCf, setInvCf] = useState('');   // v53.4: تفنيد المشتريات من المصروفات
  const clsTot = (() => { const m = { pur: [0, 0], exp: [0, 0], asset: [0, 0] }; allInvs.forEach(i => { const k = invCls(org, i); if (m[k]) { m[k][0]++; m[k][1] += Number(i.amount) || 0; } }); return m; })();
  const pjMiss = useMemo(() => pjMissing(invoices), [invoices]);
  const pjFill = async () => {
    if (!window.confirm('ترقيم ' + pjMiss + ' فاتورة برقم قيد ثابت؟ لا يغيّر أي مبلغ أو قيد، ويمكن البحث بالرقم بعدها.')) return;
    const ok = await commit(d => ({ ...d, invoices: pjBackfill(d.invoices || []) }), { actionType: 'update', targetType: 'invoice', targetId: 'pj-backfill', title: 'رقّم فواتير الموردين برقم قيد ثابت', details: pjMiss + ' فاتورة' });
    if (ok) say('تم ترقيم الفواتير برقم قيد ثابت ✓');
  };
  const invShown = (() => {
    const q = invQ.trim().toLowerCase();
    const base = invCf ? allInvs.filter(i => invCls(org, i) === invCf) : allInvs;
    const list = q ? base.filter(i => (String(i.invoiceNo || '') + ' ' + (i.supplierName || '') + ' ' + (i.mizanId || '') + ' ' + (i.jeNo || '') + ' ' + (i.importNo || '')).toLowerCase().includes(q)) : base;
    return { list: list.slice(0, INV_CAP), total: list.length };
  })();
  /* v56.95 (قرار المالك 2026-12-02) بطاقة رصيد المورد — معطّلة افتراضيًا (org.purchaseCfg.supBal). للأدوار المركزية الكاملة (نطاق «الكل») لأن رصيد الدفاتر على مستوى المنشأة.
     الشاشة القديمة: تظهر حين يطابق البحث اسم مورد واحد فقط. «واجهة العمل v2»: حين يحدد وسم «المورد» في البحث موردًا واحدًا (SupInvApp). */
  const sbView = supBalOn(org) && ROLES[me.role]?.scope === 'all';
  const [sbPvKey, setSbPvKey] = useState(null);
  const sbLegacyId = (() => { if (!sbView || shell || !invQ.trim()) return ''; const q = invQ.trim().toLowerCase(); const m = suppliers.filter(x => String(x.name || '').toLowerCase().includes(q)); return m.length === 1 ? m[0].id : ''; })();
  const sbLegacy = useMemo(() => sbLegacyId ? supBalOf(org, ops, sbLegacyId, today()) : null, [sbLegacyId, org, ops]);
  const sbRowsOf = (sid) => allInvs.filter(i => i.supplierId === sid && remOf(i) > 0).map(i => ({ ...i, rem: remOf(i) }));
  const sbProps = sbView ? { canPay, canPv: roleHasTab(me, 'treasury') && rolePost(me.role), canStmt: roleHasTab(me, 'partners') || roleHasTab(me, 'acct'),
    onPay: (r) => { const i = allInvs.find(x => x.id === r.id); if (!i) return; const rem = remOf(i); setPay(i); setAmt(rem); if (i.cur) setFxPay({ fc: String(fxRemFc(i)), rate: lastRate(i.cur) || String(i.fxRate || '') }); },
    onPvKey: (key) => setSbPvKey(key), onStmtKey: (key) => { const p = buildPartners(org, ops).find(x => x.key === key); if (p) printPartnerStatement(p, org); } } : null;
  const sbCard = (bal) => <SupBalCard bal={bal} rows={sbRowsOf(bal.id)} canPay={sbProps.canPay} onPay={sbProps.onPay} canPv={sbProps.canPv} onPv={() => sbProps.onPvKey(bal.key)} canStmt={sbProps.canStmt} onStmt={() => sbProps.onStmtKey(bal.key)} />;

  // v29.7: حذف فاتورة مورد مفردة (مكررة أو مستوردة خطأً) — كان الحذف متاحًا فقط لدفعة استيراد كاملة.
  // ضوابط: صلاحية التعديل، لا سداد مسجّل عليها من المنصة، ليست في شهر مقفل، تأكيد بكتابة رقمها، وسجل تدقيق بنسخة منها.
  // السدادات البنكية الموزّعة عليها (alloc) تنتقل لتوأمها (نفس المورد والتاريخ والمبلغ) إن وُجد، وإلا تبقى على المورد غير موزّعة.
  // v51.9: صلاحية تعديل/حذف الفواتير شخصية يحددها المسؤول (حسب الدور افتراضيًا)
  const canDelInv = (inv) => canEditRec(me, 'inv', inv);
  // v56.79 (قرار المالك 4): سداد مركزي غير ملغى موزَّع على الفاتورة ⇒ لا حذف، و«إعادة تخصيص» تلغيه وتنشئ مثله على الفاتورة المختارة (حفظ واحد)
  const invAllocPaid = (inv) => (ops.closingInvPays || []).some(p => Array.isArray(p.alloc) && p.alloc.some(([id]) => id === inv.id));
  const reallocInv = async (inv) => {
    if (!fiCanVoid(me.role)) return say(FI_ROLE_MSG, 'no');   // قرار المجلس (ج): المالك والمالية والإدارة العليا (O2)
    const no = window.prompt('إعادة تخصيص السداد المركزي الموزَّع على الفاتورة ' + (inv.invoiceNo || '') + ' إلى فاتورة أخرى للمورد نفسه.\nيُلغى السداد الحالي (يبقى أثره) ويُنشأ مثله بالمبلغ والتاريخ والمصدر نفسها على الفاتورة المختارة.\n\nاكتب رقم الفاتورة الهدف:', '');
    if (no == null) return;
    const tgt = (ops.invoices || []).find(x => x.id !== inv.id && x.supplierId === inv.supplierId && !x.creditNote && String(x.invoiceNo || '').trim() === String(no).trim());
    if (!tgt) return say('لا فاتورة بهذا الرقم للمورد نفسه', 'no');
    let n = 0;
    const ok = await commit(d => { const r = fiReallocApply(d, inv.id, tgt.id, me.name, undefined, tgt.invoiceNo); n = r.n; return r.next; },
      { actionType: 'update', targetType: 'expense', targetId: inv.id, title: 'أعاد تخصيص سداد مركزي إلى فاتورة أخرى', details: (inv.invoiceNo || '') + ' ← ' + (tgt.invoiceNo || '') });
    if (ok) say(n ? 'أُعيد تخصيص ' + n + ' سداد إلى الفاتورة ' + (tgt.invoiceNo || '') + ' ✓' : 'لا سداد مركزي على الفاتورة', n ? 'ok' : 'no');
  };
  const delInv = async (inv) => {
    if (!canDelInv(inv)) return say('لا تملك صلاحية حذف هذه الفاتورة — يحددها مسؤول النظام لكل مستخدم', 'no');
    if (invPaidSum(inv) > 0 || branchPaid(inv.id) > 0) return say(   // v56.66: والمسدَّدة بسند صرف (payments) لا تُحذف
      'على الفاتورة سداد مسجّل من المنصة — لا تُحذف. صحّحها بإشعار دائن أو قيد يدوي', 'no');
    if ((inv.voidedPayments || []).length) return say('على الفاتورة دفعات ملغاة يبقى سجلها ظاهرًا — لا تُحذف الفاتورة. صحّحها بإشعار دائن أو قيد يدوي', 'no');   // v56.116: قرار المالك «يبقى السجل ظاهرًا»
    const d0 = (inv.date || inv.createdAt || inv.dueDate || '').slice(0, 10);
    if (periodLocked(org, d0)) return say(LOCK_MSG(d0), 'no');
    // v56.79 (O1): نقل التخصيص يعدّل سدادًا مركزيًا ثابتًا — مفعّلًا لا تُحذف فاتورة موزَّع عليها سداد مركزي (ألغِ السداد أو صحّحها بإشعار دائن)
    if (finImmutOn(org) && invAllocPaid(inv)) return say('على الفاتورة سداد مركزي موزَّع — ' + FI_MSG + '. انقله بـ«إعادة تخصيص» أو صحّحها بإشعار دائن', 'no');
    // v56.91 (قرار المالك 3): فاتورة تحمل حركاتُ المخزون رقمَها (استلام مباشر مطابق أو فاتورة يدوية بأصناف مخزنية) — قيدها وحده يرسملها؛ حذفها يُسقط رسملة المخزون
    if (invHasStockLink(ops, inv.id)) return say(invStockLinkMsg(inv), 'no');
    const twin = invoices.find(x => x.id !== inv.id && x.supplierId === inv.supplierId && (x.date || '').slice(0, 10) === d0 && Math.abs((x.amount || 0) - (inv.amount || 0)) < 0.005);
    // v56.91 (قرار المالك 1): الربط بالاستلامات يُفك في الحفظ نفسه فيعود الاستلام «مستلم لم يُفوتر» ويتفق مع 2105 — ولو وُجد توأم (نقل الربط إليه معلّق على قرار المالك)
    const ulk = invDelUnlinkTxt(invDelUnlink(ops, inv.id).hits);
    const typed = window.prompt('حذف فاتورة ' + (inv.invoiceNo || '') + ' — ' + (inv.supplierName || '') + ' بمبلغ ' + money(inv.amount) + ' بتاريخ ' + d0
      + (twin ? '\nتوأمها المطابق: ' + (twin.invoiceNo || '') + ' (تنتقل إليه السدادات الموزّعة على هذه)' : '\nلا توجد فاتورة مطابقة لنفس المورد والتاريخ والمبلغ')
      + (ulk ? '\nمربوطة بأمر شراء — يُفك ربطها فتعود استلاماتها «مستلم لم يُفوتر»: ' + ulk + (twin ? ' (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)' : '') : '')
      + (ulk && twin ? '\nللتسوية بعد الحذف: قيد يدوي مدين 2105 (بضاعة مستلمة لم تُفوتر) / دائن حساب الفاتورة المطابقة — توجيه فقط، لا قيد آلي' : '')
      + '\n\nللتأكيد اكتب رقم الفاتورة: ' + (inv.invoiceNo || ''));
    if ((typed || '').trim() !== String(inv.invoiceNo || '').trim()) return say('أُلغي الحذف — لم يتغير شيء', 'no');
    const snapshot = JSON.stringify({ id: inv.id, invoiceNo: inv.invoiceNo, supplierName: inv.supplierName, amount: inv.amount, vatAmt: inv.vatAmt, date: d0, mizanId: inv.mizanId || '', mizanBatch: inv.mizanBatch || '', lines: (inv.lines || inv.expLines || []).map(l => [l.itemId || l.desc || l.accCode || '', Number(l.qty) || 0, Math.round((Number(l.net) || 0) * 100) / 100]) }).slice(0, 1800);
    let delErr = '';
    const ok = await commit(d => { delErr = ''; const x = (d.invoices || []).find(y => y.id === inv.id);   // v56.234 (المراجعة): إعادة الفحص على البيانات الحية داخل الحفظ
      if (!x) { delErr = 'الفاتورة لم تعد موجودة — حدّث الشاشة'; return d; }
      if (invPaidSum(x) > 0 || (x.voidedPayments || []).length || (d.closings || []).some(c => (c.status === 'submitted' || c.status === 'approved') && (c.supplierPayments || []).some(pm => pm.invoiceId === inv.id))) { delErr = 'سُجّل عليها سداد بعد فتح الشاشة'; return d; }
      if (invHasStockLink(d, inv.id)) { delErr = invStockLinkMsg(x); return d; }
      if (finImmutOn(org) && (d.closingInvPays || []).some(p => Array.isArray(p.alloc) && p.alloc.some(([id]) => id === inv.id))) { delErr = 'على الفاتورة سداد مركزي موزَّع'; return d; }
      return {
      ...invDelUnlink(d, inv.id).next,
      invoices: (d.invoices || []).filter(x => x.id !== inv.id),
      closingInvPays: (d.closingInvPays || []).map(p => Array.isArray(p.alloc) && p.alloc.some(([id]) => id === inv.id)
        ? { ...p, alloc: twin ? p.alloc.map(([id, v]) => [id === inv.id ? twin.id : id, v]) : p.alloc.filter(([id]) => id !== inv.id) }
        : p)
    }; }, { skip: () => !!delErr, actionType: 'delete', targetType: 'expense', targetId: inv.id, need: 'edit', perm: { kind: 'inv', rec: inv }, branchName: inv.branchName || '',
      title: 'حذف فاتورة مورد', details: snapshot + (ulk ? ' · فُكّ الربط: ' + ulk + (twin ? ' (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)' : '') : '') + (twin ? ' · السدادات الموزّعة إلى الفاتورة المطابقة: ' + (twin.invoiceNo || twin.id) : '') });
    if (delErr) return say('لم تُحذف — ' + delErr, 'no');
    if (ok) say('حُذفت الفاتورة ' + (inv.invoiceNo || '') + (twin ? ' ونُقلت سداداتها الموزّعة إلى ' + (twin.invoiceNo || '') : '') + (ulk ? ' وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: ' + ulk + (twin ? ' (لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)' : '') : '') + ' ✓');
  };

  // ===== م4: أوامر الشراء والفواتير =====
  const pos = (ops.purchaseOrders || []).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  // v30.5 — إعدادات المشتريات + الاعتماد + أسعار الموردين
  const pcfg = org.purchaseCfg || {};
  const apprLimit = Number(pcfg.approvalLimit) || 0;
  const alertPct = pcfg.priceAlertPct != null ? Number(pcfg.priceAlertPct) || 0 : 5;   // v37.6: الافتراضي 5% عن متوسط آخر 3 مشتريات
  const canApprovePo = !!(ROLES[me.role]?.approver || ROLES[me.role]?.admin);
  const canCfg = roleEdit(me.role);
  const [cfgF, setCfgF] = useState(null);
  const PRICES = useMemo(() => supplierPrices(ops), [ops]);
  const lastPriceOf = (itemId) => (PRICES[itemId] || [])[0] || null;
  // v37.7 — مرجع التنبيه: متوسط تكلفة الوحدة في آخر 3 مشتريات للصنف (أي مورد) — لا آخر سعر وحده
  const avg3Of = (itemId) => { const a = (PRICES[itemId] || []).slice(0, 3); return a.length ? { avg: Math.round(sum(a, r => r.unitCost) / a.length * 10000) / 10000, n: a.length } : null; };
  const priceWarn = (l) => { const it = items.find(x => x.id === l.itemId); const lp = lastPriceOf(l.itemId); const a3 = avg3Of(l.itemId); if (!it || !lp || !a3 || !(a3.avg > 0) || !(Number(l.price) > 0)) return null;
    const u = (Number(l.price) || 0) / (l.uom === 'p' ? pFactor(it) : 1); const pct = (u - a3.avg) / a3.avg * 100;
    return { u, lp, avg: a3.avg, n: a3.n, pct: Math.round(pct * 10) / 10, high: alertPct > 0 && pct > alertPct }; };
  const decidePo = async (p2, approve) => {
    if (approve && p2.priceAlert && p2.by === me.name && !ROLES[me.role]?.admin) return say('أمر بتنبيه سعر — يعتمده شخص غير منشئه', 'no');
    const note = approve ? '' : window.prompt('سبب رفض أمر الشراء ' + p2.poNo + ':'); if (!approve && note === null) return;
    // v49.5 — مسار الاعتماد المهيّأ: مستويات بالترتيب؛ الأمر يُفتح بعد آخر مستوى مطلوب
    const W = approve && wfOn(org, 'po') ? wfCanAct(org, 'po', p2, poTotal(p2), me) : null;
    if (W && !W.ok) return say(W.why, 'no');
    const sg = await signDecision('po', approve ? 'approve' : 'reject', p2, { branchId: '' });   // v40.0 توقيع موثّق
    if (!sg.ok) return say(sigFailMsg(sg, approve ? 'اعتماد أمر الشراء' : 'رفض أمر الشراء'), 'no');
    if (W && !W.last) {
      const ok = await commit(d => ({ ...d, purchaseOrders: (d.purchaseOrders || []).map(x => x.id === p2.id && x.status === 'pending' ? wfApprove(x, W.tier, me) : x) }),
        { actionType: 'approve', targetType: 'purchase_order', targetId: p2.id, need: 'post', title: 'اعتمد مستوى من أمر شراء — ' + W.tier.label, details: p2.poNo + ' · ' + money(poTotal(p2)) });
      if (ok) { const n = wfState(org, 'po', wfApprove(p2, W.tier, me), poTotal(p2)).next; say('اعتُمد «' + W.tier.label + '» ✓ — بانتظار «' + (n ? n.label : '') + '»'); } return;
    }
    if (await commit(d => ({ ...d, purchaseOrders: (d.purchaseOrders || []).map(x => x.id === p2.id && x.status === 'pending' ? { ...(W ? wfApprove(x, W.tier, me) : x), ...(sg.id ? { sigDecide: sg.id } : {}), status: approve ? 'open' : 'rejected', decidedBy: me.name, decidedAt: nowISO(), ...(note ? { rejectNote: note } : {}) } : x) }),
      { actionType: 'update', targetType: 'purchase_order', targetId: p2.id, need: 'post', title: (approve ? 'اعتمد' : 'رفض') + ' أمر شراء', details: p2.poNo + ' · ' + money(poTotal(p2)) + (note ? ' · ' + note : '') }) === false) return;
    say(approve ? 'اعتُمد أمر الشراء ✓' : 'رُفض أمر الشراء');
  };
  const items = org.items || [];
  const poTotal = (p2) => sum(p2.lines || [], l => (Number(l.qty) || 0) * (Number(l.price) || 0));
  const poRecvQty = (p2) => sum(p2.lines || [], l => Number(l.received) || 0);
  const remOfLine = (l) => Math.max(0, (Number(l.qty) || 0) - (Number(l.received) || 0) - (Number(l.inQc) || 0));   // v43.5: المتبقي = المطلوب − المقبول − قيد الفحص
  // v44.3 — استلامات الفروع المباشرة تُرحَّل تلقائيًا عند فتح المركز للمشتريات (الفرع لا يكتب المستند المركزي)
  const brRcvTried = useRef(new Set());
  const brRcvKey = (ops.poReceipts || []).filter(r => r.status === 'pending').map(r => r.id).join(',');
  // v44.3 (ث34): لا يُحوَّل طلب ولا يُرحَّل استلام إلا بتوقيع موثّق من مدير الفرع — حالة التوقيع لكل سجل معلّق
  const [brSig, setBrSig] = useState({});
  const brSigKey = [...(ops.purchaseReqs || []), ...(ops.poReceipts || [])].filter(x => x.status === 'pending').map(x => x.id + ':' + (x.sigSubmit || '')).join(',');
  useEffect(() => { if (!canPay || !brSigKey) return; let stop = false;
    (async () => { const out = {};
      for (const x of (ops.purchaseReqs || []).filter(y => y.status === 'pending')) out[x.id] = await brSigCheck('preq', x, me, ids);
      for (const x of (ops.poReceipts || []).filter(y => y.status === 'pending')) out[x.id] = await brSigCheck('prcv', x, me, ids);
      if (stop) return; setBrSig(out);
      for (const r of (ops.poReceipts || []).filter(x => x.status === 'pending')) { if (stop) return; if (out[r.id] !== 'ok' || brRcvTried.current.has(r.id)) continue; brRcvTried.current.add(r.id); await postBrRcv(r, true); } })();
    return () => { stop = true; }; }, [brSigKey]); // eslint-disable-line
  const SIG_WHY = { bad: 'بلا توقيع موثّق من مدير الفرع', wait: 'جارٍ التحقق من توقيع مدير الفرع' };
  const poAllRecv = (p2) => (p2.lines || []).every(l => (Number(l.received) || 0) >= (Number(l.qty) || 0));
  const nextPoNo = () => {
    if (docNoOn(org)) return docNoNext(ops.purchaseOrders, 'poNo', 'PO', today(), docNoPer(org));   // v56.144
    let mx = 0;
    (ops.purchaseOrders || []).forEach(x => { const m2 = /(\d+)$/.exec(x.poNo || ''); if (m2) mx = Math.max(mx, +m2[1]); });
    return 'PO-' + String(mx + 1).padStart(4, '0');
  };

  // v44.1 — فاتورة توريد يدوية ببنود أصناف (قرار المالك): المخزني يدخل المستودع ويُحدّث تكلفته، والاستهلاكي والخدمي مصروف
  const invLine = () => ({ itemId: '', qty: '', price: '', uom: '' });
  // v47.8 — نسخة مطابقة من فاتورة مورد: نفس المورد والأصناف والكميات والأسعار والفرع/المستودع، بتاريخ اليوم ورقم جديد، تُراجع ثم تُحفظ
  const invToForm = (i) => { if (i.kind === 'svc') return null;
    const dd = (i.dueDate && i.date) ? Math.max(0, Math.round((new Date(i.dueDate) - new Date(String(i.date).slice(0, 10))) / 864e5)) : 0;
    const due = (() => { const d = new Date(today() + 'T12:00:00'); d.setDate(d.getDate() + dd); return d.toISOString().slice(0, 10); })();
    return { supplierId: i.supplierId, invoiceNo: '', taxable: Math.abs(i.vatAmt || 0) > 0.004 || i.taxable === true, date: today(), dueDate: due, branchId: i.branchId || '', copyOf: i.id,
      ...(i.whId ? { whId: i.whId } : {}), ...(i.cur ? { cur: i.cur, rate: i.fxRate } : {}),
      lines: (i.lines || []).filter(l => l.itemId).map(l => { const q = Number(l.uomQty) || Number(l.qty) || 0; const base = l.fcNet != null ? l.fcNet : l.net;
        return { itemId: l.itemId, qty: String(q), price: q ? String(Math.round(base / q * 10000) / 10000) : '', uom: l.uomName || '', ...(l.note ? { note: l.note } : {}) }; }) }; };
  const svcToForm = (i) => ({ supplierId: i.supplierId, invoiceNo: '', date: today(), dueDate: today(), branchId: i.branchId || '', copyOf: i.id, ...(i.projectId ? { projectId: i.projectId } : {}), ...(i.deptId ? { deptId: i.deptId } : {}), ...(i.cur ? { cur: i.cur, rate: i.fxRate } : {}),
    lines: (i.expLines || []).map(l => ({ desc: l.desc, accCode: l.accCode, net: String(l.fcNet != null ? l.fcNet : l.net), taxable: Math.abs(l.vat || 0) > 0.004 })) });
  /* v56.232 المراجعة، وv56.234 (طلب المالك «صحح أي ثغرة»): فاتورة مرتبطة لا تُعاد بناؤها من النموذج — invToForm لا يحمل poId/grnRefs/grnRef،
     فإعادة بنائها تضاعف المخزون وتترك 2105 مفتوحًا، أو تيتّم سدادًا موزَّعًا أو إشعارًا أو تحميل تكاليف. o = ops (الشاشة) أو d (داخل الحفظ) */
  // فهرس للشاشة (المراجعة: الأداء) — يُحسب مرة لكل تغيّر في البيانات؛ وداخل الحفظ يُبنى من d
  const linkIdx = (O) => { const po = new Set(), alloc = new Set(), clp = new Set(), app = new Set(), lref = new Set(), lkey = new Set();
    (O.purchaseOrders || []).forEach(p => { if (p.invoiceId) po.add(p.invoiceId); (p.invoiceIds || []).forEach(x => po.add(x)); (p.grns || []).forEach(g => g && g.invoiceId && po.add(g.invoiceId)); });
    (O.closingInvPays || []).forEach(p => Array.isArray(p.alloc) && p.alloc.forEach(([id]) => alloc.add(id)));
    (O.closings || []).forEach(c => (c.supplierPayments || []).forEach(pm => pm && pm.invoiceId && clp.add(pm.invoiceId)));
    (O.invoices || []).forEach(x => { if (x.appliesTo) app.add(x.appliesTo); if (x.landed) { (x.landed.refs || []).forEach(r => lref.add(r)); (x.landed.rows || []).forEach(r => r && r.key && lkey.add(r.key)); } });
    const mv = {}; (O.stockMoves || []).forEach(m => m.invoiceId && (mv[m.invoiceId] = mv[m.invoiceId] || []).push('sm:' + m.id)); (O.whMoves || []).forEach(m => m.invoiceId && (mv[m.invoiceId] = mv[m.invoiceId] || []).push('wm:' + m.id));
    return { po, alloc, clp, app, lref, lkey, mv }; };
  const linkIdxScr = useMemo(() => linkIdx(ops), [ops.purchaseOrders, ops.closingInvPays, ops.closings, ops.invoices, ops.stockMoves, ops.whMoves]);   // eslint-disable-line
  const invLinkWhy = (i, o) => { const X = o ? linkIdx(o) : linkIdxScr;
    if (!i) return 'غير موجودة';
    if (i.poId || (i.grnRefs || []).length || i.auto || (i.lines || []).some(l => l && l.grnRef) || X.po.has(i.id)) return 'مرتبطة بأمر شراء أو استلام';
    if ((i.voidedPayments || []).length) return 'عليها دفعات ملغاة يبقى سجلها ظاهرًا';
    if (X.alloc.has(i.id)) return 'عليها سداد مركزي موزَّع';
    if (X.clp.has(i.id)) return 'عليها سداد في إغلاق فرع';
    if (X.app.has(i.id)) return 'عليها إشعار دائن أو مدين مطبّق';
    if (X.lref.has(i.id) || (X.mv[i.id] || []).some(k => X.lkey.has(k))) return 'وُزّعت عليها تكاليف إضافية';
    return '';
  };
  // v51.9 — تعديل فاتورة مورد غير مسددة في فترة مفتوحة: تُستبدل بفاتورة مصحّحة (بنودها وحركاتها المخزنية)، ويبقى أصلها في سجل التدقيق
  const invEditable = (i) => i && i.source === 'stored' && i.kind !== 'svc' && !i.creditNote && !i.supDebit && !i.cur && i.amount > 0
    && !(invPaidSum(i) > 0) && !(branchPaid(i.id) > 0)   // v56.66: والمسدَّدة بسند صرف لا تُعدَّل
    && !periodLocked(org, String(i.date || '').slice(0, 10)) && canEditRec(me, 'inv', i)
    && !invLinkWhy(i);   // v56.234: المرتبطة لا تُعدَّل بإعادة البناء — تُصحَّح بإشعار دائن/مدين
  const editInv = (i) => { if (!invEditable(i)) { const w = i && invLinkWhy(i); return say(w ? 'لا تُعدَّل هذه الفاتورة — ' + w + '. صحّحها بإشعار دائن أو مدين' : 'لا يمكن تعديل هذه الفاتورة (مسددة، أو فترة مقفلة، أو بلا صلاحية)', 'no'); }
    const f = invToForm(i); if (!f || !f.lines.length) return say('لا بنود أصناف في هذه الفاتورة لتعديلها', 'no');
    setNewInv({ ...f, copyOf: undefined, replaces: i.id, invoiceNo: i.invoiceNo || '', date: String(i.date || today()).slice(0, 10), dueDate: String(i.dueDate || i.date || today()).slice(0, 10) }); };
  const copyInv = (i) => { if (i.kind === 'svc') setSvc(svcToForm(i)); else { const f = invToForm(i); if (!f.lines.length) return say('لا بنود أصناف في هذه الفاتورة لنسخها', 'no'); setNewInv(f); } };
  const lastInvOf = (sid) => (ops.invoices || []).filter(i => i.supplierId === sid && !i.creditNote && !i.supDebit && i.kind !== 'svc' && (i.lines || []).some(l => l.itemId)).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  // v46.0: الصنف بوحدة غير معتمدة يُحدَّد له وحدة في السطر (baseU) وتُحفظ في بطاقته؛ وسطر الفاتورة بأي وحدة من مجموعته أو وحدة الشراء
  const invItem = (l) => { const it = items.find(x => x.id === l.itemId); return it && l.baseU && !uomOk(it) ? { ...it, unit: l.baseU } : it; };
  const invCalc = (f) => { const r2 = (n) => Math.round(n * 100) / 100; const fxR = isFx(f.cur) ? Number(f.rate) || 0 : 1;
    const ls = (f.lines || []).map(l => { const it = invItem(l); const q = Number(l.qty) || 0, pr = Number(l.price) || 0; const fac = it ? lineFac(it, l.uom) : 1; return { l, it, q, pr, fac, fcNet: r2(q * pr), net: r2(q * pr * fxR) }; }).filter(x => x.it && x.q > 0);
    const fcNet = r2(sum(ls, x => x.fcNet)), net = r2(sum(ls, x => x.net)); const on = !!(org.taxCfg || {}).enabled && !!f.taxable; const rate = (Number((org.taxCfg || {}).rate) || 15) / 100;
    return { ls, fxR, fcNet, net, fcVat: on ? r2(fcNet * rate) : 0, vat: on ? r2(net * rate) : 0 }; };
  /* v56.232 (D1–D11): حفظ المسودة — نموذج الشاشة كما هو في ops.apDrafts (لا فاتورة ولا قيد ولا مخزون). الترحيل يعيد فتحه ويمر بمسار الحفظ القائم */
  const sdLive = (d, id) => (d.apDrafts || []).some(x => x.id === id && x.status === 'draft');
  const isAdmR = !!(ROLES[me.role] || {}).admin;
  const sdMine = sdList(ops).filter(x => { const b = (x.form || {}).branchId; return !b || ids.includes(b); });   // المراجعة: مصفاة بفروع المستخدم كالفواتير
  const saveDraft = async (kind, f, sp, amount) => {
    const typedNo = String(f.invoiceNo || '').trim();
    if (typedNo && apDraftDup(ops, { supplierId: sp.id, invoiceNo: typedNo }, f.draftId)) return say('فاتورة مكررة: رقم ' + typedNo + ' للمورد «' + sp.name + '» مسجّل في فاتورة أو مسودة', 'no');
    const dt = String(f.date || today()).slice(0, 10); if (periodLocked(org, dt)) return say(LOCK_MSG(dt), 'no');
    const prev = f.draftId ? sdList(ops).find(x => x.id === f.draftId) : null;
    if (f.draftId && !prev) return say('تغيّرت حالة المسودة — حدّث الشاشة', 'no');
    const docId = f.img ? await archiveImg(f.img, { branchId: f.branchId, title: 'مسودة فاتورة مورد ' + (typedNo || '') + ' — ' + sp.name, amount, ref: typedNo }) : null;
    const at = nowISO(), dr = sdMake({ id: prev ? prev.id : uid('apd'), kind, form: { ...f, date: dt }, supplierName: sp.name, amount, me, at, docId: docId || f.docId || '', prev });
    let sdErr = '';
    const ok = await commit(d => { sdErr = ''; if (prev && !(d.apDrafts || []).some(x => x.id === dr.id && x.status === 'draft')) { sdErr = 'تغيّرت حالة المسودة (رُحّلت أو حُذفت) — حدّث الشاشة'; return d; }
      return { ...d, apDrafts: prev ? (d.apDrafts || []).map(x => x.id === dr.id ? dr : x) : [dr, ...(d.apDrafts || [])] }; }, { skip: () => !!sdErr,
      actionType: prev ? 'update' : 'create', targetType: 'expense', targetId: dr.id, title: prev ? 'عدّل مسودة فاتورة مورد' : 'حفظ مسودة فاتورة مورد', details: sp.name + ' · ' + (typedNo || 'بلا رقم') + ' · ' + money(dr.amount) + ' · لا أثر في الدفاتر حتى الترحيل' });
    if (sdErr) return say(sdErr, 'no');
    if (ok === false) return;
    if (kind === 'svc') setSvc(null); else setNewInv(null);
    say('حُفظت المسودة — لا تدخل الدفاتر ولا المخزون حتى ترحّلها');
  };
  const sdCanDel = (x) => !!x && (isAdmR || (x.byId ? x.byId === (me.id || '') : x.by === me.name));   // قرار المالك: مُعدّها ومدير النظام فقط
  const delDraft = async (x) => {
    if (!sdCanDel(x)) return say('لا يحذف المسودة إلا مُعدّها أو مدير النظام', 'no');
    if (!window.confirm('حذف مسودة فاتورة «' + (x.supplierName || '') + '» ' + (x.invoiceNo || '') + '؟ لا أثر لها في الدفاتر، ويبقى الحذف في سجل التدقيق.')) return;
    const ok = await commit(d => ({ ...d, apDrafts: (d.apDrafts || []).filter(y => !(y.id === x.id && y.status === 'draft')) }), { actionType: 'delete', targetType: 'expense', targetId: x.id,
      title: 'حذف مسودة فاتورة مورد', details: (x.supplierName || '') + ' · ' + (x.invoiceNo || 'بلا رقم') + ' · ' + money(x.amount) + ' · ' + JSON.stringify({ form: x.form }).slice(0, 1500) });
    if (ok !== false) say('حُذفت المسودة');
  };
  const openDraft = (x) => { const f = { ...(x.form || {}), draftId: x.id }; if (x.kind === 'svc') setSvc(f); else setNewInv(f); };
  // D5: إعادة فاتورة مرحّلة إلى مسودة — بشرط التعديل نفسه (غير مسددة، فترة مفتوحة، صلاحية)؛ تُحذف الفاتورة وحركاتها وتحتفظ المسودة برقمها
  const resetBlock = (i, o) => invLinkWhy(i, o);
  /** v56.234 (المراجعة): لقطة بنود الأصل في سجل التدقيق (الصنف، الكمية، الصافي) ليُعاد بناؤه منه */
  const invLinesSnap = (i) => (i.lines || []).map(l => [l.itemId || l.desc || '', Number(l.qty) || 0, Math.round((Number(l.net) || 0) * 100) / 100]);
  /** داخل الحفظ: الفاتورة الأصلية كما هي الآن (قد تكون سُددت أو رُبطت أو حُذفت في جلسة أخرى) */
  const origLiveErr = (d, id) => { const x = (d.invoices || []).find(y => y.id === id); if (!x) return 'الفاتورة لم تعد موجودة — حدّث الشاشة';
    if (invPaidSum(x) > 0 || (d.closings || []).some(c => (c.status === 'submitted' || c.status === 'approved') && (c.supplierPayments || []).some(pm => pm.invoiceId === id))) return 'سُجّل عليها سداد';
    if (periodLocked(org, String(x.date || '').slice(0, 10))) return 'فترتها مقفلة';
    return invLinkWhy(x, d); };   // v56.234: الحارس نفسه للإعادة إلى مسودة وللتعديل
  const canResetInv = (i) => apDraftOn(org) && !!invEditable(i) && !!invToForm(i) && !resetBlock(i);
  const resetInv = async (i) => {
    if (!apDraftOn(org) || !invEditable(i)) return say('لا تُعاد إلى مسودة (مسددة، أو فترة مقفلة، أو بلا صلاحية)', 'no');
    { const rb = resetBlock(i); if (rb) return say('لا تُعاد إلى مسودة — ' + rb, 'no'); }
    const f = invToForm(i); if (!f || !f.lines.length) return say('لا بنود أصناف في هذه الفاتورة', 'no');
    if (!window.confirm('إعادة الفاتورة ' + (i.invoiceNo || '') + ' إلى مسودة؟ يُلغى قيدها وحركات مخزونها حتى تُرحَّل من جديد.')) return;
    const at = nowISO(), sp = suppliers.find(x => x.id === i.supplierId) || { name: i.supplierName };
    const dr = sdMake({ id: uid('apd'), kind: 'inv', form: { ...f, copyOf: undefined, invoiceNo: i.invoiceNo || '', date: String(i.date || today()).slice(0, 10), dueDate: String(i.dueDate || i.date || today()).slice(0, 10), ...(i.docId ? { docId: i.docId } : {}) },
      supplierName: sp.name, amount: i.amount, me, at, docId: i.docId || '', prev: { by: me.name, byId: me.id || '', at, resetFrom: i.id } });
    const drop = (arr) => (arr || []).filter(x => x.id !== i.id && x.invoiceId !== i.id);
    let liveErr = '';
    const ok = await commit(d => { liveErr = origLiveErr(d, i.id); if (liveErr) return d;   // v56.234: إعادة الفحص على البيانات الحية داخل الحفظ
      return { ...d, invoices: drop(d.invoices), whMoves: drop(d.whMoves), stockMoves: drop(d.stockMoves), apDrafts: [dr, ...(d.apDrafts || [])] }; }, { skip: () => !!liveErr,
      perm: { kind: 'inv', rec: i }, actionType: 'update', targetType: 'expense', targetId: i.id, branchName: i.branchName || '', title: 'أعاد فاتورة مورد إلى مسودة',
      details: (i.invoiceNo || '') + ' · ' + (i.supplierName || '') + ' · ' + money(i.amount) + ' · الأصل: ' + JSON.stringify({ id: i.id, date: i.date, amount: i.amount, vatAmt: i.vatAmt, lines: invLinesSnap(i) }).slice(0, 1800) });
    if (liveErr) return say('لم تُعَد إلى مسودة — ' + liveErr, 'no');
    if (ok !== false) say('أُعيدت الفاتورة ' + (i.invoiceNo || '') + ' إلى مسودة — عدّلها ثم رحّلها');
  };
  const saveInv = async (asDraft) => {
    const f = newInv;
    const sp = (org.suppliers || []).find(x => x.id === f.supplierId);
    if (!sp) return say('اختر المورد', 'no');
    if (asDraft === true && apDraftOn(org) && !f.replaces) { const k0 = invCalc(f); return saveDraft('inv', f, sp, k0.net + k0.vat); }
    if ((f.lines || []).some(l => (Number(l.qty) > 0 || Number(l.price) > 0) && !l.itemId)) return say('اختر الصنف لكل بند من الأصناف المضافة', 'no');
    const noU = (f.lines || []).map(invItem).find(it => it && !uomOk(it));
    if (noU) return say('حدد وحدة الصنف «' + noU.name + '» (كيلو، جرام، لتر، حبة، كرتون…) — إلزامية في فواتير المشتريات', 'no');
    const k = invCalc(f);
    if (!k.ls.length || !(k.net > 0)) return say('أضف بندًا واحدًا على الأقل: صنف وكمية وسعر', 'no');
    if (isFx(f.cur) && !(k.fxR > 0)) return say('أدخل سعر صرف ' + f.cur + ' بالريال', 'no');
    if (periodLocked(org, f.date || today())) return say(LOCK_MSG(f.date || today()), 'no');
    const v = Math.round((k.net + k.vat) * 100) / 100;
    const br = org.branches.find(b => b.id === f.branchId);
    // v33.2: الرقم الآلي لا يتكرر حتى بعد حذف فواتير؛ ورقم المورد المكرر يُرفض قبل الحفظ
    const autoNo = () => { const pre = (docCodesOn(org) ? 'BILL-' : 'INV-') + today().replace(/-/g, '').slice(2) + '-'; let n = (ops.invoices || []).length + 1;
      while ((ops.invoices || []).some(i => i.invoiceNo === pre + String(n).padStart(3, '0')) || sdList(ops).some(x => x.invoiceNo === pre + String(n).padStart(3, '0'))) n++; return pre + String(n).padStart(3, '0'); };   // v56.232: ولا رقم مسودة معادة
    const typedNo = (f.invoiceNo || '').trim();
    const orig = f.replaces ? (ops.invoices || []).find(x => x.id === f.replaces) : null;
    if (f.replaces && !invEditable(orig)) return say('لا يمكن تعديل هذه الفاتورة (سُددت أو أُقفلت فترتها أو لا صلاحية)', 'no');
    if (typedNo) { const od = sdNoTaken(ops, sp.id, typedNo, f.draftId); if (od) return say('فاتورة مكررة: رقم ' + typedNo + ' للمورد «' + sp.name + '» في مسودة بتاريخ ' + (od.date || ''), 'no'); }   // v56.232
    if (typedNo) { const o = invNoTaken(sp.id, typedNo); if (o && (!orig || o.id !== orig.id)) return say('فاتورة مكررة: رقم ' + typedNo + ' للمورد «' + sp.name + '» مسجّل بتاريخ ' + (o.date || '') + ' بمبلغ ' + money(o.amount) + ' — لم يُحفظ', 'no'); }
    const twin = (ops.invoices || []).find(i => !i.creditNote && (!orig || i.id !== orig.id) && i.supplierId === sp.id && (i.date || '') === (f.date || today()) && Math.abs((i.amount || 0) - v) < 0.01);
    if (twin && !window.confirm('تنبيه: يوجد فاتورة للمورد نفسه بنفس التاريخ والمبلغ (' + money(v) + ') برقم ' + (twin.invoiceNo || '') + '.\nهل هذه فاتورة مختلفة فعلًا؟')) return;
    // v56.328 (طلب المالك): تنبيه الفاتورة اليدوية — لا أمر شراء مستلم، أو استلامات غير مفوترة يجب تحويلها بدل فاتورة جديدة (تنبيه لا منع؛ org.purchaseCfg.noPoWarn)
    if (pmWarnOn(org) && !f.replaces && !f.poId) { const st = pmNoPoState(ops.purchaseOrders, sp.id); if (st.kind && !window.confirm('تنبيه: ' + pmNoPoMsg(st, sp.name) + '\n\nمتابعة تسجيل الفاتورة؟')) return; }
    const py = payOf(f, Math.round((k.fcNet + k.fcVat) * 100) / 100, v, k.fxR, f.date || today(), sp.id); if (py.err) return say(py.err, 'no');
    if (needVat(sp.id, k.vat) && aiVatPending(f) && !f.vatOk) return say('أكّد أن الرقم الضريبي المقروء يخص هذا المورد قبل حفظه في بطاقته', 'no');   // v56.55 (F)
    if (!(await ensureVat(sp.id, k.vat, f.vatNo))) return;
    const rDate = f.date || today(); const wid = whOn(org) ? (f.whId || MAIN_WH) : ''; const tw = wid ? whOf(org).find(w => w.id === wid) : null;
    const invId = uid('inv'), no = typedNo || autoNo();
    // v46.0: وحدات الأصناف التي حُدّدت في السطر تُحفظ في بطاقاتها أولًا (مرة واحدة)
    const fixU = {}; (f.lines || []).forEach(l => { const it = items.find(x => x.id === l.itemId); if (it && l.baseU && !uomOk(it)) fixU[it.id] = l.baseU; });
    if (Object.keys(fixU).length) {
      const okU = await commitOrg(d => ({ ...d, items: (d.items || []).map(x => fixU[x.id] ? { ...x, unit: fixU[x.id] } : x) }), { actionType: 'update', targetType: 'stock_item', targetId: Object.keys(fixU).join(','),
        title: 'حدّد وحدة أصناف من فاتورة شراء', details: Object.keys(fixU).map(id => ((items.find(x => x.id === id) || {}).name || '') + ' ← ' + fixU[id]).join('، ') });
      if (okU === false) return;
    }
    const lines = k.ls.map(x => ({ itemId: x.it.id, desc: x.it.name, qty: Math.round(x.q * x.fac * 1000) / 1000, unitCost: Math.round(x.pr * k.fxR / x.fac * 10000) / 10000, net: x.net,
      ...(x.fac !== 1 ? { uomName: x.l.uom, uomQty: x.q } : {}), stock: isStocked(x.it), ...(isFx(f.cur) ? { fcNet: x.fcNet } : {}), ...(String(x.l.note || '').trim() ? { note: String(x.l.note).trim() } : {}) }));
    const moves = lines.filter(l => l.stock).map(l => ({ id: uid('sm'), date: rDate, itemId: l.itemId, kind: 'purchase', qty: l.qty, unitCost: l.unitCost, note: 'فاتورة ' + no + ' — ' + l.desc, ref: no, by: me.name, at: nowISO(), invoiceId: invId,
      ...(wid ? { whId: wid } : {}), ...(tw && tw.kind === 'branch' ? { branchId: tw.branchId } : {}) }));
    const docId = (await archiveImg(f.img, { branchId: f.branchId, title: 'فاتورة مورد ' + no + ' — ' + sp.name, amount: v, ref: no })) || f.docId || null;   // v56.232: صورة المسودة مؤرشفة
    const rec = { id: invId, supplierId: sp.id, supplierName: sp.name, branchId: f.branchId || (tw && tw.branchId) || '', branchName: br ? br.name : 'المركز الرئيسي', invoiceNo: no,
      amount: v, vatAmt: k.vat, taxable: k.vat > 0, paidAmount: py.paidAmount, pm: py.pm, ...(py.payments.length ? { payments: py.payments } : {}), date: rDate, dueDate: f.dueDate || rDate, createdAt: nowISO(), lines, ...(wid ? { whId: wid } : {}), ...(docId ? { docId } : {}),
      ...(isFx(f.cur) ? { cur: f.cur, fxRate: k.fxR, fcAmount: Math.round((k.fcNet + k.fcVat) * 100) / 100 } : {}),
      ...(f.ai ? { aiRead: { at: f.ai.at, by: f.ai.by, applied: f.ai.applied, edited: aiInvEdited(f.ai.applied, f.ai.vals, f), ...(f.ai.src === 'qr' ? { src: 'qr' } : {}) } } : {}),   // v56.55 (F) أثر القراءة الذكية فقط
      // v56.234 (المراجعة): المنشئ يُحفظ ففصل المهام في السداد يعمل؛ التعديل يُبقي المنشئ الأصلي وصورة المستند
      by: (orig && orig.by) || me.name, byId: (orig && orig.byId) || me.id || '', ...(orig ? { editedBy: me.name, editedAt: nowISO() } : {}),
      ...(!docId && orig && orig.docId ? { docId: orig.docId } : {}) };
    const aiTxt = rec.aiRead ? ' · ' + (rec.aiRead.src === 'qr' ? 'قراءة رمز QR' : 'قراءة ذكية') + ' (مقترح): طُبّق ' + (rec.aiRead.applied.join('، ') || '—') + ' · عُدّل بعدها ' + (rec.aiRead.edited.join('، ') || '—') : '';
    const brMoves = moves.filter(m => m.branchId), mainMoves = moves.filter(m => !m.branchId);
    if (orig) rec.replaces = orig.id;
    const dropOld = (arr) => orig ? (arr || []).filter(x => x.id !== orig.id && x.invoiceId !== orig.id) : (arr || []);
    // v56.173 (SP-02): فاتورة جديدة فوق الحد ⇒ مسودة بالفاتورة وحركاتها، لا شيء يدخل الدفاتر أو المخزون حتى يعتمدها غير المسجّل
    if (!orig && apNeedsAppr(org, rec.amount)) { if (apDraftDup(ops, rec, f.draftId)) return say('رقم الفاتورة مسجّل لهذا المورد', 'no');
      const dr = { id: uid('apd'), kind: 'stock', rec, brMoves, mainMoves, amount: rec.amount, by: me.name, byId: me.id || '', at: nowISO(), status: 'pending' };
      const sd0 = f.draftId ? sdList(ops).find(x => x.id === f.draftId) : null; if (sd0) { dr.prepById = sd0.byId || ''; dr.prepBy = sd0.by || ''; dr.fromDraft = sd0.id; }   // v56.232: فصل المهام — لا يعتمدها مُعدّ المسودة
      let sdGone = false;
      const okD = await commit(d => { sdGone = false; if (f.draftId && !sdLive(d, f.draftId)) { sdGone = true; return d; } const sd = sdPosted(d, f.draftId, { pendingId: dr.id }, me, dr.at); return { ...d, ...sd, apDrafts: [dr, ...((sd.apDrafts) || d.apDrafts || [])] }; }, { skip: () => sdGone, actionType: 'create', targetType: 'expense', targetId: dr.id, branchName: rec.branchName, title: 'فاتورة مورد بانتظار الاعتماد', details: sp.name + ' · ' + rec.invoiceNo + ' · ' + money(v) });
      if (sdGone) return say('تغيّرت حالة المسودة (رُحّلت أو حُذفت) — حدّث الشاشة', 'no'); if (okD === false) return; setNewInv(null); return say('حُفظت الفاتورة ' + rec.invoiceNo + ' بانتظار الاعتماد — لا تدخل الدفاتر ولا المخزون حتى يعتمدها غيرك'); }
    let sdGone = false;
    let liveErr = '';
    const ok = await commit(d => { sdGone = false; if (f.draftId && !sdLive(d, f.draftId)) { sdGone = true; return d; }
      if (orig) { liveErr = origLiveErr(d, orig.id); if (liveErr) return d; }   // v56.234: إعادة الفحص على البيانات الحية داخل الحفظ
      return { ...d, invoices: [rec, ...dropOld(d.invoices)], whMoves: [...brMoves, ...dropOld(d.whMoves)], stockMoves: [...mainMoves, ...dropOld(d.stockMoves)], ...sdPosted(d, f.draftId, { invoiceId: rec.id }, me, rec.createdAt) }; }, {
      skip: () => !!(liveErr || sdGone),   // v56.234: الحفظ المرفوض داخل الـ mutator لا يُكتب في السجل
      actionType: orig ? 'update' : 'create', targetType: 'expense', targetId: rec.id, branchName: rec.branchName, ms: 'saved',   // v56.132 حالة رسالة الحفظ (عرض فقط)
      title: 'سجّل فاتورة توريد آجلة', details: sp.name + ' · ' + rec.invoiceNo + ' · ' + lines.length + ' بند · ' + money(v) + (rec.cur ? ' (' + rec.fcAmount + ' ' + rec.cur + ' @ ' + k.fxR + ')' : '') + (rec.taxable ? ' · خاضعة للضريبة' : '') + (moves.length ? ' · دخل المخزون' : '') + ' · ' + PM_AR[py.pm] + (py.paidAmount ? ' ' + money(py.paidAmount) : '') + aiTxt,
      // v51.9: التعديل — العنوان والتفاصيل بنسخة من الأصل
      ...(orig ? { perm: { kind: 'inv', rec: orig }, actionType: 'update', title: 'عدّل فاتورة مورد', details: (orig.invoiceNo || '') + ' · ' + money(orig.amount) + ' ← ' + money(v) + ' · الأصل: ' + JSON.stringify({ id: orig.id, invoiceNo: orig.invoiceNo, amount: orig.amount, vatAmt: orig.vatAmt, date: orig.date, lines: invLinesSnap(orig) }).slice(0, 1800) + aiTxt } : {}),
    });
    if (sdGone) return say('تغيّرت حالة المسودة (رُحّلت أو حُذفت) — حدّث الشاشة', 'no');
    if (liveErr) return say('لم يُحفظ التعديل — ' + liveErr, 'no');
    if (ok === false) return;
    setNewInv(null); if (orig) return say('عُدّلت الفاتورة ' + rec.invoiceNo + ' ✓ — الأصل محفوظ في سجل التدقيق');
    say('سُجّلت الفاتورة ' + rec.invoiceNo + (moves.length ? ' ودخلت أصنافها المخزنية ' + (wid ? whName(org, wid) : 'المخزون') : '') + ' — ' + PM_AR[py.pm] + (py.paidAmount ? ' ' + money(py.paidAmount) + ' ر.س' + (py.paidAmount < v - 0.004 ? ' والباقي آجل' : '') : '') + ' ✓');
  };

  const savePo = async () => {
    const f = poF;
    const sp = (org.suppliers || []).find(x => x.id === f.supplierId);
    if (!sp) return say('اختر المورد', 'no');
    // v44.1: كل بند يُختار من الأصناف المضافة (قرار المالك) — لا بنود حرة
    if ((f.lines || []).some(l => Number(l.qty) > 0 && !l.itemId)) return say('اختر الصنف لكل بند من الأصناف المضافة', 'no');
    const lines = (f.lines || []).filter(l => l.itemId && Number(l.qty) > 0).map(l => ({ ...l, desc: (l.desc || '').trim() || ((items.find(x => x.id === l.itemId) || {}).name || '') }))
      .map(l => { const it = items.find(x => x.id === l.itemId); const fac = it && l.uom === 'p' ? pFactor(it) : 1;
        const w = priceWarn(l);
        return { desc: l.desc.trim(), itemId: l.itemId || '', qty: Number(l.qty), price: Number(l.price) || 0, received: 0, ...(String(l.note || '').trim() ? { note: String(l.note).trim() } : {}), ...(fac > 1 ? { factor: fac, uomName: it.purchaseUnit } : {}),
          ...(w && w.high ? { pAlert: { avg3: w.avg, n: w.n, unit: Math.round(w.u * 10000) / 10000, pct: w.pct } } : {}) }; });
    if (!lines.length) return say('أضف بنداً واحداً على الأقل (وصف وكمية)', 'no');
    const tot0 = lines.reduce((s2, l) => s2 + l.qty * l.price, 0);
    const hiPrice = lines.filter(l => l.pAlert).length;
    // v37.7: بند بسعر أعلى من متوسط آخر 3 مشتريات بأكثر من الحد ⇒ الأمر يحتاج اعتمادًا ولو كان تحت حد القيمة
    const needAppr = poNeedsAppr(org, tot0) || hiPrice > 0;   // v49.5: المسار المهيّأ أو حد الاعتماد
    // v44.3: مستودع الأمر (المستلِم) يُحدَّد عند الإنشاء — والفرع يُشتق منه؛ الاستلام فيه فقط
    const poWid = whOn(org) ? (f.whId || MAIN_WH) : ''; const poTw = poWid ? whOf(org).find(w => w.id === poWid) : null;
    if (poWid && !poTw && poWid !== MAIN_WH) return say('اختر المستودع المستلِم', 'no');
    const req0 = f.reqId ? (ops.purchaseReqs || []).find(r => r.id === f.reqId) : null;
    if (f.reqId && (!req0 || req0.status !== 'pending')) return say('طلب الشراء لم يعد قائمًا', 'no');
    if (req0 && (await brSigCheck('preq', req0, me, ids)) !== 'ok') return say('لا يُحوَّل: الطلب بلا توقيع موثّق من مدير الفرع', 'no');
    let rec = { id: uid('po'), poNo: nextPoNo(), supplierId: sp.id, supplierName: sp.name,
      branchId: (poTw && poTw.kind === 'branch' ? poTw.branchId : '') || f.branchId || '', ...(poWid ? { whId: poWid } : {}), ...(req0 ? { reqId: req0.id, reqNo: req0.no } : {}), note: f.note || '', lines, status: needAppr ? 'pending' : 'open', by: me.name, at: nowISO(), date: today(), ...(hiPrice ? { priceAlert: hiPrice } : {}) };
    // v40.0: أمر بانتظار الاعتماد يُوقَّع تقديمه — مع تنبيه السعر لا يعتمده منشئه (إلا المدير)، والقواعد تفرض ذلك
    if (needAppr) { const sg = await signoff('po', 'submit', rec, { branchId: '', alert: hiPrice > 0 }); if (!sg.ok) return say(sigFailMsg(sg, 'أمر الشراء'), 'no'); if (sg.id) rec = { ...rec, sigSubmit: sg.id }; }
    const okPo = await commit(d => ({ ...d, purchaseOrders: [rec, ...(d.purchaseOrders || [])],
      ...(req0 ? { purchaseReqs: (d.purchaseReqs || []).map(r => r.id === req0.id && r.status === 'pending' ? { ...r, status: 'converted', poId: rec.id, poNo: rec.poNo, supplierName: sp.name, decidedBy: me.name, decidedAt: nowISO() } : r) } : {}) }), {
      actionType: 'create', targetType: 'purchase_order', targetId: rec.id,
      title: 'أنشأ أمر شراء', details: rec.poNo + ' · ' + sp.name + ' · ' + money(poTotal(rec)) + (poWid ? ' · ' + whName(org, poWid) : '') + (req0 ? ' · من طلب ' + req0.no : '')
    });
    if (okPo === false) return;
    setPoF(null); say('أُنشئ أمر الشراء ' + rec.poNo + (needAppr ? ' — بانتظار الاعتماد (' + (hiPrice ? hiPrice + ' بند بسعر أعلى من متوسط آخر 3 مشتريات بأكثر من ' + alertPct + '%' : 'يتجاوز ' + money(apprLimit)) + ')' : '') + ' ✓');
  };

  // v8.2: طباعة أمر شراء كوثيقة تُرسل للمورد
  const printPO = (p2) => {
    const rows = (p2.lines || []).map((l, i) => `<tr><td class="n">${i + 1}</td><td>${_xe(l.desc)}${l.note ? '<div style="font-size:9.5pt;color:#555">ملاحظة: ' + _xe(l.note) + '</div>' : ''}</td><td class="n">${_xe(l.qty ?? '')}</td><td class="n">${money(l.price)}</td><td class="n">${money((l.qty || 0) * (l.price || 0))}</td></tr>`).join('');
    printA4(org, 'أمر شراء ' + p2.poNo, arDate(p2.date || today()) + (whOn(org) ? ' · التسليم: ' + whName(org, poWhOf(org, p2)) : p2.branchId ? ' · ' + ((org.branches.find(b => b.id === p2.branchId) || {}).name || '') : ' · المركز الرئيسي'),
      `<div class="box"><b>المورد:</b> ${_xe(p2.supplierName ?? '')} ${p2.note ? '· ' + _xe(p2.note) : ''}<br><b>أعده:</b> ${_xe(p2.by || '')}</div>
      <table><thead><tr><th>#</th><th>البيان</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="4">قيمة الأمر</td><td class="n">${money(poTotal(p2))}</td></tr></tbody></table>
      <div class="sign"><div>إعداد</div><div>اعتماد الإدارة</div><div>استلام المورد</div></div>`, { proKind: 'po', proNo: p2.poNo, branchId: p2.branchId }) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printInvs = () => {
    const open2 = allInvs.filter(i => remOf(i) > 0);
    const rows = open2.map(i => `<tr><td>${_xe(i.invoiceNo ?? '')}${i.source === 'closing' ? ' (من وردية)' : ''}</td><td>${_xe(i.supplierName ?? '')}</td><td>${_xe(i.branchName || '')}</td><td class="n">${_xe(i.dueDate || '')}</td><td class="n">${money(i.amount)}</td><td class="n">${money(paidOf(i))}</td><td class="n">${money(remOf(i))}</td></tr>`).join('');
    printA4(org, 'الفواتير المفتوحة وأعمار الديون', arDate(today()) + ' · ' + open2.length + ' فاتورة',
      `<table><thead><tr><th>الفاتورة</th><th>المورد</th><th>الفرع</th><th>الاستحقاق</th><th>القيمة</th><th>المسدد</th><th>المتبقي</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="6">إجمالي المستحق</td><td class="n">${money(sum(open2, remOf))}</td></tr></tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  const saveRecv = async () => {
    const f = recv; const p2 = f.po;
    if (p2.status === 'pending' || p2.status === 'rejected') return say('أمر الشراء غير معتمد — لا يُستلم قبل الاعتماد', 'no');
    const wid = whOn(org) ? poWhOf(org, p2) : '';   // v44.3: الاستلام في مستودع الأمر فقط (قرار المالك)
    const tw = wid ? whOf(org).find(w => w.id === wid) : null;
    const rDate = (f.date || today()).slice(0, 10);
    if (periodLocked(org, rDate)) return say(LOCK_MSG(rDate), 'no');
    const takes = p2.lines.map((l, i) => Math.min(Math.max(Number(f.qtys[i]) || 0, 0), remOfLine(l)));
    if (!takes.some(q => q > 0)) return say('أدخل كمية مستلمة لبند واحد على الأقل', 'no');
    if (inspectOn) return saveGrn(p2, takes, wid, tw, rDate, f);   // v43.5: الاستلام بانتظار الفحص — لا مخزون ولا فاتورة بعد
    // v44.0: الاستلام العادي يُنشئ الفاتورة تلقائيًا فقط عند المطابقة الكاملة ومعه رقم فاتورة المورد؛ وإلا «مستلم لم يُفوتر» بقيد وسيط
    const supNo0 = String(f.supInvNo || '').trim();
    // v44.1: المطابقة للكميات والمبلغ — مبلغ فاتورة المورد (شامل الضريبة) = قيمة الأمر للمستلم + ضريبته، وللفاتورة الضريبية مورد برقم ضريبي
    const expAmt = rcvExpected(p2, (i) => takes[i], f.taxable !== false);
    const supAmt0 = Number(f.supInvAmt) || 0;
    const amtOk = supAmt0 > 0 && Math.abs(supAmt0 - expAmt.gross) <= 0.01;
    const vatOk = !needVat(p2.supplierId, expAmt.vat);
    const matched = fullMatch(p2, (i) => takes[i]) && !!supNo0 && !invNoTaken(p2.supplierId, supNo0) && amtOk && vatOk;
    const whyNot = !supNo0 ? 'بلا رقم فاتورة المورد' : !fullMatch(p2, (i) => takes[i]) ? 'استلام جزئي' : invNoTaken(p2.supplierId, supNo0) ? 'رقم فاتورة مكرر' : !amtOk ? 'مبلغ الفاتورة ' + money(supAmt0) + ' لا يطابق ' + money(expAmt.gross) : 'المورد بلا رقم ضريبي';
    const docId0 = await archiveImg(f.img, { branchId: (tw && tw.branchId) || p2.branchId || '', title: 'فاتورة مورد ' + (supNo0 || p2.poNo) + ' — ' + p2.supplierName, amount: supAmt0, ref: supNo0 || p2.poNo });
    // v30.4: الكمية بوحدة الشراء تُحوَّل للأساسية، وسعر البند يصبح تكلفة الوحدة الأساسية فيُحدّث المتوسط المرجّح. الخدمي لا يُخزَّن.
    // v30.5: الاستلام يُنشئ فاتورة المورد تلقائيًا (أسعار أمر الشراء قبل الضريبة) ويُدخل الأصناف المخزنية مستودعًا مختارًا بدفعتها وصلاحيتها
    const invId = uid('inv'), grn = 'GRN-' + rDate.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
    const moves = p2.lines.map((l, i) => { const it = items.find(x => x.id === l.itemId); const fac = Number(l.factor) || 1;
      return (takes[i] > 0 && l.itemId && (!it || isStocked(it))) ? {
        id: uid('sm'), date: rDate, itemId: l.itemId, kind: 'purchase', qty: Math.round(takes[i] * fac * 1000) / 1000,
        unitCost: Math.round((Number(l.price) || 0) / fac * 10000) / 10000,
        note: 'استلام ' + p2.poNo + ' — ' + l.desc + (fac > 1 ? ' (' + takes[i] + ' ' + (l.uomName || '') + ')' : ''), ref: p2.poNo, by: me.name, at: nowISO(),
        invoiceId: invId, grn, ...((f.batch || [])[i] ? { batch: f.batch[i] } : {}), ...((f.expiry || [])[i] ? { expiry: f.expiry[i] } : {}),
        ...(wid ? { whId: wid } : {}), ...(tw && tw.kind === 'branch' ? { branchId: tw.branchId } : {})
      } : null; }).filter(Boolean);
    const invLines = p2.lines.map((l, i) => { if (!(takes[i] > 0)) return null; const it = items.find(x => x.id === l.itemId); const fac = Number(l.factor) || 1;
      return { itemId: l.itemId || '', desc: l.desc, qty: Math.round(takes[i] * fac * 1000) / 1000, unitCost: Math.round((Number(l.price) || 0) / fac * 10000) / 10000,
        net: Math.round(takes[i] * (Number(l.price) || 0) * 100) / 100, stock: !!(l.itemId && it && isStocked(it)) }; }).filter(Boolean);
    const invNet = Math.round(invLines.reduce((s2, l) => s2 + l.net, 0) * 100) / 100;
    const taxOn = !!(org.taxCfg || {}).enabled && f.taxable !== false;
    const vat = taxOn ? Math.round(invNet * ((Number((org.taxCfg || {}).rate) || 15) / 100) * 100) / 100 : 0;
    const sp0 = suppliers.find(x => x.id === p2.supplierId) || {};
    const due = (() => { const dd = new Date(rDate + 'T12:00:00'); dd.setDate(dd.getDate() + (Number(sp0.terms) || 0)); return isoD(dd); })();
    if ((f.supInvNo || '').trim() && invNet > 0) { const k0 = purKey({ supplierId: p2.supplierId, invoiceNo: f.supInvNo.trim() }); const o = (ops.invoices || []).find(i => purKey(i) === k0);
      if (o) return say('فاتورة مكررة: رقم ' + f.supInvNo.trim() + ' للمورد «' + p2.supplierName + '» مسجّل بتاريخ ' + (o.date || '') + ' — صحّح رقم فاتورة المورد', 'no'); }
    const invRec = invNet > 0 && matched ? { id: invId, invoiceNo: (f.supInvNo || '').trim() || grn, supplierId: p2.supplierId, supplierName: p2.supplierName, amount: Math.round((invNet + vat) * 100) / 100, vatAmt: vat, taxable: taxOn,
      date: rDate, dueDate: due, paidAmount: 0, branchId: (tw && tw.branchId) || p2.branchId || '', poId: p2.id, poNo: p2.poNo, grn, whId: wid, lines: invLines, by: me.name, createdAt: nowISO(), auto: 'match', ...(docId0 ? { docId: docId0 } : {}) } : null;
    // غير مطابق: الحركات تُربط بسجل استلام (GRN) بلا فاتورة — تظهر «مستلم لم يُفوتر» ويحوّلها المحاسب أو مدير النظام
    const gid = uid('grn');
    const gRec = matched ? null : { id: gid, grn, date: rDate, whId: wid, branchId: (tw && tw.branchId) || '', supplierId: p2.supplierId, status: 'done', direct: true, by: me.name, byEmail: me.email || '', at: nowISO(),
      supInvNo: supNo0, supInvAmt: supAmt0, whyNot, taxable: f.taxable !== false, ...(docId0 ? { docId: docId0 } : {}),
      lines: p2.lines.map((l, i) => takes[i] > 0 ? { li: i, itemId: l.itemId || '', desc: l.desc, ...(l.note ? { note: l.note } : {}), qty: takes[i], factor: Number(l.factor) || 1, uomName: l.uomName || '', price: Number(l.price) || 0 } : null).filter(Boolean) };
    if (gRec) gRec.qc = { by: me.name, at: nowISO(), date: rDate, direct: true, lines: gRec.lines.map(l => ({ acc: l.qty, rej: 0, why: '' })) };
    const moves2 = matched ? moves : moves.map(({ invoiceId, ...m }) => ({ ...m, grnRef: gid }));
    const brMoves = moves2.filter(m => m.branchId), mainMoves = moves2.filter(m => !m.branchId);
    let rcvErr = '';
    const rcvOk = await commit(d => { rcvErr = ''; const P = (d.purchaseOrders || []).find(x => x.id === p2.id);   // v56.234 (المراجعة): لا استلام مزدوج من شاشتين — الفحص على البيانات الحية
      if (!P || P.status === 'pending' || P.status === 'rejected' || P.status === 'closed') { rcvErr = 'تغيّرت حالة أمر الشراء — حدّث الشاشة'; return d; }
      if (P.lines.some((l, i) => takes[i] > remOfLine(l) + 0.0005)) { rcvErr = 'الكمية تتجاوز المتبقي بعد استلام آخر — حدّث الشاشة'; return d; }
      return {
      ...d,
      invoices: invRec && !(d.invoices || []).some(x => x.id === invRec.id) ? [invRec, ...(d.invoices || [])] : (d.invoices || []),
      whMoves: [...brMoves.filter(m => !(d.whMoves || []).some(x => x.id === m.id)), ...(d.whMoves || [])],
      stockMoves: [...mainMoves.filter(m => !(d.stockMoves || []).some(x => x.id === m.id)), ...(d.stockMoves || [])],
      purchaseOrders: (d.purchaseOrders || []).map(x => {
        if (x.id !== p2.id) return x;
        const lines = x.lines.map((l, i) => ({ ...l, received: (l.received || 0) + takes[i] }));
        return { ...x, lines, status: lines.every(l => l.received >= l.qty) ? 'received' : 'partial', ...(invRec ? { invoiceId: x.invoiceId || invRec.id, invoiceIds: [...(x.invoiceIds || []), invRec.id] } : {}), ...(gRec ? { grns: [...(x.grns || []), gRec] } : {}) };
      })
    }; }, { skip: () => !!rcvErr,
      actionType: 'update', targetType: 'purchase_order', targetId: p2.id,
      title: 'سجّل استلام أمر شراء', details: p2.poNo + ' · ' + takes.filter(q => q > 0).length + ' بند' + (moves.length ? ' · غُذّي المخزون' : '')
    });
    if (rcvErr) return say('لم يُسجَّل الاستلام — ' + rcvErr, 'no');
    if (rcvOk === false) return;
    // تحديث تكلفة الأصناف المرتبطة بآخر سعر شراء
    // v30.4: التكلفة تُحتسب بالمتوسط المرجّح من الحركات — يُحفظ آخر سعر شراء للمرجعية فقط (بالوحدة الأساسية)
    const costUp = p2.lines.map((l, i) => (takes[i] > 0 && l.itemId && l.price > 0) ? { id: l.itemId, lastPrice: Math.round(l.price / (Number(l.factor) || 1) * 10000) / 10000, lastSupplier: p2.supplierName, lastAt: today() } : null).filter(Boolean);
    const okCp = !costUp.length || await commitOrg(d => ({
      ...d, items: (d.items || []).map(it => { const u = costUp.find(c => c.id === it.id); return u ? { ...it, lastPrice: u.lastPrice, lastSupplier: u.lastSupplier, lastAt: u.lastAt } : it; })
    }), { actionType: 'update', targetType: 'stock_item', targetId: p2.id, title: 'سجّل آخر سعر شراء للأصناف', details: p2.poNo });
    setRecv(null); say('سُجّل الاستلام' + (moves.length ? ' في ' + (wid ? whName(org, wid) : 'المخزون') : '') + (invRec ? ' — مطابق: أُنشئت فاتورة المورد ' + invRec.invoiceNo + ' بـ ' + money(invRec.amount) : ' — غير مطابق آليًا (' + whyNot + '): يحوّله المحاسب أو مدير النظام لفاتورة') + ' ✓' + (okCp === false ? ' — ⚠ لم يُحفظ آخر سعر شراء للأصناف (مرجعي فقط؛ لا يؤثر في التكلفة)' : ''), okCp === false ? 'no' : undefined);
  };

  // ===== v44.3 — استلام مدير الفرع لأمر شراء موجّه لمستودع فرعه (poReceipts في مستند الفرع) =====
  // الفرع أدخل الأصناف مستودعه (بقيد «بضاعة مستلمة لم تُفوتر» بسعر الأمر) أو أرسلها للفحص؛ هنا تُحدَّث كميات الأمر،
  // وتُنشأ فاتورة المورد تلقائيًا عند المطابقة الكاملة (الكميات والمبلغ والرقم الضريبي)، وإلا تبقى «مستلم لم يُفوتر» يحوّلها المحاسب أو مدير النظام.
  const brRcvWhy = (r, sigOk) => { const p2 = (ops.purchaseOrders || []).find(x => x.id === r.poId);
    if (!p2) return 'أمر الشراء غير موجود'; if (!['open', 'partial'].includes(p2.status)) return 'أمر الشراء ليس قيد التوريد';
    if (periodLocked(org, r.date)) return 'الشهر مقفل محاسبيًا'; return sigOk || brSig[r.id] === 'ok' ? '' : SIG_WHY[brSig[r.id] || 'wait']; };
  const postBrRcv = async (r, auto) => {
    const why0 = brRcvWhy(r, auto);   // التلقائي يُستدعى بعد التحقق من التوقيع
    if (why0) { if (!auto) say('تعذّر الترحيل: ' + why0, 'no'); return false; }   // v56.234: كان الشرط داخل التعليق فلا يعمل
    const p2 = (ops.purchaseOrders || []).find(x => x.id === r.poId);
    const lines = (r.lines || []).filter(l => p2.lines[l.li] && (Number(l.qty) || 0) > 0).map(l => { const pl = p2.lines[l.li];
      return { li: l.li, itemId: pl.itemId || '', desc: pl.desc, ...(pl.note ? { note: pl.note } : {}), qty: Math.min(q3(l.qty), remOfLine(pl)), factor: Number(pl.factor) || 1, uomName: pl.uomName || '', price: Number(pl.price) || 0 }; }).filter(l => l.qty > 0);
    const takes = p2.lines.map((_, i) => sum(lines.filter(l => l.li === i), l => l.qty));
    const rDate = String(r.date || today()).slice(0, 10);
    const supNo = String(r.supInvNo || '').trim(), supAmt = Number(r.supInvAmt) || 0;
    let g = { id: r.id, grn: r.no, date: rDate, whId: r.whId, branchId: r.branchId || '', supplierId: p2.supplierId, lines, by: r.by || '', byEmail: r.byEmail || '', at: r.at || nowISO(), branchRcv: true,
      supInvNo: supNo, supInvAmt: supAmt, taxable: r.taxable !== false, ...(r.docId ? { docId: r.docId } : {}), ...(r.grnSig ? { sigSubmit: r.grnSig } : {}) };
    let inv = null, res = 'qc', whyNot = '';
    if (!inspectOn) {
      const exp = rcvExpected(p2, (i) => takes[i], r.taxable !== false);
      const amtOk = supAmt > 0 && Math.abs(supAmt - exp.gross) <= 0.01, fm = fullMatch(p2, (i) => takes[i]);
      const matched = fm && !!supNo && !invNoTaken(p2.supplierId, supNo) && amtOk && !needVat(p2.supplierId, exp.vat);
      whyNot = matched ? '' : !supNo ? 'بلا رقم فاتورة المورد' : !fm ? 'استلام جزئي' : invNoTaken(p2.supplierId, supNo) ? 'رقم فاتورة مكرر' : !amtOk ? 'مبلغ الفاتورة ' + money(supAmt) + ' لا يطابق ' + money(exp.gross) : 'المورد بلا رقم ضريبي';
      g = { ...g, status: 'done', direct: true, ...(whyNot ? { whyNot } : {}), qc: { by: g.by, at: g.at, date: rDate, direct: true, lines: lines.map(l => ({ acc: l.qty, rej: 0, why: '' })) } };
      if (matched) {
        inv = invFromCv({ rows: lines.map((l, k) => ({ g: g.id, grn: g.grn, k, itemId: l.itemId, desc: l.desc, note: l.note || '', qty: l.qty, factor: l.factor, poPrice: l.price, price: String(l.price), whId: g.whId, branchId: g.branchId })),
          supInvNo: supNo, date: rDate, dueDate: dueOf(p2.supplierId, rDate), taxable: !!(org.taxCfg || {}).enabled && r.taxable !== false }, p2);
        inv = { ...inv, id: 'inv_' + r.id, auto: 'match', ...(r.docId ? { docId: r.docId } : {}) }; g.invoiceId = inv.id;
      }
      res = matched ? 'matched' : 'unbilled';
    } else g = { ...g, status: 'qc' };
    const ok = await commit(d => {
      const cur = (d.poReceipts || []).find(x => x.id === r.id); const po = (d.purchaseOrders || []).find(x => x.id === p2.id);
      if (!cur || cur.status !== 'pending' || !po || (po.grns || []).some(y => y.id === g.id)) return d;
      return { ...d,
        ...(inv ? { invoices: (d.invoices || []).some(x => x.id === inv.id) ? (d.invoices || []) : [inv, ...(d.invoices || [])] } : {}),
        purchaseOrders: (d.purchaseOrders || []).map(x => { if (x.id !== p2.id) return x;
          if (inspectOn) return { ...x, grns: [...(x.grns || []), g], status: x.status === 'open' ? 'partial' : x.status, lines: x.lines.map((l, i) => ({ ...l, inQc: q3((Number(l.inQc) || 0) + (takes[i] || 0)) })) };
          const ls = x.lines.map((l, i) => ({ ...l, received: q3((Number(l.received) || 0) + (takes[i] || 0)) }));
          return { ...x, lines: ls, status: ls.every(l => (Number(l.received) || 0) >= (Number(l.qty) || 0)) ? 'received' : 'partial', grns: [...(x.grns || []), g],
            ...(inv ? { invoiceId: x.invoiceId || inv.id, invoiceIds: [...new Set([...(x.invoiceIds || []), inv.id])] } : {}) }; }),
        // v44.3: الفرع لا يرى الأسعار — حركات استلامه تأخذ تكلفة الوحدة من سعر الأمر عند الترحيل
        whMoves: (d.whMoves || []).map(m => { if (m.grnRef !== r.id || m.kind !== 'purchase' || m.unitCost != null) return m; const l = lines.find(x => x.itemId === m.itemId); return l ? { ...m, unitCost: Math.round(l.price / (l.factor || 1) * 10000) / 10000 } : m; }),
        poReceipts: (d.poReceipts || []).map(x => x.id === r.id ? { ...x, status: 'posted', result: res, postedBy: me.name, postedAt: nowISO(), ...(whyNot ? { whyNot } : {}), ...(inv ? { invoiceId: inv.id, invoiceNo: inv.invoiceNo } : {}) } : x) };
    }, { actionType: 'update', targetType: 'purchase_order', targetId: p2.id, branchName: whName(org, r.whId), title: 'رحّل استلام فرع لأمر شراء',
      details: p2.poNo + ' · ' + r.no + ' · ' + (res === 'matched' ? 'مطابق — فاتورة ' + supNo : res === 'qc' ? 'بانتظار الفحص' : 'غير مطابق (' + whyNot + ')') });
    if (ok === false) return false;
    if (!auto) say('رُحّل الاستلام ' + r.no + ' ✓');
    return true;
  };
  // v44.3 — طلبات شراء الفروع: يراجعها المركز ويحوّلها لأمر شراء (المورد والسعر) موجّه لمستودع الفرع، أو يرفضها بسبب
  const reqsPending = (ops.purchaseReqs || []).filter(r => r.status === 'pending').sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  const reqToPo = (r) => brSig[r.id] !== 'ok' ? say('لا يُحوَّل: ' + SIG_WHY[brSig[r.id] || 'wait'], 'no') : setPoF({ supplierId: suppliers[0]?.id || '', branchId: r.branchId || '', whId: r.whId || MAIN_WH, reqId: r.id, note: 'طلب ' + r.no + (r.note ? ' — ' + r.note : ''),
    lines: (r.lines || []).map(l => ({ itemId: l.itemId, desc: (items.find(x => x.id === l.itemId) || {}).name || '', qty: String(l.qty), price: '', uom: 'b', ...(l.note ? { note: l.note } : {}) })) });
  const rejectReq = async (r) => {
    const why = window.prompt('رفض طلب الشراء ' + r.no + ' — السبب (يظهر للفرع):'); if (why === null) return; if (!why.trim()) return say('اكتب سبب الرفض', 'no');
    const ok = await commit(d => ({ ...d, purchaseReqs: (d.purchaseReqs || []).map(x => x.id === r.id && x.status === 'pending' ? { ...x, status: 'rejected', rejectNote: why.trim(), decidedBy: me.name, decidedAt: nowISO() } : x) }),
      { actionType: 'update', targetType: 'purchase_order', targetId: r.id, branchName: whName(org, r.whId), title: 'رفض طلب شراء فرع', details: r.no + ' · ' + why.trim() });
    if (ok !== false) say('رُفض الطلب ' + r.no + ' ✓');
  };

  // ===== v43.5 — مسار الفحص (org.purchaseCfg.inspect، مُطفأ افتراضيًا): استلام ← فحص بشخص غير المستلم ← مخزون ← تحويل لفاتورة =====
  // قرارات المالك: المقبول وحده يدخل المستودع (بسعر الأمر مقابل «بضاعة مستلمة لم تُفوتر» في الجرد المستمر)، والمرفوض يبقى مطلوبًا من المورد،
  // والفاتورة بسعر المورد: ضمن التسامح (الافتراضي 2% على الإجمالي) تُقيَّد مباشرة، وفوقه تنتظر اعتماد شخص آخر؛ والفرق إلى «فروق أسعار الشراء».
  const inspectOn = !!pcfg.inspect;
  // v43.9 — تعدد العملات لفواتير الموردين (purchaseCfg.fx، مُطفأ افتراضيًا): المبالغ تُدخل بعملة الفاتورة وسعر صرفها يدويًا، وتُحفظ بالريال للدفاتر
  const fxOn = !!pcfg.fx;
  const curOn = curSymOn(org); const CURS = fxCurList(curOn);   // v56.342: مفتاح رمز العملات (مطفأ ⇒ القائمة نفسها حرفيًا) — مفعّل ⇒ الرمز والاسم العربي + الين والفرنك والكندي والأسترالي
  const isFx = (c) => !!c && c !== 'SAR';
  const fxPaidFc = (i) => sum(Array.isArray(i.payments) ? i.payments : [], p => Number(p.fc) || 0);
  const fxRemFc = (i) => Math.max(0, Math.round(((Number(i.fcAmount) || 0) - fxPaidFc(i)) * 100) / 100);
  const lastRate = (cur) => { const r = (ops.invoices || []).filter(i => i.cur === cur && i.fxRate > 0).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0]; return r ? String(r.fxRate) : ''; };
  const varTol = pcfg.invVarPct != null && pcfg.invVarPct !== '' ? Math.max(0, Number(pcfg.invVarPct) || 0) : 2;
  const canInspect = rolePost(me.role);
  // v44.0 — المطابقة الثلاثية (قرار المالك): الاستلام يتحوّل لفاتورة تلقائيًا فقط إذا استُلمت كل بنود الأمر بكمياتها كاملة دفعةً واحدة
  // بسعر الأمر وبلا رفض، ومعه رقم فاتورة المورد غير مكرر؛ وإلا يبقى «مستلمًا لم يُفوتر» يحوّله المحاسب أو مدير النظام فقط
  const canBill = INV_BILLERS.includes(me.role);
  const invNoTaken = (supplierId, no) => { const k0 = purKey({ supplierId, invoiceNo: no }); return (ops.invoices || []).find(i => purKey(i) === k0) || null; };
  const rcvExpected = (p2, qtyOf, taxable) => { const r2 = (n) => Math.round(n * 100) / 100; const net = r2(sum((p2.lines || []).map((l, i) => (qtyOf(i) || 0) * (Number(l.price) || 0)), x => x));
    const vat = (org.taxCfg || {}).enabled && taxable ? r2(net * ((Number((org.taxCfg || {}).rate) || 15) / 100)) : 0; return { net, vat, gross: r2(net + vat) }; };
  const fullMatch = (p2, accOf) => (p2.lines || []).length > 0 && p2.lines.every((l, i) => !(Number(l.received) || 0) && Math.abs((accOf(i) || 0) - (Number(l.qty) || 0)) < 0.0005);
  // v44.1 — الرقم الضريبي للمورد إلزامي للفاتورة الضريبية (قرار المالك): يُدخل في النافذة نفسها إن نقص ويُحفظ في بطاقة المورد
  const needVat = (supplierId, vat) => vat > 0.004 && !vatNoOk(supVatOf(org, supplierId));
  const ensureVat = async (supplierId, vat, typed) => {
    if (!needVat(supplierId, vat)) return true;
    const v = String(typed || '').replace(/\s/g, '');
    if (!vatNoOk(v)) { say('فاتورة ضريبية: أدخل الرقم الضريبي للمورد (15 رقمًا يبدأ وينتهي بـ 3) — أو اجعلها غير خاضعة', 'no'); return false; }
    const ok = await commitOrg(d => ({ ...d, suppliers: (d.suppliers || []).map(x => x.id === supplierId ? { ...x, vatNo: v } : x) }), { actionType: 'update', targetType: 'partner', targetId: supplierId, title: 'أضاف الرقم الضريبي لمورد', details: v });
    return ok !== false;
  };
  const VatNoField = ({ supplierId, vat, value, onChange }) => needVat(supplierId, vat) ? (
    <Field label="الرقم الضريبي للمورد (إلزامي للفاتورة الضريبية)"><input className="inp num" aria-label="الرقم الضريبي للمورد" value={value || ''} placeholder="3XXXXXXXXXXXXX3" onChange={e => onChange(e.target.value.replace(/[^\d]/g, '').slice(0, 15))} />
      <div className="hint" style={{ color: vatNoOk(value) ? 'var(--mint)' : 'var(--rose)' }}>{vatNoOk(value) ? '✓ يُحفظ في بطاقة المورد' : 'المورد بلا رقم ضريبي مسجّل — 15 رقمًا يبدأ وينتهي بـ 3'}</div></Field>) : null;
  // v44.1 — صورة فاتورة المورد (اختيارية): تُضغط وتُحفظ في «أرشيف المستندات» وتُربط بالفاتورة
  const compressImg = (file) => new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => { const img = new Image(); img.onload = () => { const mx = 1100; const sc = Math.min(1, mx / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', 0.66)); }; img.onerror = reject; img.src = String(rd.result); }; rd.onerror = reject; rd.readAsDataURL(file); });
  const archiveImg = async (img, meta) => { if (!img) return null; const key = bfKey(meta.branchId || 'hq'); const d = (await cloud.get(key, { items: [] })) || { items: [] };
    const rec = { id: uid('fl'), title: meta.title, category: 'receipt', branchId: meta.branchId || '', fileUrl: img.url, fileType: 'image', fileName: img.name || 'invoice.jpg', fileSizeKb: Math.round(img.url.length * 0.75 / 1024), uploadDate: today(), uploadedBy: me.name, amount: meta.amount || 0, referenceNo: meta.ref || '', notes: 'فاتورة مورد', source: 'supplier-invoice', uploadedAt: nowISO() };
    const ok = await cloud.set(key, { ...d, items: [rec, ...(d.items || [])] }); if (!ok) { say('تعذّر حفظ صورة الفاتورة في الأرشيف — حُفظت الفاتورة بدونها', 'no'); return null; } return rec.id; };
  // v56.345 — مستند فاتورة المورد: صورة أو PDF من الماسح الضوئي (الطابعة أو الماسح المستقل أو تطبيق المسح في الجوال) أو كاميرا الجوال أو السحب والإفلات.
  // يُحوَّل على الجهاز إلى صور صفحات (حتى 3): الأولى للأرشيف كما كانت، والصفحات للقراءة الذكية عند طلبها. رمز QR الضريبي يُبحث عنه على الجهاز إن فُعّل qrRead.
  // رقم تسلسل لكل اختيار ملف: نتيجة اختيار أقدم (أبطأ معالجةً) لا تغلب الأحدث، وإغلاق النموذج أثناء المعالجة يُسقطها
  const pickSeq = useRef(0);
  const formOpen = !!(newInv || svc || cv || recv);
  useEffect(() => { if (!formOpen) pickSeq.current++; }, [formOpen]);   // إغلاق النماذج كلها ⇒ تُسقط أي معالجة جارية (لا تصل لنموذج يُفتح بعدها)
  const docPick = async (files, onImg, wantQr) => {
    if (!files || !files.length) return;
    const my = ++pickSeq.current;
    try {
      const S = await import('./scan-read.js');
      const { pages, total, skipped = 0 } = await S.filesToPages(files);
      const { url, ai } = S.pagesToImages(pages, aiInvOn(org) && AI_INV_ROLES.includes(me.role));
      const tryQr = !!wantQr && qrReadOn(org); let qr = null;
      if (tryQr) for (const c of pages) { if (my !== pickSeq.current) return; qr = await S.findQr(c); if (qr) break; }
      if (my !== pickSeq.current) return;
      const fl = files[0];
      onImg({ url, name: String((fl && fl.name) || 'invoice').replace(/\.[A-Za-z0-9]{1,5}$/, '') + '.jpg', ai, pages: pages.length, total, qrTried: tryQr, qr });
      const pgTxt = (n) => n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : n + ' صفحات';
      if (total > pages.length || pages.length > 1) say('قُرئت ' + pgTxt(pages.length) + (total > pages.length + skipped ? ' من ' + total : '') + (skipped ? ' (تُجوزت ' + pgTxt(skipped) + ' فارغة)' : '') + ' — الصفحة الأولى تُحفظ في الأرشيف', 'ok');
    } catch (e) { if (my === pickSeq.current) say('تعذّرت معالجة الملف: ' + ((e && e.message) || 'صيغة غير مدعومة'), 'no'); }
  };
  const ImgField = ({ img, onImg, qr }) => (
    <div className="row" style={{ gap: 8, alignItems: 'center', margin: '6px 0', flexWrap: 'wrap' }} data-imgfield
      onDragOver={e => { e.preventDefault(); }} onDrop={e => { e.preventDefault(); docPick(e.dataTransfer && e.dataTransfer.files, onImg, qr); }}>
      <label className="btn sm gh" style={{ cursor: 'pointer' }} data-docfile>📎 فاتورة المورد: صورة أو PDF من الماسح (اختياري)<input type="file" accept="image/*,application/pdf,.pdf" multiple style={{ display: 'none' }} aria-label="صورة فاتورة المورد"
        onChange={e => { const fl = e.target.files ? [...e.target.files] : []; e.target.value = ''; docPick(fl, onImg, qr); }} /></label>
      <label className="btn sm gh" style={{ cursor: 'pointer' }} data-doccam>📷 تصوير بالكاميرا<input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} aria-label="تصوير الفاتورة بالكاميرا"
        onChange={e => { const fl = e.target.files ? [...e.target.files] : []; e.target.value = ''; docPick(fl, onImg, qr); }} /></label>
      {img && <><img src={img.url} alt="" style={{ height: 40, borderRadius: 6, border: '1px solid var(--line)' }} />{img.pages > 1 && <span className="badge b-dim" data-docpages>{img.pages} صفحات</span>}<button className="btn sm gh" onClick={() => { pickSeq.current++; onImg(null); }} title="إزالة الصورة"><X size={12} /></button></>}
      {!img && <span className="hint" style={{ fontSize: 11 }}>أو اسحب الملف وأفلته هنا</span>}
    </div>);
  // v56.345 — نتيجة رمز QR الضريبي: تمر بفحوص المقترح نفسها (aiInvCheck / aiSvcCheck) وتظهر في لوحة المقترح نفسها بعلامة «من رمز QR»
  const qrProp = (img, check) => { if (!img || !img.qrTried) return null; const R = img.qr ? zatcaQrParse(img.qr) : null;
    if (!R) return { qrMiss: img.qr ? 'bad' : 'none' };
    const P = check(R); return { aiP: { ...P, pick: P.supplierId || '', raw: R, src: 'qr' }, qrMiss: '' }; };
  const QrMiss = (f) => f && f.qrMiss ? <div className="hint" data-qrmiss={f.qrMiss} style={{ color: 'var(--faint)' }}>{f.qrMiss === 'bad' ? 'وُجد رمز QR لكنه ليس رمز فاتورة ضريبية سعودية' : 'لم يُعثر على رمز QR ضريبي في المستند'} — أدخل الفاتورة يدويًا{aiInvShow(f) ? ' أو استخدم القراءة الذكية' : ''}</div> : null;
  // v56.55 (البند F) — قراءة صورة فاتورة المورد بالذكاء الاصطناعي كمقترح: لا حفظ ولا ترحيل؛ الإنسان يطبّق ثم يحفظ بالمسار المعتاد وفحوصه
  const aiInvShow = (f) => !!(f && f.img && f.img.url) && aiInvOn(org) && AI_INV_ROLES.includes(me.role) && !!aiInvUrl();
  // v56.345: صفحات المستند (حتى 3) بدقة أوضح إن وُجدت، وإلا صورة الأرشيف كما في v56.55
  const aiImgBody = (img) => { const A = Array.isArray(img.ai) && img.ai.length ? img.ai : [img.url]; return A.length > 1 ? { image: A[0], more: A.slice(1) } : { image: A[0] }; };
  const aiInvCtx = (f, pick) => ({ suppliers: org.suppliers || [], invoices: ops.invoices || [], taxRate: Number((org.taxCfg || {}).rate) || 15, taxOn: !!(org.taxCfg || {}).enabled, today: today(), lockedThrough: ((org.periodLocks || {}).lockedThrough) || '', excludeId: (f && f.replaces) || '', ...(pick ? { pick } : {}) });
  const aiInvRead = async () => {
    const f0 = newInv; if (!aiInvShow(f0) || f0.aiBusy) return;
    setNewInv(x => x && ({ ...x, aiBusy: true }));
    try {
      const r = await fetch(aiInvUrl(), { method: 'POST', headers: await aiHeaders(), body: JSON.stringify(aiImgBody(f0.img)) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status));
      const P = aiInvCheck(j.result, aiInvCtx(f0));
      setNewInv(x => x && ({ ...x, aiBusy: false, aiP: { ...P, pick: P.supplierId || '', raw: j.result } }));
    } catch (e) { setNewInv(x => x && ({ ...x, aiBusy: false })); say('تعذّرت قراءة الفاتورة: ' + (e.message || 'خطأ غير معروف'), 'no'); }
  };
  // التطبيق يملأ حقول الرأس فقط؛ البنود تُختار من الأصناف المضافة (قرار المالك v44.1) فلا تُملأ من القراءة
  const aiInvApply = () => setNewInv(f => { const P = f && f.aiP; if (!P) return f; const F = P.fields; const vals = {};
    const sid = (org.suppliers || []).some(x => x.id === P.pick) ? P.pick : '';
    if (sid) vals.supplierId = sid;
    if (F.invoiceNo) vals.invoiceNo = F.invoiceNo;
    if (F.date) vals.date = F.date;
    if (F.vat != null && (org.taxCfg || {}).enabled) vals.taxable = F.vat > 0.004;
    // الرقم الضريبي المقروء لا يُملأ إلا لمورد مطابَق أو مختار صراحة من المرشّحين، وبطاقته بلا رقم
    if (sid && F.supplierVatNo && vatNoOk(F.supplierVatNo) && !vatNoOk(supVatOf(org, sid))) vals.vatNo = F.supplierVatNo;
    return { ...f, ...vals, vatOk: false, aiP: null, ai: { at: nowISO(), by: me.name, applied: Object.keys(vals), vals, total: F.total, ...(P.src === 'qr' ? { src: 'qr' } : {}) } }; });
  // الرقم الضريبي المقروء ما زال كما طُبّق ولمورده نفسه ⇒ يلزم تأكيد صريح قبل كتابته في بطاقة المورد
  const aiVatPending = (f) => !!(f && f.ai && f.ai.applied.includes('vatNo') && f.vatNo && String(f.vatNo) === String(f.ai.vals.vatNo) && f.supplierId === f.ai.vals.supplierId);
  // تغيير المورد بعد التطبيق يمسح الرقم الضريبي المقروء (لا يُكتب رقم مورد في بطاقة مورد آخر)
  const setInvSupplier = (id) => setNewInv(f => ({ ...f, supplierId: id, ...(f.ai && f.ai.applied.includes('vatNo') && String(f.vatNo || '') === String(f.ai.vals.vatNo) && id !== f.ai.vals.supplierId ? { vatNo: '', vatOk: false } : {}) }));
  const aiSug = (f, k) => f && f.ai && f.ai.applied.includes(k) && String(f.ai.vals[k]) === String(f[k]) ? <span className="badge b-amber" data-aisug={k} style={{ marginTop: 3 }}>مقترح</span> : null;
  const AiPanel = (f) => { const P = f.aiP; const F = P.fields; const sp = P.supplierId ? (org.suppliers || []).find(x => x.id === P.supplierId) : null;
    const pct = (k) => F.confidence[k] != null ? ' (' + Math.round(F.confidence[k] * 100) + '%)' : '';
    const show = (v) => v == null || v === '' ? '—' : v;
    const rows = [['supplierName', F.supplierName], ['supplierVatNo', F.supplierVatNo], ['invoiceNo', F.invoiceNo], ['date', F.date], ['currency', F.currency], ['subtotal', F.subtotal != null ? money(F.subtotal) : null], ['vat', F.vat != null ? money(F.vat) : null], ['total', F.total != null ? money(F.total) : null]];
    return (<div className="card" style={{ padding: 10, margin: '8px 0', borderColor: 'var(--amber)' }} data-aipanel>
      {P.src === 'qr' ? <><div className="lbl" style={{ marginBottom: 6 }} data-qrsrc>▦ مقروء من رمز QR الضريبي على جهازك — راجع كل حقل قبل الحفظ</div><div className="hint" style={{ fontSize: 11 }}>رقم الفاتورة والبنود ليست في الرمز — أدخلها من الفاتورة. الصافي محسوب: الإجمالي − الضريبة.</div><div className="hint" data-qrnoproof style={{ fontSize: 11, color: 'var(--amber)' }}>الرمز لا يثبت صحة الفاتورة ولا توقيعها — طابقه مع الورقة.</div></>
        : <div className="lbl" style={{ marginBottom: 6 }}><Sparkles size={13} /> مقترح من الذكاء الاصطناعي — راجع كل حقل قبل الحفظ</div>}
      <div className="grid g2" style={{ gap: 4, fontSize: 12 }}>{rows.map(([k, v]) => <div key={k} data-aifield={k}><span style={{ color: 'var(--faint)' }}>{AI_INV_FIELD_AR[k]}{pct(k)}: </span><b className={typeof v === 'string' && /^[\d.,-]+$/.test(v) ? 'num' : ''}>{show(v)}</b></div>)}</div>
      <div style={{ margin: '8px 0', fontSize: 12 }} data-aisupplier>{sp ? <><span className="badge b-mint">المورد: {sp.name} — مطابق بالرقم الضريبي</span><div className="hint" data-aisupcheck style={{ color: 'var(--amber)' }}>تحقق أن الفاتورة صادرة فعلًا من هذا المورد</div></>
        : P.supplierCandidates.length ? <Field label="المورد غير مطابق بالرقم الضريبي — اختر من المرشّحين بالاسم أو اتركه">
          <select className="sel" aria-label="مرشح المورد" value={P.pick || ''} onChange={e => { const v = e.target.value; setNewInv(x => ({ ...x, aiP: { ...aiInvCheck(x.aiP.raw, aiInvCtx(x, v)), pick: v, raw: x.aiP.raw } })); }}>
            <option value="">— لا تغيّر المورد —</option>{P.supplierCandidates.map(c => <option key={c.id} value={c.id}>{c.name} ({Math.round(c.score * 100)}%)</option>)}</select></Field>
        : <span className="hint">لا مورد مطابق ولا مرشّح — اختر المورد من القائمة يدويًا (لا يُنشأ مورد تلقائيًا)</span>}</div>
      {F.lines.length > 0 && <div className="hint" data-ailines>البنود المقروءة ({F.lines.length}) للمرجع فقط — تُختار بنود الفاتورة من الأصناف المضافة: {F.lines.slice(0, 8).map(l => (l.desc || '—') + (l.amount != null ? ' ' + money(l.amount) : '')).join(' · ')}{F.lines.length > 8 ? ' …' : ''}</div>}
      {F.notes && <div className="hint" data-ainotes style={{ color: 'var(--faint)', fontSize: 11, fontStyle: 'italic', opacity: 0.85 }}>نص مقروء من المستند — غير موثوق: <span>{F.notes}</span></div>}
      {P.warnings.length > 0 && <ul style={{ margin: '6px 0', paddingInlineStart: 18, color: 'var(--amber)', fontSize: 12 }} data-aiwarn>{P.warnings.map((w, i) => <li key={i} data-aiwarncode={w.code}>{w.text}</li>)}</ul>}
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <button type="button" className="btn sm pri" data-aiapply onClick={aiInvApply}><Check size={13} />تطبيق على النموذج</button>
        <button type="button" className="btn sm gh" onClick={() => setNewInv(x => ({ ...x, aiP: null }))}>تجاهل المقترح</button>
      </div>
    </div>); };
  // v44.2 — طريقة الدفع إلزامية عند تسجيل فاتورة المورد (قرار المالك): آجل · نقدًا من الخزينة · تحويل بنكي · شيك؛ الدفع الفوري يُسجَّل دفعةً (جزئيًا مسموح والباقي آجل)
  const PMS = [['credit', 'آجل'], ['cash', 'نقدًا من الخزينة'], ['bank', 'تحويل بنكي'], ['cheque', 'شيك']];
  const PM_AR = Object.fromEntries(PMS);
  const PayBox = (f, set, gross, cur) => (
    <div className="card" style={{ padding: 10, margin: '8px 0', background: 'var(--ink2)' }} data-paybox>
      <div className="lbl" style={{ marginBottom: 6 }}>طريقة الدفع (إلزامي)</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{PMS.map(([k, t]) => <button key={k} type="button" data-pm={k} className={'btn sm' + (f.pm === k ? ' pri' : ' gh')} onClick={() => set(x => ({ ...x, pm: k, payAmt: x.payAmt != null && x.payAmt !== '' ? x.payAmt : '', payFund: x.payFund || (k === 'cash' ? '1101' : '1201') }))}>{t}</button>)}</div>
      {f.pm && f.pm !== 'credit' && <div className="grid g3" style={{ marginTop: 8 }}>
        <Field label={'المبلغ المدفوع الآن' + (isFx(cur) ? ' (' + cur + ')' : '')}><input className="inp n" inputMode="decimal" aria-label="المبلغ المدفوع" placeholder={money(gross)} value={f.payAmt ?? ''} onChange={e => set(x => ({ ...x, payAmt: e.target.value.replace(/[^\d.]/g, '') }))} />
          <div className="hint">فارغ = كامل الفاتورة <span className="num">{money(gross)}</span> · الأقل منه يبقى باقيه آجلًا</div></Field>
        {f.pm !== 'cash' && <Field label="من حساب"><select className="sel" aria-label="حساب الدفع" value={f.payFund || '1201'} onChange={e => set(x => ({ ...x, payFund: e.target.value }))}><option value="1201">البنك التجميعي</option>{branchBanks(org).map(bb => <option key={bb.code} value={bb.code}>{bb.name}</option>)}</select></Field>}
        {f.pm !== 'cash' && <Field label={f.pm === 'cheque' ? 'رقم الشيك (إلزامي)' : 'مرجع التحويل (اختياري)'}><input className="inp" aria-label="مرجع الدفع" value={f.payRef || ''} onChange={e => set(x => ({ ...x, payRef: e.target.value }))} /></Field>}
      </div>}
    </div>);
  // يعيد { pm, payments, paidAmount } أو { err } — gross بعملة الفاتورة، fxR سعرها (1 للريال)، grossSar بالريال
  const payOf = (f, gross, grossSar, fxR, date, supplierId) => {
    if (!f.pm || !PM_AR[f.pm]) return { err: 'اختر طريقة الدفع: آجل أو نقدًا أو تحويل بنكي أو شيك' };
    if (f.pm === 'credit') return { pm: 'credit', payments: [], paidAmount: 0 };
    if (sodOn(org, 'supPay')) return { err: 'فصل المهام مفعّل: سجّل الفاتورة «آجل» ويسددها مستخدم آخر' };   // v56.130
    const wb = supplierId ? whtPayBlock(org, supplierId) : ''; if (wb) return { err: wb + ' — سجّل الفاتورة آجلة' };   // v56.47 (E7)
    if (f.pm === 'cheque' && !String(f.payRef || '').trim()) return { err: 'أدخل رقم الشيك' };
    const fc = f.payAmt === '' || f.payAmt == null ? gross : Number(f.payAmt) || 0;
    if (!(fc > 0)) return { err: 'أدخل المبلغ المدفوع' }; if (fc > gross + 0.005) return { err: 'المدفوع أكبر من قيمة الفاتورة' };
    const full = fc >= gross - 0.005; const sar = full ? grossSar : Math.round(fc * fxR * 100) / 100;
    const fund = f.pm === 'cash' ? '1101' : (f.payFund || '1201');
    const p = { id: uid('ipay'), amount: sar, date, fund, by: me.name, at: nowISO(), pm: f.pm, ...(String(f.payRef || '').trim() ? { ref: String(f.payRef).trim() } : {}), ...(fxR !== 1 ? { fc, rate: fxR, paid: sar } : {}) };
    return { pm: f.pm, payments: [p], paidAmount: sar };
  };
  const dueOf = (supplierId, from) => { const sp0 = suppliers.find(x => x.id === supplierId) || {}; const dd = new Date(from + 'T12:00:00'); dd.setDate(dd.getDate() + (Number(sp0.terms) || 0)); return isoD(dd); };
  const saveGrn = async (p2, takes, wid, tw, rDate, f) => {
    const no = 'GRN-' + rDate.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
    const lines = p2.lines.map((l, i) => takes[i] > 0 ? { li: i, itemId: l.itemId || '', desc: l.desc, ...(l.note ? { note: l.note } : {}), qty: takes[i], factor: Number(l.factor) || 1, uomName: l.uomName || '', price: Number(l.price) || 0,
      ...((f.batch || [])[i] ? { batch: f.batch[i] } : {}), ...((f.expiry || [])[i] ? { expiry: f.expiry[i] } : {}) } : null).filter(Boolean);
    let g = { id: uid('grn'), grn: no, date: rDate, whId: wid, branchId: (tw && tw.branchId) || '', supplierId: p2.supplierId, lines, status: 'qc', by: me.name, byEmail: me.email || '', at: nowISO(),
      supInvNo: String(f.supInvNo || '').trim(), supInvAmt: Number(f.supInvAmt) || 0, taxable: f.taxable !== false };
    const dId = await archiveImg(f.img, { branchId: g.branchId, title: 'فاتورة مورد ' + (g.supInvNo || p2.poNo) + ' — ' + p2.supplierName, amount: g.supInvAmt, ref: g.supInvNo || p2.poNo }); if (dId) g.docId = dId;
    const sg = await signoff('grn', 'submit', g, { branchId: '' }); if (!sg.ok) return say(sigFailMsg(sg, 'الاستلام'), 'no'); if (sg.id) g = { ...g, sigSubmit: sg.id };
    let grnErr = '';
    const ok = await commit(d => { grnErr = ''; const P = (d.purchaseOrders || []).find(x => x.id === p2.id);   // v56.234 (المراجعة): الفحص على البيانات الحية
      if (!P || P.status === 'pending' || P.status === 'rejected' || P.status === 'closed') { grnErr = 'تغيّرت حالة أمر الشراء — حدّث الشاشة'; return d; }   // المراجعة الثانية: حالة الأمر أيضًا
      if (P && P.lines.some((l, i) => (takes[i] || 0) > remOfLine(l) + 0.0005)) { grnErr = 'الكمية تتجاوز المتبقي بعد استلام آخر — حدّث الشاشة'; return d; }
      return { ...d, purchaseOrders: (d.purchaseOrders || []).map(x => (x.id !== p2.id || (x.grns || []).some(y => y.id === g.id)) ? x
      : { ...x, grns: [...(x.grns || []), g], status: x.status === 'open' ? 'partial' : x.status, lines: x.lines.map((l, i) => ({ ...l, inQc: Math.round(((Number(l.inQc) || 0) + (takes[i] || 0)) * 1000) / 1000 })) }) }; },
      { skip: () => !!grnErr, actionType: 'update', targetType: 'purchase_order', targetId: p2.id, title: 'سجّل استلامًا بانتظار الفحص', details: p2.poNo + ' · ' + g.grn + ' · ' + lines.length + ' بند' });
    if (grnErr) return say('لم يُسجَّل الاستلام — ' + grnErr, 'no');
    if (ok === false) return;
    setRecv(null); say('سُجّل الاستلام ' + g.grn + ' بانتظار الفحص — لا يدخل المخزون قبل أن يفحصه شخص غير المستلم ✓');
  };
  const saveQc = async () => {
    const g = qc.g; const p2 = (ops.purchaseOrders || []).find(x => x.id === qc.po.id) || qc.po;
    if (!canInspect) return say('الفحص للأدوار المركزية المخوّلة بالترحيل', 'no');
    if (((g.byEmail && me.email) ? g.byEmail === me.email : g.by === me.name) && !ROLES[me.role]?.admin) return say('الفحص يجريه شخص غير من سجّل الاستلام', 'no');
    const qDate = today(); if (periodLocked(org, qDate)) return say(LOCK_MSG(qDate), 'no');
    const acc = g.lines.map((l, k) => Math.min(Math.max(Number(qc.acc[k]) || 0, 0), l.qty));
    const rej = g.lines.map((l, k) => Math.round((l.qty - acc[k]) * 1000) / 1000);
    if (rej.some((r, k) => r > 0 && !String(qc.why[k] || '').trim())) return say('اكتب سبب الرفض لكل كمية مرفوضة', 'no');
    const sg = await signDecision('grn', 'approve', g, { branchId: '' }); if (!sg.ok) return say(sigFailMsg(sg, 'الفحص'), 'no');
    const wid = g.whId || ''; const tw = wid ? whOf(org).find(w => w.id === wid) : null;
    const moves = g.lines.map((l, k) => { const it = items.find(x => x.id === l.itemId); const fac = Number(l.factor) || 1;
      return (acc[k] > 0 && l.itemId && (!it || isStocked(it))) ? { id: uid('sm'), date: qDate, itemId: l.itemId, kind: 'purchase', qty: Math.round(acc[k] * fac * 1000) / 1000,
        unitCost: Math.round((Number(l.price) || 0) / fac * 10000) / 10000, note: 'فحص ' + g.grn + ' — ' + l.desc + (fac > 1 ? ' (' + acc[k] + ' ' + (l.uomName || '') + ')' : ''), ref: p2.poNo, by: me.name, at: nowISO(),
        grnRef: g.id, grn: g.grn, ...(l.batch ? { batch: l.batch } : {}), ...(l.expiry ? { expiry: l.expiry } : {}), ...(wid ? { whId: wid } : {}), ...(tw && tw.kind === 'branch' ? { branchId: tw.branchId } : {}) } : null; }).filter(Boolean);
    const brMoves = moves.filter(m => m.branchId), mainMoves = moves.filter(m => !m.branchId);
    const qcRec = { by: me.name, byEmail: me.email || '', at: nowISO(), date: qDate, ...(sg.id ? { sig: sg.id } : {}), lines: g.lines.map((l, k) => ({ acc: acc[k], rej: rej[k], why: String(qc.why[k] || '').trim() })) };
    // v44.0: مطابق كليًا (كل البنود كاملة بلا رفض) ومعه رقم فاتورة المورد ⇒ فاتورة تلقائية بسعر الأمر
    const accOfLi = (i) => sum(g.lines.map((l, k) => [l, k]).filter(([l]) => l.li === i), ([, k]) => acc[k]);
    const expQ = rcvExpected(p2, accOfLi, g.taxable !== false);
    const autoInv = (fullMatch(p2, accOfLi) && rej.every(r => !(r > 0)) && g.supInvNo && !invNoTaken(p2.supplierId, g.supInvNo) && Math.abs((Number(g.supInvAmt) || 0) - expQ.gross) <= 0.01 && !needVat(p2.supplierId, expQ.vat))
      ? invFromCv({ rows: g.lines.map((l, k) => ({ g: g.id, grn: g.grn, k, itemId: l.itemId, desc: l.desc, qty: acc[k], factor: Number(l.factor) || 1, poPrice: Number(l.price) || 0, price: String(Number(l.price) || 0), whId: g.whId, branchId: g.branchId })),
          supInvNo: g.supInvNo, date: qDate, dueDate: dueOf(p2.supplierId, qDate), taxable: !!(org.taxCfg || {}).enabled && g.taxable !== false }, p2) : null;
    if (autoInv) { autoInv.auto = 'match'; if (g.docId) autoInv.docId = g.docId; }
    let staleQc = false;
    const ok = await commit(d => {
      staleQc = !currentInspection(d, p2, g);
      if (staleQc) return d;
      return { ...d,
      whMoves: [...brMoves.filter(m => !(d.whMoves || []).some(x => x.id === m.id)), ...(d.whMoves || [])],
      stockMoves: [...mainMoves.filter(m => !(d.stockMoves || []).some(x => x.id === m.id)), ...(d.stockMoves || [])],
      ...(autoInv ? { invoices: (d.invoices || []).some(x => x.id === autoInv.id) ? (d.invoices || []) : [autoInv, ...(d.invoices || [])] } : {}),
      purchaseOrders: (d.purchaseOrders || []).map(x => {
        if (x.id !== p2.id) return x; const cur = (x.grns || []).find(y => y.id === g.id); if (!cur || cur.status !== 'qc') return x;
        const lines = x.lines.map((l, i) => { const gl = g.lines.map((q, k) => [q, k]).filter(([q]) => q.li === i);
          return gl.length ? { ...l, inQc: Math.max(0, Math.round(((Number(l.inQc) || 0) - sum(gl, ([q]) => q.qty)) * 1000) / 1000), received: Math.round(((Number(l.received) || 0) + sum(gl, ([, k]) => acc[k])) * 1000) / 1000 } : l; });
        return { ...x, lines, status: lines.every(l => (Number(l.received) || 0) >= (Number(l.qty) || 0)) ? 'received' : 'partial', grns: (x.grns || []).map(y => y.id === g.id ? { ...y, status: 'done', qc: qcRec, ...(autoInv ? { invoiceId: autoInv.id } : {}) } : y),
          ...(autoInv ? { invoiceId: x.invoiceId || autoInv.id, invoiceIds: [...new Set([...(x.invoiceIds || []), autoInv.id])] } : {}) };
      }) }; }, { skip: () => staleQc, actionType: 'update', targetType: 'purchase_order', targetId: p2.id, title: 'فحص استلام أمر شراء',
      details: p2.poNo + ' · ' + g.grn + ' · مقبول ' + sum(acc, x => x) + ' · مرفوض ' + sum(rej, x => x) + (moves.length ? ' · دخل المخزون' : '') });
    if (staleQc) return say('تغيّر الأمر أو الاستلام أو الفاتورة. حدّث الشاشة وأعد المطابقة', 'no');
    if (ok === false) return;
    const costUp = g.lines.map((l, k) => (acc[k] > 0 && l.itemId && l.price > 0) ? { id: l.itemId, lastPrice: Math.round(l.price / (Number(l.factor) || 1) * 10000) / 10000 } : null).filter(Boolean);
    const okCp = !costUp.length || await commitOrg(d => ({ ...d, items: (d.items || []).map(it => { const u = costUp.find(c => c.id === it.id); return u ? { ...it, lastPrice: u.lastPrice, lastSupplier: p2.supplierName, lastAt: qDate } : it; }) }),
      { actionType: 'update', targetType: 'stock_item', targetId: p2.id, title: 'سجّل آخر سعر شراء للأصناف', details: p2.poNo });
    setQc(null); say('اعتُمد الفحص ' + g.grn + (moves.length ? ' — دخل المقبول ' + (wid ? whName(org, wid) : 'المخزون') : '') + (sum(rej, x => x) > 0 ? ' · المرفوض يبقى مطلوبًا من المورد' : '') + (autoInv ? ' · مطابق: أُنشئت الفاتورة ' + autoInv.invoiceNo + ' تلقائيًا' : ' · غير مطابق آليًا: يحوّله المحاسب أو مدير النظام لفاتورة') + ' ✓' + (okCp === false ? ' — ⚠ لم يُحفظ آخر سعر شراء للأصناف (مرجعي فقط؛ لا يؤثر في التكلفة)' : ''), okCp === false ? 'no' : undefined);
  };
  const closeRest = async (p2) => {
    if (!canInspect) return say('للأدوار المركزية المخوّلة', 'no');
    if ((p2.lines || []).some(l => (Number(l.inQc) || 0) > 0)) return say('افحص الاستلامات المعلّقة أولًا', 'no');
    const why = window.prompt('إقفال المتبقي من ' + p2.poNo + ' (لن يُورَّد) — السبب:'); if (why === null) return; if (!why.trim()) return say('اكتب السبب', 'no');
    if (await commit(d => ({ ...d, purchaseOrders: (d.purchaseOrders || []).map(x => x.id === p2.id ? { ...x, status: 'closed', closeNote: why.trim(), closedBy: me.name, closedAt: nowISO() } : x) }),
      { actionType: 'update', targetType: 'purchase_order', targetId: p2.id, title: 'أقفل المتبقي من أمر شراء', details: p2.poNo + ' · ' + why.trim() }) === false) return;
    say('أُقفل المتبقي من ' + p2.poNo + ' ✓');
  };
  // التحويل لفاتورة: الاستلامات المفحوصة غير المفوترة — بأسعار فاتورة المورد
  const grnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));
  const openCv = (p2) => { const gs = grnsToBill(p2); const sp0 = suppliers.find(x => x.id === p2.supplierId) || {};
    const rows = gs.flatMap(g => g.lines.map((l, k) => ({ g: g.id, grn: g.grn, k, itemId: l.itemId, desc: l.desc, note: l.note || '', qty: (g.qc.lines[k] || {}).acc || 0, factor: Number(l.factor) || 1, poPrice: Number(l.price) || 0, price: String(Number(l.price) || 0), whId: g.whId, branchId: g.branchId })).filter(r => r.qty > 0));
    const due = (() => { const dd = new Date(today() + 'T12:00:00'); dd.setDate(dd.getDate() + (Number(sp0.terms) || 0)); return isoD(dd); })();
    setCv({ po: p2, rows, supInvNo: (gs.find(g => g.supInvNo) || {}).supInvNo || '', docId: (gs.find(g => g.docId) || {}).docId || '', date: today(), dueDate: due, taxable: !!(org.taxCfg || {}).enabled }); };
  // v56.328 (طلب المالك): ضمّ أمر آخر للمورد نفسه إلى الفاتورة — صفوف استلاماته غير المفوترة (المستلمة فقط، قرار المالك) بالشكل نفسه لـ openCv مع رقم أمرها
  const cvRowsOf = (p3) => grnsToBill(p3).flatMap(g => g.lines.map((l, k) => ({ g: g.id, grn: g.grn, k, po: p3.id, poNo: p3.poNo, itemId: l.itemId, desc: l.desc, note: l.note || '', qty: (g.qc.lines[k] || {}).acc || 0, factor: Number(l.factor) || 1, poPrice: Number(l.price) || 0, price: String(Number(l.price) || 0), whId: g.whId, branchId: g.branchId })).filter(r => r.qty > 0));
  const cvToggle = (p3) => setCv(c => { const m = c.more || [];
    return m.includes(p3.id) ? { ...c, more: m.filter(x => x !== p3.id), rows: c.rows.filter(r => r.po !== p3.id) } : { ...c, more: [...m, p3.id], rows: [...c.rows, ...cvRowsOf(p3)] }; });
  const cvCalc = (c) => { const r2 = (n) => Math.round(n * 100) / 100;
    const poNet = r2(sum(c.rows, r => r.qty * r.poPrice)), net = r2(sum(c.rows, r => r.qty * (Number(r.price) || 0)));
    const vat = (org.taxCfg || {}).enabled && c.taxable ? r2(net * ((Number((org.taxCfg || {}).rate) || 15) / 100)) : 0;
    const pct = poNet > 0 ? Math.round((net - poNet) / poNet * 10000) / 100 : 0;
    // v56.328: الفاتورة المدمجة — يُعلَّق الاعتماد أيضًا إن تجاوز فرق أمر واحد التسامح (لا يُخفيه فرق معاكس في أمر آخر)
    const byPo = (c.more || []).length ? pmPoVar(c.rows, c.po.id) : null; const poOver = !!byPo && Object.values(byPo).some(o => Math.abs(o.pct) > varTol + 1e-9);
    return { poNet, net, vat, gross: r2(net + vat), pct, over: Math.abs(pct) > varTol + 1e-9 || poOver || lineVariance(c.rows, varTol), ...(byPo ? { byPo } : {}) }; };
  const invFromCv = (c, p2) => { const k = cvCalc(c);
    const lines = c.rows.map(r => { const it = items.find(x => x.id === r.itemId); const fac = r.factor || 1; const pr = Number(r.price) || 0;
      return { itemId: r.itemId || '', desc: r.desc, qty: Math.round(r.qty * fac * 1000) / 1000, unitCost: Math.round(pr / fac * 10000) / 10000, price: pr, poPrice: r.poPrice,
        net: Math.round(r.qty * pr * 100) / 100, poNet: Math.round(r.qty * r.poPrice * 100) / 100, stock: !!(r.itemId && (!it || isStocked(it))), grnRef: r.g, grnLine: r.k, ...(r.note ? { note: r.note } : {}) }; });
    return { id: uid('inv'), invoiceNo: c.supInvNo.trim(), supplierId: p2.supplierId, supplierName: p2.supplierName, amount: k.gross, vatAmt: k.vat, taxable: k.vat > 0,
      date: c.date, dueDate: c.dueDate || c.date, paidAmount: 0, branchId: c.rows[0].branchId || p2.branchId || '', poId: p2.id, poNo: p2.poNo, whId: c.rows[0].whId || '',
      grnRefs: [...new Set(c.rows.map(r => r.g))], grn: [...new Set(c.rows.map(r => r.grn))].join('، '), lines, poNet: k.poNet, varPct: k.pct, by: me.name, createdAt: nowISO() }; };
  // v56.328: فاتورة مدمجة من عدة أوامر (poIds) — الحارس والربط عبر كل الأوامر (po-merge-core.js)؛ الفاتورة لأمر واحد كما هي أدناه
  const postInvMulti = async (inv, extra) => { let billed = false;
    const ok = await commit(d => { const r = pmApply(d, inv); billed = r.billed; return r.next; }, extra && typeof extra === 'object' ? { ...extra, skip: () => billed } : extra);
    if (billed) { say('تغيّر الأمر أو الاستلام أو الفاتورة. حدّث الشاشة وأعد المطابقة', 'no'); return false; }
    return ok; };
  const postInv = async (p2, inv, extra) => { if (pmPoIds(inv).length > 1) return postInvMulti(inv, extra); let billed = false;
    const ok = await commit(d => { billed = false; const P = (d.purchaseOrders || []).find(x => x.id === p2.id);   // v56.234 (المراجعة): استلام فُوتر من شاشة أخرى لا يُفوتر مرة ثانية (كان يقفل 2105 مرتين)
      if (pmBilledElsewhere(d, inv) || (P && (P.grns || []).some(g => (inv.grnRefs || []).includes(g.id) && g.invoiceId && g.invoiceId !== inv.id)) || (d.invoices || []).some(x => x.id !== inv.id && (x.grnRefs || []).some(r => (inv.grnRefs || []).includes(r)))) { billed = true; return d; }
      return { ...d,
    invoices: (d.invoices || []).some(x => x.id === inv.id) ? (d.invoices || []) : [inv, ...(d.invoices || [])],
    purchaseOrders: (d.purchaseOrders || []).map(x => x.id !== p2.id ? x : { ...x, pinv: undefined, invoiceId: x.invoiceId || inv.id, invoiceIds: [...new Set([...(x.invoiceIds || []), inv.id])],
      grns: (x.grns || []).map(g => inv.grnRefs.includes(g.id) ? { ...g, invoiceId: inv.id } : g) }) }; }, extra && typeof extra === 'object' ? { ...extra, skip: () => billed } : extra);
    if (billed) { say('تغيّر الأمر أو الاستلام أو الفاتورة. حدّث الشاشة وأعد المطابقة', 'no'); return false; }
    return ok; };
  const saveCv = async () => {
    const c = cv; const p2 = (ops.purchaseOrders || []).find(x => x.id === c.po.id) || c.po;
    if (!canBill) return say('تحويل الاستلام غير المطابق إلى فاتورة للمحاسب ومدير النظام فقط', 'no');
    const more = (c.more || []).map(id => (ops.purchaseOrders || []).find(x => x.id === id)).filter(Boolean);   // v56.328 أوامر مضمومة
    if ((c.more || []).length) { if (!pmOn(org)) return say('دمج أوامر الشراء غير مفعّل', 'no'); const why = pmCheck(ops.purchaseOrders, [p2.id, ...c.more]); if (why) return say(why, 'no'); }
    if (!c.supInvNo.trim()) return say('أدخل رقم فاتورة المورد كما هو مطبوع', 'no');
    if (c.rows.some(r => String(r.price ?? '').trim() === '' || !Number.isFinite(Number(r.price)) || Number(r.price) < 0)) return say('سعر غير صالح', 'no');
    if (periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
    const k0 = purKey({ supplierId: p2.supplierId, invoiceNo: c.supInvNo.trim() }); const o = (ops.invoices || []).find(i => purKey(i) === k0);
    if (o) return say('فاتورة مكررة: رقم ' + c.supInvNo.trim() + ' للمورد مسجّل بتاريخ ' + (o.date || '') + ' — لم يُحفظ', 'no');
    const k = cvCalc(c);
    const pyC = payOf(c, k.gross, k.gross, 1, c.date, p2.supplierId); if (pyC.err) return say(pyC.err, 'no');
    if (!(await ensureVat(p2.supplierId, k.vat, c.vatNo))) return;
    const inv = invFromCv(c, p2); if (more.length) Object.assign(inv, pmInvLink(p2, more)); inv.pm = pyC.pm; if (pyC.payments.length) { inv.payments = pyC.payments; inv.paidAmount = pyC.paidAmount; }
    const cDoc = c.img ? await archiveImg(c.img, { branchId: inv.branchId, title: 'فاتورة مورد ' + inv.invoiceNo + ' — ' + p2.supplierName, amount: inv.amount, ref: inv.invoiceNo }) : (c.docId || null); if (cDoc) inv.docId = cDoc;
    if (k.over) {
      // فوق التسامح: تنتظر اعتماد شخص آخر (توقيع تقديم موسوم بالتنبيه — القواعد تمنع مقدّمها من اعتمادها)
      let pv = { ...inv, varHold: true, submittedEmail: me.email || '' };
      const sg = await signoff('pinv', 'submit', pv, { branchId: '', alert: true }); if (!sg.ok) return say(sigFailMsg(sg, 'الفاتورة'), 'no'); if (sg.id) pv = { ...pv, sigSubmit: sg.id };
      let held = true;
      const ok = await commit(d => { const r = pmHold(d, pv); held = r.held; return r.next; },
        { skip: () => !held, actionType: 'update', targetType: 'purchase_order', targetId: pmPoIds(pv).join(','), need: 'post',
          title: 'فاتورة مورد بفرق سعر يتجاوز التسامح — بانتظار الاعتماد', details: pv.poNo + ' · ' + inv.invoiceNo + ' · ' + money(inv.amount) + ' · ' + k.pct + '%' });
      if (!held) return say('تغيّر الأمر أو الاستلام أو الفاتورة. حدّث الشاشة وأعد المطابقة', 'no');
      if (ok === false) return;
      setCv(null); return say('تجاوز فرق السعر حد السماح في بند أو أمر أو إجمالي الفاتورة. يلزم اعتماد شخص آخر', 'no');
    }
    // توقيع موثّق للتحويل — القواعد تقبله من المحاسب ومدير النظام فقط
    const sgc = await signoff('pinv', 'submit', inv, { branchId: '', alert: false }); if (!sgc.ok) return say(sigFailMsg(sgc, 'تحويل الفاتورة'), 'no'); if (sgc.id) inv.sigSubmit = sgc.id;
    const ok = await postInv(p2, inv, { actionType: 'create', targetType: 'expense', targetId: inv.id, title: more.length ? 'دمج أوامر شراء في فاتورة مورد واحدة' : 'حوّل استلامات مفحوصة إلى فاتورة مورد',
      details: (more.length ? inv.poNo : p2.poNo) + ' · ' + inv.invoiceNo + ' · ' + money(inv.amount) + (k.pct ? ' · فرق ' + k.pct + '% ضمن التسامح' : '') });
    if (ok === false) return;
    setCv(null); say('سُجّلت الفاتورة ' + inv.invoiceNo + ' بـ ' + money(inv.amount) + ' وأُنشئ قيدها ✓');
  };
  const decidePinv = async (p2, approve) => {
    const pv = p2.pinv; if (!pv) return;
    if (!canApprovePo) return say('اعتماد فرق السعر لمعتمدي أوامر الشراء', 'no');
    if (approve && (pv.submittedEmail && me.email ? pv.submittedEmail.trim().toLowerCase() === me.email.trim().toLowerCase() : pv.by === me.name)) return say('يعتمد الفرقَ شخصٌ غير من سجّل الفاتورة', 'no');
    const note = approve ? '' : window.prompt('سبب رفض فاتورة ' + pv.invoiceNo + ':'); if (!approve && note === null) return;
    const sg = await signDecision('pinv', approve ? 'approve' : 'reject', pv, { branchId: '' }); if (!sg.ok) return say(sigFailMsg(sg, approve ? 'اعتماد الفرق' : 'رفض الفاتورة'), 'no');
    if (approve) {
      if (periodLocked(org, pv.date)) return say(LOCK_MSG(pv.date), 'no');
      const { varHold, ...inv } = pv; const rec = { ...inv, varApprovedBy: me.name, varApprovedAt: nowISO(), ...(sg.id ? { sigVar: sg.id } : {}) };
      const ok = await postInv(p2, rec, { actionType: 'create', targetType: 'expense', targetId: rec.id, need: 'post', title: 'اعتمد فرق سعر فاتورة مورد', details: (rec.poNo || p2.poNo) + ' · ' + rec.invoiceNo + ' · فرق ' + rec.varPct + '%' });
      if (ok !== false) say('اعتُمد الفرق وسُجّلت الفاتورة ' + rec.invoiceNo + ' ✓');
    } else {
      let stale = false;
      const ok = await commit(d => {
        const next = pmReject(d, pv, { no: pv.invoiceNo, note, by: me.name, at: nowISO() });
        stale = d === next;
        return next;
      }, { skip: () => stale, actionType: 'update', targetType: 'purchase_order', targetId: pmPoIds(pv).join(','), need: 'post',
        title: 'رفض فاتورة مورد بفرق سعر', details: pv.poNo + ' · ' + pv.invoiceNo + ' · ' + note });
      if (stale) return say('تغيّرت الفاتورة المعلّقة. حدّث الشاشة قبل اتخاذ القرار', 'no');
      if (ok !== false) say('رُفضت الفاتورة — تعود الاستلامات بانتظار فاتورة صحيحة');
    }
  };
  // فاتورة خدمات ومصروفات: بنود متعددة لكل منها حساب مصروف من دليل الحسابات (قرار المالك)
  // v44.3 (قرار المالك): كل حسابات الدليل متاحة لبنود فاتورة الخدمات والمصروفات — مرتبة بالرمز ومجمّعة بالنوع، عدا ذمم الموردين 2101 (طرف الفاتورة الدائن)
  const ACC_KIND_AR = { asset: 'الأصول', liab: 'الالتزامات', equity: 'حقوق الملكية', rev: 'الإيرادات', exp: 'المصروفات' };
  const svcOpen = !!svc;
  const svcChart = useMemo(() => svcOpen ? buildAccounting(org, {}).accounts : [], [svcOpen, org]);
  const svcCt = useMemo(() => coaCtlCodes(org), [org.warehouses]);   // v56.234 (قرار المالك بعد المراجعة): حسابات الرقابة ممنوعة في بنود الخدمات كالقيد اليدوي
  // v56.234 (قرار المالك بعد المراجعة الثانية): والقائمة الأوسع — حسابات الرقابة والمقابلة التي لا يقترحها الذكاء الاصطناعي (النقد والبنوك والذمم والسلف و1501…)
  //   عدا المصروفات التي يرحّلها النظام آليًا (رواتب، إهلاك…) فقرار حظرها ليس من هذا القرار؛ ومعها ضريبة المخرجات 2301/2302
  const SVC_AUTO_EXP = ['5201', '5202', '5203', '5204', '5205', '5701', '5401', '5803', '5804', '5801'];
  const svcBan = (a) => { const c = String((a && a.code) || ''); return !c || c === '2101' || c === '2301' || c === '2302' || svcCt.has(c) || (aiSvcCtl(a, org) && !SVC_AUTO_EXP.includes(c)); };
  const svcAccs = useMemo(() => svcChart.filter(a => !svcBan(a)).map(a => ({ code: String(a.code), name: a.name, kind: a.kind || 'exp' })).sort((x, y) => x.code.localeCompare(y.code)), [svcChart, svcCt, org]);
  const svcAiAccs = useMemo(() => aiSvcAccList(svcChart, org), [svcChart, org]);   // v56.57 (قرار المجلس 1): ما يُرسل للذكاء الاصطناعي ويُقترح — بلا حسابات الرقابة؛ الاختيار اليدوي على svcAccs كما هو
  const svcGroups = Object.keys(ACC_KIND_AR).map(k => [k, svcAccs.filter(a => a.kind === k)]).concat([['', svcAccs.filter(a => !ACC_KIND_AR[a.kind])]]).filter(([, l]) => l.length);
  const svcLine = () => ({ desc: '', accCode: '', net: '', taxable: !!(org.taxCfg || {}).enabled });
  const svcCalc = (f) => { const r2 = (n) => Math.round(n * 100) / 100; const rate = (Number((org.taxCfg || {}).rate) || 15) / 100;
    const ls = f.lines.map(l => { const n = r2(Number(l.net) || 0); return { ...l, n, v: (org.taxCfg || {}).enabled && l.taxable ? r2(n * rate) : 0 }; });
    return { ls, net: r2(sum(ls, l => l.n)), vat: r2(sum(ls, l => l.v)), gross: r2(sum(ls, l => l.n + l.v)) }; };
  const saveSvc = async (asDraft) => {
    const f = svc; const sp = suppliers.find(x => x.id === f.supplierId); if (!sp) return say('اختر المورد', 'no');
    const k = svcCalc(f); const ls = k.ls.filter(l => l.n !== 0);
    { const bad = (f.lines || []).find(l => l && l.accCode && svcBan(svcChart.find(a => String(a.code) === String(l.accCode)) || { code: String(l.accCode) })); if (bad && asDraft !== true) return say('الحساب ' + bad.accCode + ' حساب رقابة لا يُستعمل في بند فاتورة خدمات — اختر حساب المصروف أو الأصل المناسب', 'no'); }   // v56.234
    if (asDraft === true && apDraftOn(org)) return saveDraft('svc', f, sp, k.gross * (isFx(f.cur) ? (Number(f.rate) || 0) : 1));   // v56.232
    const fxR = isFx(f.cur) ? Number(f.rate) || 0 : 1;
    if (isFx(f.cur) && !(fxR > 0)) return say('أدخل سعر صرف ' + f.cur + ' بالريال', 'no');
    const toS = (x) => Math.round(x * fxR * 100) / 100;
    if (!ls.length) return say('أدخل بندًا واحدًا على الأقل بمبلغه', 'no');
    if (ls.some(l => !l.accCode)) return say('اختر حساب المصروف لكل بند', 'no');
    if (ls.some(l => !String(l.desc || '').trim())) return say('اكتب وصف كل بند', 'no');
    if (periodLocked(org, f.date)) return say(LOCK_MSG(f.date), 'no');
    const typedNo = (f.invoiceNo || '').trim();
    if (typedNo) { const od = sdNoTaken(ops, sp.id, typedNo, f.draftId); if (od) return say('فاتورة مكررة: رقم ' + typedNo + ' للمورد «' + sp.name + '» في مسودة بتاريخ ' + (od.date || ''), 'no'); }   // v56.232
    if (typedNo) { const k0 = purKey({ supplierId: sp.id, invoiceNo: typedNo }); const o = (ops.invoices || []).find(i => purKey(i) === k0); if (o) return say('فاتورة مكررة: رقم ' + typedNo + ' للمورد «' + sp.name + '» مسجّل بتاريخ ' + (o.date || ''), 'no'); }
    const pyS = payOf(f, k.gross, Math.round((sum(ls, l => toS(l.n)) + toS(k.vat)) * 100) / 100, fxR, f.date, sp.id); if (pyS.err) return say(pyS.err, 'no');
    if (needVat(sp.id, k.vat) && aiVatPending(f) && !f.vatOk) return say('أكّد أن الرقم الضريبي المقروء يخص هذا المورد قبل حفظه في بطاقته', 'no');   // v56.57 كما في v56.55
    if (!(await ensureVat(sp.id, k.vat, f.vatNo))) return;
    const autoNo = () => { const pre = 'SVC-' + today().replace(/-/g, '').slice(2) + '-'; let n = 1; while ((ops.invoices || []).some(i => i.invoiceNo === pre + String(n).padStart(3, '0')) || sdList(ops).some(x => x.invoiceNo === pre + String(n).padStart(3, '0'))) n++; return pre + String(n).padStart(3, '0'); };
    const br = org.branches.find(b => b.id === f.branchId);
    const rec = { id: uid('inv'), kind: 'svc', ...(f.projectId ? { projectId: f.projectId } : {}), ...(f.deptId ? { deptId: f.deptId } : {}), supplierId: sp.id, supplierName: sp.name, branchId: f.branchId || '', branchName: br ? br.name : 'المركز الرئيسي', invoiceNo: typedNo || autoNo(),
      amount: toS(k.gross), vatAmt: toS(k.vat), taxable: k.vat > 0, paidAmount: 0, date: f.date, dueDate: f.dueDate || f.date,
      expLines: ls.map(l => ({ desc: String(l.desc).trim(), accCode: l.accCode, net: toS(l.n), vat: toS(l.v), ...(isFx(f.cur) ? { fcNet: l.n } : {}) })), by: me.name, createdAt: nowISO(),
      ...(isFx(f.cur) ? { cur: f.cur, fxRate: fxR, fcAmount: k.gross } : {}),
      ...(f.ai ? { aiRead: { at: f.ai.at, by: f.ai.by, applied: f.ai.applied, edited: aiSvcEdited(f), ...(f.ai.src === 'qr' ? { src: 'qr' } : {}) } } : {}) };   // v56.57 أثر القراءة الذكية فقط (البنود كلها ‹lines›)
    const sDoc = (await archiveImg(f.img, { branchId: f.branchId, title: 'فاتورة خدمات ' + rec.invoiceNo + ' — ' + sp.name, amount: rec.amount, ref: rec.invoiceNo })) || f.docId || null; if (sDoc) rec.docId = sDoc;
    // تقريب التحويل: الإجمالي بالريال = مجموع البنود + الضريبة (لا فرق تقريب في القيد)
    rec.amount = Math.round((sum(rec.expLines, l => l.net) + rec.vatAmt) * 100) / 100;
    rec.pm = pyS.pm; if (pyS.payments.length) { const pp = { ...pyS.payments[0], amount: Math.min(pyS.payments[0].amount, rec.amount) }; if (pp.paid != null) pp.paid = pp.amount; rec.payments = [pp]; rec.paidAmount = pp.amount; }
    if (rcmSupOf(org, sp.id)) { const rk = rcmApply(org, rec, { on: f.rcmOn !== false, nr: !!f.rcmNr, ops }); if (rk.err) return say(rk.err, 'no'); Object.assign(rec, rk.doc); }   // v56.51 (1) — الفاتورة بلا الحقل إن لم ينطبق
    if (apNeedsAppr(org, rec.amount)) { if (apDraftDup(ops, rec, f.draftId)) return say('رقم الفاتورة مسجّل لهذا المورد', 'no');   // v56.173 (SP-02)
      const dr = { id: uid('apd'), kind: 'svc', rec, amount: rec.amount, by: me.name, byId: me.id || '', at: nowISO(), status: 'pending' };
      const sd0 = f.draftId ? sdList(ops).find(x => x.id === f.draftId) : null; if (sd0) { dr.prepById = sd0.byId || ''; dr.prepBy = sd0.by || ''; dr.fromDraft = sd0.id; }   // v56.232: فصل المهام — لا يعتمدها مُعدّ المسودة
      let sdGone = false;
      const okD = await commit(d => { sdGone = false; if (f.draftId && !sdLive(d, f.draftId)) { sdGone = true; return d; } const sd = sdPosted(d, f.draftId, { pendingId: dr.id }, me, dr.at); return { ...d, ...sd, apDrafts: [dr, ...((sd.apDrafts) || d.apDrafts || [])] }; }, { skip: () => sdGone, actionType: 'create', targetType: 'expense', targetId: dr.id, title: 'فاتورة خدمات بانتظار الاعتماد', details: sp.name + ' · ' + rec.invoiceNo + ' · ' + money(rec.amount) });
      if (sdGone) return say('تغيّرت حالة المسودة (رُحّلت أو حُذفت) — حدّث الشاشة', 'no'); if (okD === false) return; setSvc(null); return say('حُفظت فاتورة الخدمات ' + rec.invoiceNo + ' بانتظار الاعتماد — لا تدخل الدفاتر حتى يعتمدها غيرك'); }
    let sdGone = false;
    const ok = await commit(d => { sdGone = false; if (f.draftId && !sdLive(d, f.draftId)) { sdGone = true; return d; }
      return { ...d, invoices: [rec, ...(d.invoices || [])], ...sdPosted(d, f.draftId, { invoiceId: rec.id }, me, rec.createdAt) }; }, { skip: () => sdGone, actionType: 'create', targetType: 'expense', targetId: rec.id, title: 'سجّل فاتورة خدمات ومصروفات',
      details: sp.name + ' · ' + rec.invoiceNo + ' · ' + ls.length + ' بند · ' + money(rec.amount) + (rec.aiRead ? ' · ' + (rec.aiRead.src === 'qr' ? 'قراءة رمز QR' : 'قراءة ذكية') + ' (مقترح): طُبّق ' + (rec.aiRead.applied.join('، ') || '—') + ' · عُدّل بعدها ' + (rec.aiRead.edited.join('، ') || '—') : '') });
    if (sdGone) return say('تغيّرت حالة المسودة (رُحّلت أو حُذفت) — حدّث الشاشة', 'no');
    if (ok === false) return;
    setSvc(null); say('سُجّلت فاتورة الخدمات ' + rec.invoiceNo + ' وقُيّد كل بند على حسابه ✓');
  };
  // v56.57 — قراءة فاتورة الخدمات والمصروفات بالذكاء الاصطناعي كمقترح: المفتاح والأدوار والمسار نفسها (kind: 'svc')، ولا حفظ ولا ترحيل
  //   التطبيق يملأ الرأس (بقواعد v56.55) والبنود (الوصف، المبلغ، الخضوع، الحساب) بعلامة «مقترح»؛ الاحتساب العكسي والاستقطاع وطريقة الدفع يختارها المستخدم كالمعتاد
  const aiSvcCtx = (pick) => ({ suppliers: org.suppliers || [], invoices: ops.invoices || [], accounts: svcAiAccs, taxRate: Number((org.taxCfg || {}).rate) || 15, taxOn: !!(org.taxCfg || {}).enabled,
    today: today(), lockedThrough: ((org.periodLocks || {}).lockedThrough) || '', ...(pick ? { pick } : {}) });
  const aiSvcRead = async () => {
    const f0 = svc; if (!aiInvShow(f0) || f0.aiBusy) return;
    const accounts = svcAiAccs; if (!accounts.length) return say('لا حسابات مصروفات أو أصول في الدليل تُقترح منها البنود', 'no');
    setSvc(x => x && ({ ...x, aiBusy: true }));
    try {
      const r = await fetch(aiInvUrl(), { method: 'POST', headers: await aiHeaders(), body: JSON.stringify({ ...aiImgBody(f0.img), kind: 'svc', accounts }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || ('HTTP ' + r.status));
      const P = aiSvcCheck(j.result, aiSvcCtx());
      setSvc(x => x && ({ ...x, aiBusy: false, aiP: { ...P, pick: P.supplierId || '', raw: j.result } }));
    } catch (e) { setSvc(x => x && ({ ...x, aiBusy: false })); say('تعذّرت قراءة الفاتورة: ' + (e.message || 'خطأ غير معروف'), 'no'); }
  };
  // اختيار مرشّح صراحة يعيد الفحص بمورده (الحساب «من آخر استخدام» لهذا المورد)
  const aiSvcPick = (v) => setSvc(x => x && x.aiP ? ({ ...x, aiP: { ...aiSvcCheck(x.aiP.raw, aiSvcCtx(v)), pick: v, raw: x.aiP.raw } }) : x);
  const aiSvcApply = () => { const f = svc; const P = f && f.aiP; if (!P) return; const F = P.fields; const vals = {};
    const sid = (org.suppliers || []).some(x => x.id === P.pick) ? P.pick : '';
    if (sid) vals.supplierId = sid;
    if (F.invoiceNo) vals.invoiceNo = F.invoiceNo;
    if (F.date) vals.date = F.date;
    if (sid && F.supplierVatNo && vatNoOk(F.supplierVatNo) && !vatNoOk(supVatOf(org, sid))) vals.vatNo = F.supplierVatNo;
    const taxOn = !!(org.taxCfg || {}).enabled;
    const blank = (f.lines || []).every(l => !String(l.desc || '').trim() && !String(l.net || '').trim() && !l.accCode);
    let lines = null;
    const pos = F.lines.filter(l => !l.neg);   // بند الخصم لا يُطبَّق (تحذير ظاهر في اللوحة والنموذج)
    if (pos.length && (blank || window.confirm('استبدال البنود المدخلة بالبنود المقروءة؟'))) lines = pos.map(l => {
      const x = { desc: l.desc || '', accCode: l.accCode || '', net: l.amount != null && l.amount > 0 ? String(l.amount) : '', taxable: taxOn && (l.taxable != null ? l.taxable : (F.vat != null ? F.vat > 0.004 : true)) };
      return { ...x, ai: { ...x, from: l.accCode ? l.accFrom : '' } }; });
    const applied = [...Object.keys(vals), ...(lines ? ['lines'] : [])];
    setSvc(x => ({ ...x, ...vals, ...(lines ? { lines } : {}), vatOk: false, aiP: null, ai: { at: nowISO(), by: me.name, applied, vals: { ...vals, ...(lines ? { lines: lines.map(({ ai, ...l }) => l) } : {}) }, total: F.total, neg: F.lines.filter(l => l.neg).map(l => l.amount), ...(P.src === 'qr' ? { src: 'qr' } : {}) } })); };
  const aiSvcEdited = (f) => { const A = (f.ai && f.ai.applied) || []; return [...aiInvEdited(A.filter(k => k !== 'lines'), f.ai.vals, f), ...(A.includes('lines') && aiSvcLinesEdited(f.ai.vals.lines, f.lines) ? ['lines'] : [])]; };
  const aiLineSug = (l) => !!(l && l.ai && l.desc === l.ai.desc && l.accCode === l.ai.accCode && l.net === l.ai.net && !!l.taxable === !!l.ai.taxable);
  // تغيير المورد بعد التطبيق: يُمسح الرقم الضريبي المقروء (v56.55)، وحساب «من آخر استخدام» للمورد السابق ما لم يُعدَّل
  const setSvcSupplier = (id) => setSvc(f => { const clrVat = f.ai && f.ai.applied.includes('vatNo') && String(f.vatNo || '') === String(f.ai.vals.vatNo) && id !== f.ai.vals.supplierId;
    return { ...f, supplierId: id, ...(clrVat ? { vatNo: '', vatOk: false } : {}),
      lines: (f.lines || []).map(l => l.ai && l.ai.from === 'last' && l.accCode === l.ai.accCode && id !== (f.ai && f.ai.vals.supplierId) ? { ...l, accCode: '', ai: { ...l.ai, accCode: '', from: '' } } : l) }; });
  const nonRes = (id) => { const s0 = id ? whtSupOf(org, id) : null; return !!(s0 && s0.nonResident); };
  const AiSvcPanel = (f) => { const P = f.aiP; const F = P.fields; const sp = P.supplierId ? (org.suppliers || []).find(x => x.id === P.supplierId) : null;
    const pct = (k) => F.confidence[k] != null ? ' (' + Math.round(F.confidence[k] * 100) + '%)' : '';
    const show = (v) => v == null || v === '' ? '—' : v;
    const rows = [['supplierName', F.supplierName], ['supplierVatNo', F.supplierVatNo], ['invoiceNo', F.invoiceNo], ['date', F.date], ['currency', F.currency], ['subtotal', F.subtotal != null ? money(F.subtotal) : null], ['vat', F.vat != null ? money(F.vat) : null], ['total', F.total != null ? money(F.total) : null]];
    return (<div className="card" style={{ padding: 10, margin: '8px 0', borderColor: 'var(--amber)' }} data-aipanel data-aisvcpanel>
      {P.src === 'qr' ? <><div className="lbl" style={{ marginBottom: 6 }} data-qrsrc>▦ مقروء من رمز QR الضريبي على جهازك — راجع كل حقل قبل الحفظ</div><div className="hint" style={{ fontSize: 11 }}>رقم الفاتورة والبنود ليست في الرمز — أدخلها من الفاتورة. الصافي محسوب: الإجمالي − الضريبة.</div><div className="hint" data-qrnoproof style={{ fontSize: 11, color: 'var(--amber)' }}>الرمز لا يثبت صحة الفاتورة ولا توقيعها — طابقه مع الورقة.</div></>
        : <div className="lbl" style={{ marginBottom: 6 }}><Sparkles size={13} /> مقترح من الذكاء الاصطناعي — راجع كل حقل قبل الحفظ</div>}
      <div className="grid g2" style={{ gap: 4, fontSize: 12 }}>{rows.map(([k, v]) => <div key={k} data-aifield={k}><span style={{ color: 'var(--faint)' }}>{AI_INV_FIELD_AR[k]}{pct(k)}: </span><b className={typeof v === 'string' && /^[\d.,-]+$/.test(v) ? 'num' : ''}>{show(v)}</b></div>)}</div>
      <div style={{ margin: '8px 0', fontSize: 12 }} data-aisupplier>{sp ? <><span className="badge b-mint">المورد: {sp.name} — مطابق بالرقم الضريبي</span><div className="hint" data-aisupcheck style={{ color: 'var(--amber)' }}>تحقق أن الفاتورة صادرة فعلًا من هذا المورد</div></>
        : P.supplierCandidates.length ? <Field label="المورد غير مطابق بالرقم الضريبي — اختر من المرشّحين بالاسم أو اتركه">
          <select className="sel" aria-label="مرشح المورد" value={P.pick || ''} onChange={e => aiSvcPick(e.target.value)}>
            <option value="">— لا تغيّر المورد —</option>{P.supplierCandidates.map(c => <option key={c.id} value={c.id}>{c.name} ({Math.round(c.score * 100)}%)</option>)}</select></Field>
        : <span className="hint">لا مورد مطابق ولا مرشّح — اختر المورد من القائمة يدويًا (لا يُنشأ مورد تلقائيًا)</span>}</div>
      {F.lines.length > 0 && <div className="tw" style={{ margin: '6px 0' }}><table className="tb" data-aisvclines style={{ fontSize: 12 }}>
        <thead><tr><th>البند المقروء</th><th style={{ textAlign: 'end' }}>قبل الضريبة</th><th style={{ textAlign: 'end' }}>الضريبة</th><th>الحساب المقترح</th></tr></thead>
        <tbody>{F.lines.map((l, i) => <tr key={i} data-aisvcline={i} style={l.neg ? { color: 'var(--amber)' } : null}><td>{show(l.desc)}{l.neg && <span className="badge b-amber" data-aineg style={{ marginInlineStart: 4 }}>خصم — لا يُطبَّق</span>}</td><td className="num" style={{ textAlign: 'end' }}>{l.amount != null ? money(l.amount) : '—'}</td><td className="num" style={{ textAlign: 'end' }}>{l.vat != null ? money(l.vat) : '—'}</td>
          <td>{l.neg ? '—' : l.accCode ? <>{l.accCode} · {l.accName}{l.accFrom === 'last' && <span className="badge b-dim" data-aiaccfrom="last" style={{ marginInlineStart: 4 }}>من آخر استخدام</span>}</> : <span style={{ color: 'var(--amber)' }}>— اختر الحساب —</span>}</td></tr>)}</tbody></table></div>}
      {nonRes(P.pick || f.supplierId) && <div className="hint" data-ainonres style={{ color: 'var(--amber)' }}>المورد مصنّف غير مقيم — الاحتساب العكسي واستقطاع الضريبة وطريقة الدفع لا تُملأ من القراءة: اخترها في النموذج كالمعتاد</div>}
      {!nonRes(P.pick || f.supplierId) && <div className="hint" style={{ fontSize: 11 }}>الاحتساب العكسي واستقطاع الضريبة وطريقة الدفع لا تُملأ من القراءة — تختارها أنت كالمعتاد</div>}
      {F.notes && <div className="hint" data-ainotes style={{ color: 'var(--faint)', fontSize: 11, fontStyle: 'italic', opacity: 0.85 }}>نص مقروء من المستند — غير موثوق: <span>{F.notes}</span></div>}
      {P.warnings.length > 0 && <ul style={{ margin: '6px 0', paddingInlineStart: 18, color: 'var(--amber)', fontSize: 12 }} data-aiwarn>{P.warnings.map((w, i) => <li key={i} data-aiwarncode={w.code}>{w.text}</li>)}</ul>}
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <button type="button" className="btn sm pri" data-aiapply onClick={aiSvcApply}><Check size={13} />تطبيق على النموذج</button>
        <button type="button" className="btn sm gh" onClick={() => setSvc(x => ({ ...x, aiP: null }))}>تجاهل المقترح</button>
      </div>
    </div>); };
  // v30.9 — مرتجع لمورد: يُخرج الأصناف من المستودع بتكلفة شرائها ويُصدر إشعارًا دائنًا يخفض ذمة المورد وضريبة المدخلات
  const retOpen = (p2) => { if (poGrnsNotBilled(p2).length) return say('على الأمر استلام لم يُفوتر — حوّله إلى فاتورة قبل المرتجع (والمرفوض في الفحص لا يحتاج مرتجعًا)', 'no');   /* v56.234 (قرار المالك بعد المراجعة): كان الحارس مع مسار الفحص فقط، فالمرتجع على استلام مباشر غير مطابق يصدر إشعارًا ويترك 2105 مفتوحًا */ const inv0 = (ops.invoices || []).find(i => i.id === p2.invoiceId) || {};
    setRet({ po: p2, date: today(), whId: inv0.whId || MAIN_WH, cnNo: '', reason: '', taxable: inv0.taxable !== false, qtys: p2.lines.map(() => '') }); };
  const saveRet = async () => {
    const f = ret, p2 = f.po, rDate = (f.date || today()).slice(0, 10);
    if (periodLocked(org, rDate)) return say(LOCK_MSG(rDate), 'no');
    if (!(f.reason || '').trim()) return say('اكتب سبب الإرجاع', 'no');
    const takes = p2.lines.map((l, i) => Math.min(Number(f.qtys[i]) || 0, Math.max(0, (Number(l.received) || 0) - (Number(l.returned) || 0))));
    if (!takes.some(q => q > 0)) return say('أدخل كمية مرتجعة', 'no');
    const wid = whOn(org) ? (f.whId || MAIN_WH) : '';
    const tw = wid ? whOf(org).find(w => w.id === wid) : null;
    const SB = stockByWh(org, ops);
    for (let i = 0; i < p2.lines.length; i++) { const l = p2.lines[i]; const it = items.find(x => x.id === l.itemId); if (!(takes[i] > 0) || !l.itemId || (it && !isStocked(it))) continue;
      const need = takes[i] * (Number(l.factor) || 1); const have = wid ? (((SB.byWh[wid] || {})[l.itemId]) || 0) : (SB.total[l.itemId] || 0);
      if (need > have + 0.0005) return say('الرصيد غير كافٍ لإرجاع ' + l.desc + ' من ' + (wid ? whName(org, wid) : 'المخزون') + ' (المتاح ' + q3(have) + ')', 'no'); }
    const cnId = uid('inv'), rtn = 'RTN-' + rDate.replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
    const moves = p2.lines.map((l, i) => { const it = items.find(x => x.id === l.itemId); const fac = Number(l.factor) || 1;
      return (takes[i] > 0 && l.itemId && (!it || isStocked(it))) ? { id: uid('sm'), date: rDate, itemId: l.itemId, kind: 'purchase', qty: -Math.round(takes[i] * fac * 1000) / 1000,
        unitCost: Math.round((Number(l.price) || 0) / fac * 10000) / 10000, note: 'مرتجع لمورد ' + p2.supplierName + ' — ' + l.desc + ' · ' + f.reason.trim(), ref: p2.poNo, rtn, invoiceId: cnId, returnOf: p2.id, by: me.name, at: nowISO(),
        ...(wid ? { whId: wid } : {}), ...(tw && tw.kind === 'branch' ? { branchId: tw.branchId } : {}) } : null; }).filter(Boolean);
    const cnLines = p2.lines.map((l, i) => { if (!(takes[i] > 0)) return null; const it = items.find(x => x.id === l.itemId); const fac = Number(l.factor) || 1;
      return { itemId: l.itemId || '', desc: l.desc, qty: -Math.round(takes[i] * fac * 1000) / 1000, unitCost: Math.round((Number(l.price) || 0) / fac * 10000) / 10000, net: -Math.round(takes[i] * (Number(l.price) || 0) * 100) / 100, stock: !!(l.itemId && it && isStocked(it)) }; }).filter(Boolean);
    const net = Math.round(-cnLines.reduce((a, l) => a + l.net, 0) * 100) / 100;
    const taxOn = !!(org.taxCfg || {}).enabled && f.taxable !== false;
    const vat = taxOn ? Math.round(net * ((Number((org.taxCfg || {}).rate) || 15) / 100) * 100) / 100 : 0;
    const cn = { id: cnId, creditNote: true, invoiceNo: (f.cnNo || '').trim() || rtn, supplierId: p2.supplierId, supplierName: p2.supplierName, amount: -Math.round((net + vat) * 100) / 100, vatAmt: -vat, taxable: taxOn,
      date: rDate, dueDate: rDate, paidAmount: 0, branchId: (tw && tw.branchId) || p2.branchId || '', poId: p2.id, poNo: p2.poNo, appliesTo: p2.invoiceId || '', whId: wid, reason: f.reason.trim(), lines: cnLines, by: me.name, createdAt: nowISO() };
    const brMoves = moves.filter(m => m.branchId), mainMoves = moves.filter(m => !m.branchId);
    let retErr = '';
    const ok = await commit(d => { retErr = ''; const P = (d.purchaseOrders || []).find(x => x.id === p2.id);   // v56.234 (المراجعة): الفحص على البيانات الحية داخل الحفظ
      if (!P) { retErr = 'أمر الشراء لم يعد موجودًا'; return d; }
      if (poGrnsNotBilled(P).length) { retErr = 'على الأمر استلام لم يُفوتر'; return d; }
      if (P.lines.some((l, i) => takes[i] > Math.max(0, (Number(l.received) || 0) - (Number(l.returned) || 0)) + 0.0005)) { retErr = 'الكمية المرتجعة تجاوزت المستلم بعد مرتجع آخر'; return d; }
      return { ...d,
      invoices: (d.invoices || []).some(x => x.id === cn.id) ? d.invoices : [cn, ...(d.invoices || [])],
      whMoves: [...brMoves, ...(d.whMoves || [])], stockMoves: [...mainMoves, ...(d.stockMoves || [])],
      purchaseOrders: (d.purchaseOrders || []).map(x => x.id !== p2.id ? x : { ...x, lines: x.lines.map((l, i) => ({ ...l, returned: Math.round(((Number(l.returned) || 0) + takes[i]) * 1000) / 1000 })), returnIds: [...(x.returnIds || []), cn.id] })
    }; }, { skip: () => !!retErr, actionType: 'create', targetType: 'purchase_order', targetId: p2.id, need: 'post', title: 'مرتجع لمورد', details: p2.poNo + ' · ' + p2.supplierName + ' · ' + money(-cn.amount) + ' · ' + f.reason.trim() });
    if (retErr) return say('لم يُسجَّل المرتجع — ' + retErr, 'no');
    if (ok) { setRet(null); say('سُجّل المرتجع وأُصدر إشعار دائن ' + cn.invoiceNo + ' بـ ' + money(-cn.amount) + ' ✓'); }
  };

  // v47.4 — الإشعار المدين للمشتريات: «نُصدره للمورد» يخفض الذمة والتكلفة وضريبة المدخلات (فرق سعر، خصم مكتسب، نقص/تلف، رسوم غير مستحقة)،
  //          و«استلمناه من المورد» يزيدها (فرق سعر لصالحه، رسوم إضافية). كلاهما مربوط بالفاتورة الأصلية.
  const taxOf = (i) => typeof i.vatAmt === 'number' ? Math.abs(i.vatAmt) > 0.004 : i.taxable === true;
  const vRate = () => Number((org.taxCfg || {}).rate) || 15;
  const accOpts = (i) => { const o = [{ code: (i.accCode || '5198'), ar: 'حساب الفاتورة الأصلية (' + (i.accCode || '5198') + ')' }];
    // v56.234 (قرار المالك بعد المراجعة): لا خيار «المخزون» — الإشعار بلا بنود ولا حركة مخزون فكان يفصل رصيد المستودع في الأستاذ عن تقييم أصنافه
    o.push({ code: '4202', ar: 'خصم مكتسب (4202)' }); return o; };
  const pdnMk = (inv, f, me0) => { const net = Math.round((Number(f.net) || 0) * 100) / 100; const vat = f.taxable ? Math.round(net * vRate() / 100 * 100) / 100 : 0; const tot = Math.round((net + vat) * 100) / 100;
    const no = (f.no || '').trim() || ((f.dir === 'inc' ? 'SDN-' : 'PDN-') + (f.date || today()).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase());
    const base = { id: uid('inv'), invoiceNo: no, supplierId: inv.supplierId, supplierName: inv.supplierName, branchId: inv.branchId || '', branchName: inv.branchName || '', date: f.date, dueDate: f.dir === 'inc' ? (inv.dueDate && inv.dueDate > f.date ? inv.dueDate : f.date) : f.date, paidAmount: 0,
      appliesTo: inv.id, refNo: inv.invoiceNo, ...(inv.projectId ? { projectId: inv.projectId } : {}), ...(inv.deptId ? { deptId: inv.deptId } : {}),   /* v56.27: الإشعار يرث قسم الفاتورة */ reason: f.reason.trim(), taxable: !!f.taxable, accCode: f.acc, ...(inv.whId ? { whId: inv.whId } : {}), ...(f.disc ? { disc: true } : {}), by: me0.name, createdAt: nowISO() };
    return f.dir === 'inc' ? { ...base, supDebit: true, amount: tot, vatAmt: vat } : { ...base, creditNote: true, debitNote: true, amount: -tot, vatAmt: -vat }; };
  const savePdn = async () => {
    const f = pdn, inv = f.inv; if (periodLocked(org, f.date)) return say(LOCK_MSG(f.date), 'no');
    if (!(f.reason || '').trim()) return say('اكتب سبب الإشعار', 'no');
    if (!(Number(f.net) > 0)) return say('أدخل المبلغ قبل الضريبة', 'no');
    if (f.date < (inv.date || '').slice(0, 10)) return say('تاريخ الإشعار قبل تاريخ الفاتورة', 'no');
    const rec = pdnMk(inv, f, me);
    if (f.dir !== 'inc' && -rec.amount > Math.round((inv.amount - cnOf(inv)) * 100) / 100 + 0.004) return say('الإشعار أكبر من قيمة الفاتورة بعد الإشعارات السابقة (' + money(inv.amount - cnOf(inv)) + ')', 'no');
    let pdnErr = '';
    const ok = await commit(d => { pdnErr = ''; if (f.dir !== 'inc') {   // v56.234 (المراجعة): السقف على البيانات الحية — إشعاران من شاشتين لا يتجاوزان الفاتورة
        const cn0 = (d.invoices || []).filter(x => x.appliesTo === inv.id && x.creditNote).reduce((t, x) => t - (Number(x.amount) || 0), 0);
        if (-rec.amount > Math.round((inv.amount - cn0) * 100) / 100 + 0.004) { pdnErr = 'الإشعار أكبر من قيمة الفاتورة بعد الإشعارات السابقة (' + money(inv.amount - cn0) + ')'; return d; } }
      if (!(d.invoices || []).some(x => x.id === inv.id)) { pdnErr = 'الفاتورة لم تعد موجودة'; return d; }
      return { ...d, invoices: [rec, ...(d.invoices || [])] }; },
      { skip: () => !!pdnErr, actionType: 'create', targetType: 'expense', targetId: rec.id, branchName: inv.branchName, need: 'post', title: f.dir === 'inc' ? 'سجّل إشعارًا مدينًا من مورد' : 'أصدر إشعارًا مدينًا لمورد', details: inv.supplierName + ' · عن ' + inv.invoiceNo + ' · ' + money(Math.abs(rec.amount)) + ' · ' + f.reason.trim() });
    if (pdnErr) return say('لم يُسجَّل — ' + pdnErr, 'no');
    if (ok) { setPdn(null); say((f.dir === 'inc' ? 'سُجّل إشعار المورد ' : 'صدر الإشعار المدين ') + rec.invoiceNo + ' بـ ' + money(Math.abs(rec.amount)) + ' ✓');
      if (f.dir !== 'inc') printA4(org, 'إشعار مدين للمورد — ' + rec.invoiceNo, '', pdnHtml(rec, inv), { proKind: 'pdn', proNo: rec.invoiceNo, branchId: rec.branchId }); }
  };
  const pdnHtml = (r, inv) => { const net = Math.round((-r.amount + r.vatAmt) * 100) / 100, sp = (org.suppliers || []).find(x => x.id === r.supplierId) || {};
    return `<div class="sub">رقم الإشعار: <b>${_xe(r.invoiceNo)}</b> · التاريخ: ${_xe(r.date)}${r.by ? ' · أعدّه: ' + _xe(r.by) : ''}</div>
  <table><tbody><tr><td style="width:30%">إلى المورد</td><td>${_xe(r.supplierName)}${sp.vatNo ? ' · الرقم الضريبي ' + _xe(sp.vatNo) : ''}</td></tr>
  <tr><td>عن فاتورته</td><td>${_xe(inv.invoiceNo)} بتاريخ ${_xe((inv.date || '').slice(0, 10))} — ${money(inv.amount)} ر.س</td></tr>
  <tr><td>السبب</td><td>${_xe(r.reason)}</td></tr><tr><td>المبلغ قبل الضريبة</td><td class="n">${money(net)}</td></tr>
  <tr><td>ضريبة القيمة المضافة</td><td class="n">${money(-r.vatAmt)}</td></tr><tr><td><b>يُخصم من حسابكم</b></td><td class="n"><b>${money(-r.amount)} ر.س</b></td></tr></tbody></table>
  <div class="sub" style="margin-top:10px">نرجو إصدار إشعار دائن ضريبي مقابل هذا المبلغ مرتبطًا بفاتورتكم (المادة 40 والمادة 54 من اللائحة التنفيذية لضريبة القيمة المضافة).</div>`; };

  const settle = async () => {
    const inv = pay;
    if (sodOn(org, 'supPay') && inv.by && inv.by === me.name) return say('فصل المهام مفعّل: لا تسدد فاتورة أنشأتها — يسددها مستخدم آخر', 'no');   // v56.130
    const wb = whtPayBlock(org, inv.supplierId); if (wb) return say(wb, 'no');   // v56.47 (E7): لا سداد مركزي ولا لمشتريات الوردية لمورد غير مقيم — لا توجيه صامت
    if (inv.source !== 'closing') { const lb = invLegacyBlockMsg(inv); if (lb) return say(lb, 'no'); }   // v56.67 (قرار المجلس): فاتورة متأثرة بخلل السداد القديم لا تُسدَّد قبل تصحيح معتمد
    // v8.1: فاتورة مشتقة من وردية → السداد يُسجل في سجل مستقل وقيده (ذمم/بنك) يتولد تلقائياً
    if (inv.source === 'closing') {
      const v = Math.min(amt, cRem(inv));
      if (v <= 0) return say('أدخل مبلغ سداد صحيح', 'no');
      const pdate = payVoidOn(org) && payDate ? payDate : today(); const dErr = payVoidOn(org) && payDate ? payDateCheck(org, ops, inv, payFund, payDate) : ''; if (dErr) return say(dErr, 'no');   // v56.118
      const rec = { id: uid('cip'), refId: inv.id, supplierId: inv.supplierId, amount: v, date: pdate, by: me.name, at: nowISO(), fund: payFund };
      let cpErr = '';
      if (await commit(d => { { const de = payVoidOn(org) && payDate ? payDateCheck(org, d, inv, payFund, payDate) : ''; if (de) { cpErr = de; return d; } }   // v56.118 (مراجعة مستقلة): التاريخ على أحدث نسخة
        const st = closingPayStale(org, d, inv.id, v); if (st) { cpErr = st + ' — حدّث الشاشة وأعد المحاولة (قد يكون سُدِّدت من شاشة أو مستخدم آخر)'; return d; }   // v56.115: المتبقي على أحدث نسخة
        return { ...d, closingInvPays: [rec, ...(d.closingInvPays || [])] }; }, {
        actionType: 'create', targetType: 'expense', targetId: rec.id, branchName: inv.branchName,
        title: 'سدّد مركزياً مشتريات وردية آجلة', details: `${inv.supplierName} · ${inv.invoiceNo} · ${money(v)} ر.س` + (payFund === '1101' ? ' · نقداً من الخزينة' : ' · من البنك')
      }) === false) return;
      if (cpErr) return say(cpErr, 'no');
      setPay(null); setAmt(0); say('سُجّل السداد وتولد قيده تلقائياً ✓');
      return;
    }
    // v43.9: فاتورة بعملة أجنبية — المبلغ بالعملة وسعر يوم السداد؛ الذمة تُخفَّض بسعر الفاتورة، والفرق ربح/خسارة صرف محقّقة
    let fxp = null;
    if (inv.cur) {
      const fc = Math.min(Number(fxPay.fc) || 0, fxRemFc(inv)), rate = Number(fxPay.rate) || 0;
      if (!(fc > 0)) return say('أدخل مبلغ السداد بـ' + inv.cur, 'no'); if (!(rate > 0)) return say('أدخل سعر صرف يوم السداد', 'no');
      const ap = fc >= fxRemFc(inv) - 0.005 ? invRem(inv) : Math.round(fc * (Number(inv.fxRate) || 0) * 100) / 100;
      fxp = { fc, rate, paid: Math.round(fc * rate * 100) / 100, ap };
    }
    const pdate0 = payVoidOn(org) && payDate ? payDate : today(); { const dErr = payVoidOn(org) && payDate ? payDateCheck(org, ops, inv, payFund, payDate) : ''; if (dErr) return say(dErr, 'no'); }   // v56.118: تاريخ الدفعة المختار
    const dsc = fxp ? 0 : Math.round((Number(disc) || 0) * 100) / 100;   // v47.4 خصم تعجيل سداد مكتسب (بإجماليه شامل الضريبة)
    const v = fxp ? fxp.ap : Math.min(amt, Math.max(0, Math.round((invRem(inv) - dsc) * 100) / 100));
    if (dsc < 0 || dsc > invRem(inv) + 0.004) return say('الخصم أكبر من المتبقي', 'no');
    if (v <= 0 && !(dsc > 0)) return say('أدخل مبلغ سداد صحيح', 'no');
    const dRec = dsc > 0 ? (() => { const tx = taxOf(inv); const net = tx ? Math.round(dsc / (1 + vRate() / 100) * 100) / 100 : dsc;
      return pdnMk(inv, { dir: 'red', date: pdate0, no: '', reason: 'خصم تعجيل سداد مكتسب', net, taxable: tx, acc: '4202', disc: true }, me); })() : null;
    if (dRec) dRec.amount = -dsc, dRec.vatAmt = -Math.round((dsc - Math.round((dsc / (1 + (taxOf(inv) ? vRate() : 0) / 100)) * 100) / 100) * 100) / 100;   // الإجمالي كما اتُّفق تمامًا
    let lbErr = '';
    if (await commit(d => { const li = (d.invoices || []).find(x => x.id === inv.id); const lb = li ? invLegacyBlockMsg(li) : ''; if (lb) { lbErr = lb; return d; }   // v56.67 وعلى أحدث نسخة
      { const dErr = payVoidOn(org) && payDate ? payDateCheck(org, d, li, payFund, payDate) : ''; if (dErr) { lbErr = dErr; return d; } }   // v56.118 على أحدث نسخة
      const st = supPayStale(d, inv.id, fxp ? fxp.ap : v + dsc, fxp ? fxp.fc : null); if (st) { lbErr = st + ' — حدّث الشاشة وأعد المحاولة (قد يكون سُدِّدت من شاشة أو مستخدم آخر)'; return d; }   // v56.114: المتبقي على أحدث نسخة
      return ({
      ...d,
      // v29.4: الدفعة تُحفظ بتاريخها ومصدرها؛ paidAmount يبقى مجموع المسدَّد (تعتمد عليه شاشات المتبقي)
      invoices: (dRec ? [dRec, ...(d.invoices || [])] : (d.invoices || [])).map(i => i.id === inv.id && v > 0 ? { ...i, paidAmount: Math.round(((i.paidAmount || 0) + v) * 100) / 100,
        payments: [...(Array.isArray(i.payments) ? i.payments : (i.paidAmount > 0 ? [{ id: 'legacy', amount: i.paidAmount, date: (i.paidDate || i.date || '').slice(0, 10), fund: i.payFund || '' }] : [])),
          { id: uid('ipay'), amount: v, date: pdate0, fund: payFund, by: me.name, at: nowISO(), ...(fxp ? { fc: fxp.fc, rate: fxp.rate, paid: fxp.paid } : {}) }] } : i)
    }); }, {
      actionType: 'update', targetType: 'expense', targetId: inv.id, branchName: inv.branchName,
      title: 'سدّد دفعة لمورد', details: `${inv.supplierName} · فاتورة ${inv.invoiceNo} · ${money(v)} ر.س` + (fxp ? ` (${fxp.fc} ${inv.cur} @ ${fxp.rate} = ${money(fxp.paid)} ر.س)` : '') + (payFund === '1101' ? ' · نقداً من الخزينة' : ' · من البنك')
    }) === false) return;
    if (lbErr) return say(lbErr, 'no');
    say(fxp ? `تم تسجيل سداد ${fxp.fc} ${inv.cur} = ${money(fxp.paid)} ر.س` + (Math.abs(fxp.paid - v) > 0.004 ? ` · فرق صرف ${fxp.paid > v ? 'خسارة' : 'ربح'} ${money(Math.abs(fxp.paid - v))} ر.س` : '') : `تم تسجيل سداد ${money(v)} ر.س لـ${inv.supplierName}`);
    if (dRec) say('سُجّل السداد' + (v > 0 ? ' ' + money(v) : '') + ' وخصم مكتسب ' + money(dsc) + ' بإشعار مدين ' + dRec.invoiceNo + ' (يخفض ضريبة المدخلات ' + money(-dRec.vatAmt) + ') ✓');
    setPay(null); setAmt(0); setDisc('');
  };

  const voidPay = async (rec, p, thenCopy) => {   // v56.116: إلغاء دفعة (أو تعديلها = إلغاء + دفعة مطابقة) — للمالك، بسبب إلزامي
    if (!payVoidOn(org)) return say('الميزة غير مفعّلة', 'no');
    const reason = (window.prompt((thenCopy ? 'تعديل الدفعة: تُلغى أولًا ثم تُفتح نافذة سداد مطابقة.\n' : '') + 'سبب إلغاء الدفعة ' + money(p.amount) + ' ر.س بتاريخ ' + (p.date || '') + ' (إلزامي):') || '').trim(); if (!reason) return;
    const pre = payVoidCheck(org, ops, rec.id, p.id, me, reason); if (pre) return say(pre, 'no');
    if (!window.confirm('ستُلغى دفعة ' + money(p.amount) + ' ر.س على الفاتورة ' + (rec.invoiceNo || '') + ' (' + (rec.supplierName || '') + ').\nيبقى سجلها ظاهرًا بسببها، ويعود المبلغ إلى المتبقي ويُزال أثرها من القيود.\n\nمتابعة؟')) return;
    let err = '';
    const ok = await commit(d => { const r = payVoidApply(org, d, rec.id, p.id, me, reason); if (r.err) { err = r.err; return d; } return r.next; },
      { actionType: 'update', targetType: 'expense', targetId: rec.id, branchName: rec.branchName, title: thenCopy ? 'عدّل دفعة مورد (إلغاء + مطابقة)' : 'ألغى دفعة مورد',
        details: (rec.supplierName || '') + ' · فاتورة ' + (rec.invoiceNo || '') + ' · ' + money(p.amount) + ' ر.س (' + (p.date || '') + ') · السبب: ' + reason });
    if (err) return say(err + ' — حدّث الشاشة وأعد المحاولة', 'no');
    if (ok === false) return;
    say(thenCopy ? 'أُلغيت الدفعة — أكمل بنافذة السداد المطابقة ✓' : 'أُلغيت الدفعة وبقي سجلها ظاهرًا بسببها ✓');
    if (thenCopy) setCopyReq({ invId: rec.id, payId: p.id, amount: p.amount, fund: p.fund, date: String(p.date || '').slice(0, 10) });
  };
  const togglePaid = async (f) => {
    if (await commit(d => ({
      ...d,
      fixedExpenses: (d.fixedExpenses || []).map(x => x.id === f.id
        ? { ...x, isPaid: !x.isPaid, paidDate: !x.isPaid ? today() : '' } : x)
    }), {
      actionType: 'update', targetType: 'expense', targetId: f.id, branchName: f.branchName,
      title: f.isPaid ? 'ألغى سداد التزامات فرع' : 'اعتمد سداد التزامات فرع',
      details: `${f.branchName} — ${f.month}`
    }) === false) return;
    say('تم تحديث حالة السداد');
  };

  const fxTotal = (f) => f.rentAmount + f.electricityBill + f.waterBill + f.internetBill + f.otherBills;

  // v44.0 — قائمة «مستلم لم يُفوتر» للمحاسب داخل المحاسبة (قرار المالك): الاستلامات غير المطابقة وفواتير فرق السعر فقط
  const cvModalEl = cv && (() => { const k = cvCalc(cv); return (
        <Modal title={'تحويل لفاتورة — ' + [cv.po.poNo, ...(cv.more || []).map(id => ((ops.purchaseOrders || []).find(x => x.id === id) || {}).poNo || id)].join('، ') + ' · ' + cv.po.supplierName} icon={FileText} onClose={() => setCv(null)} wide
          foot={<><button className="btn gh" onClick={() => setCv(null)}>إلغاء</button><button className="btn pri" data-cvsave onClick={saveCv}><Check size={14} />{k.over ? 'إرسال للاعتماد' : 'تسجيل الفاتورة'}</button></>}>
          <div className="grid g3">
            <Field label="رقم فاتورة المورد (كما هو مطبوع)"><input className="inp" value={cv.supInvNo} onChange={e => setCv(c => ({ ...c, supInvNo: e.target.value }))} />
              <DupInvHint invoices={ops.invoices} supplierId={cv.po.supplierId} invoiceNo={cv.supInvNo} /></Field>
            <Field label="تاريخ الفاتورة"><input type="date" className="inp" value={cv.date} onChange={e => setCv(c => ({ ...c, date: e.target.value }))} /></Field>
            <Field label="تاريخ الاستحقاق"><input type="date" className="inp" value={cv.dueDate} onChange={e => setCv(c => ({ ...c, dueDate: e.target.value }))} /></Field>
          </div>
          {!!(org.taxCfg || {}).enabled && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', margin: '4px 0 8px' }}><input type="checkbox" checked={!!cv.taxable} onChange={e => setCv(c => ({ ...c, taxable: e.target.checked }))} />خاضعة لضريبة القيمة المضافة</label>}
          {pmOn(org) && (() => { const C = pmCandidates(ops.purchaseOrders, cv.po); if (!C.ok.length && !C.other.length) return null;   /* v56.328 دمج أوامر المورد نفسه */
            return <div className="note" data-pmerge style={{ margin: '4px 0 8px' }}><b>فاتورة المورد تشمل أوامر شراء أخرى؟</b> اختر الأوامر التي تغطيها هذه الفاتورة — تُضاف كمياتها المستلمة فقط، والباقي غير المستلم يبقى مطلوبًا من المورد.
              {(C.ok.length > 1 || cv.pmq) && <input className="inp" data-pmerge-q style={{ marginTop: 6, maxWidth: 420 }} aria-label="بحث في أوامر المورد" placeholder="ابحث برقم أمر الشراء أو رقم فاتورة المورد أو أي رقم مرجعي" value={cv.pmq || ''} onChange={e => setCv(c => ({ ...c, pmq: e.target.value }))} />}
              {cv.pmq && !C.ok.some(p3 => pmMatch(p3, cv.pmq)) && <div className="hint" data-pmerge-none style={{ marginTop: 4 }}>لا أمر مطابق لهذا الرقم بين أوامر المورد غير المفوترة في الفرع نفسه.</div>}
              <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 6 }}>{C.ok.filter(p3 => (cv.more || []).includes(p3.id) || pmMatch(p3, cv.pmq)).map(p3 => <label key={p3.id} className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer', minHeight: 32 }} data-pmerge-po={p3.poNo}>
                <input type="checkbox" checked={(cv.more || []).includes(p3.id)} onChange={() => cvToggle(p3)} /><span className="num">{p3.poNo}</span> <span style={{ color: 'var(--faint)' }}>({grnsToBill(p3).map(g => g.grn + (g.supInvNo ? ' · فاتورة ' + g.supInvNo : '')).join('، ')})</span></label>)}</div>
              {C.other.length > 0 && <div className="hint" style={{ marginTop: 4 }}>لا تُضم: {C.other.map(o => o.po.poNo + ' — ' + o.why).join(' · ')}</div>}</div>; })()}
          <div className="tw"><table className="tb">
            <thead><tr><th>الاستلام</th><th>البند</th><th style={{ textAlign: 'end' }}>المقبول</th><th style={{ textAlign: 'end' }}>سعر الأمر</th><th style={{ textAlign: 'end' }}>سعر فاتورة المورد</th><th style={{ textAlign: 'end' }}>الصافي</th></tr></thead>
            <tbody>{cv.rows.map((r, i) => <tr key={i}><td className="num" style={{ fontSize: 10.5 }}>{(cv.more || []).length ? (r.poNo || cv.po.poNo) + ' · ' : ''}{r.grn}</td><td>{r.desc}{r.note ? <div style={{ fontSize: 10.5, color: 'var(--faint)' }}>📝 {r.note}</div> : null}</td><td className="num" style={{ textAlign: 'end' }}>{r.qty}</td><td className="num" style={{ textAlign: 'end' }}>{money(r.poPrice)}</td>
              <td style={{ textAlign: 'end' }}><input className="inp n" style={{ width: 100 }} inputMode="decimal" aria-label={'سعر الفاتورة ' + (i + 1)} value={r.price} onChange={e => setCv(c => ({ ...c, rows: c.rows.map((x, j) => j === i ? { ...x, price: e.target.value.replace(/[^\d.]/g, '') } : x) }))} /></td>
              <td className="num" style={{ textAlign: 'end' }}>{money(r.qty * (Number(r.price) || 0))}</td></tr>)}</tbody>
          </table></div>
          <div className="mono-b" style={{ margin: '8px 0' }}><span style={{ fontSize: 12 }}>قيمة الأمر للمقبول <span className="num">{money(k.poNet)}</span> · الفاتورة <span className="num">{money(k.net)}</span>{k.vat ? <> + ض <span className="num">{money(k.vat)}</span></> : null}</span><span className="num" style={{ fontWeight: 700 }}>{money(k.gross)}</span></div>
          {VatNoField({ supplierId: cv.po.supplierId, vat: k.vat, value: cv.vatNo, onChange: v => setCv(c => ({ ...c, vatNo: v })) })}
          {PayBox(cv, setCv, k.gross, 'SAR')}
          {cv.docId ? <div className="hint">📎 صورة فاتورة المورد مرفقة من الاستلام</div> : ImgField({ img: cv.img, onImg: (img) => setCv(c => c && ({ ...c, img })) })}
          {k.byPo && <div className="hint" data-var-po>فرق كل أمر: {Object.entries(k.byPo).map(([id, o]) => (((ops.purchaseOrders || []).find(x => x.id === id) || {}).poNo || id) + ' ' + o.pct + '%').join(' · ')} — يُرسل للاعتماد إن تجاوز أي منها التسامح.</div>}
          {cv.rows.filter(r => lineVariance([r], varTol)).map(r => <div className="note warn" key={r.g + ':' + r.k}>{r.desc || r.itemId} · {r.poPrice} → {r.price}</div>)}
          <div className={k.over ? 'note warn' : 'note'} data-var={k.pct}>فرق السعر <b className="num">{k.pct}%</b> — التسامح <span className="num">{varTol}%</span>. {k.over ? 'يتجاوز التسامح: تُرسل الفاتورة لاعتماد شخص آخر ولا تُقيَّد قبله.' : 'ضمن التسامح: تُقيَّد مباشرة.'} {pcfg.perpetualFrom ? 'القيد: من ح/ بضاعة مستلمة لم تُفوتر (بسعر الأمر) ± فروق أسعار الشراء، وضريبة المدخلات، إلى ح/ المورد.' : 'القيد: من ح/ المشتريات وضريبة المدخلات إلى ح/ المورد.'}</div>
        </Modal>); })();
  if (billOnly) {
    /* v56.93 (قرار المالك 2026-12-01): القائمة تُعرض بتعريف المؤشر نفسه (ui-shell.js poGrnsNotBilled/poRecvNotBilled) — ومنها استلامات فاتورة فرق السعر المعلّقة
       بقيمتها الفعلية (2105 مفتوح حتى ترحيلها) مع شارة «بانتظار اعتماد الفرق». عرض ومجاميع فقط: التحويل لفاتورة يبقى على grnsToBill كما هو (لا تُحوَّل مرتين). */
    const rowsB = pos.filter(p2 => poGrnsNotBilled(p2).length > 0 || p2.pinv);
    const totB = rowsB.reduce((t, p2) => t + poRecvNotBilled(p2), 0);
    return (
      <div className="card" data-unbilled>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
          <b style={{ fontSize: 14 }}>مستلم لم يُفوتر</b>
          <span className="badge b-dim">التحويل لفاتورة: المحاسب ومدير النظام فقط</span>
        </div>
        <div className="note" style={{ marginBottom: 8 }}>استلامات لم تتحوّل لفاتورة تلقائيًا لأنها غير مطابقة (استلام جزئي، أو رفض في الفحص، أو بلا رقم فاتورة المورد، أو رقم مكرر). حوّلها برقم فاتورة المورد وأسعارها؛ فرق السعر فوق التسامح ينتظر اعتماد معتمد أوامر الشراء.</div>
        <div className="note" style={{ marginBottom: 8 }} data-unbilled-2105>الإجمالي بسعر الأمر قبل الضريبة؛ قيمة تشغيلية يقابلها في الجرد المستمر حساب 2105 للأصناف المخزنية فقط — البنود غير المخزنية والاستلامات السابقة لبداية الجرد المستمر تظهر هنا ولا تظهر في 2105.</div>   {/* v56.93 (مراجعة المحاسبة): حدود المطابقة مع 2105 كنص «i» المؤشر */}
        <div className="tw"><table className="tb">
          <thead><tr><th>الأمر</th><th>المورد</th><th>الاستلامات</th><th style={{ textAlign: 'end' }}>القيمة بسعر الأمر</th><th /></tr></thead>
          <tbody>{rowsB.map(p2 => { const gs = grnsToBill(p2); const gd = poGrnsNotBilled(p2); const v = poRecvNotBilled(p2); return (   /* v56.93: gs للتحويل فقط، وgd/v للعرض (= المؤشر) */
            <tr key={p2.id} data-unbilled-row={p2.poNo} data-pinv={p2.pinv ? '1' : undefined}><td className="num" style={{ fontSize: 11.5 }}>{p2.poNo}</td><td style={{ fontSize: 12.5 }}>{p2.supplierName}</td>
              <td style={{ fontSize: 11 }}>{gd.map(g => g.grn + (g.supInvNo ? ' · ' + g.supInvNo : '')).join('، ')}{p2.pinv && <div><span className="badge b-rose">فاتورة {p2.pinv.invoiceNo} بانتظار اعتماد الفرق ({p2.pinv.varPct}%)</span>{pmPoIds(p2.pinv).length > 1 && <span className="badge b-dim" data-pinv-multi style={{ marginInlineStart: 4 }}>فاتورة مدمجة: {p2.pinv.poNo}</span>}</div>}</td>
              <td className="num" style={{ textAlign: 'end' }}>{money(v)}</td>
              <td><div className="row" style={{ gap: 5 }}>{canBill && gs.length > 0 && !p2.pinv && <button className="btn sm pri" data-cv onClick={() => openCv(p2)}>تحويل لفاتورة</button>}
                {canApprovePo && p2.pinv && <><button className="btn sm pri" onClick={() => decidePinv(p2, true)}>اعتماد الفرق</button><button className="btn sm gh" onClick={() => decidePinv(p2, false)}>رفض الفاتورة</button></>}</div></td></tr>); })}
            {rowsB.length === 0 && <tr><td colSpan={5}><div className="empty">لا استلامات غير مفوترة ✓</div></td></tr>}</tbody>
          {rowsB.length > 0 && <tfoot><tr style={{ fontWeight: 700 }}><td colSpan={3}>الإجمالي</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }} data-unbilled-total>{money(totB)}</td><td /></tr></tfoot>}
        </table></div>
        {cvModalEl}
      </div>);
  }

  /* v56.90: كتلة التنبيهات فوق جدول أوامر الشراء — مستخرجة كما هي حرفيًا لتُعرض في الشكل القديم وفي «واجهة العمل v2» (تبقى ظاهرة دائمًا: طلبات الفروع، الاستلامات غير المرحّلة، الإعدادات، الأسعار) */
  const poNotices = tab === 'po' ? (<>
          {/* v52.0 (أتمتة): أوامر مقترحة من نفاد المخزون — تُفتح في نموذج الأمر لمراجعتها، ثم تمر بالاعتماد والتوقيع كالمعتاد */}
          {canPay && autoCfgOf(org).poSuggest && (() => { const G = poSuggestions(org, ops); return G.length ? (
            <div className="card mq-posugg" style={{ background: 'var(--ink)', marginBottom: 10 }}>
              <div className="lbl" style={{ marginBottom: 6 }}>أوامر شراء مقترحة من نفاد المخزون ({G.length})</div>
              {G.slice(0, 8).map(g => <div key={g.supplierId + g.whId} className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '5px 0', borderTop: '1px solid var(--line)' }}>
                <b style={{ fontSize: 12.5 }}>{g.supplierName}</b><span className="badge b-dim">{whName(org, g.whId)}</span>
                <span style={{ fontSize: 12, color: 'var(--dim)' }}>{g.lines.map(l => l.desc + ' ' + l.qty + (l.unit ? ' ' + l.unit : '')).join('، ')}</span>
                <span className="num" style={{ marginInlineStart: 'auto' }}>{money(g.total)}</span>
                <button className="btn sm pri" onClick={() => setPoF({ supplierId: g.supplierId, branchId: '', whId: g.whId, note: 'مقترح آليًا من نفاد المخزون', lines: g.lines.map(l => ({ desc: l.desc, itemId: l.itemId, qty: String(l.qty), price: String(l.price) })) })}>مراجعة وإنشاء الأمر</button>
              </div>)}
            </div>) : null; })()}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '0 0 10px' }}>
            <span className="badge b-dim">الاعتماد: {apprLimit > 0 ? 'الأوامر فوق ' + money(apprLimit) + ' ر.س' : 'غير مفعّل'}</span>
            <span className="badge b-dim">تنبيه السعر: {alertPct > 0 ? 'أعلى من متوسط آخر 3 مشتريات بأكثر من ' + alertPct + '% ⇐ اعتماد' : 'موقوف'}</span>
            <span className={'badge ' + (pcfg.perpetualFrom ? 'b-mint' : 'b-dim')}>الجرد المستمر: {pcfg.perpetualFrom ? 'من ' + pcfg.perpetualFrom : 'موقوف (دوري)'}</span>
            {pcfg.saleDeductFrom && <span className="badge b-mint" data-saledeductbadge>خصم المبيعات من المخزون: من {pcfg.saleDeductFrom}</span>}
          </div>
          {canPay && reqsPending.length > 0 && (
            <div className="card" style={{ padding: 10, marginBottom: 12, background: 'var(--ink2)' }} data-preqs>
              <div className="card-t" style={{ fontSize: 13, marginBottom: 8 }}>طلبات شراء الفروع بانتظار المراجعة <span className="badge b-amber">{reqsPending.length}</span></div>
              <div className="tw"><table className="tb">
                <thead><tr><th>الطلب</th><th>الفرع / المستودع</th><th>الأصناف</th><th /></tr></thead>
                <tbody>{reqsPending.map(r => (
                  <tr key={r.id} data-preq={r.no}><td><span className="num" style={{ fontSize: 11.5 }}>{r.no}</span><div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{String(r.at || '').slice(0, 10)} · {r.by}</div></td>
                    <td style={{ fontSize: 12 }}>{whName(org, r.whId)}{r.note ? <div style={{ fontSize: 10.5, color: 'var(--dim)' }}>{r.note}</div> : null}</td>
                    <td style={{ fontSize: 11.5 }}>{(r.lines || []).map(l => ((items.find(x => x.id === l.itemId) || {}).name || '—') + ' ' + l.qty + (l.note ? ' (' + l.note + ')' : '')).join('، ')}</td>
                    <td><div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>{brSig[r.id] && brSig[r.id] !== 'ok' ? <span className="badge b-rose">{SIG_WHY[brSig[r.id]]}</span> : <button className="btn sm pri" data-req2po disabled={!brSig[r.id]} onClick={() => reqToPo(r)}>تحويل لأمر شراء</button>}<button className="btn sm gh" onClick={() => rejectReq(r)}>رفض</button></div></td></tr>))}
                </tbody></table></div>
            </div>)}
          {canPay && (ops.poReceipts || []).some(r => r.status === 'pending') && (
            <div className="note" style={{ marginBottom: 10 }} data-brrcv>
              استلامات فروع لم تُرحَّل: {(ops.poReceipts || []).filter(r => r.status === 'pending').map(r => <span key={r.id} style={{ marginInlineEnd: 8 }}>{r.poNo} · {r.no}{brRcvWhy(r) ? ' — ' + brRcvWhy(r) : ''} {!brRcvWhy(r) && <button className="btn sm gh" onClick={() => postBrRcv(r, false)}>ترحيل</button>}</span>)}
            </div>)}
          {showPrices && (() => { const rows = Object.entries(PRICES).map(([id, a]) => { const it = items.find(x => x.id === id); const bySup = {}; a.forEach(r => { if (!bySup[r.supplierId]) bySup[r.supplierId] = r; });
              const sups = Object.values(bySup).sort((x, y) => x.unitCost - y.unitCost); const p3 = a.slice(1, 4); return { id, name: it ? it.name : 'صنف', unit: it ? it.unit : '', last: a[0], prev: p3.length ? { unitCost: sum(p3, r => r.unitCost) / p3.length, n: p3.length } : null, sups }; }).sort((x, y) => x.name.localeCompare(y.name, 'ar'));
            return (
            <div className="tw" style={{ marginBottom: 12 }}>
              <table className="tb">
                <thead><tr><th>الصنف</th><th style={{ textAlign: 'end' }}>آخر سعر (للوحدة الأساسية)</th><th>مقابل متوسط آخر 3</th><th>مقارنة الموردين — آخر سعر لكل مورد</th></tr></thead>
                <tbody>
                  {rows.map(r => { const ch = r.prev ? Math.round((r.last.unitCost - r.prev.unitCost) / r.prev.unitCost * 1000) / 10 : null; return (
                    <tr key={r.id}>
                      <td style={{ fontSize: 12.5 }}>{r.name}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{r.unit} · {r.last.supplierName} · {r.last.date}</div></td>
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(r.last.unitCost)}</td>
                      <td>{ch == null ? <span className="badge b-dim">—</span> : <span className={'badge ' + (ch > alertPct && alertPct > 0 ? 'b-rose' : ch > 0 ? 'b-amber' : 'b-mint')}>{ch > 0 ? '▲ ' : ch < 0 ? '▼ ' : ''}{Math.abs(ch)}%</span>}{r.prev && <div style={{ fontSize: 9.5, color: 'var(--faint)' }}>متوسط {r.prev.n}: <span className="num">{money(r.prev.unitCost)}</span></div>}</td>
                      <td><div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>{r.sups.map((x, k) => <span key={x.supplierId} className={'badge ' + (k === 0 && r.sups.length > 1 ? 'b-mint' : 'b-dim')}>{x.supplierName}: <span className="num">{money(x.unitCost)}</span>{k === 0 && r.sups.length > 1 ? ' — الأرخص' : ''}</span>)}</div></td>
                    </tr>); })}
                  {rows.length === 0 && <tr><td colSpan={4}><div className="empty">تظهر الأسعار بعد أول استلام لأمر شراء مربوط بأصناف.</div></td></tr>}
                </tbody>
              </table>
            </div>); })()}
  </>) : null;
  // v56.90 «واجهة العمل v2» (الدفعة 1): إجراءات أمر الشراء بشروط الشاشة القديمة نفسها حرفيًا — كل إجراء يفتح النافذة/المسار القائم
  const poActs = (p2) => { const locked2 = p2.status === 'pending' || p2.status === 'rejected'; const canDec = (canApprovePo || (wfOn(org, 'po') && wfCanAct(org, 'po', p2, poTotal(p2), me).ok)) && p2.status === 'pending';
    return [
      canDec && { k: 'approve', pri: true, ar: 'اعتماد', en: 'Approve', icon: Check, on: () => decidePo(p2, true) },
      canDec && { k: 'reject', ar: 'رفض', en: 'Reject', icon: X, on: () => decidePo(p2, false) },
      ...(canInspect ? (p2.grns || []).filter(g => g.status === 'qc').map(g => ({ k: 'qc-' + g.id, pri: true, ar: 'فحص ' + g.grn, en: 'Inspect ' + g.grn, on: () => setQc({ po: p2, g, acc: g.lines.map(l => String(l.qty)), why: g.lines.map(() => '') }) })) : []),
      canBill && grnsToBill(p2).length > 0 && !p2.pinv && { k: 'cv', pri: true, ar: 'تحويل لفاتورة', en: 'Convert to bill', icon: FileText, on: () => openCv(p2) },
      canApprovePo && p2.pinv && { k: 'pinv-ok', pri: true, ar: 'اعتماد الفرق', en: 'Approve variance', icon: Check, on: () => decidePinv(p2, true) },
      canApprovePo && p2.pinv && { k: 'pinv-no', ar: 'رفض الفاتورة', en: 'Reject bill', icon: X, on: () => decidePinv(p2, false) },
      canInspect && inspectOn && p2.status === 'partial' && (p2.lines || []).some(l => remOfLine(l) > 0) && !(p2.lines || []).some(l => (Number(l.inQc) || 0) > 0) && { k: 'close', ar: 'إقفال المتبقي', en: 'Close remainder', on: () => closeRest(p2) },
      canPay && !locked2 && p2.status !== 'received' && p2.status !== 'closed' && (p2.lines || []).some(l => remOfLine(l) > 0) && { k: 'recv', pri: true, ar: 'تسجيل استلام', en: 'Record receipt', icon: Truck, on: () => setRecv({ po: p2, qtys: p2.lines.map(l => String(remOfLine(l))), whId: poWhOf(org, p2), date: today(), supInvNo: '', taxable: true, batch: p2.lines.map(() => ''), expiry: p2.lines.map(() => '') }) },
      canPay && (p2.lines || []).some(l => (Number(l.received) || 0) > (Number(l.returned) || 0)) && { k: 'ret', ar: 'مرتجع', en: 'Return', on: () => retOpen(p2) },
      { k: 'print', ar: 'طباعة', en: 'Print', icon: Printer, on: () => printPO(p2) },
    ]; };
  // v56.333 (طلب المالك 2026-12-16): التحديد المتعدد في قائمة أوامر الشراء — مع مفتاح الدمج فقط (purchaseCfg.mergeInv)
  const bulkInv = (sel) => { const P = [...sel].sort((a, b) => String(a.poNo || '').localeCompare(String(b.poNo || ''), 'en', { numeric: true })); const pos0 = ops.purchaseOrders || [];
    const why = pmBulkInvWhy(pos0, P.map(p => p.id)); if (why) { say(why, 'no'); return false; }
    const base = pos0.find(x => x.id === P[0].id), others = P.slice(1).map(p => pos0.find(x => x.id === p.id));
    openCv(base); if (others.length) setCv(c => (c ? { ...c, more: others.map(o => o.id), rows: [...c.rows, ...others.flatMap(cvRowsOf)] } : c)); };
  const bulkArch = async (sel, on) => { const ids = sel.map(p => p.id); const pos0 = ops.purchaseOrders || [];
    if (on) { const bad = ids.map(id => pmArchWhy(pos0.find(x => x.id === id))).filter(Boolean); if (bad.length === ids.length) { say(bad[0], 'no'); return false; } }
    let done = []; const r = await commit(d => { const R = pmArchApply(d, ids, on, me.name, nowISO()); done = R.done; return R.next; },
      { actionType: 'update', targetType: 'purchase_order', targetId: ids.join(','), title: on ? 'أرشف أوامر شراء (إخفاء من القائمة فقط)' : 'ألغى أرشفة أوامر شراء', details: ids.map(id => (pos0.find(x => x.id === id) || {}).poNo).filter(Boolean).join('، ') });
    if (r === false) return false;
    const skip = ids.length - done.length; say((on ? 'أُرشف: ' : 'أُعيد للقائمة: ') + (done.join('، ') || '—') + (skip ? ' — تُرك ' + skip + (on ? ' غير منتهٍ' : '') : '') + ' ✓'); };
  const poBulk = pmOn(org) ? (sel) => { const arch = sel.every(pmArchived), canArch = canPay || canBill;
    return [canBill && !arch && { k: 'inv', pri: true, ar: sel.length > 1 ? 'فاتورة واحدة من المحدد' : 'تحويل لفاتورة', en: sel.length > 1 ? 'One bill from selection' : 'Convert to bill', icon: FileText, on: bulkInv },
      canArch && !arch && { k: 'arch', ar: 'أرشفة (إخفاء من القائمة)', en: 'Archive (hide from list)', on: (r) => { bulkArch(r, true); } },
      canArch && sel.some(pmArchived) && { k: 'unarch', ar: 'إلغاء الأرشفة', en: 'Unarchive', on: (r) => { bulkArch(r.filter(pmArchived), false); } }]; } : null;
  const poInfo = (p2) => { const invs = (ops.invoices || []).filter(i => !i.creditNote && (i.id === p2.invoiceId || (p2.invoiceIds || []).includes(i.id) || i.poId === p2.id));
    return { invs: invs.map(x => x.invoiceNo).filter(Boolean), invN: invs.length, toBill: grnsToBill(p2).length, retAmt: (p2.returnIds || []).length ? -sum((ops.invoices || []).filter(x => (p2.returnIds || []).includes(x.id)), x => x.amount) : 0, wh: whOn(org) ? whName(org, poWhOf(org, p2)) : '' }; };

  return (
    <div className="grid" style={{ gap: 14 }}>
      {ROLES[me.role]?.admin && <OperationsReview org={org} ops={ops} invoices={invoices} build={buildAccounting} />}
      <ProdBrowseBar org={org} ops={ops} ctx="buy" showCost={ROLES[me.role]?.scope === 'all'} />   {/* v56.371 استعراض المنتجات (مطفأ افتراضيًا) */}
      {/* شريط التطبيق — v9.4 (مع shell: شريط القوائم العلوي بدله) */}
      {!shell && <div className="abar">
        <div className="abar-id"><span className="abar-ic"><Truck size={17} /></span>الموردون والمشتريات<small>الفواتير والالتزامات · سجل الموردين · أوامر الشراء</small></div>
        <div className="abar-sp" />
        <div className="abar-dd">
          <button className="btn sm" onClick={() => setRepOpen(o => !o)}><FileBarChart size={14} />{ui3On() ? 'طباعة وتصدير' : 'التقارير'}<ChevronDown size={13} /></button>
          {repOpen && (<>
            <div className="abar-back" onClick={() => setRepOpen(false)} />
            <div className="abar-menu">
              <div className="abar-hd">تقارير الموردون والمشتريات</div>
              <button onClick={() => { setRepOpen(false); printInvs(); }}><Printer size={13} />الفواتير المفتوحة وأعمار الديون</button>
              <button onClick={() => { setRepOpen(false); setTab('po'); say('أوامر الشراء — اطبع أي أمر من زر الطابعة بجانبه'); }}><Printer size={13} />أوامر الشراء</button>
            </div>
          </>)}
        </div>
      </div>}

      {!shell && <SectionNav label="الفواتير والأوامر" cur={tab} onPick={setTab} items={[{ id: 'inv', ar: 'فواتير الموردين الآجلة', icon: FileText }, { id: 'fx', ar: 'إيجارات وفواتير الفروع', icon: Building2 }, { id: 'po', ar: 'أوامر الشراء', icon: ClipboardCheck, badge: (canPay && reqsPending.length) || null }]}
        extra={<>{goTab && roleHasTab(me, 'partners') && <button className="btn sm gh" onClick={() => goTab('partners')}><Users size={14} />الموردون ← جهات الاتصال</button>}
          {canPay && <button className="btn sm pri" onClick={() => setNewInv({ supplierId: suppliers[0]?.id || '', invoiceNo: '', taxable: !!(org.taxCfg || {}).enabled, date: today(), dueDate: today(), branchId: '', lines: [invLine()] })}><Plus size={14} />فاتورة توريد جديدة</button>}
          {canPay && <button className="btn sm" data-svc onClick={() => setSvc({ supplierId: suppliers[0]?.id || '', invoiceNo: '', date: today(), dueDate: today(), branchId: '', lines: [svcLine()] })}><Plus size={14} />فاتورة خدمات ومصروفات</button>}
          {canPay && <button className="btn sm gh" data-xiopen onClick={() => setXi(true)}><Upload size={14} />استيراد من Excel</button>}</>} />}
      {!(shell && (tab === 'inv' || tab === 'po')) && <div className="grid g4">
        <Kpi label="مستحقات الموردين" value={money(outstanding)} sub={`${allInvs.filter(i => remOf(i) > 0).length} فاتورة مفتوحة (منها ${clInvs.filter(v => cRem(v) > 0).length} من الورديات)`} icon={Truck} color="#D9A83E" />
        <Kpi label="متأخرة عن الاستحقاق" value={money(sum(overdue, remOf))} sub={`${overdue.length} فاتورة`} icon={AlertTriangle} color="#D9544D" />
        <Kpi label="التزامات الشهر الثابتة" value={money(sum(fixed, fxTotal))} sub={`${fixed.length} فرع`} icon={Building2} color="#5B93C4" />
        <Kpi label="غير المسدد من الثابتة" value={money(sum(fixed.filter(f => !f.isPaid), fxTotal))} icon={CalendarDays} color="#E0A458" />
      </div>}
      {tab === 'inv' && sdMine.length > 0 && <div className="card" data-sdlist style={{ marginBottom: 10 }}>   {/* v56.232 مسودات فواتير الموردين — تظهر ولو أُطفئ المفتاح كي لا تختفي مسودة قائمة */}
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
          <b>مسودات فواتير الموردين ({sdMine.length})</b>
          <span className="faint" style={{ fontSize: 12 }}>لا أثر لها في الدفاتر ولا المخزون ولا رصيد المورد ولا الإقرار حتى الترحيل؛ ومسودة بتاريخ شهر تمنع قفله</span>
        </div>
        <div className="tw"><table className="tb"><thead><tr><th>التاريخ</th><th>المورد</th><th>رقم فاتورة المورد</th><th>النوع</th><th>القيمة</th><th>أعدّها</th><th></th></tr></thead>
          <tbody>{sdMine.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(x => <tr key={x.id} data-sdrow={x.id}>
            <td className="num">{x.date || '—'}</td><td>{x.supplierName || '—'}</td><td className="num">{x.invoiceNo || '—'}</td><td>{x.kind === 'svc' ? 'خدمات ومصروفات' : 'توريد'}{x.resetFrom ? ' · معادة' : ''}</td>
            <td className="num">{money(x.amount)}</td><td>{x.by || '—'}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{apDraftOn(org) && canPay && <button className="btn sm pri" data-sdopen onClick={() => openDraft(x)}>فتح وترحيل</button>}
              {canPay && sdCanDel(x) && <button className="btn sm gh" data-sddel style={{ marginInlineStart: 4 }} onClick={() => delDraft(x)}>حذف</button>}</td></tr>)}</tbody></table></div>
      </div>}
      {tab === 'inv' && (apApprOn(org) || (ops.apDrafts || []).some(x => x.status === 'pending')) && <ApDrafts org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} />}   {/* v56.173 (SP-02) */}
      {shell && tab === 'inv' && <SupInvApp org={org} ops={ops} me={me} pulse={pulse} rows={allInvs} remOf={remOf} paidOf={paidOf} pmLabel={(k) => PM_AR[k] || k} canPay={canPay}
        canEdit={(i) => !!invEditable(i)} canCopy={(i) => i.source === 'stored' && canPay && i.amount > 0 && !i.creditNote && !i.supDebit}
        canPdn={(i) => i.source === 'stored' && canPay && i.amount > 0 && !i.creditNote && !i.cur}
        onNew={() => setNewInv({ supplierId: suppliers[0]?.id || '', invoiceNo: '', taxable: !!(org.taxCfg || {}).enabled, date: today(), dueDate: today(), branchId: '', lines: [invLine()] })}
        onNewSvc={() => setSvc({ supplierId: suppliers[0]?.id || '', invoiceNo: '', date: today(), dueDate: today(), branchId: '', lines: [svcLine()] })}
        onImport={() => setXi(true)} onPrintOpen={printInvs}
        onPay={(i) => { const rem = remOf(i); setPay(i); setAmt(rem); if (i.cur) setFxPay({ fc: String(fxRemFc(i)), rate: lastRate(i.cur) || String(i.fxRate || '') }); }}
        onPdn={(i) => setPdn({ inv: i, dir: 'red', date: today(), no: '', reason: '', net: '', taxable: taxOf(i), acc: i.accCode || '5198' })}
        onEdit={editInv} onCopy={copyInv} goTab={goTab} canReset={canResetInv} onReset={resetInv}
        canVoidPay={(i) => payVoidOn(org) && jeOwner(me) && i.source === 'stored'} onVoidPay={voidPay}
        kpis={{ outstanding, openN: allInvs.filter(i => remOf(i) > 0).length, overdue: sum(overdue, remOf), overdueN: overdue.length, fixed: sum(fixed, fxTotal), fixedN: fixed.length,
          fixedUnpaid: sum(fixed.filter(f => !f.isPaid), fxTotal), onFixed: () => setTab('fx') }} canPartners={!!(goTab && roleHasTab(me, 'partners'))} canAudit={!!((ROLES[me.role] || {}).admin || roleHasTab(me, 'audit'))}
        supBal={sbView ? { of: (sid) => supBalOf(org, ops, sid, today()), card: sbCard } : null} />}


      {tab === 'inv' && !shell && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
            <input className="inp" style={{ maxWidth: 320 }} placeholder="بحث برقم الفاتورة أو المورد أو رقم القيد أو الدفعة (IMP-)…" value={invQ} onChange={e => setInvQ(e.target.value)} />
            <button className="btn sm" onClick={printInvs}><Printer size={13} />طباعة الفواتير المفتوحة</button>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }} data-invcls>
            {[['', 'الكل', allInvs.length, null], ...Object.keys(INV_CLS).map(k => [k, INV_CLS[k], clsTot[k][0], clsTot[k][1]])].map(([k, l, n, v]) =>
              <button key={k || 'all'} className={'btn sm ' + (invCf === k ? 'pri' : 'gh')} data-cf={k || 'all'} onClick={() => setInvCf(k)}>{l} <span className="num" style={{ opacity: .75 }}>({n}{v != null ? ' · ' + money(v) : ''})</span></button>)}
          </div>
          {sbLegacy && <div style={{ marginBottom: 8 }}>{sbCard(sbLegacy)}</div>}
          {canPay && pjMiss > 0 && <div className="note" data-pjmiss style={{ marginBottom: 8, fontSize: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{pjMiss} فاتورة بلا رقم قيد ثابت (سُجّلت قبل v53.3). الترقيم يمنح كل فاتورة رقمًا ثابتًا PJ- بترتيب تاريخها، ولكل دفعة استيراد رقمًا موحدًا IMP- — لا يغيّر أي مبلغ أو قيد.</span>
            <button className="btn sm pri" data-pjfill onClick={pjFill}>ترقيم الفواتير</button></div>}
          {invShown.total > invShown.list.length && <div className="note" style={{ marginBottom: 8, fontSize: 12 }}>يُعرض أول {invShown.list.length} من {invShown.total} فاتورة — استخدم البحث للوصول لفاتورة محددة.</div>}
          <div className="tw">
            <table className="tb">
              <thead><tr><th>الفاتورة</th><th>المورد</th><th>الفرع</th><th>الاستحقاق</th><th>المهلة</th>
                <th>القيمة</th><th>المسدد</th><th>المتبقي</th><th>الحالة</th><th></th></tr></thead>
              <tbody>
                {invShown.list.map(i => {
                  const bp = i.source === 'closing' ? 0 : branchPaid(i.id);
                  const rem = remOf(i);
                  const late = rem > 0 && i.dueDate < today();
                  const daysLeft = i.dueDate ? Math.round((new Date(i.dueDate) - new Date(today())) / 864e5) : null;
                  const mahla = rem <= 0 ? { t: '—', c: 'var(--faint)' }
                    : daysLeft === null ? { t: '—', c: 'var(--faint)' }
                    : daysLeft < 0 ? { t: `متأخر ${Math.abs(daysLeft)} يوم`, c: 'var(--rose)' }
                    : daysLeft === 0 ? { t: 'اليوم', c: 'var(--rose)' }
                    : daysLeft === 1 ? { t: 'غداً', c: 'var(--amber)' }
                    : daysLeft <= 3 ? { t: `${daysLeft} أيام`, c: 'var(--amber)' }
                    : { t: `${daysLeft} يوم`, c: 'var(--dim)' };
                  return (
                    <tr key={i.id}>
                      <td style={{ fontSize: 11 }}><DocLink to={i.source === 'stored' ? { inv: i.id } : null} title="استعراض الفاتورة"><span className="num">{i.invoiceNo}</span></DocLink>
                        {i.jeNo && <div className="num" data-jeno style={{ fontSize: 10, color: 'var(--dim)', marginTop: 2 }}><DocLink to={{ e: 'inv:' + i.id }} title="استعراض القيد">قيد {i.jeNo}</DocLink>{i.importNo && <span className="badge b-sky" data-impno style={{ fontSize: 8.5, marginInlineStart: 4 }}>{i.importNo}</span>}</div>}
                        {(() => { const c = invCls(org, i); return <div><span className={'badge ' + (c === 'pur' ? 'b-mint' : c === 'asset' ? 'b-sky' : 'b-amber')} data-clsb={c} style={{ fontSize: 8.5, marginTop: 2 }}>{INV_CLS[c]}</span></div>; })()}
                        {i.source === 'closing' && <div><span className="badge b-mint" style={{ fontSize: 8.5, marginTop: 2 }}>من وردية · {i.categoryName}</span></div>}</td>
                      <td style={{ fontSize: 12 }}>{i.supplierName}</td>
                      <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{i.branchName}</td>
                      <td className="dt" style={{ whiteSpace: 'nowrap', color: late ? 'var(--rose)' : 'inherit' }}>{arDate(i.dueDate)}</td>
                      <td style={{ whiteSpace: 'nowrap', color: mahla.c, fontSize: 11.5, fontWeight: 600 }}>{mahla.t}</td>
                      <td className="num">{money(i.amount)}{i.cur && <div style={{ fontSize: 9.5, color: 'var(--faint)' }} data-fxamt>{money(i.fcAmount)} {i.cur} @ {i.fxRate}</div>}{i.pm && <div style={{ fontSize: 9.5, color: 'var(--faint)', fontFamily: 'inherit' }} data-pmlbl>{PM_AR[i.pm]}{(i.payments || []).find(x => x.ref) ? ' · ' + (i.payments || []).find(x => x.ref).ref : ''}</div>}</td>
                      <td className="num" style={{ color: 'var(--mint)' }}>{money(paidOf(i))}
                        {bp > 0 && <div style={{ fontSize: 9, color: 'var(--faint)' }}>منه من الفروع {money(bp)}</div>}</td>
                      <td className="num" style={{ color: rem > 0 ? 'var(--amber)' : 'var(--faint)', fontWeight: 600 }}>{money(rem)}</td>
                      <td><span className={'badge ' + (rem <= 0 ? 'b-mint' : late ? 'b-rose' : 'b-amber')}>
                        {rem <= 0 ? 'مسددة' : late ? 'متأخرة' : 'قيد السداد'}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{rem > 0 && canPay &&
                        <button className="btn sm" onClick={() => { setPay(i); setAmt(rem); if (i.cur) setFxPay({ fc: String(fxRemFc(i)), rate: lastRate(i.cur) || String(i.fxRate || '') }); }}>سداد</button>}
                        {i.source === 'stored' && canPay && i.amount > 0 && !i.creditNote && !i.supDebit && <button className="btn sm gh" data-copyinv style={{ marginInlineStart: 4 }} title="نسخة مطابقة بتاريخ اليوم" onClick={() => copyInv(i)}>⧉ نسخ</button>}
                        {i.source === 'stored' && canPay && i.amount > 0 && !i.creditNote && !i.cur && <button className="btn sm gh" data-pdn style={{ marginInlineStart: 4 }} onClick={() => setPdn({ inv: i, dir: 'red', date: today(), no: '', reason: '', net: '', taxable: taxOf(i), acc: i.accCode || '5198' })}>إشعار مدين</button>}
                        {landedOn(org) && lndPerpFrom0 && i.source === 'stored' && canPay && i.amount > 0 && !i.creditNote && !i.supDebit && !(i.lines || []).some(l => l.stock) && <button className={'btn sm' + (i.landed ? '' : ' gh')} data-landed-btn={i.id} style={{ marginInlineStart: 4 }} title={i.landed ? 'محمّلة على تكلفة المخزون ' + money(i.landed.amt) : 'تحميل فاتورة الشحن أو الجمارك على تكلفة بضاعة مستلمة'} onClick={() => setLnd((ops.invoices || []).find(x => x.id === i.id) || null)}>{i.landed ? '✓ تكاليف إضافية' : 'تكاليف إضافية'}</button>}
                        {invEditable(i) && <button className="btn sm gh" data-editinv style={{ marginInlineStart: 4 }} title="تعديل الفاتورة (غير مسددة وفترتها مفتوحة)" onClick={() => editInv(i)}>✎ تعديل</button>}
                        {canResetInv(i) && <button className="btn sm gh" data-sdreset style={{ marginInlineStart: 4 }} title="إعادة الفاتورة إلى مسودة (يُلغى قيدها وحركاتها حتى تُرحَّل)" onClick={() => resetInv(i)}>↺ مسودة</button>}
                        {i.source === 'stored' && fiCanVoid(me.role) && finImmutOn(org) && invAllocPaid(i) && <button className="btn sm gh" data-fi-realloc style={{ marginInlineStart: 4 }} title="نقل السداد المركزي الموزَّع عليها إلى فاتورة أخرى للمورد نفسه" onClick={() => reallocInv(i)}>إعادة تخصيص</button>}
                        {i.source === 'stored' && canDelInv(i) && <button className="btn sm gh" title="حذف فاتورة مكررة أو مستوردة خطأً" style={{ color: 'var(--rose)', marginInlineStart: 4 }} onClick={() => delInv(i)}><Trash2 size={12} /></button>}</td>
                    </tr>
                  );
                })}
                {invShown.total === 0 && invQ.trim() && <tr><td colSpan={10}><div className="empty">لا فاتورة تطابق «{invQ}»</div></td></tr>}
                {allInvs.length === 0 && <tr><td colSpan={10}><div className="empty">لا فواتير آجلة — المشتريات الآجلة المربوطة بموردين في الورديات ستظهر هنا تلقائياً.</div></td></tr>}
              </tbody>
            </table>
          </div>
          <InfoNote t="الربط التلقائي بمصروفات الورديات" className="note" style={{ marginTop: 10 }}>
            🔗 <b>الربط التلقائي (v8.1):</b> كل مصروف آجل مربوط بمورد في وردية معتمدة يظهر هنا فاتورةً
            باستحقاق = تاريخ الوردية + مهلة المورد — بأثر رجعي على كل الورديات السابقة.
            قيدها المحاسبي هو قيد الوردية نفسه (لا ازدواج)، وسدادها من هنا يتولد قيده (ذمم الموردين / البنك)
            ويظهر في كشف المورد بدفتر الشركاء.
          </InfoNote>
        </div>
      )}

      {tab === 'fx' && (
        <div className="grid g2">
          {fixed.map(f => (
            <div key={f.id} className="card">
              <div className="card-h">
                <div className="card-t"><Building2 size={15} color="var(--brass)" />{f.branchName}</div>
                <span className={'badge ' + (f.isPaid ? 'b-mint' : 'b-amber')}>{f.isPaid ? 'مسددة' : 'مستحقة يوم ' + f.dueDayOfMonth}</span>
              </div>
              {[['إيجار الفرع', f.rentAmount], ['كهرباء', f.electricityBill], ['مياه', f.waterBill],
              ['إنترنت', f.internetBill], ['مصاريف إدارية أخرى', f.otherBills]].map(([k, v]) => (
                <div key={k} className="row" style={{ justifyContent: 'space-between', fontSize: 12, padding: '5px 0', borderBottom: '1px solid rgba(51,44,38,.5)' }}>
                  <span style={{ color: 'var(--dim)' }}>{k}</span><span className="num">{money(v)}</span>
                </div>
              ))}
              <div className="mono-b" style={{ marginTop: 10, borderColor: 'var(--brass-d)' }}>
                <span style={{ fontSize: 12 }}>إجمالي التزامات {f.month}</span>
                <span className="num" style={{ color: 'var(--brass)', fontWeight: 600 }}>{money(fxTotal(f))}</span>
              </div>
              {canPay && <button className={'btn sm ' + (f.isPaid ? 'gh' : 'ok')} style={{ marginTop: 10 }} onClick={() => togglePaid(f)}>
                {f.isPaid ? 'إلغاء تعليم السداد' : <><Check size={13} />اعتماد السداد</>}
              </button>}
            </div>
          ))}
        </div>
      )}

      {tab === 'sup' && (
        <div className="card">
          <div className="tw">
            <table className="tb">
              <thead><tr><th>المورد</th><th>التصنيف</th><th>الجوال</th><th>الرقم الضريبي</th><th>مهلة السداد</th><th>الرصيد المستحق</th></tr></thead>
              <tbody>
                {suppliers.map(sp => {
                  const bal = sum(invoices.filter(i => i.supplierId === sp.id), invRem);
                  return (
                    <tr key={sp.id}>
                      <td style={{ fontSize: 12.5, fontWeight: 600 }}>{sp.name}</td>
                      <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{sp.category}</td>
                      <td className="num" style={{ fontSize: 11.5 }}>{sp.phone}</td>
                      <td className="num" style={{ fontSize: 10.5, color: 'var(--faint)' }}>{sp.vatNo}</td>
                      <td><span className="badge b-dim"><span className="num">{sp.terms}</span> يوم</span></td>
                      <td className="num" style={{ color: bal > 0 ? 'var(--amber)' : 'var(--mint)', fontWeight: 600 }}>{money(bal)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {shell && tab === 'po' && <PoApp me={me} pulse={pulse} rows={pos} info={poInfo} acts={poActs} wfOf={(p2) => (wfOn(org, 'po') ? wfState(org, 'po', p2, poTotal(p2)) : null)} canPay={canPay}
        onNew={() => setPoF({ supplierId: suppliers[0]?.id || '', branchId: '', whId: MAIN_WH, note: '', lines: [{ desc: '', itemId: '', qty: '', price: '' }] })}
        onPrices={() => setShowPrices(v => !v)} pricesOn={showPrices} onCfg={canCfg ? () => setCfgF(true) : null} notices={poNotices ? <div className="card">{poNotices}</div> : null}
        noticeSum={{ sug: canPay && autoCfgOf(org).poSuggest ? (() => { try { return poSuggestions(org, ops).length; } catch { return 0; } })() : 0, reqs: canPay ? reqsPending.length : 0, rcv: canPay ? (ops.poReceipts || []).filter(r => r.status === 'pending').length : 0 }}
        canAudit={!!((ROLES[me.role] || {}).admin || roleHasTab(me, 'audit'))} bulk={poBulk} archOn={pmOn(org)} />}
      {tab === 'po' && !shell && (
        <div className="card">
          <div className="card-h">
            <div className="card-t"><ClipboardCheck size={15} color="var(--brass)" />أوامر الشراء — إنشاء ← استلام ← فاتورة ← سداد</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button className={'btn sm' + (showPrices ? ' pri' : ' gh')} onClick={() => setShowPrices(v => !v)}>أسعار الموردين</button>
              {canCfg && <button className="btn sm gh" onClick={() => setCfgF(true)}>⚙ الإعدادات</button>}
              {canPay && <button className="btn sm pri" onClick={() => setPoF({ supplierId: suppliers[0]?.id || '', branchId: '', whId: MAIN_WH, note: '', lines: [{ desc: '', itemId: '', qty: '', price: '' }] })}><Plus size={14} />أمر شراء جديد</button>}
            </div>
          </div>
          {poNotices}
          <div className="tw">
            <table className="tb">
              <thead><tr><th>الأمر</th><th>المورد</th><th style={{ textAlign: 'end' }}>القيمة</th><th>الاستلام</th><th>الفاتورة</th><th /></tr></thead>
              <tbody>
                {pos.map(p2 => {
                  const tot = poTotal(p2);
                  const invs = (ops.invoices || []).filter(i => !i.creditNote && (i.id === p2.invoiceId || (p2.invoiceIds || []).includes(i.id) || i.poId === p2.id));
                  const inv = invs[0];
                  const locked2 = p2.status === 'pending' || p2.status === 'rejected';
                  return (
                    <tr key={p2.id}>
                      <td><span className="num" style={{ fontSize: 11.5 }}>{p2.poNo}</span><div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{p2.date} · {p2.by}</div></td>
                      <td style={{ fontSize: 12.5 }}>{p2.supplierName}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{(p2.lines || []).length} بند{p2.note ? ' · ' + p2.note : ''}</div>
                        {whOn(org) && <span className="badge b-dim" style={{ marginTop: 3 }} data-powh>إلى: {whName(org, poWhOf(org, p2))}</span>}{p2.reqNo ? <span className="badge b-sky" style={{ marginTop: 3, marginInlineStart: 4 }}>من طلب {p2.reqNo}</span> : null}
                        {p2.priceAlert ? <span className="badge b-rose" style={{ marginTop: 3 }} title={(p2.lines || []).filter(l => l.pAlert).map(l => l.desc + ': ' + money(l.pAlert.unit) + ' مقابل متوسط ' + money(l.pAlert.avg3) + ' (+' + l.pAlert.pct + '%)').join('\n')}>⚠ سعر أعلى من متوسط آخر 3 · {(p2.lines || []).filter(l => l.pAlert).map(l => l.desc + ' +' + l.pAlert.pct + '%').join('، ') || p2.priceAlert + ' بند'}</span> : null}</td>
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(tot)}</td>
                      <td>{p2.status === 'pending' ? <span className="badge b-amber">بانتظار الاعتماد</span>
                        : p2.status === 'rejected' ? <span className="badge b-rose" title={p2.rejectNote || ''}>مرفوض{p2.rejectNote ? ' — ' + p2.rejectNote : ''}</span>
                        : p2.status === 'received' ? <span className="badge b-mint">مستلم كاملاً ✓</span>
                        : p2.status === 'closed' ? <span className="badge b-dim" title={p2.closeNote || ''}>أُقفل المتبقي{p2.closeNote ? ' — ' + p2.closeNote : ''}</span>
                        : p2.status === 'partial' ? <span className="badge b-amber">جزئي</span>
                        : <span className="badge b-sky">بانتظار التوريد</span>}</td>
                      <td>{(p2.grns || []).filter(g => g.status === 'qc').map(g => <div key={g.id}><span className="badge b-amber" style={{ marginBottom: 3 }} data-qcbadge>بانتظار الفحص · {g.grn}</span></div>)}
                        {p2.pinv && <div><span className="badge b-rose" style={{ marginBottom: 3 }} title={'فرق ' + p2.pinv.varPct + '% عن سعر الأمر'}>فاتورة {p2.pinv.invoiceNo} بانتظار اعتماد الفرق ({p2.pinv.varPct}%)</span>{pmPoIds(p2.pinv).length > 1 && <span className="badge b-dim" data-pinv-multi style={{ marginInlineStart: 4 }}>فاتورة مدمجة: {p2.pinv.poNo}</span>}</div>}
                        {grnsToBill(p2).length > 0 && <div><span className="badge b-sky" style={{ marginBottom: 3 }}>مفحوص لم يُفوتر · {grnsToBill(p2).length}</span></div>}
                        {(p2.returnIds || []).length > 0 && <div><span className="badge b-amber" style={{ marginBottom: 3 }}>مرتجع · {money(-sum((ops.invoices || []).filter(x => (p2.returnIds || []).includes(x.id)), x => x.amount))}</span></div>}{inv ? <span className="badge b-mint">مفوترة · {invs.filter(x => !x.creditNote).map(x => x.invoiceNo).join('، ')}</span> : <span className="badge b-dim">لم تُفوتر</span>}{p2.priceAlert ? <div><span className="badge b-rose" style={{ marginTop: 3 }}>⚠ سعر مرتفع في {p2.priceAlert} بند</span></div> : null}</td>
                      <td><div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                        <button className="btn sm gh" onClick={() => printPO(p2)}><Printer size={12} /></button>
                        {p2.status === 'pending' && wfOn(org, 'po') && (() => { const S = wfState(org, 'po', p2, poTotal(p2)); return S.req.length ? <span className="badge b-amber" data-wfstep>المستوى {S.done.length + 1}/{S.req.length}: {S.next ? S.next.label : ''}</span> : null; })()}
                        {(canApprovePo || (wfOn(org, 'po') && wfCanAct(org, 'po', p2, poTotal(p2), me).ok)) && p2.status === 'pending' && <><button className="btn sm pri" onClick={() => decidePo(p2, true)}>اعتماد</button><button className="btn sm gh" onClick={() => decidePo(p2, false)}>رفض</button></>}
                        {canInspect && (p2.grns || []).filter(g => g.status === 'qc').map(g => <button key={g.id} className="btn sm pri" data-qc onClick={() => setQc({ po: p2, g, acc: g.lines.map(l => String(l.qty)), why: g.lines.map(() => '') })}>فحص {g.grn}</button>)}
                        {canBill && grnsToBill(p2).length > 0 && !p2.pinv && <button className="btn sm pri" data-cv onClick={() => openCv(p2)}>تحويل لفاتورة</button>}
                        {canApprovePo && p2.pinv && <><button className="btn sm pri" onClick={() => decidePinv(p2, true)}>اعتماد الفرق</button><button className="btn sm gh" onClick={() => decidePinv(p2, false)}>رفض الفاتورة</button></>}
                        {canInspect && inspectOn && p2.status === 'partial' && (p2.lines || []).some(l => remOfLine(l) > 0) && !(p2.lines || []).some(l => (Number(l.inQc) || 0) > 0) && <button className="btn sm gh" onClick={() => closeRest(p2)}>إقفال المتبقي</button>}
                        {canPay && !locked2 && p2.status !== 'received' && p2.status !== 'closed' && (p2.lines || []).some(l => remOfLine(l) > 0) && <button className="btn sm" onClick={() => setRecv({ po: p2, qtys: p2.lines.map(l => String(remOfLine(l))), whId: poWhOf(org, p2), date: today(), supInvNo: '', taxable: true, batch: p2.lines.map(() => ''), expiry: p2.lines.map(() => '') })}>تسجيل استلام</button>}
                        {canPay && (p2.lines || []).some(l => (Number(l.received) || 0) > (Number(l.returned) || 0)) && <button className="btn sm gh" onClick={() => retOpen(p2)}>مرتجع</button>}
                      </div></td>
                    </tr>
                  );
                })}
                {pos.length === 0 && <tr><td colSpan={6}><div className="empty">لا أوامر شراء بعد — أنشئ أمرك الأول وسيغذّي المخزون عند الاستلام.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {newInv && (
        <Modal title={newInv.replaces ? 'تعديل فاتورة المورد ' + (newInv.invoiceNo || '') : newInv.poId ? 'فاتورة من أمر الشراء' : 'فاتورة توريد جديدة'} icon={FileText} onClose={() => setNewInv(null)}
          foot={<><button className="btn gh" onClick={() => setNewInv(null)}>إلغاء</button>
            {apDraftOn(org) && !newInv.replaces && !newInv.poId && <button className="btn" data-sdsave onClick={() => saveInv(true)}>حفظ مسودة</button>}
            <button className="btn pri" data-sdpost={apDraftOn(org) ? '1' : undefined} onClick={() => saveInv(false)}><Check size={14} />{apDraftOn(org) && !newInv.replaces && !newInv.poId ? 'حفظ وترحيل' : 'تسجيل الفاتورة'}</button></>}>
          <div className="grid g2">
            <Field label="المورد">
              <PartyPick org={org} parties={suppliers} getKey={sp => sp.id} value={newInv.supplierId} onChange={_k => setInvSupplier(_k)} ariaLabel="مورد الفاتورة" dataTag="inv"><select className="sel" value={newInv.supplierId} onChange={e => setInvSupplier(e.target.value)}>
                {suppliers.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
              </select></PartyPick>
              <PartyBalNote org={org} ops={ops} kind="sup" partnerKey={newInv.supplierId ? 'sup:' + newInv.supplierId : ''} />
              <QuickAddPartner org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} kind="sup" onCreated={(k, id) => setInvSupplier(id)} />
              {aiSug(newInv, 'supplierId')}
              {(() => { const L = !newInv.poId && !newInv.copyOf && lastInvOf(newInv.supplierId); if (!L || (newInv.lines || []).some(l => l.itemId)) return null;
                return <button type="button" className="btn sm gh" data-replast style={{ marginTop: 4, fontSize: 11 }} onClick={() => setNewInv(f => ({ ...invToForm(L), img: f.img }))}>⧉ تكرار آخر فاتورة لهذا المورد ({L.invoiceNo} · {money(L.amount)})</button>; })()}
              {pmWarnOn(org) && !newInv.replaces && !newInv.poId && (() => { const st = pmNoPoState(ops.purchaseOrders, newInv.supplierId); return st.kind ? <div className="note warn" data-nopo={st.kind} style={{ marginTop: 4 }}>{pmNoPoMsg(st, (suppliers.find(x => x.id === newInv.supplierId) || {}).name)}</div> : null; })()}
              {newInv.copyOf && <div className="hint" data-copyhint>نسخة من فاتورة سابقة — راجع الكميات والأسعار والتاريخ قبل الحفظ</div>}
            </Field>
            <Field label="رقم الفاتورة (اختياري — يُولَّد تلقائياً)">
              <input className="inp" value={newInv.invoiceNo} onChange={e => setNewInv(f => ({ ...f, invoiceNo: e.target.value }))} />
              {aiSug(newInv, 'invoiceNo')}
              <DupInvHint invoices={ops.invoices} supplierId={newInv.supplierId} invoiceNo={newInv.invoiceNo} amount={newInv.amount} date={newInv.date} />
            </Field>
          </div>
          <div className="grid g3">
            {whOn(org) && <Field label="المستودع المستلِم (للأصناف المخزنية)"><select className="sel" value={newInv.whId || MAIN_WH} onChange={e => setNewInv(f => ({ ...f, whId: e.target.value }))}>{whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>}
            {fxOn && <Field label="العملة"><select className="sel" aria-label="عملة الفاتورة" value={newInv.cur || 'SAR'} onChange={e => { const c = e.target.value; setNewInv(f => ({ ...f, cur: c, rate: isFx(c) ? (f.rate || lastRate(c)) : '' })); }}>{CURS.map(c => <option key={c} value={c}>{curOptLabel(c, curOn)}</option>)}</select></Field>}
            {fxOn && isFx(newInv.cur) && <Field label={'سعر الصرف (ر.س لكل ' + newInv.cur + ')'}><input className="inp n" inputMode="decimal" aria-label="سعر الصرف" value={newInv.rate || ''} onChange={e => setNewInv(f => ({ ...f, rate: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>}
            <Field label="تاريخ الفاتورة"><input type="date" className="inp" value={newInv.date} onChange={e => setNewInv(f => ({ ...f, date: e.target.value }))} />{aiSug(newInv, 'date')}</Field>
            <Field label="تاريخ الاستحقاق"><input type="date" className="inp" value={newInv.dueDate} onChange={e => setNewInv(f => ({ ...f, dueDate: e.target.value }))} /></Field>
          </div>
          <div className="grid g2" style={{ alignItems: 'center' }}>
            <Field label="الفرع (اختياري)">
              <select className="sel" value={newInv.branchId} onChange={e => setNewInv(f => ({ ...f, branchId: e.target.value }))}>
                <option value="">المركز الرئيسي</option>
                {myBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', paddingTop: 14 }}>
              <input type="checkbox" checked={!!newInv.taxable} onChange={e => setNewInv(f => ({ ...f, taxable: e.target.checked }))} />
              خاضعة لضريبة القيمة المضافة — الأسعار قبل الضريبة{aiSug(newInv, 'taxable')}
            </label>
          </div>
          {(() => { const k = invCalc(newInv); return (<>
            <div className="lbl" style={{ margin: '4px 0 6px' }}>البنود — من الأصناف المضافة{isFx(newInv.cur) ? ' (الأسعار بـ ' + newInv.cur + ')' : ''}</div>
            {(newInv.lines || []).map((l, i) => { const it = items.find(x => x.id === l.itemId); return (
              <div key={i} className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap', alignItems: 'center' }} data-invline data-rowgrp="inv" data-rowi={i}>
                <RowGrip grp="inv" i={i} n={newInv.lines.length} onMove={(a, b) => setNewInv(f => ({ ...f, lines: moveIdx(f.lines, a, b) }))} />
                <ItemPick items={items} label={'صنف البند ' + (i + 1)} value={l.itemId} quickAdd={canAddItem ? { commitOrg, say } : undefined} addHint onChange={(id) => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, itemId: id, uom: ((uomOf((items.find(y => y.id === id) || {}).unit) || {}).ar) || '', baseU: '', price: x.price || String(((items.find(y => y.id === id) || {}).lastPrice) || '') } : x) }))} />
                {it && !uomOk(it) && <span data-uomfix style={{ display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 11, color: 'var(--amber)' }}>وحدة «{it.name}»:
                  <UomSelect label={'وحدة الصنف للبند ' + (i + 1)} value={l.baseU || it.unit} required style={{ width: 150 }} onChange={v => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, baseU: v, uom: v } : x) }))} /></span>}
                {(() => { const itE = invItem(l); if (!itE || !uomOk(itE) || !uomOf(itE.unit)) return null; const us = lineUnits(itE); const cur = us.find(u => u.name === l.uom) ? l.uom : us[0].name;
                  return us.length > 1 ? <select className="sel" style={{ width: 130 }} aria-label={'وحدة البند ' + (i + 1)} data-lineuom value={cur} onChange={e => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, uom: e.target.value } : x) }))}>
                    {us.map(u => <option key={u.name} value={u.name}>{u.name}{u.fac !== 1 ? ' (= ' + (Math.round(u.fac * 1000) / 1000) + ' ' + us[0].name + ')' : ''}</option>)}</select> : <span className="badge b-dim">{cur}</span>; })()}
                <input className="inp n" style={{ width: 90 }} inputMode="decimal" placeholder={'الكمية' + (invItem(l) && uomOf(invItem(l).unit) ? ' (' + (lineUnits(invItem(l)).find(u => u.name === l.uom) ? l.uom : lineUnits(invItem(l))[0].name) + ')' : '')} aria-label={'كمية البند ' + (i + 1)} value={l.qty} onChange={e => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, qty: e.target.value.replace(/[^\d.]/g, '') } : x) }))} />
                <input className="inp n" style={{ width: 100 }} inputMode="decimal" placeholder="سعر الوحدة" aria-label={'سعر البند ' + (i + 1)} value={l.price} onChange={e => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, price: e.target.value.replace(/[^\d.]/g, '') } : x) }))} />
                {it && <span className={'badge ' + (isStocked(it) ? 'b-sky' : 'b-dim')}>{isStocked(it) ? 'يدخل المخزون' : 'مصروف'}</span>}
                <input className="inp" style={{ flexBasis: '100%', fontSize: 12 }} placeholder="ملاحظة على البند (اختياري)" aria-label={'ملاحظة البند ' + (i + 1)} value={l.note || ''} onChange={e => setNewInv(f => ({ ...f, lines: f.lines.map((x, k2) => k2 === i ? { ...x, note: e.target.value } : x) }))} />
                {(newInv.lines || []).length > 1 && <button className="btn sm gh" title="حذف البند" onClick={() => setNewInv(f => ({ ...f, lines: f.lines.filter((_, k2) => k2 !== i) }))}><X size={13} /></button>}
              </div>); })}
            <button className="btn sm gh" onClick={() => setNewInv(f => ({ ...f, lines: [...(f.lines || []), invLine()] }))}><Plus size={13} />بند آخر</button>
            <div className="mono-b" style={{ margin: '8px 0' }}><span style={{ fontSize: 12 }}>الصافي <span className="num">{money(k.fcNet)}</span>{k.fcVat ? <> + ض <span className="num">{money(k.fcVat)}</span></> : null}</span><span className="num" style={{ fontWeight: 700 }} data-invtotal>{money(k.fcNet + k.fcVat)}{isFx(newInv.cur) ? ' ' + newInv.cur : ''}</span></div>
            {isFx(newInv.cur) && k.fxR > 0 && <div className="note" data-fxsar>بالريال: <b className="num">{money(k.net + k.vat)}</b> ر.س بسعر {newInv.rate}</div>}
            {VatNoField({ supplierId: (newInv.supplierId), vat: (k.vat), value: (newInv.vatNo), onChange: (v => setNewInv(f => ({ ...f, vatNo: v }))) })}
            {needVat(newInv.supplierId, k.vat) && aiSug(newInv, 'vatNo')}
            {needVat(newInv.supplierId, k.vat) && aiVatPending(newInv) && <label className="row" style={{ gap: 6, fontSize: 12.5, margin: '4px 0' }} data-aivatok>
              <input type="checkbox" aria-label="تأكيد الرقم الضريبي المقروء" checked={!!newInv.vatOk} onChange={e => setNewInv(f => ({ ...f, vatOk: e.target.checked }))} />أؤكد أن هذا الرقم الضريبي يخص هذا المورد</label>}
            {newInv.ai && newInv.ai.total != null && !isFx(newInv.cur) && Math.abs((k.net + k.vat) - newInv.ai.total) > 0.05 && <div className="hint" style={{ color: 'var(--amber)' }} data-aitotal>إجمالي الفاتورة المقروء <span className="num">{money(newInv.ai.total)}</span> لا يساوي إجمالي البنود المدخلة <span className="num">{money(k.net + k.vat)}</span> — راجع البنود</div>}
          </>); })()}
          {ImgField({ img: (newInv.img), qr: true, onImg: ((img) => setNewInv(f => f && ({ ...f, img, aiP: null, qrMiss: '', ...(qrProp(img, (R) => aiInvCheck(R, aiInvCtx(f))) || {}) }))) })}
          {QrMiss(newInv)}
          {aiInvShow(newInv) && <div className="row" style={{ gap: 6, margin: '4px 0' }}><button type="button" className="btn sm" data-airead disabled={!!newInv.aiBusy} onClick={aiInvRead}><Sparkles size={13} />{newInv.aiBusy ? 'جارٍ قراءة الفاتورة…' : 'قراءة الفاتورة بالذكاء الاصطناعي'}</button><span className="hint">مقترح فقط — لا يُحفظ شيء تلقائيًا</span></div>}
          {newInv.aiP && AiPanel(newInv)}
          {(() => { const k = invCalc(newInv); return <BudAlertBox org={org} ops={ops} me={me} exclId={newInv.replaces}
            rec={{ id: '_bud', date: newInv.date || today(), branchId: newInv.branchId || '', amount: Math.round((k.net + k.vat) * 100) / 100, vatAmt: k.vat, lines: k.ls.map(x => ({ net: x.net, stock: isStocked(x.it) })) }} />; })()}
          {(() => { const k = invCalc(newInv); return PayBox(newInv, setNewInv, Math.round((k.fcNet + k.fcVat) * 100) / 100, newInv.cur); })()}
        </Modal>
      )}

      {poF && (
        <Modal title={poF.reqId ? 'تحويل طلب شراء إلى أمر شراء' : 'أمر شراء جديد'} icon={ClipboardCheck} onClose={() => setPoF(null)} wide
          foot={<><button className="btn gh" onClick={() => setPoF(null)}>إلغاء</button>
            <button className="btn pri" onClick={savePo}><Check size={14} />إنشاء الأمر</button></>}>
          <div className="grid g2">
            <Field label="المورد">
              <PartyPick org={org} parties={suppliers} getKey={sp => sp.id} value={poF.supplierId} onChange={_k => setPoF(f => ({ ...f, supplierId: _k }))} ariaLabel="مورد أمر الشراء" dataTag="po"><select className="sel" value={poF.supplierId} onChange={e => setPoF(f => ({ ...f, supplierId: e.target.value }))}>
                {suppliers.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
              </select></PartyPick>
            </Field>
            {whOn(org) && <Field label="المستودع المستلِم (التسليم إليه)">
              <select className="sel" aria-label="مستودع الأمر" value={poF.whId || MAIN_WH} disabled={!!poF.reqId} onChange={e => setPoF(f => ({ ...f, whId: e.target.value }))}>
                {whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}{w.kind === 'main' ? ' (رئيسي)' : ''}</option>)}
              </select>
              <div className="hint">{poF.reqId ? 'من طلب شراء الفرع — يُسلَّم لمستودعه' : 'مستودع فرع ⇐ يستلمه مدير الفرع من «مستودع الفرع» مباشرة'}</div>
            </Field>}
            <Field label="ملاحظة (اختياري)"><input className="inp" value={poF.note} placeholder="توريد أسبوعي…" onChange={e => setPoF(f => ({ ...f, note: e.target.value }))} /></Field>
          </div>
          <div className="lbl" style={{ margin: '4px 0 6px' }}>البنود — اختر كل بند من الأصناف المضافة (بالرمز أو الاسم أو الباركود)</div>
          {(poF.lines || []).map((l, i) => (
            <div key={i} className="row" style={{ gap: 7, marginBottom: 7, flexWrap: 'wrap', alignItems: 'center' }} data-rowgrp="po" data-rowi={i}>
              <RowGrip grp="po" i={i} n={poF.lines.length} onMove={(a, b) => setPoF(f => ({ ...f, lines: moveIdx(f.lines, a, b) }))} />
              <ItemPick items={items} label={'صنف البند ' + (i + 1)} value={l.itemId} quickAdd={canAddItem ? { commitOrg, say } : undefined} addHint
                onChange={(id) => { const it = items.find(x => x.id === id); setPoF(f => ({ ...f, lines: f.lines.map((x, k) => k === i ? { ...x, itemId: id, uom: it && it.purchaseUnit && pFactor(it) > 1 ? 'p' : 'b', desc: it ? it.name : '' } : x) })); }} />
              {(() => { const it = items.find(x => x.id === l.itemId); return it && it.purchaseUnit && pFactor(it) > 1 ? (
                <select className="sel" style={{ width: 120 }} value={l.uom || 'p'} onChange={e => setPoF(f => ({ ...f, lines: f.lines.map((x, k) => k === i ? { ...x, uom: e.target.value } : x) }))}>
                  <option value="p">{it.purchaseUnit} ({pFactor(it)})</option><option value="b">{it.unit}</option>
                </select>) : null; })()}
              <input className="inp n" style={{ width: 90 }} inputMode="decimal" placeholder="الكمية" value={l.qty}
                onChange={e => setPoF(f => ({ ...f, lines: f.lines.map((x, k) => k === i ? { ...x, qty: e.target.value.replace(/[^\d.]/g, '') } : x) }))} />
              <input className="inp n" style={{ width: 100 }} inputMode="decimal" placeholder="سعر الوحدة" value={l.price}
                onChange={e => setPoF(f => ({ ...f, lines: f.lines.map((x, k) => k === i ? { ...x, price: e.target.value.replace(/[^\d.]/g, '') } : x) }))} />
              {poF.lines.length > 1 && <button className="btn sm gh" onClick={() => setPoF(f => ({ ...f, lines: f.lines.filter((_, k) => k !== i) }))}><X size={13} /></button>}
              <input className="inp" style={{ flexBasis: '100%', fontSize: 12 }} placeholder="ملاحظة على البند (اختياري)" aria-label={'ملاحظة بند الأمر ' + (i + 1)} value={l.note || ''} onChange={e => setPoF(f => ({ ...f, lines: f.lines.map((x, k) => k === i ? { ...x, note: e.target.value } : x) }))} />
              {(() => { const lp = l.itemId && lastPriceOf(l.itemId); if (!lp) return null; const w = priceWarn(l); return (
                <div style={{ flexBasis: '100%', fontSize: 10.5, color: w && w.high ? 'var(--rose)' : 'var(--faint)' }}>
                  آخر سعر: <span className="num">{money(lp.unitCost)}</span> ({lp.supplierName} · {lp.date}){w ? <> · متوسط آخر {w.n}: <span className="num">{money(w.avg)}</span> · سعرك <span className="num">{money(w.u)}</span> (<span dir="ltr">{(w.pct > 0 ? '+' : '') + w.pct}%</span>)</> : ''}{w && w.high ? ' ⚠ يتجاوز حد التنبيه ' + alertPct + '% — سيحتاج الأمر اعتمادًا' : ''}
                </div>); })()}
            </div>
          ))}
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <button className="btn sm" onClick={() => setPoF(f => ({ ...f, lines: [...f.lines, { desc: '', itemId: '', qty: '', price: '' }] }))}><Plus size={13} />بند إضافي</button>
            <span className="badge b-brass">قيمة الأمر: {money(sum(poF.lines || [], l => (Number(l.qty) || 0) * (Number(l.price) || 0)))}</span>
          </div>
          {apprLimit > 0 && sum(poF.lines || [], l => (Number(l.qty) || 0) * (Number(l.price) || 0)) > apprLimit && <div className="note" style={{ marginTop: 8 }}>القيمة تتجاوز حد الاعتماد {money(apprLimit)} — سيُحفظ الأمر «بانتظار الاعتماد» ولا يُستلم قبل اعتماده.</div>}
        </Modal>
      )}

      {ret && (
        <Modal title={'مرتجع لمورد — ' + ret.po.poNo + ' · ' + ret.po.supplierName} icon={Truck} onClose={() => setRet(null)}
          foot={<><button className="btn gh" onClick={() => setRet(null)}>إلغاء</button><button className="btn pri" onClick={saveRet}><Check size={14} />تسجيل المرتجع</button></>}>
          <div className="grid g2">
            {whOn(org) && <Field label="المستودع الذي يُخرج منه"><select className="sel" value={ret.whId || MAIN_WH} onChange={e => setRet(r => ({ ...r, whId: e.target.value }))}>
              {whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>}
            <Field label="تاريخ الإرجاع"><input type="date" className="inp" value={ret.date} onChange={e => setRet(r => ({ ...r, date: e.target.value }))} /></Field>
            <Field label="رقم الإشعار الدائن من المورد (اختياري)"><input className="inp" value={ret.cnNo} placeholder="يُولَّد رقم مرتجع إن تُرك فارغًا" onChange={e => setRet(r => ({ ...r, cnNo: e.target.value }))} /></Field>
            <Field label="سبب الإرجاع"><input className="inp" value={ret.reason} placeholder="تالف، منتهي، مخالف للمواصفات…" onChange={e => setRet(r => ({ ...r, reason: e.target.value }))} /></Field>
          </div>
          {ret.po.lines.map((l, i) => { const can = Math.max(0, (Number(l.received) || 0) - (Number(l.returned) || 0)); return (
            <div key={i} className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 2, minWidth: 150, fontSize: 12.5 }}>{l.desc}
                <div style={{ fontSize: 9.5, color: 'var(--faint)' }}>المستلم <span className="num">{l.received || 0}</span> · المرتجع سابقًا <span className="num">{l.returned || 0}</span> · يمكن إرجاع <span className="num">{can}</span>{l.uomName ? ' ' + l.uomName : ''} · بسعر <span className="num">{money(l.price)}</span></div></div>
              <input className="inp n" style={{ width: 110 }} inputMode="decimal" placeholder="الكمية المرتجعة" disabled={can <= 0} value={ret.qtys[i]}
                onChange={e => setRet(r => ({ ...r, qtys: r.qtys.map((q, k) => k === i ? e.target.value.replace(/[^\d.]/g, '') : q) }))} />
            </div>); })}
          {(() => { const net = ret.po.lines.reduce((a, l, i) => a + Math.min(Number(ret.qtys[i]) || 0, Math.max(0, (Number(l.received) || 0) - (Number(l.returned) || 0))) * (Number(l.price) || 0), 0);
            const vat = (org.taxCfg || {}).enabled && ret.taxable !== false ? net * ((Number((org.taxCfg || {}).rate) || 15) / 100) : 0;
            return net > 0 ? <div className="mono-b" style={{ margin: '6px 0' }}><span style={{ fontSize: 12 }}>الإشعار الدائن</span><span className="num">{money(net)}{vat ? ' + ض ' + money(vat) + ' = ' + money(net + vat) : ''}</span></div> : null; })()}
          {expl({ ar: 'أثر المرتجع على القيود', en: 'Effect of the return on the entries' }, { ar: 'يُخرج الأصناف من المستودع بتكلفة شرائها، ويُخفّض ذمة المورد وضريبة المدخلات، ويُطبَّق على رصيد فاتورة الاستلام.', en: 'Removes the items from the warehouse at their purchase cost, reduces the supplier payable and input VAT, and is applied to the balance of the receipt bill.' })}
        </Modal>
      )}

      {cfgF && <PurchaseCfgEditor org={org} commitOrg={commitOrg} say={say} onClose={() => setCfgF(null)} />}

      {qc && (
        <Modal title={'فحص الاستلام — ' + qc.g.grn + ' · ' + qc.po.poNo} icon={ClipboardCheck} onClose={() => setQc(null)} wide
          foot={<><button className="btn gh" onClick={() => setQc(null)}>إلغاء</button><button className="btn pri" data-qcsave onClick={saveQc}><Check size={14} />اعتماد الفحص</button></>}>
          <div className="note" style={{ marginBottom: 8 }}>سجّل الاستلامَ <b>{qc.g.by}</b> بتاريخ <span className="num">{qc.g.date}</span>{qc.g.whId ? ' · ' + whName(org, qc.g.whId) : ''}. أدخل المقبول لكل بند؛ الباقي مرفوض ويبقى مطلوبًا من المورد، ولا يدخل المخزون ولا يُفوتر.</div>
          {qc.g.lines.map((l, k) => { const rj = Math.round((l.qty - Math.min(Math.max(Number(qc.acc[k]) || 0, 0), l.qty)) * 1000) / 1000; return (
            <div key={k} className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 2, minWidth: 150, fontSize: 12.5 }}>{l.desc}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>المستلم <span className="num">{l.qty}</span>{l.uomName ? ' ' + l.uomName : ''}{l.batch ? ' · دفعة ' + l.batch : ''}{l.expiry ? ' · ينتهي ' + l.expiry : ''}</div></div>
              <input className="inp n" style={{ width: 110 }} inputMode="decimal" aria-label={'المقبول ' + (k + 1)} value={qc.acc[k]} onChange={e => setQc(q => ({ ...q, acc: q.acc.map((v, i) => i === k ? e.target.value.replace(/[^\d.]/g, '') : v) }))} />
              <span className="badge b-dim">مرفوض <span className="num">{rj}</span></span>
              {rj > 0 && <input className="inp" style={{ flex: 2, minWidth: 160 }} placeholder="سبب الرفض (إلزامي)" value={qc.why[k]} onChange={e => setQc(q => ({ ...q, why: q.why.map((v, i) => i === k ? e.target.value : v) }))} />}
            </div>); })}
        </Modal>
      )}

      {cvModalEl}

      {xi && <ExpImport org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} onClose={() => setXi(false)} />}
      {svc && (() => { const k = svcCalc(svc); return (
        <Modal title="فاتورة خدمات ومصروفات" icon={FileText} onClose={() => setSvc(null)} wide
          foot={<><button className="btn gh" onClick={() => setSvc(null)}>إلغاء</button>{apDraftOn(org) && <button className="btn" data-sdsave onClick={() => saveSvc(true)}>حفظ مسودة</button>}<button className="btn pri" data-svcsave onClick={() => saveSvc(false)}><Check size={14} />{apDraftOn(org) ? 'حفظ وترحيل' : 'تسجيل الفاتورة'}</button></>}>
          <div className="grid g3">
            <Field label="المورد"><PartyPick org={org} parties={suppliers} getKey={sp => sp.id} value={svc.supplierId} onChange={_k => setSvcSupplier(_k)} ariaLabel="مورد فاتورة الخدمات" dataTag="svc"><select className="sel" value={svc.supplierId} onChange={e => setSvcSupplier(e.target.value)}>{suppliers.map(sp => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</select></PartyPick>{aiSug(svc, 'supplierId')}</Field>
            <Field label="رقم فاتورة المورد (اختياري — يُولَّد تلقائيًا)"><input className="inp" value={svc.invoiceNo} onChange={e => setSvc(f => ({ ...f, invoiceNo: e.target.value }))} />{aiSug(svc, 'invoiceNo')}
              <DupInvHint invoices={ops.invoices} supplierId={svc.supplierId} invoiceNo={svc.invoiceNo} /></Field>
            {deptOn(org) && <Field label="القسم (اختياري)"><select className="sel" aria-label="قسم فاتورة الخدمات" data-svc-dept value={svc.deptId || ''} onChange={e => setSvc(x => ({ ...x, deptId: e.target.value }))}><option value="">بلا قسم</option>{deptList(org, true).filter(d => d.active !== false || d.id === svc.deptId).map(d => <option key={d.id} value={d.id}>{d.name}{d.active === false ? ' (موقوف)' : ''}</option>)}<option value={DEPT_SHARED}>مشترك</option></select></Field>}
            {projList(org).length > 0 && <Field label="المشروع (اختياري)"><select className="sel" aria-label="مشروع فاتورة الخدمات" value={svc.projectId || ''} onChange={e => setSvc(x => ({ ...x, projectId: e.target.value }))}><option value="">—</option>{projList(org).map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></Field>}
            <Field label="الفرع / مركز التكلفة"><select className="sel" value={svc.branchId} onChange={e => setSvc(f => ({ ...f, branchId: e.target.value }))}><option value="">المركز الرئيسي</option>{myBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="تاريخ الفاتورة"><input type="date" className="inp" value={svc.date} onChange={e => setSvc(f => ({ ...f, date: e.target.value }))} />{aiSug(svc, 'date')}</Field>
            <Field label="تاريخ الاستحقاق"><input type="date" className="inp" value={svc.dueDate} onChange={e => setSvc(f => ({ ...f, dueDate: e.target.value }))} /></Field>
            {fxOn && <Field label="العملة"><select className="sel" aria-label="عملة الفاتورة" value={svc.cur || 'SAR'} onChange={e => { const c = e.target.value; setSvc(f => ({ ...f, cur: c, rate: isFx(c) ? (f.rate || lastRate(c)) : '' })); }}>{CURS.map(c => <option key={c} value={c}>{curOptLabel(c, curOn)}</option>)}</select></Field>}
            {fxOn && isFx(svc.cur) && <Field label={'سعر الصرف (ر.س لكل ' + svc.cur + ')'}><input className="inp n" inputMode="decimal" aria-label="سعر الصرف" value={svc.rate || ''} onChange={e => setSvc(f => ({ ...f, rate: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>}
          </div>
          {svc.lines.map((l, i) => (
            <div key={i} className="row" style={{ gap: 6, marginBottom: 6, alignItems: 'center', flexWrap: 'wrap' }} data-svcline data-rowgrp="svc" data-rowi={i}>
              <RowGrip grp="svc" i={i} n={svc.lines.length} onMove={(a, b) => setSvc(f => ({ ...f, lines: moveIdx(f.lines, a, b) }))} />
              <input className="inp" style={{ flex: 2, minWidth: 150 }} placeholder="وصف البند (صيانة مكيف، كهرباء نوفمبر…)" value={l.desc} onChange={e => setSvc(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, desc: e.target.value } : x) }))} />
              <AcctPick org={org} accounts={svcGroups.flatMap(([, g]) => g)} value={l.accCode} onChange={_acc => setSvc(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, accCode: _acc } : x) }))} ariaLabel={'حساب البند ' + (i + 1)} emptyLabel="— الحساب —"><select className="sel" style={{ flex: 2, minWidth: 170 }} aria-label={'حساب البند ' + (i + 1)} value={l.accCode} onChange={e => setSvc(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, accCode: e.target.value } : x) }))}>
                <option value="">— الحساب —</option>{svcGroups.map(([k, l]) => <optgroup key={k || 'x'} label={ACC_KIND_AR[k] || 'أخرى'}>{l.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</optgroup>)}</select></AcctPick>
              <input className="inp n" style={{ width: 110 }} inputMode="decimal" placeholder="قبل الضريبة" aria-label={'مبلغ البند ' + (i + 1)} value={l.net} onChange={e => setSvc(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, net: e.target.value.replace(/[^\d.]/g, '') } : x) }))} />
              {!!(org.taxCfg || {}).enabled && <label className="row" style={{ gap: 4, fontSize: 11.5 }}><input type="checkbox" checked={!!l.taxable} onChange={e => setSvc(f => ({ ...f, lines: f.lines.map((x, j) => j === i ? { ...x, taxable: e.target.checked } : x) }))} />خاضع</label>}
              {svc.lines.length > 1 && <button className="btn sm gh" title="حذف البند" onClick={() => setSvc(f => ({ ...f, lines: f.lines.filter((_, j) => j !== i) }))}><X size={13} /></button>}
              {aiLineSug(l) && <span className="badge b-amber" data-aisugline={i}>مقترح{l.ai.from === 'last' && l.accCode ? ' · الحساب من آخر استخدام' : ''}</span>}
            </div>))}
          <button className="btn sm gh" onClick={() => setSvc(f => ({ ...f, lines: [...f.lines, svcLine()] }))}><Plus size={13} />بند آخر</button>
          <div className="mono-b" style={{ margin: '8px 0' }}><span style={{ fontSize: 12 }}>الصافي <span className="num">{money(k.net)}</span>{k.vat ? <> + ض <span className="num">{money(k.vat)}</span></> : null}</span><span className="num" style={{ fontWeight: 700 }}>{money(k.gross)}{isFx(svc.cur) ? ' ' + svc.cur : ''}</span></div>
          {isFx(svc.cur) && Number(svc.rate) > 0 && <div className="note" data-fxsar>بالريال: <b className="num">{money(k.gross * Number(svc.rate))}</b> ر.س بسعر {svc.rate}</div>}
          {VatNoField({ supplierId: svc.supplierId, vat: k.vat, value: svc.vatNo, onChange: v => setSvc(f => ({ ...f, vatNo: v })) })}
          {needVat(svc.supplierId, k.vat) && aiSug(svc, 'vatNo')}
          {needVat(svc.supplierId, k.vat) && aiVatPending(svc) && <label className="row" style={{ gap: 6, fontSize: 12.5, margin: '4px 0' }} data-aivatok>
            <input type="checkbox" aria-label="تأكيد الرقم الضريبي المقروء" checked={!!svc.vatOk} onChange={e => setSvc(f => ({ ...f, vatOk: e.target.checked }))} />أؤكد أن هذا الرقم الضريبي يخص هذا المورد</label>}
          {svc.ai && svc.ai.total != null && !isFx(svc.cur) && Math.abs(k.gross - svc.ai.total) > 0.05 && <div className="hint" style={{ color: 'var(--amber)' }} data-aitotal>إجمالي الفاتورة المقروء <span className="num">{money(svc.ai.total)}</span> لا يساوي إجمالي البنود المدخلة <span className="num">{money(k.gross)}</span> — راجع البنود</div>}
          {svc.ai && (svc.ai.neg || []).length > 0 && <div className="hint" style={{ color: 'var(--amber)' }} data-aineghint>{svc.ai.neg.map(a => 'بند خصم مقروء (−' + money(Math.abs(a)) + ') لم يُطبَّق — أدخله يدويًا إن لزم').join(' · ')}</div>}
          {svc.ai && nonRes(svc.supplierId) && <div className="hint" data-ainonres style={{ color: 'var(--amber)' }}>المورد مصنّف غير مقيم — الاحتساب العكسي والاستقطاع لا يُملآن من القراءة: راجعهما كالمعتاد</div>}
          {ImgField({ img: svc.img, qr: true, onImg: (img) => setSvc(f => f && ({ ...f, img, aiP: null, qrMiss: '', ...(qrProp(img, (R) => aiSvcCheck(R, aiSvcCtx())) || {}) })) })}
          {QrMiss(svc)}
          {aiInvShow(svc) && <div className="row" style={{ gap: 6, margin: '4px 0' }}><button type="button" className="btn sm" data-airead disabled={!!svc.aiBusy} onClick={aiSvcRead}><Sparkles size={13} />{svc.aiBusy ? 'جارٍ قراءة الفاتورة…' : 'قراءة الفاتورة بالذكاء الاصطناعي'}</button><span className="hint">مقترح فقط — لا يُحفظ شيء تلقائيًا</span></div>}
          {svc.aiP && AiSvcPanel(svc)}
          {rcmSupOf(org, svc.supplierId) && (() => { const use = svc.rcmOn !== false; const g = isFx(svc.cur) ? Math.round(k.gross * (Number(svc.rate) || 0) * 100) / 100 : k.gross; return (<div className="note" style={{ margin: '6px 0' }} data-svc-rcm>
            <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label="خدمة خاضعة للاحتساب العكسي" checked={use} onChange={e => setSvc(f => ({ ...f, rcmOn: e.target.checked }))} />المورد غير مقيم — خدمة خاضعة للاحتساب العكسي (ألغِ الاختيار إن أُدّيت خارج المملكة)</label>
            {use && <label className="row" style={{ gap: 6, fontSize: 12.5, marginTop: 4 }}><input type="checkbox" aria-label="ضريبة غير قابلة للاسترداد" checked={!!svc.rcmNr} onChange={e => setSvc(f => ({ ...f, rcmNr: e.target.checked }))} />غير قابلة للاسترداد (مدين حساب البند {rcmInvAcc({ expLines: svc.lines.map(l => ({ accCode: l.accCode, net: Number(l.net) || 0 })) })} بدل 1501)</label>}
            {use && <div className="hint" data-svc-rcmcalc>{money(g)} × {rcmRate(org)}% = <b className="num">{money(Math.round(g * rcmRate(org)) / 100)}</b> — مدين {svc.rcmNr ? 'المصروف' : '1501'} / دائن 2301 بتاريخ الفاتورة وبلا أثر نقدي</div>}
          </div>); })()}
          {(() => { const fx = isFx(svc.cur) ? Number(svc.rate) || 0 : 1; const xl = k.ls.filter(l => l.accCode && l.n).map(l => ({ accCode: l.accCode, net: Math.round(l.n * fx * 100) / 100, vat: 0 }));
            return <BudAlertBox org={org} ops={ops} me={me} rec={{ id: '_bud', date: svc.date || today(), branchId: svc.branchId || '', amount: Math.round(xl.reduce((t, l) => t + l.net, 0) * 100) / 100, vatAmt: 0, expLines: xl }} />; })()}
          {PayBox(svc, setSvc, k.gross, svc.cur)}
          {expl({ ar: 'كيف تُقيَّد الفاتورة', en: 'How the bill is posted' }, { ar: 'كل بند يُقيَّد على حسابه المختار، وضريبة المدخلات للبنود الخاضعة، والإجمالي إلى ح/ المورد (آجل) ويظهر في كشفه وأعمار ديونه ويُسدَّد من «سداد».', en: 'Each line is posted to its chosen account, input VAT for taxable lines, and the total to the supplier account (on credit); it appears on the supplier statement and aging and is paid from «Pay».' })}
        </Modal>); })()}

      {recv && (
        <Modal title={'تسجيل استلام — ' + recv.po.poNo} icon={Truck} onClose={() => setRecv(null)}
          foot={<><button className="btn gh" onClick={() => setRecv(null)}>إلغاء</button>
            <button className="btn pri" onClick={saveRecv}><Check size={14} />تأكيد الاستلام</button></>}>
          <div className="grid g2">
            {whOn(org) && <Field label="المستودع المستلِم (مستودع الأمر — لا يُغيَّر)">
              <input className="inp" aria-label="المستودع المستلِم" value={whName(org, poWhOf(org, recv.po))} readOnly disabled />
            </Field>}
            <Field label="تاريخ الاستلام"><input type="date" className="inp" value={recv.date || today()} onChange={e => setRecv(r => ({ ...r, date: e.target.value }))} /></Field>
            {<><Field label="رقم فاتورة المورد (من ورقة المورد — تُنشأ الفاتورة تلقائيًا عند المطابقة)"><input className="inp" aria-label="رقم فاتورة المورد" value={recv.supInvNo || ''} placeholder="فارغ = يبقى بلا فاتورة حتى يحوّله المحاسب" onChange={e => setRecv(r => ({ ...r, supInvNo: e.target.value }))} />
              <DupInvHint invoices={ops.invoices} supplierId={recv.po && recv.po.supplierId} invoiceNo={recv.supInvNo} /></Field>
            <Field label="مبلغ فاتورة المورد (شامل الضريبة)"><input className="inp n" inputMode="decimal" aria-label="مبلغ فاتورة المورد" value={recv.supInvAmt || ''} onChange={e => setRecv(r => ({ ...r, supInvAmt: e.target.value.replace(/[^\d.]/g, '') }))} />
              {(() => { const ex = rcvExpected(recv.po, (i) => Math.min(Math.max(Number(recv.qtys[i]) || 0, 0), remOfLine(recv.po.lines[i])), recv.taxable !== false); const a = Number(recv.supInvAmt) || 0;
                return <div className="hint" data-amtmatch={a > 0 && Math.abs(a - ex.gross) <= 0.01 ? 'yes' : 'no'} style={{ color: a > 0 && Math.abs(a - ex.gross) <= 0.01 ? 'var(--mint)' : 'var(--faint)' }}>بسعر الأمر: <span className="num">{money(ex.gross)}</span>{a > 0 ? (Math.abs(a - ex.gross) <= 0.01 ? ' — مطابق ✓' : ' — غير مطابق: يذهب للمحاسب') : ''}</div>; })()}</Field>
            {!!(org.taxCfg || {}).enabled && <label className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', paddingTop: 14 }}>
              <input type="checkbox" checked={recv.taxable !== false} onChange={e => setRecv(r => ({ ...r, taxable: e.target.checked }))} />الفاتورة خاضعة لضريبة القيمة المضافة
            </label>}</>}
          </div>
          {ImgField({ img: recv.img, onImg: (img) => setRecv(r => r && ({ ...r, img })) })}
          {recv.po.lines.map((l, i) => {
            const rem = remOfLine(l);
            return (
              <div key={i} className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: 2, minWidth: 150, fontSize: 12.5 }}>{l.desc}{l.note ? <div style={{ fontSize: 10.5, color: 'var(--dim)' }}>📝 {l.note}</div> : null}
                  <div style={{ fontSize: 9.5, color: 'var(--faint)' }}>المطلوب <span className="num">{l.qty}</span> · المستلم سابقاً <span className="num">{l.received || 0}</span> · المتبقي <span className="num">{rem}</span>{l.itemId ? ' · مربوط بالمخزون' : ''}</div>
                </div>
                <input className="inp n" style={{ width: 110 }} inputMode="decimal" placeholder="المستلم الآن" value={recv.qtys[i]}
                  disabled={rem <= 0}
                  onChange={e => setRecv(r => ({ ...r, qtys: r.qtys.map((q, k) => k === i ? e.target.value.replace(/[^\d.]/g, '') : q) }))} />
                {rem > 0 && l.itemId && (() => { const it = items.find(x => x.id === l.itemId); return !it || isStocked(it); })() && <>
                  <input className="inp" style={{ width: 100 }} placeholder="رقم الدفعة" value={(recv.batch || [])[i] || ''} onChange={e => setRecv(r => ({ ...r, batch: (r.batch || []).map((q, k) => k === i ? e.target.value : q) }))} />
                  <input type="date" className="inp" style={{ width: 140 }} title="تاريخ الانتهاء" value={(recv.expiry || [])[i] || ''} onChange={e => setRecv(r => ({ ...r, expiry: (r.expiry || []).map((q, k) => k === i ? e.target.value : q) }))} />
                </>}
              </div>
            );
          })}
          {(() => { const net = recv.po.lines.reduce((s2, l, i) => s2 + (Number(recv.qtys[i]) || 0) * (Number(l.price) || 0), 0); const vat = (org.taxCfg || {}).enabled && recv.taxable !== false ? net * ((Number((org.taxCfg || {}).rate) || 15) / 100) : 0;
            return net > 0 && !inspectOn ? <div className="mono-b" style={{ margin: '6px 0' }}><span style={{ fontSize: 12 }}>فاتورة المورد التي ستُنشأ تلقائيًا</span><span className="num">{money(net)}{vat ? ' + ض ' + money(vat) + ' = ' + money(net + vat) : ''}</span></div> : null; })()}
          {inspectOn ? <div className="note" data-grnnote>مسار الفحص مفعّل: يُسجَّل الاستلام بانتظار الفحص — لا يدخل المخزون ولا تُنشأ فاتورة حتى يفحصه شخص غير المستلم، ثم تُحوَّل الكميات المقبولة إلى فاتورة برقم فاتورة المورد.</div> :
          expl({ ar: 'أثر الاستلام على المخزون والقيود', en: 'Effect of the receipt on stock and entries' }, { ar: <>الأصناف المخزنية تدخل المستودع المختار بدفعتها وتاريخ انتهائها، وتُحدَّث تكلفتها بالمتوسط المرجّح، وتُنشأ فاتورة المورد بأسعار أمر الشراء مع استحقاق حسب شروط المورد.{pcfg.perpetualFrom ? ' القيد: من ح/ المخزون إلى ح/ المورد (جرد مستمر).' : ''}</>, en: <>Stocked items enter the chosen warehouse with their batch and expiry date, their cost is updated by weighted average, and the supplier bill is created at the purchase-order prices, due per the supplier terms.{pcfg.perpetualFrom ? ' Entry: Dr inventory / Cr supplier (perpetual inventory).' : ''}</> })}
        </Modal>
      )}

      {lnd && <LandedModal org={org} ops={ops} me={me} inv={lnd} commit={commit} say={say} onClose={() => setLnd(null)} />}
      {pdn && (() => { const f = pdn, inv = f.inv, net = Number(f.net) || 0, vat = f.taxable ? Math.round(net * vRate() / 100 * 100) / 100 : 0; const R = [['فرق سعر', 'red'], ['خصم مكتسب', 'red'], ['نقص أو تلف مطالَب به', 'red'], ['رسوم غير مستحقة', 'red']]; return (
        <Modal title={'إشعار مدين — فاتورة ' + inv.invoiceNo} icon={FileText} onClose={() => setPdn(null)}
          foot={<><button className="btn pri" data-pdn-save onClick={savePdn}><Check size={14} />{f.dir === 'inc' ? 'تسجيل إشعار المورد' : 'إصدار وطباعة'}</button><button className="btn gh" onClick={() => setPdn(null)}>إلغاء</button></>}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <button className={'btn sm' + (f.dir === 'red' ? ' pri' : ' gh')} data-pdndir="red" onClick={() => setPdn(x => ({ ...x, dir: 'red', acc: inv.accCode || '5198' }))}>نُصدره للمورد (تخفيض)</button>
            <button className={'btn sm' + (f.dir === 'inc' ? ' pri' : ' gh')} data-pdndir="inc" onClick={() => setPdn(x => ({ ...x, dir: 'inc', acc: inv.accCode || '5198' }))}>استلمناه من المورد (زيادة)</button>
          </div>
          <div className="mono-b" style={{ marginBottom: 8 }}><span style={{ fontSize: 12 }}>{inv.supplierName} · {(inv.date || '').slice(0, 10)}</span><span className="num">{money(inv.amount)}{cnOf(inv) > 0 ? ' · سبق تخفيض ' + money(cnOf(inv)) : ''}</span></div>
          {f.dir === 'red' && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{R.map(([t]) => <button key={t} className={'btn sm' + (f.reason === t ? ' pri' : ' gh')} onClick={() => setPdn(x => ({ ...x, reason: t, acc: t === 'خصم مكتسب' ? '4202' : (x.acc === '4202' ? (inv.accCode || '5198') : x.acc) }))}>{t}</button>)}</div>}
          <div className="grid g2">
            <Field label="السبب"><input className="inp" aria-label="سبب إشعار المورد" value={f.reason} onChange={e => setPdn(x => ({ ...x, reason: e.target.value }))} placeholder={f.dir === 'inc' ? 'فرق سعر، رسوم نقل…' : ''} /></Field>
            <Field label={f.dir === 'inc' ? 'رقم إشعار المورد' : 'رقم الإشعار (اختياري)'}><input className="inp" value={f.no} onChange={e => setPdn(x => ({ ...x, no: e.target.value }))} /></Field>
            <Field label="التاريخ"><input type="date" className="inp" value={f.date} onChange={e => setPdn(x => ({ ...x, date: e.target.value }))} /></Field>
            <Field label="المبلغ قبل الضريبة"><input className="inp n" inputMode="decimal" aria-label="مبلغ إشعار المورد" value={f.net} onChange={e => setPdn(x => ({ ...x, net: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="الحساب المقابل"><select className="sel" aria-label="حساب إشعار المورد" value={f.acc} onChange={e => setPdn(x => ({ ...x, acc: e.target.value }))}>{accOpts(inv).filter(o => f.dir === 'red' || o.code !== '4202').map(o => <option key={o.code} value={o.code}>{o.ar}</option>)}</select></Field>
            <Field label="الضريبة"><label className="row" style={{ gap: 6, alignItems: 'center', fontSize: 12.5 }}><input type="checkbox" checked={!!f.taxable} onChange={e => setPdn(x => ({ ...x, taxable: e.target.checked }))} />خاضع بنسبة {vRate()}%</label></Field>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 6 }}><span className="badge b-dim">الضريبة {money(vat)}</span><span className="badge b-sky" data-pdn-total>الإجمالي {money(net + vat)}</span></div>
          <div className="note" style={{ marginTop: 8 }}>{f.dir === 'inc'
            ? 'إشعار المورد المدين يزيد التكلفة وضريبة المدخلات وذمة المورد، ويُسدَّد كفاتورة مستقلة مرتبطة بالأصلية.'
            : 'يخفض ذمة المورد والتكلفة (أو يُثبت خصمًا مكتسبًا) ويعكس ضريبة المدخلات المقابلة. نظاميًا يُصدر المورد إشعارًا دائنًا ضريبيًا مقابله — يُطبع الإشعار لإرساله له.'}</div>
        </Modal>); })()}

      {sbPvKey && <React.Suspense fallback={null}><CashVouchersLazy org={org} ops={ops} me={me} commit={commit} say={say} preset={{ kind: 'pv', pt: 'sup', key: sbPvKey }} onDone={() => setSbPvKey(null)} /></React.Suspense>}
      {pay && (
        <Modal title={`سداد فاتورة ${pay.invoiceNo}`} icon={Banknote} onClose={() => setPay(null)}
          foot={<><button className="btn pri" onClick={settle}><Check size={14} />تسجيل السداد</button>
            <button className="btn gh" onClick={() => setPay(null)}>إلغاء</button></>}>
          <div className="mono-b" style={{ marginBottom: 12 }}>
            <span style={{ fontSize: 12 }}>{pay.supplierName} — {pay.branchName}</span>
            <span className="num" style={{ color: 'var(--amber)' }}>المتبقي {money(invRem(pay))}</span>
          </div>
          {pay.cur ? (() => { const fc = Math.min(Number(fxPay.fc) || 0, fxRemFc(pay)), rate = Number(fxPay.rate) || 0, ap = fc >= fxRemFc(pay) - 0.005 ? invRem(pay) : fc * (Number(pay.fxRate) || 0), paid = fc * rate, d = Math.round((paid - ap) * 100) / 100; return (<>
            <div className="mono-b" style={{ marginBottom: 8 }}><span style={{ fontSize: 12 }}>المتبقي بعملة الفاتورة</span><span><span className="num">{money(fxRemFc(pay))} {pay.cur}</span> · سعر الفاتورة <span className="num">{pay.fxRate}</span></span></div>
            <div className="grid g2">
              <Field label={'مبلغ السداد (' + pay.cur + ')'}><input className="inp n" inputMode="decimal" aria-label="مبلغ السداد بالعملة" value={fxPay.fc} onChange={e => setFxPay(x => ({ ...x, fc: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
              <Field label={'سعر صرف يوم السداد (ر.س لكل ' + pay.cur + ')'}><input className="inp n" inputMode="decimal" aria-label="سعر صرف السداد" value={fxPay.rate} onChange={e => setFxPay(x => ({ ...x, rate: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            </div>
            {fc > 0 && rate > 0 && <div className="note" data-fxdiff={d}>يخرج من المصدر <b className="num">{money(paid)}</b> ر.س، وتُخفَّض ذمة المورد <b className="num">{money(ap)}</b> ر.س (بسعر الفاتورة){Math.abs(d) > 0.004 ? <> — فرق صرف <b>{d > 0 ? 'خسارة' : 'ربح'} <span className="num">{money(Math.abs(d))}</span></b> ر.س يُقيَّد في «أرباح/خسائر فروق العملة»</> : null}.</div>}
          </>); })() :
          <><Num label="مبلغ السداد" value={amt} onChange={setAmt} hint="يمكن السداد جزئياً على دفعات" />
            {pay.source === 'stored' && <Field label="خصم تعجيل سداد مكتسب (اختياري، شامل الضريبة)"><input className="inp n" inputMode="decimal" aria-label="خصم مكتسب" value={disc} onChange={e => { const x = e.target.value.replace(/[^\d.]/g, ''); setDisc(x); setAmt(Math.max(0, Math.round((invRem(pay) - (Number(x) || 0)) * 100) / 100)); }} />
              {Number(disc) > 0 && <div className="hint" data-discnote>يُسجَّل إشعار مدين للمورد بالخصم{taxOf(pay) ? ' ويُخفَّض من ضريبة المدخلات ' + money(Number(disc) - Number(disc) / (1 + vRate() / 100)) : ''} — اطلب من المورد إشعارًا دائنًا ضريبيًا مقابله.</div>}</Field>}</>}
          {payVoidOn(org) && <Field label="تاريخ الدفعة"><input type="date" className="inp" aria-label="تاريخ الدفعة" data-paydate value={payDate || today()} onChange={e => setPayDate(e.target.value)} /></Field>}
          <Field label="مصدر السداد">
            <select className="sel" value={payFund} onChange={e => setPayFund(e.target.value)}>
              <option value="1201">من البنك التجميعي</option>
              {branchBanks(org).map(bb => <option key={bb.code} value={bb.code}>من {bb.name}</option>)}
              <option value="1101">نقداً من الخزينة الرئيسية</option>
            </select>
          </Field>
          <InfoNote t="أوامر الشراء" style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 4, lineHeight: 1.7 }}>
            يُقيَّد السداد على المصدر المختار في المحاسبة تلقائيًا. للفاتورة الواحدة المسدَّدة على دفعات، يُعتمد مصدر آخر دفعة لكامل سداداتها.
          </InfoNote>
        </Modal>
      )}
    </div>
  );
}
