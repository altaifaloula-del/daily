import { deferredJournalApprovalError } from './deferred-revenue-preview.mjs';
import { distributeJournal } from './period-distribution.mjs';
import { PeriodDistribution } from './PeriodDistribution.jsx';
import journalWorkspaceStyle from '../../brand/enterprise-journal.css?inline';
/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { isEn, TX } from '../../i18n';
import { EInvoiceOnboard } from './EInvoiceOnboard.jsx';
import { RotateCcw, Scale, FileBarChart, ChevronDown, Printer, Settings, Receipt, BarChart3, Lock, Landmark, FileText, TrendingUp, ArrowLeftRight, Store, Users, QrCode, Building2, Truck, ClipboardCheck, ShieldCheck, CalendarDays, Download, Upload, Plus, Grid3x3, Check, Trash2, RefreshCw, Wallet, TrendingDown, AlertTriangle, ChevronRight, ShieldAlert, Eye, ChevronLeft, CircleDollarSign, X } from 'lucide-react';
import { VatRegisters, SupplierPurchReport } from './TaxPurchReports.jsx';   // v39.1
import { Suppliers } from '../inv/Suppliers.jsx';   // v44.0 «مستلم لم يُفوتر»
import { DeptCard } from './DeptCard.jsx';   // v56.27 E4
import { EclCard } from './EclCard.jsx';   // v56.40 الدفعة 7 (E6)
import { BudgetV } from './BudgetV.jsx';
import { StmtRules } from './StmtRules.jsx';   // v56.108 ت6
import { Cheques } from './Cheques.jsx';   // v56.102   // v56.41 الدفعة 6 (E5)
import { VatRateField } from './VatRateField.jsx';   // v56.85
import { PrepaidCard } from './PrepaidCard.jsx';   // v56.41 الدفعة 6 (T4)
import { DeptShiftMap } from './DeptShiftMap.jsx';   // v56.42 الدفعة 8 (U3)
import { ImpairCard } from './ImpairCard.jsx';   // v56.43 الدفعة 10 (E8)
import { FaRevModal } from './FaRevModal.jsx';   // v56.162 (FA-01)
import { FaRoll } from './FaRoll.jsx';   // v56.164 (FA-02/FA-03)
import { CwipCard } from './CwipCard.jsx';   // v56.198 (FA-06)
import { ZakatJeCard } from './ZakatJeCard.jsx';   // v56.166 (CL-01)
import { PriorFixCard } from './PriorFixCard.jsx';   // v56.168 (CL-03)
import { ReserveCard } from './ReserveCard.jsx';   // v56.169 (CL-04)
import { NotesPack } from './NotesPack.jsx';   // v56.171 (CL-02)
import { WhtCard, whtCanEdit } from './WhtCard.jsx';
import { sdMonthBlock, SD_LOCK_MSG } from '../../App.jsx';   // v56.232 مسودات فواتير الموردين تمنع القفل
import { whtOn } from '../../App.jsx';   // v56.47 (E7) ضريبة الاستقطاع
import { csvCell } from '../../App.jsx';
import { appCommVatOn, appVatRate, acvSuggest, acvCheck, acvDupInv, acvMonth } from '../../App.jsx';   // v56.222 RC-07 ضريبة مدخلات عمولة التطبيقات   // v56.94 (إصلاح أمني): خلية CSV موحّدة (تحييد الصيغ + اقتباس)
import { TaxAdjCard } from './TaxAdjCard.jsx';
import { rcmOn, siConvOn, bdvOn, whtSettleWarn } from '../../App.jsx';   // v56.51 المقترحات الضريبية الأربعة
import { impOn } from '../../App.jsx';
import { jeGridLines, jeRisk, JE_RISK, jeDraftKey } from '../../je-core.js';   // v56.145 دفعة الاستعمال
import { cloud as jeCloud, bfKey as jeBfKey } from '../../storage';
import { compressImage } from '../../App.jsx';
import { jeLinesErr, jeEditRace, jeCtlOn, jeStamp, docStamp, jeNoPer, docNoOn, docNoPer, jePairIds, jeRevErr, jeNumOn, jeNumPer, jePre, jeAlias, docCodesOn } from '../../je-core.js';
import { coaV2On, cfParts, coaCtlCodes, finLiabRecon } from '../../App.jsx';
import { CoaReqs } from './CoaReqs.jsx';
import { TbPlus } from './TbPlus.jsx';   // v56.147 العرض الموسّع للميزان
import { brFingerprint, brOn, brLive, brContext, brMatch, brStale, brOpenGap, brSaveErr, brSame, brStatus, BR_ST, brMonth, brChqHint } from '../../bank-core.js';   // v56.149 التسوية البنكية المتقدمة
import { fiRecDate } from '../../App.jsx';
import { CHQ_ST } from '../../cheque-core.js';   // v56.150 (BK-08)
import { vatLockOn, vatReturn, VAT_CORR_LIMIT } from '../../vat-core.js';   // v56.151 (TX-01..03)
import { taxPlusOn, vatCatBoxes, vatImpBox } from '../../tax-plus.js';   // v56.152 (TX-04..07)
import { TaxPlus } from './TaxPlus.jsx';
import { vatRegister } from '../../App.jsx';
import { coaNewErr, coaReqState } from '../../coa-core.js';   // v56.139 (COA-08)
import { CfPolicy, cfCompare } from './CfPolicy.jsx';
import { cfPolicyOn, cfResolve, CF_STD, CF_CLS } from '../../cf-policy.js';   // v56.138 سياسة الفوائد المدفوعة (org.cfPolicy، معطّلة افتراضيًا)
import { Zakat1445, ZakatNotice } from './Zakat1445.jsx';   // v56.137 لائحة 1445هـ (org.zakatV2.on، معطّلة افتراضيًا)
import { CoaReview, CoaTree } from './CoaPlus.jsx';   // v56.136 الدليل المتقدم (org.coaV2.on، معطّل افتراضيًا)
import { braAssignedCodes, coaUpsert, acctRefs } from '../../App.jsx';   // v56.73 ربط حسابات الفروع
import { invRemCtx, invOpenRem } from '../../App.jsx';   // v56.67 (ج) المتبقي بعد الإشعارات الدائنة
import { stmtSuggest, stmtGroups, stmtLearn, stmtBatchCfg, stmtBatchPlan } from '../../App.jsx';   // v56.127
import { stmtRulesOn, stmtRuleMatch, autoRevOn, revSchedOk, revDueList, revApply, apDueOn, budVOn, ppOn, chqOn, stmtLinkOn, stmtKeys, stmtLinked } from '../../App.jsx';
import { eclOn } from '../../App.jsx';
import { deptOn, deptList, DEPT_SHARED } from '../../App.jsx';
import { OdooBar , ctlBarOn, SecPager, recurApply, canEditRec, dtLocal, yearEndNext, yearEndPending, yearEndDue, yeLockBlock } from '../../App.jsx';
import { tbCss, tenantBrand } from '../../App.jsx';   // v56.0 ألوان مستندات المنشأة   // v41.0
import { GeneralLedger } from './GeneralLedger.jsx';   // v49.4 المرحلة 03
import { makeRptXlsx } from '../../App.jsx';   // v50.0 منظومة التقارير
import { FL_START, FL_GROUPS, flReadOn, flLoad, flEntriesOf, flBalDiff, flScope } from '../../App.jsx';   // v56.14 D4 الميزان والقوائم من الدفتر المخزّن
import { DEP_METHODS, depMethod, deprSchedule, assetDispBook, zkJeOn, ppfOn, rsvSwOn, fsNotesOn, apAdvOn, apAdvAt, arAdvOn, arAdvAt, faTradeOn, faInvChoices, faInvErr, FA_SALE_TAX, FA_NOPAY, faSaleVat, faCatOn, faCwipOn, faCats, faCatOf, faLeaseWarn, faRevOn, faStateAt, faRevCheck, faEditErr, assetDepStart, wfOn, wfRequired, wfState, wfCanAct, wfApprove } from '../../App.jsx';   // v49.4 طرق الإهلاك
import { assetBrSave } from '../../App.jsx';   // v56.48 سجل مركز تكلفة الأصل (قرار المالك)
import { pcrLoad, pcfLoad } from '../../App.jsx';   // v56.56 (F/m1)
import { opsrCloseWarn, opsrViewStats, logAudit, OPSR_STALE_MSG } from '../../App.jsx';   // v56.77 (D3 قرار المالك): تنبيه الإقفال لفروق مقابلة سجلات المخزون
import { equityStatement, EQS_ROWS, closeListOn, closeAutoChecks, closeManualState, closeLockBlock, closeHardBlock, fxRevalOn, fxRevalRows } from '../../App.jsx';
import { fiPayVoidBlock, fiRaw } from '../../App.jsx';   // v56.79 (مجلس): رواتب شهر ملغاة لم يُعَد ترحيلها تمنع القفل
import { trCloseBlock } from '../../App.jsx';
import { cogsUnconfirmed } from '../../App.jsx';   // v56.249 (AC-1): وسم «تقدير» على القوائم وتكلفة الطعام   // v56.78 (قرارا المالك): التوريد المستلم لإغلاق مرفوض وفرق بانتظار استرداد يمنعان القفل دائمًا   // v56.20 (E2) + v56.21 (E3)   // v56.19 (FINANCE E1)
import { fyStartOfOrg, ACCT_GROUPS, DocLink, RowGrip, moveIdx, RECUR_AR, recurNext, recurDue, jeOwner, jePoster, canApproveJe, jeAutoSt, vatCloseLive, projList, projectPL, projNextCode, ACCT_SECTIONS, ACC_KIND, Field, Kpi, LOCK_MSG, MizanMerge, Modal, NUM_FACE, Num, ROLES, _xe, acctSecKey, arDate, bankOfBranch, branchBanks, bsLayout, bsRowsOf, buildAccounting, buildPartners, capOK, countedClosing, customerAging, detectStmtMap, entityById, entityList, gosiRatesFor, isLayout, isRowsOf, isoD, lockedThru, makeXlsx, money, monthEnd, monthLedger, multiEntityOn, naMissing, nowISO, openDocWin, parseCsvGrid, parseMt940, parseXlsxGrid, payTotal, periodLocked, posClrOf, printA4, qrSvg, roleEdit, rolePost, snapMonths, stAddDays, stDate, stNum, sum, supplierAging, today, uid, useSecNav, zatcaTLV } from '../../App.jsx';
import { dpOn, jvHtml } from '../../App.jsx';   // v56.205 سند القيد
import { stMonthOk, stRange, stSuggestMonth, stFileKind, stBinaryText } from '../../App.jsx';   // v56.126
import { stDateScan, stDateNotes, stNetMatch, stLinesOf, stBookAt, stFullMatch, stRecMemo } from '../../App.jsx';   // v56.61 (BANK-H-04/07) المطابقة البنكية في المحرك
import { InfoNote } from '../ui/InfoTip.jsx';
import { shellApp } from '../../ui-shell.js';   // v56.92 «واجهة العمل v2» الدفعة 2 — المفتاح نفسه org.uiShell.v2 (معطّل افتراضيًا)
import { AcctTopMenu } from '../shell/ShellHub.jsx';
import { JeApp } from '../shell/JeApp.jsx';
import { hrpCalc, hrpTot, hrpTotAge } from '../../hr-pii.js';   // v56.241 (H2b)
import { roleHasTab } from '../../App.jsx';
import { motionOn } from '../../ui-motion.js';   // v56.132 حركات الواجهة (معطّل افتراضيًا)
import { AcctSkel } from '../ui/AcctSkel.jsx';   // v56.132 هيكل التحميل
import { lnCcPL, ccAggOf, jeEffLines, jeRevLines } from '../../App.jsx';   // v56.98 مركز التكلفة لكل سطر (المرحلة 1)
import { jePartnerIndex, JE_LINE_PARTNER, jeLinePartnerOk } from '../../App.jsx';   // v56.215 عمود «الشريك» بعد اسم الحساب (يتبع org.jeMemo.on)
import { jeMemoOf, jeDesc, lnCc, memoFix, memoClean, piiMask, ccShiftOf, CC_HQ } from '../../App.jsx';   // v56.98 واجهة المرحلة 1 (org.jeMemo، معطّل افتراضيًا)   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)
import { sodOn } from '../admin/SodCtlCard.jsx';
import { DocNoCard } from '../admin/DocNoCard.jsx';   // v56.344   // v56.130 ضابط تاريخ القيد
import { AcctPick } from '../ui/AcctPick.jsx';
import { PartyPick } from '../ui/PartyPick.jsx';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)
import { acctPickOn, acctMatch } from '../../acct-pick.js';   // v56.223 بحث دليل الحسابات   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)

export function Accounting({ org, ops, me, commit, commitOrg, say, setTab, acctIntent, pulse, shellNav }) {
  // v56.92: مع org.uiShell.v2 === true وحده ⇒ شريط القوائم العلوي + «القيود اليدوية» بالواجهة الجديدة (قسم jm)؛ وإلا كما كان حرفيًا
  const shell = shellApp(org, 'acct');
  // v56.56 (قرار المجلس F): حسم تعارضات نقطة البيع من السجل المحمي لبند مهام الإقفال (يُحمَّل فقط إن وُجدت تعارضات)
  const [pcrL, setPcrL] = useState(null); const [pcfL, setPcfL] = useState(undefined); const hasPConf = !!((org.posCfg || {}).offline) || (ops.posTabs || []).some(t => (t.conflicts || []).length);   // v56.58: السجلات المحمية تُحمَّل دائمًا لبند «تعارضات نقطة البيع» في مهام الإقفال
  useEffect(() => { let on = true; pcrLoad(null, true).then(L => { if (on) setPcrL(L); }); pcfLoad(null, true).then(L => { if (on) setPcfL(L); }); return () => { on = false; }; }, [hasPConf]);
  const [view, setView] = useState('jr'); const [prjF, setPrjF] = useState({ name: '', branchId: '', budget: '' }); const [prjOpen, setPrjOpen] = useState(null);   // v47.4           // jr قيود · coa دليل · tb ميزان · fs قوائم
  const [vatTab, setVatTab] = useState('form');      // v35.8: أقسام تفاصيل الإقرار
  const [vpay, setVpay] = useState(null);            // v36.1: نموذج سداد الضريبة
  const [vatQ, setVatQ] = useState('');
  const [repOpen, setRepOpen] = useState(false);    // v9.4 قائمة التقارير
  const [stgOpen, setStgOpen] = useState(false);    // v9.4 قائمة الإعدادات
  const [acctNavOpen, setAcctNavOpen] = useState(null); // v28.8 القائمة المنسدلة المفتوحة لأقسام المحاسبة
  // v28.9: طريقة عرض أقسام المحاسبة — 'dd' قوائم منسدلة (الافتراضي) أو 'grid' شبكة بطاقات؛ تُحفظ في متصفح المستخدم فقط
  const [secMode, setSecMode] = useSecNav();   // v31.7: المحاسبة تتبع اختيار عرض الأقسام الموحّد (شبكة / قائمة؛ التبويبات تُعرض قوائم مجمّعة لكثرة الأقسام)
  const acctNavMode = secMode === 'grid' ? 'grid' : 'dd';
  const [acctGridOpen, setAcctGridOpen] = useState(true);
  const switchAcctNav = (m) => { setSecMode(m); setAcctNavOpen(null); setAcctGridOpen(true); };
  const [obD, setObD] = useState(() => {            // v9.7 مسودة الأرصدة الافتتاحية
    const o = org.openingBalances || {};
    const map = {};
    (o.lines || []).forEach(l => { map[l.code] = String((l.debit || 0) || (l.credit || 0)); });
    return { asOf: o.asOf || today(), enabled: o.enabled !== false, map };
  });
  const [open, setOpen] = useState({});             // القيود المفتوحة التفاصيل
  const [stlF, setStlF] = useState(null);           // v9.9 نموذج تسوية كشف تطبيق
  const [yeD, setYeD] = useState(() => {            // v10.3 مسودة إقفال السنة المالية
    const y = org.yearEnd || {};
    return { enabled: !!y.enabled, auto: !!y.auto, closeDate: y.closeDate || (String(new Date().getFullYear() - 1) + '-12-31') };
  });
  const [budD, setBudD] = useState(() => {          // v10.5 مسودة الموازنة التقديرية (مبالغ شهرية لكل حساب)
    const bg = org.budget || {};
    const map = {};
    (bg.lines || []).forEach(l => { if (l.amount) map[l.code] = String(l.amount); });
    return { enabled: !!bg.enabled, map };
  });
  const [bMonth, setBMonth] = useState(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }); // شهر المقارنة
  const [apSel, setApSel] = useState(null);         // v10.7 المورد المختار لكشف الحساب
  const [arSel, setArSel] = useState(null);         // v12.2 العميل المختار لكشف الحساب
  const [arLimitF, setArLimitF] = useState(null);   // v12.2 نموذج تعديل حد ائتمان عميل
  const [fcD, setFcD] = useState(() => { const f = org.forecastCfg || {}; return { monthlySales: f.monthlySales != null ? String(f.monthlySales) : '', monthlyOpex: f.monthlyOpex != null ? String(f.monthlyOpex) : '', buffer: f.safetyBuffer != null ? String(f.safetyBuffer) : '', horizon: f.horizon || 6 }; }); // v11.4 توقّع نقدي
  const [mcMonth, setMcMonth] = useState(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }); // v11.5 شهر الإقفال
  const [audD, setAudD] = useState(() => { const a = org.auditCfg || {}; return { largeAmount: a.largeAmount != null ? String(a.largeAmount) : '5000' }; }); // v11.6 عتبة التدقيق
  const [einvF, setEinvF] = useState({ mode: 'gross', amount: '', buyer: '', buyerId: '', buyerVat: '', buyerAddress: '', type: 'simplified', invNo: '', date: today(), time: '', desc: 'مبيعات', closingId: '', entity: 'primary' }); // v11.8 الفوترة (زاتكا) · v12.1 المنشأة · v15.2 مبسّطة/ضريبية + بيانات العميل
  const [einvRaw, setEinvRaw] = useState(false); // إظهار سلسلة TLV الخام
  const [coaF, setCoaF] = useState(null); // v15.3 نموذج إضافة/تعديل حساب مخصّص في دليل الحسابات
  const [zkD, setZkD] = useState(() => { const z = org.zakatCfg || {}; return { rate: z.rate != null ? String(z.rate) : '2.5', provisions: z.provisions != null ? String(z.provisions) : '', ltLoans: z.ltLoans != null ? String(z.ltLoans) : '', ltInvest: z.ltInvest != null ? String(z.ltInvest) : '', ownerType: z.ownerType || 'saudi', saudiPct: z.saudiPct != null ? String(z.saudiPct) : '100', incomeTaxRate: z.incomeTaxRate != null ? String(z.incomeTaxRate) : '20' }; }); // v12.5 حاسبة الزكاة · v15.1 نوع الملكية + ضريبة الدخل
  const [q, setQ] = useState('');
  const [month, setMonth] = useState('');           // فلتر شهر للقيود
  const [from, setFrom] = useState('');             // فترة الميزان/القوائم
  const [to, setTo] = useState('');
  const [bf, setBf] = useState('');                 // فلتر الفرع: '' الكل · central مركزي · bId
  const [jm, setJm] = useState(null);               // نموذج القيد اليدوي
  const [astF, setAstF] = useState(null);           // نموذج أصل ثابت
  const [revA, setRevA] = useState(null);           // v56.162: مراجعة تقدير أصل (FA-01)
  const [dspF, setDspF] = useState(null);           // نموذج بيع/استبعاد أصل
  const [brF, setBrF] = useState({ date: today(), stmt: '', note: '' }); // نموذج تسوية بنكية
  const [brAcc, setBrAcc] = useState('1201');   // v15.20: البنك محل التسوية — التجميعي أو أي بنك فرع معرّف
  const [mPct, setMPct] = useState(null);           // مسودة النسب اليدوية لتوزيع المركز (v8.3)
  const [lockTo, setLockTo] = useState('');         // شهر القفل الجديد (v8.4)
  const [unReason, setUnReason] = useState('');     // سبب الفتح الاستثنائي
  const [unTo, setUnTo] = useState('');             // الحد الجديد بعد الفتح (فارغ = فتح الكل)
  const [glCode, setGlCode] = useState('');
  const [coaQ, setCoaQ] = useState('');   // v56.223 بحث دليل الحسابات (يظهر مع org.uiCfg.acctPick فقط)         // v49.4 دفتر الأستاذ: الحساب المعروض

  // فتح شاشة محددة قادمة من مركز التطبيقات (دليل/ميزان/قوائم…)
  useEffect(() => { if (acctIntent && acctIntent.v) setView(acctIntent.v); }, [acctIntent && acctIntent.ts]);
  // v11.5 — على شاشة حزمة الإقفال: اضبط فترة التقارير على شهر الإقفال المختار
  const mcLastDay = (m) => { const pr = m.split('-').map(Number); return m + '-' + String(new Date(pr[0], pr[1], 0).getDate()).padStart(2, '0'); };
  useEffect(() => { if (view === 'mclose') { setFrom(mcMonth + '-01'); setTo(mcLastDay(mcMonth)); } }, [view, mcMonth]);

  const A = useMemo(() => buildAccounting(org, ops), [org, ops]);
  // v56.98 (§11، §13): البيان ومركز التكلفة لكل سطر — المفتاح مطفأ ⇒ العرض والإدخال كما كانا حرفيًا
  const JM = jeMemoOf(org); const jpn = jePartnerIndex(ops, org);   // v56.215: الشريك بعد اسم الحساب (يُفهرس عند أول استعمال فقط)
  const dsc = (e) => (JM.on ? jeDesc(e) : (e && e.title) || '');   // «العنوان الأصلي — البيان» (العنوان لا يُستبدل أبدًا)
  const brNm = (id) => !id ? 'المركز الرئيسي' : (((org.branches || []).find(b => b.id === id) || {}).name || 'فرع غير معرّف');
  const lnMemoTxt = (e) => (e.lines || []).map(l => l.memo || '').filter(Boolean).join(' ');
  // v56.14 (D4 — قرار المالك): ميزان المراجعة والقوائم المالية من الدفتر المخزّن متى فُعّلت القراءة وكانت الفترة من بداية الدفتر فما بعد
  const flRead = flReadOn(org); const [flRecs, setFlRecs] = useState(null);
  const [flTry, setFlTry] = useState(0);   // v56.132: «أعد المحاولة» بعد فشل تحميل الدفتر (حركات الواجهة) — 0 = التحميل الأول كما كان
  useEffect(() => { if (!flRead) { setFlRecs(null); return; } let dead = false; if (flTry) setFlRecs(null); flLoad().then(r => { if (!dead) setFlRecs(r == null ? { err: 'خارج Firestore' } : r); }, e => { if (!dead && flTry) setFlRecs({ err: String((e && e.code) || 'تعذّر الاتصال') }); }); return () => { dead = true; }; }, [flRead, flTry]);
  const flEnts = useMemo(() => Array.isArray(flRecs) ? flEntriesOf(flRecs) : null, [flRecs]);
  const useFl = !!(flRead && flEnts && from && from >= FL_START);
  // v56.132 «حركات الواجهة»: الفترة ستُقرأ من الدفتر المخزّن وهو لم يُحمَّل بعد ⇒ هيكل بشكل الجدول بدل أرقام مؤقتة تتبدل (المفتاح مطفأ ⇒ كما كان)
  const mOn = motionOn(org);
  const flWait = !!(mOn && flRead && flRecs == null && from && from >= FL_START);
  const flFail = !!(mOn && flRead && flRecs && !Array.isArray(flRecs) && flRecs.err && from && from >= FL_START);
  const LE = useFl ? flEnts : A.entries;
  const flDiff = useMemo(() => useFl ? flBalDiff(flScope(ops, A, FL_GROUPS.length), flEnts, to) : [], [useFl, ops, A, flEnts, to]);
  const flSrcNote = !flRead ? null : useFl ? { ok: !flDiff.length && !yearEndPending(org, A).length, t: 'المصدر: الدفتر المخزّن (' + flEnts.length + ' قيدًا بأرقام ثابتة)' + (yearEndPending(org, A).length ? ' — ⚠ إقفال سنة مؤقت غير معتمد (' + yearEndPending(org, A).join('، ') + ') لا يظهر هنا حتى يُعتمد' : '') + (flDiff.length ? ' — ⚠ يختلف عن المحرك في ' + flDiff.length + ' حسابًا: ' + flDiff.slice(0, 3).map(d => d.code).join('، ') + ' — راجع «صيانة النظام ← مطابقة»' : ' — مطابق للمحرك ✓') }
    : { ok: false, t: flRecs == null ? 'جارٍ تحميل الدفتر المخزّن…' : (flRecs && flRecs.err) ? 'تعذّر تحميل الدفتر (' + flRecs.err + ') — الأرقام من المحرك' : 'الفترة تبدأ قبل ' + FL_START + ' أو بلا «من» — الأرقام من المحرك (الدفتر يبدأ من ' + FL_START + ')' };
  const canPost = rolePost(me?.role);            // إدخال/ترحيل (قيود، أرصدة افتتاحية، إضافة حساب/أصل…)
  const canEdit = roleEdit(me?.role);            // v15.9: تعديل/حذف موجود (يُمنع على «محاسب — إدخال بلا تعديل»)
  // v15.10: تخصيص أقسام المحاسبة لكل مستخدم — يُخفى القسم إن أُخفي من «الإعدادات ← ظهور التطبيقات للمستخدمين ← أقسام المحاسبة»
  const acctDeny = useMemo(() => { const d = new Set((me && me.appDeny) || []); if (!chqOn(org)) d.add(acctSecKey('chq')); return d; }, [me, org]);   // v56.102: «الشيكات» مخفية ما لم يُفعَّل المفتاح (صلاحيتها acctsec:chq كبقية الأقسام)
  // v56.92: «القيود اليدوية» (jm) قسم الواجهة الجديدة وحدها، بصلاحية «القيود اليومية» نفسها (لا صلاحية جديدة)
  const viewOK = (v) => (v === 'jm' ? shell && !acctDeny.has(acctSecKey('jr')) : !acctDeny.has(acctSecKey(v)));
  useEffect(() => { if (!viewOK(view)) setView(ACCT_SECTIONS.map(s => s.v).find(viewOK) || 'jr'); }, [view, acctDeny]);

  const entries = A.entries.filter(e =>
    (!month || (e.date || '').startsWith(month)) &&
    (!q.trim() || (e.title + ' ' + e.no + ' ' + (e.fix || '') + ' ' + (e.ref || '') + ' ' + (e.src || '') + (JM.on ? ' ' + (e.memo || '') + ' ' + lnMemoTxt(e) : '')).includes(q.trim()))
  );
  const kinds = ['asset', 'liab', 'equity', 'rev', 'exp'];
  const srcBadge = (s) => s === 'إغلاق وردية' ? 'b-mint'
    : s === 'كشف الرواتب' ? 'b-sky'
    : s === 'قيد يدوي' || s === 'قيد افتتاحي' ? 'b-violet'
    : s === 'إقفال سنوي' ? 'b-brass'
    : s === 'تحويل خزينة' || s === 'الخزينة الرئيسية' ? 'b-brass'
    : s === 'فاتورة مورد' || s === 'سداد مركزي' || s === 'سداد مورد بالوردية' ? 'b-amber'
    : 'b-dim';
  const fmtBal = (n) => n < 0 ? '(' + money(-n) + ')' : money(n);
  const codeChip = (c) => (
    <span className="num" style={{ fontSize: 10.5, color: 'var(--brass-t)', background: 'var(--acc-soft)', border: '1px solid var(--frame-o)', borderRadius: 6, padding: '0 7px' }}>{c}</span>
  );

  // ===== تجميع بفترة/فرع — كل قيد وحدة متوازنة، لذا أي تصفية كاملة القيود تبقى متوازنة =====
  const inPeriod = (e, f, t) => (!f || (e.date || '') >= f) && (!t || (e.date || '') <= t);
  const byBranch = (e) => !bf ? true : bf === 'central' ? !e.branchId : e.branchId === bf;
  const aggOf = (ents) => {
    const m = {};
    ents.forEach(e => e.lines.forEach(l => {
      const a = m[l.code] || (m[l.code] = { debit: 0, credit: 0 });
      a.debit += l.debit; a.credit += l.credit;
    }));
    return m;
  };
  // v56.146 (GL-01): فلتر الفرع على السطر كدفتر الأستاذ وقائمة الدخل؛ (GL-02) الإيراد والمصروف قبل أول السنة المالية لا يدخل أول المدة
  const tbKd = {}; A.accounts.forEach(a => { tbKd[a.code] = a.kind; });
  const tbLnOk = (e, l) => { if (!bf) return true; const c = lnCcPL(e, l, tbKd[l.code]); return bf === 'central' ? !c : c === bf; };
  const aggLn = (ents, skip) => { const m = {}; ents.forEach(e => e.lines.forEach(l => { if (!tbLnOk(e, l) || (skip && skip(e, l))) return; const a = m[l.code] || (m[l.code] = { debit: 0, credit: 0 }); a.debit += l.debit; a.credit += l.credit; })); return m; };
  const [tbPre, setTbPre] = useState(false);   // v56.183: ميزان قبل الإقفال — يستبعد قيد إقفال السنة داخل الفترة فقط (عرض لا يغيّر القيود)
  const tbPreOn = tbPre && view === 'tb';   // يسري على شاشة الميزان وطباعتها وتصديرها فقط، لا على اليومية ولا الأقسام الأخرى
  const jrEntries = LE.filter(e => inPeriod(e, from, to) && (!bf || e.lines.some(l => tbLnOk(e, l))));
  const tbEntries = tbPreOn ? jrEntries.filter(e => !e.closing) : jrEntries;
  const tbAgg = aggLn(tbEntries);
  const tbD = Math.round(sum(Object.values(tbAgg), x => x.debit) * 100) / 100, tbC = Math.round(sum(Object.values(tbAgg), x => x.credit) * 100) / 100;
  const tbPlFrom = from ? fyStartOfOrg(org, from) : '', tbPlOld = (e, l) => !!tbPlFrom && (e.date || '') < tbPlFrom && (tbKd[l.code] === 'rev' || tbKd[l.code] === 'exp');
  const tbUpl = from ? Math.round(sum(LE.filter(e => (e.date || '') < from), e => sum(e.lines.filter(l => tbLnOk(e, l) && tbPlOld(e, l)), l => l.credit - l.debit)) * 100) / 100 : 0;
  const tbGap = bf ? Math.round((tbD - tbC) * 100) / 100 : 0;
  const [tbWide, setTbWide] = useState(false);   // v56.147: عرض اختياري، والافتراضي كما كان
  const tbLnOk3 = useCallback((e, l) => tbLnOk(e, l), [bf, A]); const tbPlOf = useCallback((d) => fyStartOfOrg(org, d), [org]);
  const tbBalTxt = Math.abs(tbD - tbC) < 0.01 ? '— متوازن ✓' : tbGap ? '— فرق توزيع المراكز ' + fmtBal(tbGap) + ' (سطور إيراد أو مصروف لهذا الفرع في قيود مركزية أو العكس)' : '— غير متوازن!';
  // v36.3: رصيد أول المدة (ما قبل «من») وآخرها — بنفس تصفية الفرع
  const tbOpAgg = from ? aggLn(LE.filter(e => (e.date || '') < from), tbPlOld) : {};
  const TB_VAT = ['1501', '2301', '2302'];
  const tbShow = (a) => !!(tbAgg[a.code] || tbOpAgg[a.code] || ((org.taxCfg || {}).enabled && TB_VAT.includes(a.code)));
  const tbOpen = (a) => tbOpAgg[a.code] ? balOf(a, tbOpAgg) : 0;
  const tbMov = (a) => tbAgg[a.code] || { debit: 0, credit: 0 };
  const tbClose = (a) => { const m = tbMov(a); return Math.round((tbOpen(a) + ((a.kind === 'asset' || a.kind === 'exp') ? m.debit - m.credit : m.credit - m.debit)) * 100) / 100; };
  const fsEntries = LE.filter(e => inPeriod(e, from, to) && !e.closing);  // قائمة الدخل بالفترة (تستثني قيد الإقفال السنوي)
  const fsAgg = aggOf(fsEntries);
  const bsEntries = LE.filter(e => inPeriod(e, '', to));        // المركز المالي تراكمي حتى تاريخ
  const bsAgg = aggOf(bsEntries);
  const balOf = (a, m) => {
    const x = m[a.code] || { debit: 0, credit: 0 };
    return (a.kind === 'asset' || a.kind === 'exp') ? x.debit - x.credit : x.credit - x.debit;
  };
  // v8.2: قائمة الدخل تحترم فلتر الفرع (bf) — لعرض دخل كل فرع من الرئيسي
  // v56.98 (§6.2): قائمة الدخل بفلتر الفرع تجمع السطور — الإيراد والمصروف بفرع السطر (lnCc)، وغيرهما بفرع القيد. القديم = فلتر القيد حرفيًا
  const accKind = {}; A.accounts.forEach(a => { accKind[a.code] = a.kind; });
  const ccPL = (code) => accKind[code] === 'rev' || accKind[code] === 'exp';   // v56.98 (قرار المالك 2026-12-02): مركز السطر للإيراد والمصروف وحدهما
  const plLnOk = (e, l) => { const c = lnCcPL(e, l, accKind[l.code]); return bf === 'central' ? !c : c === bf; };
  const aggPL = (ents) => { const m = {}; ents.forEach(e => e.lines.forEach(l => { if (!plLnOk(e, l)) return; const a = m[l.code] || (m[l.code] = { debit: 0, credit: 0 }); a.debit += l.debit; a.credit += l.credit; })); return m; };
  const isAgg = bf ? aggPL(fsEntries) : aggOf(fsEntries);
  const bfLabel = !bf ? '' : bf === 'central' ? 'القيود المركزية' : (((org.branches || []).find(b => b.id === bf) || {}).name || '');
  const revP = sum(A.accounts.filter(a => a.kind === 'rev'), a => balOf(a, isAgg));
  const expP = sum(A.accounts.filter(a => a.kind === 'exp'), a => balOf(a, isAgg));
  const netP = Math.round((revP - expP) * 100) / 100;
  // v35.7 — الفترة السابقة بنفس الطول مباشرةً قبل الفترة المحددة (تُحسب فقط إذا حُدِّد «من»)
  const prevRange = (() => {
    if (!from) return null;
    const t = to || today(); const d0 = new Date(from + 'T00:00:00'), d1 = new Date(t + 'T00:00:00');
    const days = Math.round((d1 - d0) / 86400000) + 1; if (!(days > 0)) return null;
    const pt = new Date(d0); pt.setDate(pt.getDate() - 1); const pf = new Date(pt); pf.setDate(pf.getDate() - days + 1);
    // شهر كامل ← الشهر السابق كاملًا (لا 30 يومًا)
    const fullMonth = from.slice(8) === '01' && (() => { const e = new Date(d0.getFullYear(), d0.getMonth() + 1, 0); return isoD(e) === t; })();
    if (fullMonth) { const ps = new Date(d0.getFullYear(), d0.getMonth() - 1, 1), pe = new Date(d0.getFullYear(), d0.getMonth(), 0); return { f: isoD(ps), t: isoD(pe) }; }
    return { f: isoD(pf), t: isoD(pt) };
  })();
  const prevAgg = prevRange ? (bf ? aggPL : aggOf)(A.entries.filter(e => inPeriod(e, prevRange.f, prevRange.t) && !e.closing)) : null;
  const isKeep = (() => { if (!prevAgg) return null; const k = new Set(); A.accounts.filter(a => a.kind === 'rev' || a.kind === 'exp').forEach(a => { if (Math.abs(balOf(a, isAgg)) > 0.004 || Math.abs(balOf(a, prevAgg)) > 0.004) k.add(a.code); }); return k; })();
  const isY = isLayout(A.accounts, (a) => balOf(a, isAgg), isKeep);   // v35.4: نفس الأرقام بترتيب محاسبي (isY.net = netP)
  const isP = prevAgg ? isLayout(A.accounts, (a) => balOf(a, prevAgg), isKeep) : null;
  const isPmap = isP ? Object.fromEntries(isRowsOf(isP).filter(r => r.k).map(r => [r.k, r.amt])) : null;
  const bsAssets = sum(A.accounts.filter(a => a.kind === 'asset'), a => balOf(a, bsAgg));
  const bsLiab = sum(A.accounts.filter(a => a.kind === 'liab'), a => balOf(a, bsAgg));
  const bsEquity = sum(A.accounts.filter(a => a.kind === 'equity'), a => balOf(a, bsAgg));
  const bsProfit = Math.round((sum(A.accounts.filter(a => a.kind === 'rev'), a => balOf(a, bsAgg))
    - sum(A.accounts.filter(a => a.kind === 'exp'), a => balOf(a, bsAgg))) * 100) / 100;
  const bsOk = Math.abs(bsAssets - (bsLiab + bsEquity + bsProfit)) < 0.01;
  const apAdvR = useMemo(() => apAdvOn(org) && !bf ? apAdvAt(org, ops, to || today()) : null, [org, ops, to, bf]);   // v56.172 (SP-01): على مستوى المنشأة فقط (دفتر الشركاء غير مفرّع)
  const arAdvR = useMemo(() => arAdvOn(org) && !bf ? arAdvAt(org, ops, to || today()) : null, [org, ops, to, bf]);   // v56.177 (AR-01)
  const bsY = bsLayout(A.accounts, (a) => balOf(a, bsAgg), bsProfit, apAdvR ? apAdvR.adv : 0, arAdvR ? arAdvR.adv : 0);   // v35.7: bsY.assets = bsAssets و bsY.le = الخصوم+الملكية+الربح

  // ===== v10.4: قائمة التدفقات النقدية (الطريقة المباشرة على حسابات النقد) =====
  // النقد وما في حكمه = الحسابات المُعلَّمة cash:true (الخزائن + البنك). صافي أثر أي قيد على النقد = Σ(مدين−دائن) لأسطر النقد.
  // التحويلات الداخلية بين الخزائن أثرها صفر (طرفاها نقد) فتُلغى تلقائيًا. قيد إقفال السنة لا يمسّ النقد فلا يظهر.
  const cashSet = new Set(A.accounts.filter(a => a.cash).map(a => a.code));
  const accByCode = {}; A.accounts.forEach(a => { accByCode[a.code] = a; });
  // v15.3 — إضافة/تعديل/حذف حسابات مخصّصة في دليل الحسابات (الحسابات النظامية محميّة)
  const coaAsk = coaV2On(org) && !(ROLES[me?.role] || {}).admin;
  const saveAcct = async () => {
    const f = coaF; const code = String(f.code || '').trim(); const name = String(f.name || '').trim();
    if (!code || !name) return say('أدخل رمز الحساب واسمه', 'no');
    if (!/^[0-9A-Za-z\-]{2,12}$/.test(code)) return say('الرمز: أرقام أو أحرف إنجليزية (2–12)', 'no');
    if (coaAsk) {   // v56.139 (COA-08): الدليل يكتبه مسؤول النظام وحده — غيره يرسل طلبًا
      const pend = (d) => (d.coaReqs || []).filter(r => coaReqState(org, r) === 'pending'), n = { code, name, kind: f.kind, reason: String(f.reason || '').trim().slice(0, 300) };
      const er = coaNewErr(n, A.accounts, pend(ops), true); if (er) return say(er, 'no');
      const h = braAssignedCodes(org).get(code); if (h) return say('الرمز ' + code + ' مخصّص لـ ' + h + ' — اختر رمزًا آخر', 'no');
      let sent; try { sent = await commit(d => { if (pend(d).some(r => r.code === code)) throw new Error('يوجد طلب معلّق بهذا الرمز'); return { ...d, coaReqs: [{ ...n, id: uid('cq'), st: 'pending', by: me.name, byId: me.id, at: nowISO() }, ...(d.coaReqs || [])] }; },
        { actionType: 'create', targetType: 'account', targetId: code, need: 'post', title: 'طلب إضافة حساب في الدليل', details: code + ' · ' + name + ' · ' + (ACC_KIND[f.kind] || {}).ar + ' · ' + n.reason }); } catch (e) { return say((e && e.message) || 'تعذّر الإرسال', 'no'); }
      if (sent !== false) { setCoaF(null); say('أُرسل الطلب إلى مسؤول النظام ✓'); } return;
    }
    const clash = A.accounts.find(a => !a.susp && a.code === code && a.code !== f.origCode);   // v56.135: رمز معلّق يُعرَّف من جديد لتصحيحه
    // v29.4: تغيير رمز حساب عليه حركة يفصل قيوده عنه (تشير للرمز القديم) — يُمنع
    const orig = f.origCode && A.accounts.find(a => a.code === f.origCode);
    if (orig && code !== f.origCode && ((orig.debit || 0) !== 0 || (orig.credit || 0) !== 0)) return say('لا يُغيَّر رمز حساب عليه حركة — يمكن تعديل اسمه فقط', 'no');
    if (orig && code !== f.origCode) { const rf = acctRefs(org, ops, f.origCode); if (rf.length) return say('لا يُغيَّر رمز حساب مستعمل في: ' + rf.join('، ') + ' — غيّر الربط أولًا', 'no'); }   // v56.135 (COA-05)
    if (orig && coaV2On(org) && f.kind !== orig.kind && ((orig.debit || 0) !== 0 || (orig.credit || 0) !== 0)) return say('لا يُغيَّر نوع حساب عليه حركة — أنشئ حسابًا بالنوع الصحيح وانقل الرصيد بقيد', 'no');   // v56.136 (COA-04)
    if (clash) return say(clash.custom ? 'يوجد حساب مخصّص بهذا الرمز' : 'الرمز محجوز لحساب نظامي — اختر رمزًا آخر', 'no');
    // v56.73 (قرار المجلس): رمز مخصّص لفرع في «ربط حسابات الفروع» (صندوق/بنك/وسيط) لا يُستعمل لحساب مخصّص ولو كان الربط مطفأً
    const braHit = braAssignedCodes(org).get(code);
    if (braHit && code !== f.origCode) return say('الرمز ' + code + ' مخصّص لـ ' + braHit + ' في «ربط حسابات الفروع» — اختر رمزًا آخر', 'no');
    let ok;
    try {
      ok = await commitOrg(d => { const h = braAssignedCodes(d).get(code); if (h && code !== f.origCode) throw new Error('الرمز ' + code + ' مخصّص لـ ' + h + ' في «ربط حسابات الفروع» — اختر رمزًا آخر');
        return { ...d, customAccounts: coaUpsert(d.customAccounts, f.origCode, { code, name, kind: f.kind }) }; },   // يُبقي cash/mizanBatch القائمة
      { actionType: f.origCode ? 'update' : 'create', targetType: 'account', targetId: code, need: f.origCode ? 'edit' : 'post', title: (f.origCode ? 'تعديل' : 'إضافة') + ' حساب في الدليل', details: (orig ? orig.code + ' · ' + orig.name + ' · ' + (ACC_KIND[orig.kind] || {}).ar + ' ← ' : '') + code + ' · ' + name + ' · ' + (ACC_KIND[f.kind] || {}).ar });
    } catch (e) { return say((e && e.message) || 'تعذّر الحفظ', 'no'); }
    if (ok === false) return;   // رُفض الحفظ: رسالة الرفض ظاهرة والنموذج يبقى مفتوحًا — لا رسالة نجاح
    setCoaF(null); say('حُفظ الحساب ✓');
  };
  const delAcct = async (a) => {
    if (!a.custom) return say('لا يمكن حذف حساب نظامي', 'no');
    if ((a.debit || 0) !== 0 || (a.credit || 0) !== 0) return say('لا يُحذف حساب عليه حركة — انقل قيوده أولًا', 'no');
    // v56.135 (COA-05): حساب بلا حركة قد يكون مربوطًا بإعداد أو قيد معلّق/دوري — يُفحص هنا وعلى أحدث نسخة عند الحفظ
    const refMsg = (rf) => 'لا يُحذف الحساب — مستعمل في: ' + rf.join('، ') + '. غيّر الربط أولًا';
    const rf0 = acctRefs(org, ops, a.code); if (rf0.length) return say(refMsg(rf0), 'no');
    let ok;
    try {
      ok = await commitOrg(d => { const rf = acctRefs(d, ops, a.code); if (rf.length) throw new Error(refMsg(rf)); return { ...d, customAccounts: (d.customAccounts || []).filter(x => x.code !== a.code) }; },
        { actionType: 'delete', targetType: 'account', targetId: a.code, need: 'edit', title: 'حذف حساب من الدليل', details: a.code + ' · ' + a.name });
    } catch (e) { return say((e && e.message) || 'تعذّر الحذف', 'no'); }
    if (ok !== false) say('حُذف الحساب ✓');
  };
  const cashDelta = (e) => sum(e.lines.filter(l => cashSet.has(l.code)), l => l.debit - l.credit);
  const cashBalOver = (ents) => { const m = aggOf(ents); return sum(A.accounts.filter(a => a.cash), a => balOf(a, m)); };
  const cfClassOf = (e) => {                 // التصنيف بحسب الطرف غير النقدي: أصل ثابت⇒استثماري · حقوق ملكية⇒تمويلي · غير ذلك⇒تشغيلي
    const non = e.lines.filter(l => !cashSet.has(l.code));
    if (non.some(l => l.code === '1701' || l.code === '1791')) return 'inv';
    if (non.some(l => (accByCode[l.code] || {}).kind === 'equity')) return 'fin';
    return 'op';
  };
  const cfLabelOf = (e, cls) => {
    if (cls === 'inv') return (e.id || '').startsWith('disp:') ? 'متحصّلات بيع/استبعاد أصول' : 'شراء أصول ثابتة';
    if (cls === 'fin') return e.src === 'قيد افتتاحي' ? 'رأس المال الافتتاحي' : (cashDelta(e) >= 0 ? 'تمويل/إضافات رأس المال' : 'مسحوبات وتوزيعات');
    return ({ 'إغلاق وردية': 'مقبوضات المبيعات', 'مصروف وردية': 'مدفوعات المصروفات التشغيلية', 'سداد مورد بالوردية': 'مدفوعات الموردين', 'سداد مورد': 'مدفوعات الموردين', 'سداد مركزي': 'مدفوعات الموردين', 'كشف الرواتب': 'مدفوعات الرواتب', 'تسوية تطبيقات': 'تحصيل مستحقات تطبيقات التوصيل', 'الخزينة الرئيسية': 'أوامر صرف من الخزينة', 'قيد يدوي': 'حركات نقدية يدوية' })[e.src] || 'حركات تشغيلية أخرى';
  };
  const cfPeriodEntries = A.entries.filter(e => inPeriod(e, from, to) && byBranch(e) && Math.abs(cashDelta(e)) > 0.004);
  const cfPol = coaV2On(org) && cfPolicyOn(org) ? cfResolve(org.cfPolicy, to || today()) : undefined;
  const cfBuckets = { op: {}, inv: {}, fin: {} };
  cfPeriodEntries.forEach(e => { (coaV2On(org) ? cfParts(e, accByCode, (c) => cashSet.has(c), cfPol) : [{ cls: cfClassOf(e), amt: cashDelta(e) }]).forEach(({ cls, amt, loan, int }) => {   // v56.136 (COA-03)
    const lb = int ? (int === 'cap' ? 'فوائد مدفوعة مرسملة ضمن أصل' : 'فوائد وتكاليف تمويل مدفوعة') : loan ? (amt >= 0 ? 'متحصّلات قروض' : 'سداد أصل القروض') : cfLabelOf(e, cls); cfBuckets[cls][lb] = Math.round(((cfBuckets[cls][lb] || 0) + amt) * 100) / 100; }); });
  const cfRows = (cls) => Object.entries(cfBuckets[cls]).map(([label, amt]) => ({ label, amt })).sort((a, b) => b.amt - a.amt);
  const cfNet = (cls) => Math.round(sum(Object.values(cfBuckets[cls]), v => v) * 100) / 100;
  const cfOp = cfNet('op'), cfInv = cfNet('inv'), cfFin = cfNet('fin');
  const cfChange = Math.round((cfOp + cfInv + cfFin) * 100) / 100;
  const cfBegin = from ? Math.round(cashBalOver(A.entries.filter(e => (e.date || '') < from && byBranch(e))) * 100) / 100 : 0;
  const cfEndBook = Math.round(cashBalOver(A.entries.filter(e => inPeriod(e, '', to) && byBranch(e))) * 100) / 100;
  const cfEndComputed = Math.round((cfBegin + cfChange) * 100) / 100;
  const cfOk = Math.abs(cfEndComputed - cfEndBook) < 0.01;

  // ===== v10.5: الموازنة التقديرية والانحرافات (مبالغ شهرية · مقارنة الفعلي بالمخطّط لشهر مختار) =====
  const budgetOn = !!(org.budget && org.budget.enabled);
  const budMap = {}; ((org.budget && org.budget.lines) || []).forEach(l => { budMap[l.code] = Number(l.amount) || 0; });
  const budAccounts = A.accounts.filter(a => (a.kind === 'rev' || a.kind === 'exp') && !['4201', '5801', '5150'].includes(a.code));
  const monAgg = aggOf(A.entries.filter(e => (e.date || '').slice(0, 7) === bMonth));
  const budActual = (a) => Math.round(balOf(a, monAgg) * 100) / 100;
  const budRows = budAccounts.filter(a => (budMap[a.code] > 0) || Math.abs(budActual(a)) > 0.004).map(a => {
    const budget = Math.round((budMap[a.code] || 0) * 100) / 100;
    const actual = budActual(a);
    const variance = Math.round((actual - budget) * 100) / 100;
    const pct = budget > 0 ? Math.round(variance / budget * 1000) / 10 : null;
    return { a, budget, actual, variance, pct, over: a.kind === 'exp' ? variance > 0.005 : variance < -0.005 };
  });
  const budRevB = sum(budAccounts.filter(a => a.kind === 'rev'), a => budMap[a.code] || 0);
  const budRevA = sum(budAccounts.filter(a => a.kind === 'rev'), a => budActual(a));
  const budExpB = sum(budAccounts.filter(a => a.kind === 'exp'), a => budMap[a.code] || 0);
  const budExpA = sum(budAccounts.filter(a => a.kind === 'exp'), a => budActual(a));
  const budNetB = Math.round((budRevB - budExpB) * 100) / 100;
  const budNetA = Math.round((budRevA - budExpA) * 100) / 100;

  // ===== v10.6: التحليل المالي والنِسَب ومقارنة الفترات (مشتقّ بالكامل — بلا إعدادات) =====
  const r2 = (n) => Math.round(n * 100) / 100;
  const ymAddC = (ym, k) => { const pr = ym.split('-').map(Number); const t = pr[0] * 12 + (pr[1] - 1) + k; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String((t % 12) + 1).padStart(2, '0'); };
  const nowYmC = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
  const anlEndYm = to ? to.slice(0, 7) : nowYmC;
  const monthIS = (ym) => {
    const ma = aggOf(A.entries.filter(e => (e.date || '').slice(0, 7) === ym && !e.closing && byBranch(e)));
    const rev = sum(A.accounts.filter(a => a.kind === 'rev'), a => balOf(a, ma));
    const exp = sum(A.accounts.filter(a => a.kind === 'exp'), a => balOf(a, ma));
    return { ym, rev: r2(rev), exp: r2(exp), net: r2(rev - exp) };
  };
  const anlTrend = Array.from({ length: 6 }, (_, i) => monthIS(ymAddC(anlEndYm, i - 5)));  // 6 أشهر تنتهي عند الفترة
  const anlCur = anlTrend[5], anlPrev = anlTrend[4];
  const pctChange = (c, p) => Math.abs(p) < 0.005 ? null : (c - p) / Math.abs(p) * 100;
  // النِسَب — الربحية من قائمة الدخل للفترة، والسيولة/الرفع من المركز المالي حتى نهايتها
  const anTotAssets = bsAssets, anTotLiab = bsLiab, anTotEquity = r2(bsEquity + bsProfit);
  const anNetFixed = r2(balOf(accByCode['1701'], bsAgg) + balOf(accByCode['1791'], bsAgg));
  const anInventory = r2(balOf(accByCode['1601'], bsAgg));
  const anCurAssets = r2(anTotAssets - anNetFixed);
  const anCash = r2(cashBalOver(bsEntries.filter(e => byBranch(e))));
  const anDiv = (a, b) => Math.abs(b) < 0.005 ? null : a / b;
  const ratios = {
    netMargin: anDiv(netP, revP), expRatio: anDiv(expP, revP), roa: anDiv(netP, anTotAssets), roe: anDiv(netP, anTotEquity),
    current: anDiv(anCurAssets, anTotLiab), quick: anDiv(anCurAssets - anInventory, anTotLiab), cashRatio: anDiv(anCash, anTotLiab), workingCap: r2(anCurAssets - anTotLiab),
    de: anDiv(anTotLiab, anTotEquity), da: anDiv(anTotLiab, anTotAssets), turnover: anDiv(revP, anTotAssets)
  };
  if (coaV2On(org)) {   // v56.136 (COA-09): نسب السيولة على المتداول كما في المركز المالي
    const stk = r2(sum(A.accounts.filter(a => a.sub === 'stock'), a => balOf(a, bsAgg)));
    Object.assign(ratios, { current: anDiv(bsY.caT, bsY.clT), quick: anDiv(bsY.caT - stk, bsY.clT), cashRatio: anDiv(anCash, bsY.clT), workingCap: bsY.wc });
  }
  const pctTxt = (x) => x == null ? '—' : (Math.round(x * 1000) / 10) + '%';
  const xTxt = (x) => x == null ? '—' : (Math.round(x * 100) / 100).toFixed(2) + '×';

  // ===== v10.7: أعمار ديون الموردين وكشوف الحساب =====
  // الفواتير/الآجل (دائن فقط) أعباء مؤرّخة، والسدادات (مدين فقط) تُطبَّق على الأقدم أولًا (FIFO)، والباقي المفتوح يُصنَّف بعُمره.
  // المصروفات المسدّدة فورًا (مدين=دائن) تُستثنى — ليست ذمّة قائمة. المجموع المفتوح = رصيد المورد دائمًا.
  const [apToday, setApToday] = useState(today()); // v15.5: أعمار الموردين كما في تاريخ (قابل للاختيار)
  const apAgingOf = (p) => supplierAging(p, apToday, apDueOn(org));   // v56.105 ت3: بالاستحقاق عند التفعيل
  const apSuppliers = buildPartners(org, ops).filter(p => p.type === 'supplier');
  const apRows = apSuppliers.map(p => ({ p, ...apAgingOf(p) })).filter(r => r.total > 0.004 || r.credit > 0.004);
  const apTot = { owed: r2(sum(apRows, r => r.total)), b0: r2(sum(apRows, r => r.b0)), b30: r2(sum(apRows, r => r.b30)), b60: r2(sum(apRows, r => r.b60)), b90: r2(sum(apRows, r => r.b90)), credit: r2(sum(apRows, r => r.credit)), debtors: apRows.filter(r => r.total > 0.004).length };
  const apStmt = (p) => { let run = 0; return (p.txns || []).filter(t => !t.date || t.date <= apToday).map(t => { run = r2(run + (t.credit || 0) - (t.debit || 0)); return { ...t, run }; }); };

  // ===== v12.2: العملاء والذمم المدينة (مرآة الموردين باتجاه معاكس) =====
  const [arToday, setArToday] = useState(today()); // v15.5: أعمار العملاء كما في تاريخ (قابل للاختيار)
  const arCustomers = buildPartners(org, ops).filter(p => p.type === 'customer');
  const custRec = (id) => (org.partners || []).find(x => x.id === id) || {};
  const arRows = arCustomers.map(p => { const ag = customerAging(p, arToday, eclOn(org));   /* v56.40 (E6.5): بتاريخ الاستحقاق مع المخصص */ const limit = Number(custRec(p.id).creditLimit) || 0; return { p, ...ag, limit, over: limit > 0 && ag.total > limit + 0.004 }; }).filter(r => r.total > 0.004 || r.credit > 0.004);
  const arTot = { owed: r2(sum(arRows, r => r.total)), b0: r2(sum(arRows, r => r.b0)), b30: r2(sum(arRows, r => r.b30)), b60: r2(sum(arRows, r => r.b60)), b90: r2(sum(arRows, r => r.b90)), credit: r2(sum(arRows, r => r.credit)), debtors: arRows.filter(r => r.total > 0.004).length, over: arRows.filter(r => r.over).length };
  const arStmt = (p) => { let run = 0; return (p.txns || []).filter(t => !t.date || t.date <= arToday).map(t => { run = r2(run + (t.debit || 0) - (t.credit || 0)); return { ...t, run }; }); };
  const saveArLimit = async () => {
    const f = arLimitF; const lim = Number(String(f.limit).replace(/[^\d.]/g, '')) || 0;
    if (await commitOrg(d => ({ ...d, partners: (d.partners || []).map(pt => pt.id === f.id ? { ...pt, creditLimit: lim } : pt) }), { actionType: 'update', targetType: 'customer', targetId: f.id, need: 'edit', title: 'تعديل حد ائتمان عميل', details: f.name + ' — ' + money(lim) }) === false) return;
    setArLimitF(null);
  };

  // ===== م3: الضريبة =====
  const taxCfg = org.taxCfg || {};
  const taxOn = !!taxCfg.enabled;
  const taxRate = Number(taxCfg.rate) || 15;
  const canTax = !!ROLES[me?.role]?.admin;
  const vsum = { out: 0, inn: 0, netSales: 0, netPurch: 0 };
  fsEntries.forEach(e => { if (e.vat) { vsum.out += e.vat.out; vsum.inn += e.vat.inn; vsum.netSales += e.vat.netSales; vsum.netPurch += e.vat.netPurch; } });
  const vatDue = Math.round((vsum.out - vsum.inn) * 100) / 100;
  // ===== v35.8 — تفاصيل الإقرار الضريبي: نموذج الهيئة، التحليل حسب المصدر/الفرع/الشهر/المورد، وفحوص المدقق =====
  // كل الأرقام من نفس القيود التي تبني vsum (مجموع التفاصيل = الإجماليات دائمًا)
  const r2x = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const vatX = (() => {
    const ents = fsEntries.filter(e => e.vat && (Math.abs(e.vat.out) > 0.004 || Math.abs(e.vat.inn) > 0.004));
    const brName = (id) => !id ? 'المركز الرئيسي' : (((org.branches || []).find(b => b.id === id) || {}).name || id);
    const invById = {}; (ops.invoices || []).forEach(i => { invById[i.id] = i; });
    const parById = {}; (org.partners || []).forEach(x => { parById[x.id] = x; });
    const clById = {}; (ops.closings || []).forEach(c => { clById[c.id] = c; });
    const F = { s: 0, sAdj: 0, sV: 0, sVAdj: 0, p: 0, pAdj: 0, pV: 0, pVAdj: 0, rc: 0, rcV: 0, rcIn: 0 };   // v56.51: rc* الاحتساب العكسي
    const bySrc = {}, byBr = {}, byMon = {}, bySup = {};
    const tx = [];
    const noVatSup = { n: 0, vat: 0 }, noRcpt = { n: 0, vat: 0 }; let credits = 0;
    ents.forEach(e => {
      const v = e.vat;
      // التعديلات (إشعارات دائنة/مرتجعات) تُفصل في عمودها كما في نموذج الهيئة
      // v56.51: الاحتساب العكسي في بند 9 وحده، وتعديل ضريبة الدين المعدوم (وعكسه عند الاسترداد) في عمود التعديلات بإشارته
      if (v.rc != null) { F.rc += v.rc; F.rcV += v.out; F.rcIn += v.inn; }
      else if (v.bd) { F.sAdj += v.netSales; F.sVAdj += v.out; credits++; }
      else if (v.out > 0 || v.netSales > 0) { F.s += v.netSales; F.sV += v.out; } else if (v.out < 0 || v.netSales < 0) { F.sAdj += v.netSales; F.sVAdj += v.out; credits++; }
      if (v.rc != null) { /* بند 9 */ } else if (v.inn > 0 || v.netPurch > 0) { F.p += v.netPurch; F.pV += v.inn; } else if (v.inn < 0 || v.netPurch < 0) { F.pAdj += v.netPurch; F.pVAdj += v.inn; credits++; }
      const sk = e.src || 'أخرى'; const S = bySrc[sk] = bySrc[sk] || { n: 0, net: 0, out: 0, inn: 0 };
      S.n++; S.net += (v.netSales || 0) + (v.netPurch || 0); S.out += v.out || 0; S.inn += v.inn || 0;
      const B = byBr[e.branchId || ''] = byBr[e.branchId || ''] || { name: brName(e.branchId), ns: 0, out: 0, np: 0, inn: 0 };
      B.ns += v.netSales || 0; B.out += v.out || 0; B.np += v.netPurch || 0; B.inn += v.inn || 0;
      const mk = (e.date || '').slice(0, 7); const M = byMon[mk] = byMon[mk] || { out: 0, inn: 0, ns: 0, np: 0 };
      M.out += v.out || 0; M.inn += v.inn || 0; M.ns += v.netSales || 0; M.np += v.netPurch || 0;
      let party = '', pVat = '', flag = '';
      if (v.rc != null) { party = (e.reg || {}).party || ''; flag = 'احتساب عكسي' + ((e.reg || {}).nr ? ' (غير قابلة للاسترداد)' : ''); }   // v56.51: لا يُعامل كفاتورة مورد محلي بلا رقم ضريبي
      else if (/^inv:/.test(e.id || '')) {
        const inv = invById[e.id.slice(4)] || {}; const sup = parById[inv.supplierId] || {};
        party = inv.supplierName || sup.name || 'مورد'; pVat = String(sup.vatNo || sup.tax || inv.supplierVat || '').trim();
        const U = bySup[party] = bySup[party] || { name: party, vatNo: pVat, n: 0, net: 0, vat: 0 };
        U.n++; U.net += v.netPurch || 0; U.vat += v.inn || 0;
        if (!pVat && v.inn > 0) { noVatSup.n++; noVatSup.vat += v.inn; flag = 'مورد بلا رقم ضريبي'; }
      } else if (/^exp:/.test(e.id || '')) {
        const parts = e.id.split(':'); const c = clById[parts[1]] || {};
        const x = (c.expenses || []).find((y, ix) => String(y.id || ix) === parts[2]) || {};
        party = x.categoryName || x.party || x.partyName || '';
        if (v.inn > 0 && !x.receiptImage && !x.receiptNumber) { noRcpt.n++; noRcpt.vat += v.inn; flag = 'بلا إيصال'; }
      }
      tx.push({ eid: e.id, date: e.date, src: sk, ref: e.ref || '', title: e.title || '', br: brName(e.branchId), party, pVat, ns: r2x(v.netSales), out: r2x(v.out), np: r2x(v.netPurch), inn: r2x(v.inn), flag });
    });
    Object.keys(F).forEach(k => { F[k] = r2x(F[k]); });
    const rnd = (o) => { Object.keys(o).forEach(k => { if (typeof o[k] === 'number' && k !== 'n') o[k] = r2x(o[k]); }); return o; };
    const effRate = vsum.netSales > 0.004 ? Math.round((vsum.out - F.rcV) / vsum.netSales * 10000) / 100 : null;   // v56.51: بلا مخرجات الاحتساب العكسي (ليست على مبيعات) — صفر بدونه
    return {
      F, tx: tx.sort((a, b) => (a.date || '').localeCompare(b.date || '')),
      src: Object.entries(bySrc).map(([k, o]) => ({ k, ...rnd(o) })).sort((a, b) => (b.out + b.inn) - (a.out + a.inn)),
      br: Object.values(byBr).map(rnd).sort((a, b) => b.out - a.out),
      mon: Object.entries(byMon).map(([k, o]) => ({ k, ...rnd(o) })).sort((a, b) => a.k.localeCompare(b.k)),
      sup: Object.values(bySup).map(rnd).sort((a, b) => b.vat - a.vat),
      noVatSup: rnd(noVatSup), noRcpt: rnd(noRcpt), credits, effRate,
      rateOk: effRate == null || Math.abs(effRate - taxRate) < 0.15
    };
  })();
  // ===== v36.3 — مطابقة حسابات الضريبة في ميزان المراجعة مع الإقرار =====
  // للفترة نفسها: حركة 2301 (دائن − مدين) و1501 (مدين − دائن) من القيود التشغيلية (بلا قيود الإقفال/السداد الضريبي)
  // يجب أن تساوي ضريبة المخرجات/المدخلات في الإقرار. أي فرق يُردّ إلى قيود محددة تُعرض بالاسم.
  const vatRec = (() => {
    if (!taxOn) return null;
    const pe = A.entries.filter(e => inPeriod(e, from, to) && !e.closing);
    const isTaxSettle = (e) => e.src === 'إقفال ضريبي' || e.src === 'سداد ضريبة';
    const opE = pe.filter(e => !isTaxSettle(e));
    const mv = (code, es) => { let d = 0, c = 0; es.forEach(e => e.lines.forEach(l => { if (l.code === code) { d += l.debit; c += l.credit; } })); return { d: r2x(d), c: r2x(c) }; };
    const o = mv('2301', opE), i = mv('1501', opE);
    const tbOut = r2x(o.c - o.d), tbIn = r2x(i.d - i.c);
    const dOut = r2x(tbOut - vsum.out), dIn = r2x(tbIn - vsum.inn);
    // أسباب الفرق: (أ) قيود تمسّ الحسابين بلا أثر ضريبي مسجّل (قيد يدوي، سداد قديم، استيراد) — (ب) قيود أثرها الضريبي لا يطابق سطرها
    const causes = [];
    opE.forEach(e => {
      const a = mv('2301', [e]), b = mv('1501', [e]); const lo = r2x(a.c - a.d), li = r2x(b.d - b.c);
      if (!lo && !li) return;
      const vo = e.vat ? r2x(e.vat.out) : 0, vi = e.vat ? r2x(e.vat.inn) : 0;
      if (Math.abs(lo - vo) > 0.009 || Math.abs(li - vi) > 0.009)
        causes.push({ date: e.date, title: e.title, src: e.src, ref: e.ref || '', out: r2x(lo - vo), inn: r2x(li - vi), why: e.vat ? 'مبلغ السطر لا يطابق الأثر الضريبي للقيد' : 'قيد على حساب الضريبة بلا أثر في الإقرار' });
    });
    // فحص الوعاء: ضريبة المخرجات مقابل الإيراد المسجّل في 4101/4102 × النسبة (يكشف مبيعات سُجّلت بلا ضريبة)
    const r1 = mv('4101', pe), r2 = mv('4102', pe);
    const r8 = mv('2108', pe);   // v56.326: صافي حركة الدفعات المقدمة من العملاء (دائن − مدين) — ضريبتها استحقت عند الاستلام
    const revNet = r2x(r1.c - r1.d + r2.c - r2.d + r8.c - r8.d);
    const expOut = r2x(revNet * taxRate / 100);
    const dBase = r2x(vsum.out - vatX.F.rcV - expOut);   // v56.51: مخرجات الاحتساب العكسي ليست على إيراد
    const untaxed = pe.filter(e => !isTaxSettle(e) && !e.vat && !e.advDed && e.lines.some(l => (l.code === '4101' || l.code === '4102') && l.credit > 0.004))
      .map(e => ({ date: e.date, title: e.title, src: e.src, amt: r2x(sum(e.lines.filter(l => l.code === '4101' || l.code === '4102'), l => l.credit - l.debit)) }));
    const s2 = mv('2302', pe);
    return { tbOut, tbIn, dOut, dIn, causes, revNet, expOut, dBase, untaxed, o, i, closeCr: r2x(s2.c), payDr: r2x(s2.d), r8: !!(r8.c || r8.d),
      ok: Math.abs(dOut) < 0.01 && Math.abs(dIn) < 0.01 };
  })();
  const vatChecks = [
    vatRec && (vatRec.ok ? { s: 'ok', t: 'ميزان المراجعة يطابق الإقرار: حركة 2301 = ' + money(vatRec.tbOut) + ' وحركة 1501 = ' + money(vatRec.tbIn) } : { s: 'bad', t: 'ميزان المراجعة لا يطابق الإقرار — فرق المخرجات ' + fmtBal(vatRec.dOut) + ' وفرق المدخلات ' + fmtBal(vatRec.dIn) + ' (التفاصيل في ميزان المراجعة)' }),
    !(from && to) ? { s: 'warn', t: 'لم تُحدَّد فترة الإقرار — الأرقام لكامل المدة. اضغط «الربع الحالي» أو حدّد الفترة.' } : { s: 'ok', t: 'فترة الإقرار: ' + from + ' ← ' + to },
    vatX.rateOk ? { s: 'ok', t: 'النسبة الفعلية للمخرجات ' + (vatX.effRate == null ? '—' : vatX.effRate + '%') + ' تطابق النسبة المعتمدة ' + taxRate + '%' } : { s: 'bad', t: 'النسبة الفعلية للمخرجات ' + vatX.effRate + '% لا تطابق ' + taxRate + '% — راجع مبيعات مسجّلة بنسبة مختلفة أو بلا ضريبة' },
    vatX.noVatSup.n ? { s: 'bad', t: vatX.noVatSup.n + ' فاتورة مورد بضريبة مدخلات ' + money(vatX.noVatSup.vat) + ' من موردين بلا رقم ضريبي في جهات الاتصال — قد لا تُقبل للخصم' } : { s: 'ok', t: 'كل فواتير الموردين ذات الضريبة لموردين لهم رقم ضريبي' },
    vatX.noRcpt.n ? { s: 'warn', t: vatX.noRcpt.n + ' مصروف وردية بضريبة ' + money(vatX.noRcpt.vat) + ' بلا صورة أو رقم إيصال — احتفظ بالفاتورة الضريبية لإثبات الخصم' } : { s: 'ok', t: 'مصروفات الورديات ذات الضريبة موثّقة بإيصال' },
    vatX.credits ? { s: 'warn', t: vatX.credits + ' إشعار دائن/مرتجع في الفترة — يظهر في عمود «التعديلات»' } : { s: 'ok', t: 'لا إشعارات دائنة أو مرتجعات في الفترة' }
  ].filter(Boolean);
  const vatFormRows = () => {
    const F = vatX.F, Z = { a: 0, adj: 0, v: 0 };
    return [
      ...(TPC ? (() => { const sTag = r2x(TPC.B[3] + TPC.B[4] + TPC.B[5] + TPC.outS), pTag = r2x(TPC.B[10] + TPC.B[11] + TPC.outP);   // v56.152 (TX-04/05)
        return [{ n: '1', t: 'المبيعات الخاضعة للنسبة الأساسية', a: r2x(F.s - sTag), adj: F.sAdj, v: r2x(F.sV + F.sVAdj) },
          { n: '2', t: 'المبيعات للمواطنين (خدمات صحية وتعليمية خاصة)', ...Z, na: 1 },
          { n: '3', t: 'المبيعات المحلية الخاضعة للنسبة الصفرية', a: TPC.B[3], adj: 0, v: 0 }, { n: '4', t: 'الصادرات', a: TPC.B[4], adj: 0, v: 0 }, { n: '5', t: 'المبيعات المعفاة', a: TPC.B[5], adj: 0, v: 0 },
          { n: '6', t: 'إجمالي المبيعات', a: r2x(F.s - TPC.outS), adj: F.sAdj, v: r2x(F.sV + F.sVAdj), tot: 1 },
          { n: '7', t: 'المشتريات الخاضعة للنسبة الأساسية', a: r2x(F.p - pTag - TPI.net), adj: F.pAdj, v: r2x(F.pV + F.pVAdj - TPI.vat) },
          { n: '8', t: 'الاستيرادات الخاضعة للضريبة المدفوعة في الجمارك', a: TPI.net, adj: 0, v: TPI.vat },
          F.rc || F.rcV ? { n: '9', t: 'الاستيرادات الخاضعة لآلية الاحتساب العكسي', a: F.rc, adj: 0, v: F.rcV } : { n: '9', t: 'الاستيرادات الخاضعة لآلية الاحتساب العكسي', ...Z, na: 1 },
          { n: '10', t: 'المشتريات الخاضعة للنسبة الصفرية', a: TPC.B[10], adj: 0, v: 0 }, { n: '11', t: 'المشتريات المعفاة', a: TPC.B[11], adj: 0, v: 0 },
          { n: '12', t: 'إجمالي المشتريات', a: r2x(F.p + F.rc - TPC.outP), adj: F.pAdj, v: r2x(F.pV + F.pVAdj + F.rcIn), tot: 1 }]; })() : [
      { n: '1', t: 'المبيعات الخاضعة للنسبة الأساسية', a: F.s, adj: F.sAdj, v: r2x(F.sV + F.sVAdj) },
      { n: '2', t: 'المبيعات للمواطنين (خدمات صحية وتعليمية خاصة)', ...Z, na: 1 },
      { n: '3', t: 'المبيعات المحلية الخاضعة للنسبة الصفرية', ...Z, na: 1 },
      { n: '4', t: 'الصادرات', ...Z, na: 1 },
      { n: '5', t: 'المبيعات المعفاة', ...Z, na: 1 },
      { n: '6', t: 'إجمالي المبيعات', a: F.s, adj: F.sAdj, v: r2x(F.sV + F.sVAdj), tot: 1 },
      { n: '7', t: 'المشتريات الخاضعة للنسبة الأساسية', a: F.p, adj: F.pAdj, v: r2x(F.pV + F.pVAdj) },
      { n: '8', t: 'الاستيرادات الخاضعة للضريبة المدفوعة في الجمارك', ...Z, na: 1 },
      F.rc || F.rcV ? { n: '9', t: 'الاستيرادات الخاضعة لآلية الاحتساب العكسي', a: F.rc, adj: 0, v: F.rcV } : { n: '9', t: 'الاستيرادات الخاضعة لآلية الاحتساب العكسي', ...Z, na: 1 },   // v56.51: من قيود الاحتساب العكسي إن وُجدت
      { n: '10', t: 'المشتريات الخاضعة للنسبة الصفرية', ...Z, na: 1 },
      { n: '11', t: 'المشتريات المعفاة', ...Z, na: 1 },
      { n: '12', t: 'إجمالي المشتريات', a: r2x(F.p + F.rc), adj: F.pAdj, v: r2x(F.pV + F.pVAdj + F.rcIn), tot: 1 },   // v56.51: + الاحتساب العكسي القابل للاسترداد (صفر بلا احتساب عكسي)
      ]),
      { n: '13', t: 'إجمالي ضريبة القيمة المضافة المستحقة عن الفترة', v: vatDue, tot: 1, only: 1 },
      VR ? { n: '14', t: 'تصحيحات من الفترات السابقة (بحد ±5,000 ر.س)', v: VR.b14, only: 1 } : { n: '14', t: 'تصحيحات من الفترات السابقة (بحد ±5,000 ر.س)', v: 0, only: 1, na: 1 },
      VR ? { n: '15', t: 'رصيد الضريبة المرحّل من الفترة/الفترات السابقة', v: VR.b15, only: 1 } : { n: '15', t: 'رصيد الضريبة المرحّل من الفترة/الفترات السابقة', v: 0, only: 1, na: 1 },
      VR ? { n: '16', t: VR.b16 >= 0 ? 'صافي الضريبة المستحقة للسداد' : 'صافي رصيد دائن لصالح المنشأة', v: VR.b16, net: 1, only: 1 } :
      { n: '', t: vatDue >= 0 ? 'صافي الضريبة المستحقة للسداد' : 'صافي رصيد دائن لصالح المنشأة', v: vatDue, net: 1, only: 1 }
    ];
  };
  // ===== v36.1 — إقفال الفترة الضريبية في الحساب الوسيط 2302 وسدادها =====
  // قيد الإقفال: من 2301 (مخرجات الفترة) إلى 1501 (مدخلات الفترة) والفرق إلى 2302 (المستحق للهيئة) — بمبالغ الإقرار نفسها.
  // قيد السداد: من 2302 إلى حساب نقدي. القيود تُخزَّن في journalManual بوسم vatClose/vatPay ولا تحمل أثرًا ضريبيًا فلا تغيّر الإقرار.
  const vatCloses = (ops.journalManual || []).filter(j => j.vatClose && vatCloseLive(ops.journalManual, j)).sort((a, b) => (b.vatClose.to || '').localeCompare(a.vatClose.to || ''));
  const vatPays = (ops.journalManual || []).filter(j => j.vatPay && j.status !== 'rejected');
  /* v56.151 (TX-01..03، قرارات المالك): المتأخر في فترة مقفلة يدخل البند 14 لأول إقرار مفتوح، والرصيد الدائن يُرحَّل إلى البند 15 ما لم يُطلب استرداده */
  const vatV2 = vatLockOn(org), vatRefunds = (org.vatRefunds || []);
  const VR = vatV2 && from && to ? vatReturn(LE.filter(e => !e.closing), vatCloses, from, to, vatRefunds) : null;
  const tpOn = taxPlusOn(org);   // v56.152: البنود 3–5 و8 و10–11 من التصنيف ومستندات الاستيراد
  const TPR = useMemo(() => tpOn && taxOn && from && to ? vatRegister(org, ops, { A, from, to }) : null, [tpOn, taxOn, org, ops, A, from, to]);
  const TPC = TPR ? vatCatBoxes([...TPR.sales, ...TPR.purch], ops.vatTags) : null, TPI = TPR ? vatImpBox(TPR.purch) : null;
  const vrUsedBy = (id) => vatCloses.find(c => c.vatClose.carryUsed && c.vatClose.carryUsed[id]);
  const vatRefundAsk = async (c) => { if (!canTax) return say('طلب الاسترداد لمسؤول النظام', 'no');
    if (!window.confirm('تسجيل أن رصيد فترة ' + c.vatClose.from + ' ← ' + c.vatClose.to + ' (' + money(-c.vatClose.net) + ') طُلب استرداده من الهيئة؟\nلن يُرحَّل بعدها إلى الإقرارات التالية، ويُقيَّد الاسترداد عند استلامه بقيد يدوي (من البنك إلى 2302).')) return;
    const ok = await commitOrg(d => ({ ...d, vatRefunds: [...new Set([...(d.vatRefunds || []), c.id])] }), { actionType: 'update', targetType: 'settings', targetId: 'vatRefunds', need: 'edit', title: 'سجّل طلب استرداد رصيد ضريبي', details: c.vatClose.from + ' ← ' + c.vatClose.to + ' · ' + money(-c.vatClose.net) }); if (ok) say('سُجّل طلب الاسترداد — لن يُرحَّل هذا الرصيد ✓'); };
  const vcPaid = (id) => r2x(sum(vatPays.filter(p => p.vatPay.closeId === id), p => p.vatPay.amount));
  const vcOverlap = (f, t) => vatCloses.find(c => !(t < c.vatClose.from || f > c.vatClose.to));
  const vcNextFrom = vatCloses.length ? (() => { const d = new Date(vatCloses[0].vatClose.to + 'T00:00:00'); d.setDate(d.getDate() + 1); return isoD(d); })() : '';
  const vcBlock = !taxOn ? 'الضريبة غير مفعّلة' : !(from && to) ? 'حدّد فترة الإقرار (من/إلى) أولًا — مثل «الربع الحالي»'
    : !canPost ? 'الإقفال صلاحية المحاسب/الإدارة المالية' : periodLocked(org, to) ? LOCK_MSG(to)
      : vcOverlap(from, to) ? 'الفترة تتداخل مع إقفال سابق: من ' + vcOverlap(from, to).vatClose.from + ' إلى ' + vcOverlap(from, to).vatClose.to
        : (Math.abs(vsum.out) < 0.005 && Math.abs(vsum.inn) < 0.005 && !(VR && (Math.abs(VR.b14) > 0.004 || VR.b15 > 0.004))) ? 'لا حركة ضريبية في الفترة' : '';
  // أرصدة الحسابين حتى نهاية الفترة — بعد الإقفال يجب أن تساوي صفرًا لكل الفترات المقفلة (أي باقٍ = قيد مباشر على الحسابين خارج الإقرار)
  const balTo = (code, kind, t) => { let d = 0, c = 0; A.entries.forEach(e => { if (t && (e.date || '') > t) return; e.lines.forEach(l => { if (l.code === code) { d += l.debit; c += l.credit; } }); }); return r2x(kind === 'asset' ? d - c : c - d); };
  const vat2302 = balTo('2302', 'liab', '');
  const lastCloseTo = vatCloses.length ? vatCloses[0].vatClose.to : '';
  const vcResid = lastCloseTo ? { out: balTo('2301', 'liab', lastCloseTo), inn: balTo('1501', 'asset', lastCloseTo) } : null;
  const postVatClose = async () => {
    if (vcBlock) return say(vcBlock, 'no');
    if (VR) return postVatCloseV2();
    const out = r2x(vsum.out), inn = r2x(vsum.inn), net = r2x(out - inn);
    const lines = [
      ...(out ? [{ code: '2301', debit: out > 0 ? out : 0, credit: out < 0 ? -out : 0 }] : []),
      ...(inn ? [{ code: '1501', debit: inn < 0 ? -inn : 0, credit: inn > 0 ? inn : 0 }] : []),
      ...(net ? [{ code: '2302', debit: net < 0 ? -net : 0, credit: net > 0 ? net : 0 }] : [])
    ];
    const rec = { id: uid('jm'), date: to, title: 'إقفال الفترة الضريبية ' + from + ' ← ' + to + (net >= 0 ? ' — مستحق للهيئة' : ' — رصيد دائن مرحّل'),
      opening: false, by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me), src: 'vat-close', vatClose: { from, to, out, inn, net, rate: taxRate }, lines };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'إقفال فترة ضريبية', details: from + ' ← ' + to + ' · مخرجات ' + money(out) + ' · مدخلات ' + money(inn) + ' · صافي ' + money(net) });
    if (ok) say('أُقفلت الفترة الضريبية ✓ — الصافي ' + money(Math.abs(net)) + (net >= 0 ? ' مستحق للهيئة في 2302' : ' رصيد دائن لصالحك') + (rec.status === 'pending' ? ' — بانتظار الاعتماد، لا يدخل الدفاتر قبله' : ''));
  };
  const postVatCloseV2 = async () => {   // v56.151: القيد يصفّر 2301/1501 للفترة وللتصحيحات، والصافي 16 هو المستحق أو الرصيد الدائن الجديد
    if (VR.C.over && !window.confirm('تصحيحات الفترات السابقة ' + money(VR.b14) + ' تتجاوز ' + money(VAT_CORR_LIMIT) + ' — قد يلزم تعديل الإقرار السابق نفسه بدل إدراجها هنا (تحقق من تعليمات الهيئة).\n\nمتابعة الإقفال بإدراجها في البند 14؟')) return;
    const rec = { id: uid('jm'), date: to, title: 'إقفال الفترة الضريبية ' + from + ' ← ' + to + (VR.b16 >= 0 ? ' — مستحق للهيئة' : ' — رصيد دائن مرحّل'),
      opening: false, by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me), src: 'vat-close', vatClose: { from, to, rate: taxRate, ...VR.save }, lines: VR.lines };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'إقفال فترة ضريبية', details: from + ' ← ' + to + ' · 13: ' + money(VR.b13) + ' · 14: ' + money(VR.b14) + ' · 15: ' + money(VR.b15) + ' · 16: ' + money(VR.b16) });
    if (ok) say('أُقفلت الفترة الضريبية ✓ — البند 16: ' + money(Math.abs(VR.b16)) + (VR.b16 >= 0 ? ' مستحق للهيئة' : ' رصيد دائن يُرحَّل') + (rec.status === 'pending' ? ' — بانتظار الاعتماد' : ''));
  };
  const cashAccts = A.accounts.filter(a => a.cash);
  const postVatPay = async () => {
    const f = vpay; if (!f) return;
    const c = vatCloses.find(x => x.id === f.closeId); if (!c) return say('اختر الفترة', 'no');
    if (c.status === 'pending') return say('إقفال هذه الفترة بانتظار الاعتماد — يُسدَّد بعد اعتماده', 'no');
    const amt = r2x(Number(String(f.amount).replace(/[^\d.]/g, '')) || 0);
    const rem = r2x(c.vatClose.net - vcPaid(c.id));
    if (!(amt > 0)) return say('أدخل مبلغ السداد', 'no');
    if (amt > rem + 0.01) return say('المبلغ أكبر من المتبقي لهذه الفترة (' + money(rem) + ')', 'no');
    if (!f.acc) return say('اختر حساب السداد', 'no');
    if (periodLocked(org, f.date)) return say(LOCK_MSG(f.date), 'no');
    const rec = { id: uid('jm'), date: f.date, title: 'سداد ضريبة القيمة المضافة — فترة ' + c.vatClose.from + ' ← ' + c.vatClose.to + (f.ref ? ' · ' + f.ref : ''),
      opening: false, by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me), src: 'vat-pay', vatPay: { closeId: c.id, amount: amt, ref: f.ref || '' },
      lines: [{ code: '2302', debit: amt, credit: 0 }, { code: f.acc, debit: 0, credit: amt }] };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'سداد ضريبة القيمة المضافة', details: money(amt) + ' · ' + c.vatClose.from + ' ← ' + c.vatClose.to });
    if (ok) { setVpay(null); say('سُجّل السداد ✓' + (rec.status === 'pending' ? ' — بانتظار الاعتماد، لا يدخل الدفاتر قبله' : '')); }
  };
  const undoVatClose = async (c) => {
    if (vatCloses[0]?.id !== c.id) return say('يُلغى آخر إقفال فقط — ألغِ الأحدث أولًا', 'no');
    if (vcPaid(c.id) > 0) return say('على هذه الفترة سداد مسجّل — اعكس السداد بقيد يدوي قبل الإلغاء', 'no');
    if (periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
    if ((ops.journalManual || []).some(j => j.vatUndo === c.id && j.status === 'pending')) return say('إلغاء هذا الإقفال بانتظار الاعتماد', 'no');
    // v49.0 (BUG-01-04): الإقفال المعلّق يُحذف كما كان؛ المرحّل يُلغى بقيد عكسي بتاريخه نفسه (لا حذف لقيد مرحّل)
    if (c.status === 'pending') {
      const ok = await commit(d => ({ ...d, journalManual: (d.journalManual || []).filter(j => j.id !== c.id) }), { actionType: 'delete', targetType: 'journal_entry', targetId: c.id, need: 'post', title: 'ألغى إقفال فترة ضريبية', details: c.vatClose.from + ' ← ' + c.vatClose.to + ' · صافي ' + money(c.vatClose.net) });
      if (ok) say('أُلغي الإقفال — يمكنك إعادة إقفال الفترة بعد التصحيح');
      return;
    }
    const rec = { id: uid('jm'), date: c.date, title: 'إلغاء ' + (c.title || 'إقفال فترة ضريبية'), reverses: c.id, vatUndo: c.id, src: 'vat-close-undo', opening: false,
      by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me), lines: (c.lines || []).map(l => ({ code: l.code, debit: Number(l.credit) || 0, credit: Number(l.debit) || 0 })) };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post',
      title: 'ألغى إقفال فترة ضريبية بقيد عكسي' + (rec.status === 'pending' ? ' (بانتظار الاعتماد)' : ''), details: c.vatClose.from + ' ← ' + c.vatClose.to });
    if (ok) say(rec.status === 'pending' ? 'أُرسل إلغاء الإقفال للاعتماد ✓ — يبقى الإقفال قائمًا حتى اعتماده' : 'أُلغي الإقفال بقيد عكسي ✓ — يمكنك إعادة إقفال الفترة بعد التصحيح');
  };
  const vatTxRows = () => [['التاريخ', 'المصدر', 'المرجع', 'البيان', 'الفرع', 'الطرف', 'الرقم الضريبي للطرف', 'مبيعات صافية', 'ضريبة مخرجات', 'مشتريات صافية', 'ضريبة مدخلات', 'ملاحظة المدقق'],
    ...vatX.tx.map(t => [t.date, t.src, t.ref, t.title, t.br, t.party, t.pVat, t.ns, t.out, t.np, t.inn, t.flag])];
  const xlVAT = () => { try {
    const form = [['البند', 'الوصف', 'المبلغ', 'التعديلات', 'ضريبة القيمة المضافة'], ...vatFormRows().map(r => [r.n, r.t, r.only ? '' : r.a, r.only ? '' : r.adj, r.v])];
    const br = [['الفرع', 'مبيعات صافية', 'ضريبة مخرجات', 'مشتريات صافية', 'ضريبة مدخلات', 'الصافي'], ...vatX.br.map(b => [b.name, b.ns, b.out, b.np, b.inn, r2x(b.out - b.inn)])];
    const mon = [['الشهر', 'مبيعات صافية', 'ضريبة مخرجات', 'مشتريات صافية', 'ضريبة مدخلات', 'الصافي'], ...vatX.mon.map(m => [m.k, m.ns, m.out, m.np, m.inn, r2x(m.out - m.inn)])];
    const sup = [['المورد', 'الرقم الضريبي', 'عدد الفواتير', 'مشتريات صافية', 'ضريبة مدخلات'], ...vatX.sup.map(u => [u.name, u.vatNo || '— غير مسجّل —', u.n, u.net, u.vat])];
    dlBlob('الإقرار_الضريبي_' + expTag + '.xlsx', makeXlsx([{ name: 'نموذج الإقرار', rows: form }, { name: 'حسب الفرع', rows: br }, { name: 'حسب الشهر', rows: mon }, { name: 'الموردون', rows: sup }, { name: 'الحركات', rows: vatTxRows() }]));
  } catch (e) { say('تعذّر توليد Excel', 'no'); } };
  const setQuarter = () => {
    const d = new Date(); const qs = Math.floor(d.getMonth() / 3) * 3;
    const f = new Date(d.getFullYear(), qs, 1), t = new Date(d.getFullYear(), qs + 3, 0);
    setFrom(isoD(f)); setTo(isoD(t));
  };
  const saveTax = async (next, title, details) => {
    if (lockedThru(org)) return say('توجد فترات مقفلة حتى ' + lockedThru(org) + ' — تغيير الضريبة يعيد احتساب قيودها؛ افتح الإقفال أولًا', 'no');
    if (await commitOrg(d => ({ ...d, taxCfg: next }), {
      actionType: 'update', targetType: 'tax_settings', targetId: 'taxCfg', need: 'edit', title, details
    }) === false) return;
  };

  // ===== v11.8: الفوترة الإلكترونية المبسّطة (زاتكا — رمز QR للمرحلة الأولى) =====
  const einvEnt = entityById(org, einvF.entity);
  const einvSeller = einvEnt.name || '';
  const einvSellerVat = einvEnt.taxNumber || '';
  const einvSellerAddr = einvEnt.primary ? ((org.company || {}).address || '') : (einvEnt.address || ''); // v15.2 عنوان البائع
  const einvSellerCR = einvEnt.commercialReg || '';
  const einvIsStd = einvF.type === 'standard';                                                          // فاتورة ضريبية (B2B)
  const einvCustomers = (org.partners || []).filter(p => (p.type || 'customer') === 'customer');        // عملاء دفتر الشركاء
  const einvRate = taxOn ? taxRate : 15;            // النسبة المعتمدة (تُعرض 15% افتراضيًا للفاتورة إن كانت الضريبة موقوفة)
  const _e2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const einvAmt = Number(String(einvF.amount).replace(/[^\d.]/g, '')) || 0;
  const einvCalc = (() => {
    let net, vat, gross;
    if (einvF.mode === 'net') { net = _e2(einvAmt); vat = _e2(net * einvRate / 100); gross = _e2(net + vat); }
    else { gross = _e2(einvAmt); vat = _e2(gross * einvRate / (100 + einvRate)); net = _e2(gross - vat); }
    return { net, vat, gross };
  })();
  const einvTs = einvF.date + 'T' + (/^\d{2}:\d{2}$/.test(einvF.time) ? einvF.time : '12:00') + ':00Z';
  const einvNo = einvF.invNo.trim() || ((einvF.type === 'standard' ? 'ضريبية-' : 'مبسّطة-') + String((org.einvSeq || 0) + 1).padStart(5, '0')); // v15: عدّاد تسلسلي فريد (ICV)
  const einvReady = !!einvSeller && !!einvSellerVat && einvCalc.gross > 0;
  const einvB64 = einvReady ? zatcaTLV(einvSeller, einvSellerVat, einvTs, einvCalc.gross, einvCalc.vat) : '';
  const einvClosings = (ops.closings || []).filter(countedClosing).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 80);
  const printEInv = () => {
    if (!einvReady) return say(einvSellerVat ? 'أدخل مبلغ الفاتورة أولًا' : 'أضف الرقم الضريبي للمنشأة من الإعدادات ← بيانات الشركة', 'no');
    const svg = qrSvg(einvB64, { ecl: 1, px: 150 });
    const buyerBlock = einvIsStd
      ? `<div style="margin-top:6px"><b>المشتري:</b> ${_xe(einvF.buyer.trim() || '—')}${einvF.buyerVat.trim() ? ' · الرقم الضريبي: ' + _xe(einvF.buyerVat.trim()) : ''}${einvF.buyerAddress.trim() ? '<br>العنوان: ' + _xe(einvF.buyerAddress.trim()) : ''}</div>`
      : (einvF.buyer.trim() ? `<div style="margin-top:6px">العميل: ${_xe(einvF.buyer.trim())}</div>` : '');
    const body = `
    <div class="box" style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px">
      <div style="line-height:1.9">
        <div style="font-size:15px;font-weight:800;color:var(--tb-p,#1F2A37)">${einvIsStd ? 'فاتورة ضريبية' : 'فاتورة ضريبية مبسّطة'}</div>
        <div class="sub">${einvIsStd ? 'Tax Invoice' : 'Simplified Tax Invoice'}</div>
        <div style="margin-top:8px"><b>البائع:</b> ${_xe(einvSeller)} · الرقم الضريبي: ${_xe(einvSellerVat)}${einvSellerCR ? ' · س.ت ' + _xe(einvSellerCR) : ''}</div>
        ${einvSellerAddr ? '<div>العنوان: ' + _xe(einvSellerAddr) + '</div>' : ''}
        <div style="margin-top:6px">رقم الفاتورة: <b>${_xe(einvNo)}</b> · التاريخ: <span class="n">${_xe(einvF.date ?? '')}${einvF.time ? ' ' + _xe(einvF.time) : ''}</span></div>
        ${buyerBlock}
      </div>
      <div style="text-align:center">${svg}<div class="sub" style="margin-top:3px">امسح رمز QR للتحقق</div></div>
    </div>
    <table>
      <thead><tr><th>البيان</th><th class="n">المبلغ (ر.س)</th></tr></thead>
      <tbody>
        <tr><td>${_xe(einvF.desc.trim() || 'مبيعات')} — قبل الضريبة</td><td class="n">${money(einvCalc.net)}</td></tr>
        <tr><td>ضريبة القيمة المضافة (${_xe(einvRate)}%)</td><td class="n">${money(einvCalc.vat)}</td></tr>
        <tr class="tot"><td>الإجمالي شامل الضريبة</td><td class="n">${money(einvCalc.gross)}</td></tr>
      </tbody>
    </table>
    <div class="box" style="font-size:10px;color:#777">${einvIsStd ? 'فاتورة ضريبية (B2B) تحوي بيانات البائع والمشتري كاملة' : 'فاتورة ضريبية مبسّطة (B2C)'} متوافقة مع المرحلة الأولى للفوترة الإلكترونية (رمز QR بترميز TLV: اسم البائع، الرقم الضريبي، التاريخ والوقت، الإجمالي، وقيمة الضريبة). الربط المعتمد للمرحلة الثانية يتطلب شهادة رقمية وتكامل بوابة «فاتورة» من هيئة الزكاة والضريبة والجمارك.</div>`;
    const ok = printA4(org, einvIsStd ? 'فاتورة ضريبية' : 'فاتورة ضريبية مبسّطة', 'البائع: ' + (einvSeller || '—') + ' · الرقم الضريبي: ' + (einvSellerVat || '—'), body, { invTpl: tenantBrand(org).invoiceTpl });   // v56.0 قالب فاتورة المنشأة
    if (!ok) return say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
    if (!einvF.invNo.trim() && canPost) commitOrg(d => ({ ...d, einvSeq: (d.einvSeq || 0) + 1 }), { actionType: 'create', targetType: 'tax_settings', targetId: 'einvSeq', need: 'post', title: 'إصدار ' + (einvIsStd ? 'فاتورة ضريبية' : 'فاتورة مبسّطة'), details: einvNo }).catch(() => { });  // v15.11: لا يزيد التسلسل لدور «عرض فقط»
  };

  // ===== م5: الأصول الثابتة =====
  const saveAst = async () => {
    const f = astF;
    if (!f.name.trim()) return say('أدخل اسم الأصل', 'no');
    if (periodLocked(org, f.buyDate)) return say('تاريخ الشراء في شهر مقفل — ' + LOCK_MSG(f.buyDate), 'no');
    const cost = Number(f.cost) || 0;
    if (cost <= 0) return say('أدخل تكلفة الأصل', 'no');
    if (!(Number(f.lifeYears) > 0)) return say('أدخل العمر الإنتاجي بالسنوات', 'no');
    const salv = Number(f.salvage) || 0; if (salv < 0 || salv >= cost) return say('القيمة المتبقية يجب أن تكون أقل من التكلفة', 'no');
    const rec = { id: f.id || uid('as'), name: f.name.trim(), cost, buyDate: f.buyDate || today(), lifeYears: Number(f.lifeYears), fund: f.fund || 'none', note: f.note || '',
      ...(f.depMethod && f.depMethod !== 'sl' ? { depMethod: f.depMethod } : {}), ...(salv > 0 ? { salvage: salv } : {}), ...(f.branchId ? { branchId: f.branchId } : {}) };   // v56.43 (E8.1) مركز التكلفة اختياري   // v49.4 طريقة الإهلاك والقيمة المتبقية
    // v56.162 (FA-01/FA-07): تُحفظ مراجعات التقدير كما هي، وتاريخ الجاهزية (حين المفتاح مفعّل؛ وإلا يبقى المحفوظ)
    { const pv = f.id ? (org.assets || []).find(x => x.id === f.id) : null; if (pv && pv.revs && pv.revs.length) rec.revs = pv.revs;
      const iu = faRevOn(org) ? String(f.inUse || '') : String((pv && pv.inUse) || ''); if (iu) rec.inUse = iu;
      if (faRevOn(org)) { const fe = faEditErr(org, pv, rec, today().slice(0, 7)); if (fe) return say(fe, 'no'); }
      // v56.164 (FA-02): الفئة وتاريخ نهاية الإيجار في السجل فقط — تُحفظ من النموذج حين المفتاح مفعّل، وإلا يبقى المحفوظ
      const src = faCatOn(org) ? f : (pv || {}); if (src.cat && faCats(org).some(c => c.id === src.cat)) rec.cat = src.cat;
      const le = String(src.leaseEnd || ''); if (rec.cat && (faCatOf(org, rec) || {}).lease && le) rec.leaseEnd = le; 
      // v56.165 (FA-04): أصل من فاتورة مورد (آجل)
      if (rec.fund === 'inv') { rec.invId = faTradeOn(org) ? (f.invId || '') : ((pv && pv.invId) || ''); const ie = faInvErr(org, ops, rec); if (ie) return say(ie, 'no'); } }
    // v56.48 (قرار المالك): نقل الأصل بين مراكز التكلفة «من شهر النقل فصاعدًا» — سجل brHist يُحفظ ولا يُمحى
    const prevA = f.id ? (org.assets || []).find(x => x.id === f.id) : null; const bh0 = assetBrSave(org, prevA, rec.branchId, today().slice(0, 7)); if (bh0.err) return say(bh0.err, 'no');
    let bhErr = '';
    if (await commitOrg(d => { let r2 = rec; if (f.id) { const bh = assetBrSave(d, (d.assets || []).find(x => x.id === f.id), rec.branchId, today().slice(0, 7)); if (bh.err) { bhErr = bh.err; return d; } if (bh.brHist) r2 = { ...rec, brHist: bh.brHist }; }
      return { ...d, assets: f.id ? (d.assets || []).map(x => x.id === f.id ? r2 : x) : [...(d.assets || []), r2] }; }, {
      actionType: f.id ? 'update' : 'create', targetType: 'fixed_asset', targetId: rec.id,
      need: f.id ? 'edit' : 'post', title: f.id ? 'عدّل أصلاً ثابتاً (أُعيد اشتقاق إهلاكه)' : 'سجّل أصلاً ثابتاً',
      details: rec.name + ' · ' + money(cost) + ' · ' + rec.lifeYears + ' سنة'
    }) === false) return;
    if (bhErr) return say(bhErr, 'no');
    setAstF(null); say('حُفظ الأصل — قيود الشراء والإهلاك تولّدت تلقائياً ✓');
  };

  // القيمة الدفترية عند تاريخ محدد (لمعاينة الربح/الخسارة قبل التأكيد) — يطابق منطق المحرك تمامًا
  const assetBookAt = (a, dateStr) => assetDispBook(a, ops, dateStr);   // v56.163 (FA-08): يطابق قيد البيع في المحرك (مع الهبوط)
  const saveDispose = async () => {
    const f = dspF;
    const a = (org.assets || []).find(x => x.id === f.id);
    if (!a) return setDspF(null);
    if (!f.disposedDate) return say('أدخل تاريخ البيع/الاستبعاد', 'no');
    if (f.disposedDate < a.buyDate) return say('تاريخ الاستبعاد قبل تاريخ الشراء', 'no');
    if (f.disposedDate > today()) return say('لا يمكن استبعاد أصل بتاريخ مستقبلي', 'no');
    if (periodLocked(org, f.disposedDate)) return say('تاريخ الاستبعاد في شهر مقفل — ' + LOCK_MSG(f.disposedDate), 'no');
    let salePrice = Number(f.salePrice) || 0;
    const rec = { ...a, disposedDate: f.disposedDate, salePrice, saleFund: f.saleFund || '1201' };
    ['saleVat', 'saleTax', 'buyer', 'buyerVat', 'saleInvNo', 'deemedVat'].forEach(k => { delete rec[k]; });
    // v56.165 (FA-05، قرار المالك بعد رأي أخصائي الضريبة): البيع بمقابل خاضع 15% ما لم يُختر استثناء مسبَّب؛ بلا مقابل: يُختار السبب
    if (faTradeOn(org) && a.fund !== 'none') {
      if (salePrice > 0) { const md = f.saleTax || 'std'; if (md === 'std' && f.incl !== 'y' && f.incl !== 'n') return say('حدد: هل سعر البيع شامل الضريبة؟', 'no');
        const sv = faSaleVat(org, salePrice, f.incl === 'y', md); salePrice = sv.net; Object.assign(rec, { salePrice: sv.net, saleTax: md, ...(sv.vat > 0 ? { saleVat: sv.vat } : {}) });
        if (String(f.buyer || '').trim()) rec.buyer = f.buyer.trim(); if (String(f.buyerVat || '').trim()) rec.buyerVat = f.buyerVat.trim(); if (String(f.saleInvNo || '').trim()) rec.saleInvNo = f.saleInvNo.trim();
        if (md === 'std' && !rec.saleInvNo) return say('أدخل رقم الفاتورة الصادرة للمشتري', 'no'); }
      else { if (!f.noPay) return say('اختر سبب الاستبعاد بلا مقابل', 'no'); rec.saleTax = f.noPay;
        if (f.noPay === 'gift' && f.inDed === 'y') { const rate = (Number((org.taxCfg || {}).rate) || 15) / 100; rec.deemedVat = Math.round((Number(a.cost) || 0) * rate * 100) / 100; }
        if (f.noPay === 'gift' && f.inDed !== 'y' && f.inDed !== 'n') return say('حدد: هل خُصمت ضريبة مدخلات الأصل عند شرائه؟', 'no'); } }
    if (await commitOrg(d => ({ ...d, assets: (d.assets || []).map(x => x.id === f.id ? rec : x) }), {
      actionType: 'update', targetType: 'fixed_asset', targetId: a.id,
      need: 'edit', title: 'سجّل بيع/استبعاد أصل ثابت', details: a.name + ' · سعر البيع ' + money(salePrice) + ' · ' + f.disposedDate
    }) === false) return;
    setDspF(null);
    // v15.12: الأصل «بلا قيد شراء» (none) لا تكلفةَ له في الدفاتر، فلا يُولَّد قيد بيع تلقائي — ننبّه المحاسب لتسجيله يدويًا (اتساقًا مع سياسة v15.11).
    const autoJournal = a.fund && a.fund !== 'none' && (Number(a.cost) || 0) > 0;
    say(autoJournal
      ? 'سُجّل الاستبعاد — قيد الإقفال والربح/الخسارة تولّد تلقائياً ✓'
      : 'سُجّل الاستبعاد. تنبيه: هذا أصل «بلا قيد شراء» فلن يُولَّد قيد بيع تلقائيًا — سجّل قيد المقبوض والربح/الخسارة يدويًا ⚠', autoJournal ? '' : 'no');
  };
  const undoDispose = async (id) => {
    const a = (org.assets || []).find(x => x.id === id); if (!a) return;
    const rec = { ...a }; ['disposedDate', 'salePrice', 'saleFund', 'saleVat', 'saleTax', 'buyer', 'buyerVat', 'saleInvNo', 'deemedVat'].forEach(k => { delete rec[k]; });   // v56.165
    if (await commitOrg(d => ({ ...d, assets: (d.assets || []).map(x => x.id === id ? rec : x) }), {
      actionType: 'update', targetType: 'fixed_asset', targetId: id,
      need: 'edit', title: 'ألغى بيع/استبعاد أصل ثابت', details: a.name
    }) === false) return;
    say('أُلغي الاستبعاد — عاد الأصل نشطاً وأُعيد احتساب إهلاكه ✓');
  };

  // ===== م5: التسوية البنكية — v15.20: لكل بنك (التجميعي أو بنك فرع) تسويته المستقلة =====
  const brBanks = branchBanks(org);
  const bankLabel = (code) => code === '1201' || !code ? 'البنك التجميعي' : ((brBanks.find(x => x.code === code) || {}).name || ('حساب ' + code));
  const bankBookAt = (d) => stBookAt(A.entries, brAcc, d);   // v56.61 (BANK-H-07) في المحرك بالحساب نفسه
  const bankMoves = A.entries
    .filter(e => e.lines.some(l => l.code === brAcc))
    .slice(0, 60)
    .map(e => ({ ...e, bankD: sum(e.lines.filter(l => l.code === brAcc), l => l.debit), bankC: sum(e.lines.filter(l => l.code === brAcc), l => l.credit) }));
  const saveBankRec = async () => {
    const stmt = Number(brF.stmt) || 0;
    const book = bankBookAt(brF.date);
    const diff0 = Math.round((stmt - book) * 100) / 100;
    if (brOn(org)) { const er = brSaveErr(diff0, brF.note); if (er) return say(er + ' في خانة الملاحظة', 'no'); }   // v56.149 (BK-05): النموذج السريع يتبع الضوابط نفسها
    const rec = { id: uid('br'), date: brF.date || today(), acc: brAcc, stmtBalance: stmt, bookBalance: book, bookFingerprint: brFingerprint(A.entries, brAcc, brF.date || today()),
      diff: diff0, note: brF.note || '', by: me?.name || '', at: nowISO(), ...(brOn(org) ? { v: 2, status: 'pending', byId: me?.id || '', ...(Math.abs(diff0) > 0.009 ? { diffReason: String(brF.note).trim().slice(0, 300) } : {}) } : {}) };
    if (await commit(d => ({ ...d, bankRecs: [rec, ...(d.bankRecs || [])] }), {
      actionType: 'create', targetType: 'bank_rec', targetId: rec.id,
      need: 'post', title: 'وثّق تسوية بنكية', details: bankLabel(brAcc) + ' · ' + rec.date + ' · كشف ' + money(stmt) + ' · دفتر ' + money(book) + ' · فرق ' + money(rec.diff)
    }) === false) return;
    setBrF({ date: today(), stmt: '', note: '' }); say('وُثّقت تسوية ' + bankLabel(brAcc) + ' — عالج الفرق بقيد يدوي إن لزم ✓');
  };
  // آخر تسوية للبنك المختار نفسه (سجلات قديمة بلا acc تُعامل كتجميعي)
  const lastRec = (ops.bankRecs || []).find(r => brLive(r) && (r.acc || '1201') === brAcc);   // v56.149: الملغاة لا تُعدّ

  // ===== v16.7: وسيط الشبكة تحت التسوية + رفع كشف البنك والمطابقة =====
  const pcCfgUi = org.posClearing || {};
  const clrAcc = posClrOf(brAcc);
  const clrBal = (() => { const a = A.accounts.find(x => x.code === clrAcc); return a ? Math.round(a.balance * 100) / 100 : 0; })();
  const canEditMe = capOK(me?.role, 'edit');
  const [pcF, setPcF] = useState(() => ({ enabled: !!pcCfgUi.enabled, from: pcCfgUi.from || isoD(new Date()).slice(0, 7) }));
  const savePc = async () => {
    if (pcF.enabled && !pcF.from) return say('حدد الشهر الذي يسري منه الوسيط', 'no');
    const ok = await commitOrg(d => ({ ...d, posClearing: { enabled: !!pcF.enabled, from: pcF.from } }), {
      actionType: 'update', targetType: 'settings', targetId: 'posClearing', need: 'edit',
      title: pcF.enabled ? 'فعّل وسيط الشبكة تحت التسوية' : 'أوقف وسيط الشبكة تحت التسوية',
      details: pcF.enabled ? ('يسري من ' + pcF.from) : ''
    });
    if (ok) say(pcF.enabled ? 'فُعّل وسيط الشبكة — يسري على إغلاقات ' + pcF.from + ' فما بعد ✓' : 'أُوقف وسيط الشبكة — عادت الشبكة تدخل البنك مباشرة');
  };

  const [stF, setStF] = useState(null);        // {name, grid, map} — الكشف المرفوع وخريطته
  const [stMonth, setStMonth] = useState(() => isoD(new Date()).slice(0, 7));
  const [stMatch, setStMatch] = useState(null); // نتيجة المطابقة
  // v56.61 (BANK-H-04): فحص تواريخ الكشف كله — ترتيب يوم/شهر أو شهر/يوم من كل السطور، والسطور بتاريخ غير صالح أو هجري تُذكر بأرقامها
  const stScan = useMemo(() => (stF ? stDateScan(stF.grid, stF.map) : null), [stF]);
  const stMapO = stF ? { ...stF.map, order: stScan ? stScan.order : 'dmy' } : null;
  const stPick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try {
      let grid;
      // v56.126: نوع الملف من بايتاته لا من امتداده — PDF وxls القديم والملف الثنائي تُرفض برسالة واضحة بدل رموز مشوّهة
      const kind = stFileKind(new Uint8Array(await f.slice(0, 8).arrayBuffer()));
      if (kind === 'pdf') return say('ملف PDF لا يمكن قراءته هنا — صدّر الكشف من بنكك بصيغة Excel (xlsx) أو CSV أو MT940 وارفعه', 'no');
      if (kind === 'ole') return say('هذا Excel قديم (.xls) — احفظه بصيغة xlsx أو CSV وأعد رفعه', 'no');
      if (kind === 'zip' && !/\.xlsx$/i.test(f.name)) return say('الملف مضغوط وليس xlsx صريحًا — غيّر امتداده إلى .xlsx إن كان Excel، أو صدّر الكشف CSV', 'no');
      if (/\.xlsx$/i.test(f.name) && kind !== 'zip') return say('الملف بامتداد xlsx لكنه ليس Excel حقيقيًا — صدّره من البنك مرة أخرى', 'no');
      if (kind !== 'zip' && !/\.(csv|txt|sta|mt940|940)$/i.test(f.name)) return say('صيغة غير مدعومة — المدعوم: xlsx وCSV وMT940 (.sta/.txt)', 'no');
      if (kind !== 'zip') {
        const txt = await f.text();
        if (stBinaryText(txt)) return say('الملف ثنائي وليس نصًا (CSV/MT940) — تأكد من نوعه وصدّره من بنكك بصيغة Excel أو CSV', 'no');
        const mt = parseMt940(txt);
        if (mt) {   // v32.2: كشف MT940 — يُحوَّل لجدول بأعمدة معروفة مع الرصيدين الافتتاحي والختامي من البنك نفسه
          grid = [['التاريخ', 'البيان', 'مدين', 'دائن', 'المرجع'], ...mt.lines.map(l => [l.date, l.desc, l.amount < 0 ? -l.amount : '', l.amount > 0 ? l.amount : '', l.ref])];
          setStMatch(null); setFullM(null);
          setStF({ name: f.name, grid, map: { date: 0, desc: 1, debit: 2, credit: 3, amount: -1, start: 1 }, auto: true, mt940: { account: mt.account, open: mt.open, close: mt.close, n: mt.lines.length } });
          return say('قُرئ كشف MT940 ✓ — ' + mt.lines.length + ' حركة' + (mt.close ? ' · الرصيد الختامي ' + money(mt.close.amount) + ' في ' + mt.close.date : ''));
        }
        grid = parseCsvGrid(txt);
      } else grid = await parseXlsxGrid(await f.arrayBuffer());
      if (!grid || grid.length < 2) return say('الملف فارغ أو غير مقروء — جرّب تصديره CSV من بنكك', 'no');
      const map = detectStmtMap(grid);
      setStMatch(null); setFullM(null);
      setStF({ name: f.name, grid, map: map || { date: 0, credit: -1, debit: -1, amount: 1, desc: -1, start: 1 }, auto: !!map });
      // v56.126: شهر الكشف — إن لم يكن في الشهر المختار حركات يُختار آخر شهر في الملف (والرسالة تقول ذلك)
      // v56.133 (توصية رئيس المحاسبين): لا تبديل تلقائي لشهر المطابقة — تحذير بنطاق الكشف وزر للانتقال، فلا مطابقة لفترة لم تُقصد
      let monthNote = '';
      if (map) { const rg = stRange(grid, { ...map, order: stDateScan(grid, map).order }); if (rg.n) monthNote = ' — يغطي الكشف من ' + rg.min + ' إلى ' + rg.max + (rg.months[stMonth] ? '' : '؛ لا حركات في شهر المطابقة المختار (' + stMonth + ') — اختر شهرًا ضمن الكشف'); }
      const scn = map ? stDateScan(grid, map) : null, nBad = scn ? scn.bad.length : 0, nSum = scn && scn.other ? scn.other.length : 0;
      say(map ? 'قُرئ الكشف (' + (grid.length - map.start) + ' سطراً) وتعرّفت على أعمدته تلقائياً ✓' + monthNote + (nBad ? ' — ' + nBad + ' سطر بتاريخ غير صالح لم يُقرأ' : '') + (nSum ? ' — ' + nSum + ' سطر ملخّص مستبعد (رصيد افتتاحي/إجمالي)' : '') + (nBad || nSum ? ' (التفاصيل تحت الملف)' : '') : 'قُرئ الكشف — حدّد الأعمدة يدوياً ثم اضغط «طابق»', (nBad || nSum || (map && map.ambig && map.ambig.length)) ? 'no' : undefined);
    } catch (err) {
      console.error('[كشف البنك] تعذّرت قراءة الملف', f.name, err);   // v56.126: لا فشل صامت
      say('تعذّرت قراءة الملف — إن كان Excel قديماً (.xls) فاحفظه بصيغة CSV أو xlsx وأعد رفعه', 'no');
    }
  };
  // v56.126: حراسة مشتركة للزرين — الأعمدة محدّدة والشهر صالح، وكل فشل يظهر للمستخدم ويُسجَّل (كان استثناء الشهر الفارغ صامتًا)
  const stGuard = () => {
    if (!stF) { say('ارفع ملف كشف البنك أولاً', 'no'); return false; }
    const mp = stF.map || {};
    if (!(mp.date >= 0) || !(mp.credit >= 0 || mp.debit >= 0 || mp.amount >= 0)) { say('حدّد عمود التاريخ وعمود المبلغ (أو الإيداع/السحب) من الخانات أسفل الملف أولًا', 'no'); return false; }
    if (mp.ambig && mp.ambig.length && !stF.confirmed) { say('أكّد ربط أعمدة الإيداع/السحب المستنتج من الترويسة أولًا (البطاقة تحت الملف)', 'no'); return false; }
    if (!stMonthOk(stMonth)) { say('اختر «شهر المطابقة» أولًا (شهر وسنة صالحان)', 'no'); return false; }
    return true;
  };
  const stRng = useMemo(() => (stF && stScan ? stRange(stF.grid, stMapO) : null), [stF, stScan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const stEmptyMsg = () => stRng && stRng.n ? ('لا توجد حركات في الكشف لشهر ' + stMonth + ' — الكشف يغطي من ' + stRng.min + ' إلى ' + stRng.max + '؛ اختر شهرًا ضمنه') : ('لم تُقرأ أي حركة من الكشف — راجع أعمدة التاريخ والمبلغ وصيغة التواريخ');
  const stRun = () => {
    if (!stGuard()) return;
    try {
      const res = stNetMatch(org, ops, stF.grid, stMapO, stMonth, brAcc);   // v56.61 (BANK-H-07) المنطق نفسه في المحرك
      setStMatch(res);
      setClsAmt(String(res.matchedTotal || ''));
      if (!res.depCount) say(stEmptyMsg(), 'no');
    } catch (err) { console.error('[مطابقة الشبكة] فشلت', err); say('تعذّرت مطابقة الشبكة: ' + (err && err.message ? err.message : 'خطأ غير معروف'), 'no'); }
  };
  // v31.4 — مطابقة شاملة: كل سطر في الكشف (إيداع/سحب) مقابل قيود هذا البنك بالمبلغ والتاريخ (±5 أيام)
  const [fullM, setFullM] = useState(null);
  const [stmtEnd, setStmtEnd] = useState('');   // v39.1 رصيد الكشف آخر الشهر (يُملأ تلقائيًا من MT940)
  // v39.1 — مذكرة التسوية البنكية بالصيغة المعيارية: الكشف ± البنود المعلقة = الدفتر ± غير المقيد
  const recStmt = (M) => stRecMemo(M, stmtEnd, stF && stF.mt940);   // v56.61 (BANK-H-07) في المحرك
  const printRec = () => { const R = recStmt(fullM); if (!R) return; const tr = (a, b, c) => `<tr${c ? ' class="tot"' : ''}><td>${a}</td><td class="n">${b == null ? '—' : money(b)}</td></tr>`;
    printA4(org, 'مذكرة التسوية البنكية — ' + bankLabel(brAcc), 'شهر ' + fullM.month + ' · حتى ' + monthEnd(fullM.month),
      `<table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody>${tr('الرصيد حسب كشف البنك', R.bank)}${tr('يضاف: إيداعات مقيدة لم تظهر في الكشف (في الطريق)', R.dit)}${tr('يطرح: مدفوعات/شيكات مقيدة لم تُصرف بعد', R.oc)}${tr('الرصيد المعدّل حسب البنك', R.adjBank, 1)}
      ${tr('الرصيد حسب الدفاتر', fullM.bookEnd)}${tr('يضاف: إيداعات في الكشف غير مقيدة', R.bin)}${tr('يطرح: سحوبات ورسوم في الكشف غير مقيدة', R.bout)}${tr('الرصيد المعدّل حسب الدفاتر', R.adjBook, 1)}${tr('الفرق', R.diff, 1)}</tbody></table>
      ${fullM.bookUn.length ? `<h3 style="font-size:13px;margin:12px 0 4px">بنود مقيدة لم تظهر في الكشف</h3><table><tbody>${fullM.bookUn.map(b => `<tr><td>${_xe(b.date ?? '')}</td><td>${_xe(b.title)}</td><td class="n">${money(b.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${fullM.bankUn.length ? `<h3 style="font-size:13px;margin:12px 0 4px">حركات في الكشف غير مقيدة</h3><table><tbody>${fullM.bankUn.map(x => `<tr><td>${_xe(x.date ?? '')}</td><td>${_xe(x.desc || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
      <div style="margin-top:30px;display:flex;justify-content:space-between"><span>أعدّه: ${_xe(me?.name || '')}</span><span>راجعه: ................</span><span>اعتمده: ................</span></div>`); };
  const saveRec = async () => { const R = recStmt(fullM); if (!R || R.bank == null) return say('أدخل رصيد الكشف في آخر الشهر أولًا', 'no');
    if (brV) return saveRecV2(R);
    const rec = { id: uid('br'), date: monthEnd(fullM.month), acc: brAcc, stmtBalance: R.bank, bookBalance: fullM.bookEnd, bookFingerprint: brFingerprint(A.entries, brAcc, monthEnd(fullM.month)), diff: R.diff, adjBank: R.adjBank, adjBook: R.adjBook, method: 'full', month: fullM.month,
      outstanding: { book: fullM.bookUn.map(b => ({ date: b.date, title: b.title, amount: b.amount })), bank: fullM.bankUn.map(x => ({ date: x.date, desc: x.desc, amount: x.amount })) }, note: Math.abs(R.diff) < 0.01 ? 'تسوية مكتملة' : 'فرق غير مفسَّر', by: me?.name || '', at: nowISO() };
    const ok = await commit(d => ({ ...d, bankRecs: [rec, ...(d.bankRecs || [])] }), { actionType: 'create', targetType: 'bank_rec', targetId: rec.id, need: 'post', title: 'اعتمد مذكرة تسوية بنكية', details: bankLabel(brAcc) + ' · ' + fullM.month + ' · فرق ' + money(R.diff) });
    if (ok !== false) say('حُفظت مذكرة التسوية لشهر ' + fullM.month + ' ✓'); };
  /* v56.149 (BK-01/04/05/06): تُحفظ «بانتظار الاعتماد» بمعرّفات المعلّق والمطابَق، وسبب الفرق إلزامي، وتسوية الشهر نفسه السارية تُلغى بسبب */
  const saveRecV2 = async (R) => {
    const reason = Math.abs(R.diff || 0) > 0.009 ? (window.prompt('التسوية فيها فرق ' + money(R.diff) + '. اكتب سببه (يظهر في المذكرة والسجل):', '') || '').trim() : '';
    const er = brSaveErr(R.diff, reason); if (er) return say(er, 'no');
    const old = brSame(ops.bankRecs, brAcc, fullM.month); let why = '';
    if (old) { why = (window.prompt('توجد تسوية سارية لـ ' + bankLabel(brAcc) + ' لشهر ' + fullM.month + ' (' + (BR_ST[brStatus(old, A.entries)]) + '). ستُلغى وتحل محلها الجديدة. اكتب السبب:', '') || '').trim(); if (why.length < 3) return say('الاستبدال يحتاج سببًا (3 أحرف على الأقل)', 'no'); }
    const gap = brOpenGap(fullM.ctx, fullM.month, stmtOpen !== '' ? stmtOpen : (stF && stF.mt940 && stF.mt940.open ? stF.mt940.open.amount : ''));
    const rec = { id: uid('br'), v: 2, date: monthEnd(fullM.month), month: fullM.month, acc: brAcc, stmtBalance: R.bank, bookBalance: fullM.bookEnd, bookFingerprint: brFingerprint(A.entries, brAcc, monthEnd(fullM.month)), diff: R.diff, adjBank: R.adjBank, adjBook: R.adjBook, method: 'full',
      cleared: fullM.cleared, manual: fullM.groups.length, outstanding: { book: fullM.bookUn.map(b => ({ id: b.id, date: b.date, title: b.title, amount: b.amount })), bank: fullM.bankUn.map(x => ({ date: x.date, desc: x.desc, amount: x.amount })) },
      ...(gap != null ? { openGap: gap } : {}), ...(reason ? { diffReason: reason.slice(0, 300) } : {}), note: Math.abs(R.diff) < 0.01 ? 'تسوية مكتملة' : 'فرق: ' + reason.slice(0, 120),
      status: 'pending', by: me?.name || '', byId: me?.id || '', at: nowISO() };
    const ok = await commit(d => ({ ...d, bankRecs: [rec, ...(d.bankRecs || []).map(r => old && r.id === old.id ? { ...r, void: { by: me?.name || '', at: nowISO(), reason: 'استُبدلت: ' + why.slice(0, 200), by2: rec.id } } : r)] }),
      { actionType: 'create', targetType: 'bank_rec', targetId: rec.id, need: 'post', title: 'أعدّ مذكرة تسوية بنكية (بانتظار الاعتماد)', details: bankLabel(brAcc) + ' · ' + fullM.month + ' · فرق ' + money(R.diff) + (reason ? ' · السبب: ' + reason : '') + (old ? ' · ألغت ' + old.id + ': ' + why : '') });
    if (ok !== false) say('حُفظت تسوية ' + fullM.month + ' بانتظار اعتماد شخص آخر ✓'); };
  const brDecide = async (r, act) => {
    if (act === 'approve') { if (!canApproveJe(me, { byId: r.byId, by: r.by })) return say('يعتمد التسوية شخص غير من أعدّها، بصلاحية اعتماد القيود', 'no');
      if (brStale(A.entries, r)) return say('تغيّر الرصيد أو حركات الدفتر بعد إعداد التسوية — أعد المطابقة واحفظ تسوية جديدة', 'no');
      let stale = false;
      const ok = await commit(d => {
        const live = (d.bankRecs || []).find(x => x.id === r.id);
        stale = !live || live.status !== 'pending' || !!live.void ||
          live.bookFingerprint !== r.bookFingerprint ||
          brStale(buildAccounting(org, d).entries, live);
        if (stale) return d;
        return { ...d, bankRecs: d.bankRecs.map(x => x.id === r.id ?
          { ...x, status: 'approved', approvedBy: me?.name || '', approvedById: me?.id || '', approvedAt: nowISO() } : x) };
      }, { skip: () => stale, actionType: 'approve', targetType: 'bank_rec', targetId: r.id, need: 'post', title: 'اعتمد تسوية بنكية', details: bankLabel(r.acc) + ' · ' + brMonth(r) + ' · فرق ' + money(r.diff) });
      if (stale) return say('تغيرت التسوية أو الحركات. حدّث البيانات وأعد المطابقة', 'no');
      return ok;
    }
    const why = (window.prompt('سبب إلغاء تسوية ' + bankLabel(r.acc) + ' لشهر ' + brMonth(r) + ' (تبقى ظاهرة مشطوبة):', '') || '').trim(); if (why.length < 3) return say('الإلغاء يحتاج سببًا (3 أحرف على الأقل)', 'no');
    return commit(d => ({ ...d, bankRecs: (d.bankRecs || []).map(x => x.id === r.id && !x.void ? { ...x, void: { by: me?.name || '', byId: me?.id || '', at: nowISO(), reason: why.slice(0, 300) } } : x) }), { actionType: 'void', targetType: 'bank_rec', targetId: r.id, need: 'post', title: 'ألغى تسوية بنكية', details: bankLabel(r.acc) + ' · ' + brMonth(r) + ' · ' + why }); };
  const [fixAcc, setFixAcc] = useState({});
  const [stKinds, setStKinds] = useState({});   // v56.127: {i: {acc, kind, src}} اقتراح القاعدة أو التعلّم لكل سطر
  const [grpAcc, setGrpAcc] = useState({});     // v56.127: حساب كل مجموعة (يُملأ من اقتراح أول سطر فيها)
  const stLines = () => stLinesOf(stF.grid, stMapO);   // v56.61 (BANK-H-07)
  const stFull = () => {
    if (!stGuard()) return;
    try { stFullRun(); } catch (err) { console.error('[المطابقة الشاملة] فشلت', err); say('تعذّرت المطابقة الشاملة: ' + (err && err.message ? err.message : 'خطأ غير معروف'), 'no'); }
  };
  const brV = brOn(org);   // v56.149 (BK-01..06)
  const [brMan, setBrMan] = useState([]);   // مطابقات يدوية: [{bank: [keys], book: [ids]}]
  const [brSel, setBrSel] = useState({ bank: [], book: [] });
  const [stmtOpen, setStmtOpen] = useState('');
  const brRun = (man) => { const ctx = brContext(ops.bankRecs, A.entries, brAcc, stMonth); const M = brMatch(A.entries, stLines(), stMonth, brAcc, ctx, (man || []).filter(g => g.month === stMonth && g.acc === brAcc)); /* اليدوية لشهرها وبنكها فقط */ M.ctx = ctx; return M; };
  const brSetMan = (man) => { setBrMan(man); setBrSel({ bank: [], book: [] }); if (!stGuard()) return; const M = brRun(man);
    if (stmtLinkOn(org)) { const K = stmtKeys(stLines(), brAcc); M.bankUn.forEach(x => { const je = stmtLinked(ops.journalManual, K[x.i]); if (je) x.linked = je.status === 'pending' ? 'قيد بانتظار الاعتماد' : 'مقيَّد بقيد'; }); }
    setFullM(M); if (M.bad.length) say('مطابقة يدوية لم تعد صالحة (تغيّر مبلغ أو طوبق البند) — أُسقطت', 'no'); };
  const brChq = (x) => { if (!brV || !(org.chequeV && org.chequeV.on)) return null; const h = brChqHint(ops.cheques, x); if (!h.length) return null;   // v56.150 (BK-08)
    return <span className="badge b-sky" data-br-chq style={{ marginInlineStart: 6 }} title={h.map(q => q.party).join('، ')}>{h.length > 1 ? h.length + ' شيكات بالمبلغ' : 'شيك ' + h[0].no + ' · ' + (CHQ_ST[h[0].status] || {}).ar}</span>; };
  const brPickT = (k, id) => setBrSel(s => ({ ...s, [k]: s[k].includes(id) ? s[k].filter(x => x !== id) : [...s[k], id] }));
  const brSelSum = (k) => Math.round((k === 'bank' ? (fullM ? fullM.bankUn : []).filter(x => brSel.bank.includes(x.key)) : (fullM ? fullM.bookUn : []).filter(b => brSel.book.includes(b.id))).reduce((t, x) => t + x.amount, 0) * 100) / 100;
  const stFullRun = () => {
    if (brV) { setStmtOpen(''); setBrSel({ bank: [], book: [] }); }
    const M = brV ? brRun(brMan) : stFullMatch(A.entries, stLines(), stMonth, brAcc);   // v56.61 (BANK-H-07) المنطق نفسه في المحرك · v56.149 بالمحمول والمطابقة اليدوية
    if (stmtLinkOn(org)) { const K = stmtKeys(stLines(), brAcc); M.bankUn.forEach(x => { const je = stmtLinked(ops.journalManual, K[x.i]); if (je) x.linked = je.status === 'pending' ? 'قيد بانتظار الاعتماد' : 'مقيَّد بقيد'; }); }   // v56.102 ت1
    setFullM(M);
    const sug = {}; const kinds = {}; const learned = stmtRulesOn(org) ? stmtLearn(ops.journalManual, brAcc, 3, 2, stmtBatchCfg(org).learnIndependent) : {};   // v56.127: التعلّم من قيود الكشف السابقة (تحت مفتاح القواعد نفسه)
    M.bankUn.forEach(x => { if (stmtRulesOn(org)) { const S = stmtSuggest(x, org.stmtRules, learned); kinds[x.i] = S; sug[x.i] = S.acc || suggestAcc(x); } else sug[x.i] = suggestAcc(x); });
    setStKinds(kinds); setGrpAcc({}); setFixAcc(sug);   // v56.108 ت6: قواعد المحاسب أولًا ثم الاقتراح القديم
    if (!M.bank) say(stEmptyMsg(), 'no');
  };
  const accOpts = A.accounts.filter(a => !a.susp && !a.off && a.code !== brAcc && !a.cash && a.kind !== 'equity');
  const suggestAcc = (x) => { const t = String(x.desc || ''); const find = (re) => (A.accounts.find(a => re.test(a.name || '')) || {}).code;
    if (/رسوم|عمولة|عمولات|fee|charge|commission/i.test(t)) return find(/رسوم بنك|عمولات بنك|مصاريف بنك/) || '5901';
    if (/رواتب|salary|payroll|wps/i.test(t)) return '2201';
    if (/زكاة/i.test(t)) return '';
    if (/ضريبة|zatca|vat/i.test(t)) return x.amount < 0 ? '2302' : '';   // v36.1: سداد الإقرار من الحساب الوسيط
    return ''; };
  const postFix = async (x) => {
    const code = fixAcc[x.i]; if (!code) return say('اختر الحساب المقابل', 'no');
    if (periodLocked(org, x.date)) return say(LOCK_MSG(x.date), 'no');
    const stKey = stmtLinkOn(org) ? stmtKeys(stLines(), brAcc)[x.i] : '';   // v56.102 ت1: لا قيد ثانٍ لسطر له قيد قائم أو ينتظر الاعتماد
    if (stKey && stmtLinked(ops.journalManual, stKey)) return say('هذا السطر له قيد قائم أو بانتظار الاعتماد — لن يُنشأ قيد ثانٍ', 'no');
    const a = Math.abs(x.amount);
    const rec = { id: uid('jm'), date: x.date, ...(stKey ? { stmtKey: stKey } : {}), title: 'من كشف ' + bankLabel(brAcc) + ': ' + (x.desc || (x.amount > 0 ? 'إيداع' : 'سحب')), opening: false, by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me), src: 'bank-stmt',
      lines: x.amount > 0 ? [{ code: brAcc, debit: a, credit: 0 }, { code, debit: 0, credit: a }] : [{ code, debit: a, credit: 0 }, { code: brAcc, debit: 0, credit: a }] };
    const ok = await commit(d => (stKey && stmtLinked(d.journalManual, stKey)) ? d : ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'قيد من كشف البنك', details: bankLabel(brAcc) + ' · ' + x.date + ' · ' + money(x.amount) + ' · ' + (x.desc || '') });
    if (ok) { say(rec.status === 'pending' ? 'أُرسل القيد للاعتماد ✓ — يظهر في المطابقة بعد اعتماده' : 'قُيّد ✓ — أعد المطابقة لتحديث الأرصدة'); setFullM(m => m ? { ...m, bankUn: m.bankUn.filter(y => y.i !== x.i), fixed: [...(m.fixed || []), x] } : m); }
  };
  // v56.127 — تجهيز قيود مجموعة أسطر بنمط واحد بضغطة وتأكيد: القيد نفسه كزر «قيّد» لكل سطر (يمر بالاعتماد القائم jeAutoSt) في عملية حفظ واحدة. لا يُرحَّل شيء بلا هذا التأكيد.
  const GRP_MAX = 200;
  const grpBusy = useRef(false);   // لا ضغط مزدوج أثناء الحفظ
  const grpCode = (g) => { if (grpAcc[g.key] !== undefined) return grpAcc[g.key]; const s = new Set(fullM.bankUn.filter(y => g.idx.includes(y.i)).map(y => fixAcc[y.i] || '')); return s.size === 1 ? [...s][0] : ''; };   // اقتراحات متباينة داخل المجموعة ⇒ لا حساب مفترض
  const postGroup = async (g) => {
    if (grpBusy.current) return;
    const code = grpCode(g);
    if (!code) return say('اختر الحساب المقابل للمجموعة', 'no');
    if (!accOpts.some(a => String(a.code) === String(code))) return say('الحساب المختار غير صالح للقيد من الكشف — اختر حسابًا من القائمة', 'no');
    const all = fullM.bankUn.filter(y => g.idx.includes(y.i));
    const keys = stmtLinkOn(org) ? stmtKeys(stLines(), brAcc) : {};
    const ok1 = all.filter(y => !periodLocked(org, y.date) && !(keys[y.i] && stmtLinked(ops.journalManual, keys[y.i])) && !y.linked);
    const bcfg = stmtBatchCfg(org), plan = stmtBatchPlan(bcfg, jeOwner(me), GRP_MAX, ok1.map(y => y.amount));   // v56.141: سقف العدد لغير المالك + تجهيز معلّق قسرًا (دائمًا/فوق حد المبلغ) — مُطفأة افتراضيًا
    const use = ok1.slice(0, plan.n), skipped = all.length - use.length;
    if (!use.length) return say('لا أسطر صالحة للتجهيز في هذه المجموعة (فترة مقفلة أو لها قيد قائم)', 'no');
    const tot = Math.round(use.reduce((t, y) => t + y.amount, 0) * 100) / 100;
    const kinds = [...new Set(use.map(y => String(y.desc || '').replace(/\s+/g, ' ').trim()))];   // أوصاف مختلفة داخل المجموعة (الأرقام قد تخفي جهات مختلفة) — تُعرض للتأكيد
    if (!window.confirm(TX('تجهيز ' + use.length + ' قيدًا من كشف البنك بمجموع ' + money(tot) + ' ر.س على الحساب ' + code + '؟\nأوصاف مختلفة في المجموعة: ' + kinds.length + (kinds.length > 1 ? ' — أمثلة:\n• ' + kinds.slice(0, 5).map(k => k.slice(0, 70)).join('\n• ') : '') + '\n' + (plan.forcePending ? (plan.why === 'always' ? 'إعداد المنشأة: الدفعة الجماعية تُجهَّز بانتظار اعتماد شخص آخر ولو كنت المالك.' : 'المجموع ' + money(plan.total) + ' فوق حد الدفعة ' + money(bcfg.maxAmount) + ' ⇒ تُجهَّز بانتظار اعتماد شخص آخر.') + ' يلزم وجود معتمد آخر.' : 'تمر بالاعتماد القائم كأي قيد من الكشف ولا يُعدَّل الكشف.') + (skipped ? '\nسيُتخطّى ' + skipped + ' سطرًا (مقفل/له قيد/فوق ' + GRP_MAX + ').' : '')))) return;
    const batchId = uid('bt');   // v56.133: معرّف دفعة مشترك يتيح تقرير الدفعة ومراجعتها كوحدة
    const recs = use.map(x => { const a = Math.abs(x.amount), stKey = keys[x.i] || '';
      return { id: uid('jm'), batchId, date: x.date, ...(stKey ? { stmtKey: stKey } : {}), title: 'من كشف ' + bankLabel(brAcc) + ': ' + (x.desc || (x.amount > 0 ? 'إيداع' : 'سحب')), opening: false, by: me?.name || '', createdAt: nowISO(), ...(plan.forcePending ? { status: 'pending', byId: me?.id || '' } : jeAutoSt(me)), src: 'bank-stmt', bank: brAcc,
        lines: x.amount > 0 ? [{ code: brAcc, debit: a, credit: 0 }, { code, debit: 0, credit: a }] : [{ code, debit: a, credit: 0 }, { code: brAcc, debit: 0, credit: a }] }; });
    const done = new Set(use.map(y => y.i));
    grpBusy.current = true;
    const srcCnt = {}; use.forEach(y => { const S = stKinds[y.i] || {}; const k = grpAcc[g.key] !== undefined ? 'يدوي' : (S.src === 'rule' ? 'قاعدة' : S.src === 'learn' ? 'تعلّم' : 'اقتراح قديم'); srcCnt[k] = (srcCnt[k] || 0) + 1; });
    const src = Object.entries(srcCnt).map(([k, v]) => k + ' ×' + v).join('، ');   // المصدر لكل سطر لا لأول سطر فقط
    const amts = use.map(y => Math.abs(y.amount)), idsTxt = (() => { const t = recs.map(r => r.id).join('،'); return t.length > 2800 ? t.slice(0, 2800) + ' … (+' + recs.length + ' قيدًا، راجع batchId)' : t; })();
    let res; try {
      // يُعاد فحص التكرار داخل المحوّل على أحدث الحالة (سطر صار له قيد في الأثناء لا يُكرَّر)
      res = await commit(d => { const fresh = recs.filter(r => !(r.stmtKey && stmtLinked(d.journalManual, r.stmtKey)) && !(d.journalManual || []).some(j => j.id === r.id)); return fresh.length ? { ...d, journalManual: [...fresh, ...(d.journalManual || [])] } : d; },
        { actionType: 'create', targetType: 'journal_entry', targetId: recs[0].id, need: 'post', title: 'قيود جماعية من كشف البنك (' + recs.length + ')', details: 'batchId ' + batchId + ' · ' + bankLabel(brAcc) + ' (' + brAcc + ') · ' + g.sample + ' · المجموع ' + money(tot) + ' (أصغر ' + money(Math.min(...amts)) + ' · أكبر ' + money(Math.max(...amts)) + ') · ← ' + code + ' · المصدر: ' + src + ' · من ' + use[0].date + ' إلى ' + use[use.length - 1].date + ' · الدور: ' + (me?.role || '') + ' · الحالة: ' + (recs[0].status === 'pending' ? 'بانتظار الاعتماد' + (plan.forcePending ? ' (إجبار: ' + (plan.why === 'always' ? 'إعداد «معلّقة دائمًا»' : 'المجموع فوق الحد ' + money(bcfg.maxAmount)) + ')' : '') : 'مرحَّل مباشرة') + (skipped ? ' · تُخطّي ' + skipped + ' (مقفل/له قيد/فوق ' + GRP_MAX + ')' : '') + ' · القيود: ' + idsTxt });
    } finally { grpBusy.current = false; }
    if (res !== false) { say('جُهّز ' + recs.length + ' قيدًا' + (recs[0].status === 'pending' ? ' — بانتظار الاعتماد، لا تدخل الدفاتر قبله' : ' ✓') + ' — أعد المطابقة لتحديث الأرصدة'); setFullM(m => m ? { ...m, bankUn: m.bankUn.filter(y => !done.has(y.i)), fixed: [...(m.fixed || []), ...use] } : m); }
  };
  const [clsAmt, setClsAmt] = useState('');
  const [clsDate, setClsDate] = useState(() => today());
  const postClearingClose = async () => {
    const amt = Math.round((Number(clsAmt) || 0) * 100) / 100;
    if (!(amt > 0)) return say('أدخل مبلغ الإقفال', 'no');
    if (periodLocked(org, clsDate)) return say(LOCK_MSG(clsDate), 'no');
    if (amt > clrBal + 0.01) return say('المبلغ أكبر من رصيد الوسيط الحالي (' + money(clrBal) + ')', 'no');
    const rec = {
      id: uid('jm'), date: clsDate, title: 'إقفال وسيط الشبكة في ' + bankLabel(brAcc) + (stMatch ? ' — مطابقة ' + stMatch.month : ''),
      opening: false, by: me?.name || '', createdAt: nowISO(), ...jeAutoSt(me),
      lines: [{ code: brAcc, debit: amt, credit: 0 }, { code: clrAcc, debit: 0, credit: amt }]
    };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), {
      actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post',
      title: 'قيد إقفال وسيط الشبكة', details: bankLabel(brAcc) + ' · ' + money(amt) + ' ر.س'
    });
    if (ok) { setClsAmt(''); say('أُقفل ' + money(amt) + ' من وسيط الشبكة في ' + bankLabel(brAcc) + ' ✓' + (rec.status === 'pending' ? ' — بانتظار الاعتماد، لا يدخل الدفاتر قبله' : '')); }
  };

  // ===== v8.4: إقفال الفترات =====
  const plCfg = org.periodLocks || {};
  const plLog = plCfg.log || [];
  const canLock = !!ROLES[me?.role]?.admin;
  const prevYm = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return isoD(d).slice(0, 7); })();
  const lockChecks = (m) => {
    const end = m + '-31';
    const cls = (ops.closings || []).filter(c => (c.date || '') <= end);
    return {
      drafts: cls.filter(c => c.status === 'draft' || c.status === 'rejected').length,
      pending: cls.filter(c => c.status === 'submitted').length
    };
  };
  const savePl = async (patch, title, details) => {   // v56.129: يعيد نتيجة الحفظ — القفل/الفتح لا يُعلن قبل نجاحه
    return commitOrg(d => {
      const cur = d.periodLocks || {};
      const log = [{ id: uid('pl'), at: nowISO(), by: me.name, ...patch.logEntry }, ...(cur.log || [])].slice(0, 60);
      return { ...d, periodLocks: { ...cur, lockedThrough: patch.lockedThrough, log } };
    }, { actionType: 'update', targetType: 'period_lock', targetId: 'periodLocks', need: 'edit', title, details: details || '' });
  };
  const doLock = async () => {
    const m = lockTo || prevYm;
    if (plCfg.lockedThrough && m <= plCfg.lockedThrough) return say('المقفل حاليًا يغطي هذا الشهر أصلًا', 'no');
    const g = lockGate(m); if (g) return say(/^لا قفل/.test(g) ? g : 'لا قفل — ' + g, 'no');
    if (!(await opsrAck(m))) return;
    if (await savePl({ lockedThrough: m, logEntry: { action: 'lock', month: m } },
      'أقفل الفترات المحاسبية حتى ' + m, 'قفل تراكمي — كل ما قبله وضمنه محمي من التعديل') === false) return;
    const sn = await freezeSnaps(m);
    setLockTo(''); say('أُقفلت الفترات حتى نهاية ' + m + ' 🔒' + sn, sn.includes('⚠') ? 'no' : undefined);   // v56.129
  };
  /* v56.248 (AC-3/AC-4، قرار المجلس واعتماد المالك 2026-12-14): موانع القفل مجمّعة — يستعملها «القفل» و«إقفال السنة» معًا.
     تُرجع سبب المنع أو ''. o = مستند المنشأة الذي سيُقفل عليه (لإقفال السنة: بعد تفعيله) */
  const lockGate = (m, o = org) => {
    const tb = trCloseBlock(ops, m, o); if (tb) return tb + ' (أعد تقديم الإغلاق أو سجّل الاسترداد من الخزينة)';
    { const sd = sdMonthBlock(ops, m); if (sd.length) return SD_LOCK_MSG(sd.length); }   // v56.232 (D8): مسودات فواتير الموردين غير المرحّلة
    { const pv = fiPayVoidBlock(ops, m); if (pv) return pv; }   // v56.79 (مجلس): يسري دائمًا (الملغى لا يوجد إلا بالثبات)   // v56.78 (قرارا المالك): يسري بلا مفتاح
    { const hb = closeHardBlock(A, ops, m, plCfg.lockedThrough, o); if (hb) return hb; }   // v56.248 (AC-4): يسري دائمًا بلا مفتاح
    const blk = closeLockBlock(o, A, ops, m, plCfg.lockedThrough); if (blk) return 'لا قفل قبل اكتمال قائمة الإقفال — ' + blk;   // v56.20 (E2 — قرار المالك)
    const yeBlk = yeLockBlock(o, m); if (yeBlk) return yeBlk;   // v56.183 YE-AUTO
    return '';
  };
  /** v56.77 (D3): إقرار مسجَّل قبل القفل عند فروق سجلات المخزون المحمية — false = لا قفل */
  const opsrAck = async (m) => {
    // v56.77 (D3 قرار المالك): القراءة من سجلات المخزون مفعّلة وفي الأشهر المقفلة فروق مقابلة مفتوحة على هدر/جرد معتمد أو تحويل مستلم ⇒ تأكيد صريح يُكتب في سجل التدقيق
    const ow = opsrCloseWarn(org, opsrViewStats(), m);
    if (ow.n || ow.stale) {
      const q = ow.stale ? 'تنبيه قبل القفل: ' + OPSR_STALE_MSG + ' (لم تُحمَّل، أو دون اتصال، أو تجاوزت الحد، أو تعذّرت القراءة) — لا يُعرف إن كانت في الأشهر التي ستُقفل فروق مع السجلات المحمية.'
        : 'تنبيه قبل القفل: ' + ow.n + ' سجل مخزون حتى ' + m + ' فيه فرق مفتوح مع سجله المحمي (معتمد/مستلم/مرحّل مختلف، أو زائد، أو بلا سجل أُنشئ في فترة مقفلة) — القائمة في صيانة النظام ← سجلات المخزون المحمية.';
      if (!window.confirm(q + '\nالأرقام من الملف. هل تقفل رغم ذلك؟ (يُسجَّل إقرارك في سجل التدقيق)')) return false;
      const okA = await logAudit({ actionType: 'update', targetType: 'period_lock', targetId: 'opsRecords', userName: me.name, title: ow.stale ? 'أقرّ قفل الفترات دون تحقق المقابلة مع سجلات المخزون المحمية' : 'أقرّ قفل الفترات رغم فروق مقابلة سجلات المخزون',
        details: m + (ow.stale ? ' · المقابلة غير حالية على هذا الجهاز' : ' · ' + ow.n + ' سجلًا: ' + ow.keys.slice(0, 20).join('، ')) });
      // (مراجعة ثانية ج) التأكيد وعدٌ بإقرار مسجَّل — تعذّر التسجيل ⇒ لا قفل
      if (!okA) return say('لم يُقفل: تعذّر تسجيل إقرارك في سجل التدقيق — تحقق من الاتصال وأعد المحاولة', 'no');   // say لا تُرجع قيمة ⇒ لا قفل
    }
    return true;
  };
  /** v32.1: تجميد ميزان كل شهر مقفل لم يُجمَّد بعد (أو أُعيد قفله بعد فتح) مع بصمة قيوده — يُرجع نص النتيجة */
  const freezeSnaps = async (m, o = org) => {
    const AA = buildAccounting(o, ops);
    const todo = snapMonths(AA, m, (ops.ledgerSnaps || []).filter(x => !x.reopened));
    const okSn = !todo.length || await commit(d => ({ ...d, ledgerSnaps: [...(d.ledgerSnaps || []).filter(x => !todo.includes(x.month)), ...todo.map(mm => ({ ...monthLedger(AA, mm), id: uid('ls'), at: nowISO(), by: me.name }))] }),
      { actionType: 'create', targetType: 'period_lock', targetId: 'ledgerSnaps', need: 'edit', title: 'جمّد الدفتر المُرحَّل', details: todo.join('، ') });
    return okSn === false ? ' — ⚠ لكن تعذّر تجميد دفتر ' + todo.length + ' شهر؛ أعد القفل لاحقًا لتجميده' : todo.length ? ' — وجُمّد دفتر ' + todo.length + ' شهر' : '';
  };
  const doUnlock = async () => {
    if (!unReason.trim()) return say('اكتب سبب الفتح الاستثنائي — إلزامي للتوثيق', 'no');
    if (unTo && plCfg.lockedThrough && unTo >= plCfg.lockedThrough) return say('اختر حدًّا أسبق من المقفل الحالي أو اتركه فارغًا لفتح الكل', 'no');
    if (await savePl({ lockedThrough: unTo || '', logEntry: { action: 'unlock', month: unTo || 'فتح كامل', reason: unReason.trim() } },
      'فتح استثنائي للفترات المقفلة', 'السبب: ' + unReason.trim() + (unTo ? ' · الحد الجديد ' + unTo : ' · فُتح الكل')) === false) return;
    // الأشهر المفتوحة تُعلَّم «مفتوحة للتصحيح» — تُجمَّد من جديد عند إعادة القفل، وتبقى الصورة السابقة للمقارنة
    const okRo = await commit(d => ({ ...d, ledgerSnaps: (d.ledgerSnaps || []).map(x => (!unTo || x.month > unTo) ? { ...x, reopened: nowISO(), reopenReason: unReason.trim() } : x) }),
      { actionType: 'update', targetType: 'period_lock', targetId: 'ledgerSnaps', need: 'edit', title: 'علّم الدفاتر المجمّدة المفتوحة', details: unTo || 'الكل' });
    setUnReason(''); setUnTo(''); say(okRo === false ? 'نُفّذ الفتح الاستثنائي ووُثّق السبب — ⚠ لكن تعذّر تعليم الدفاتر المجمّدة «مفتوحة»' : 'نُفّذ الفتح الاستثنائي ووُثّق السبب ✓', okRo === false ? 'no' : undefined);   // v56.129
  };

  // ===== v8.0: مراكز التكلفة — كل فرع مركز + «المركز الرئيسي» لغير الموسوم بفرع =====
  // v56.98 (§6.1–§6.3): لكل سطر مركز واحد ccKey(lnCc) — فرع، أو المركز الرئيسي، أو «فرع غير معرّف» (فرع محذوف أو مركز سطر غير معرّف) ⇒ الإجمالي = الميزان
  const ccA = useMemo(() => ccAggOf(fsEntries, (org.branches || []).map(b => b.id)), [fsEntries, org.branches]);
  const ccAgg = ccA.m;   // accCode -> centerId -> {debit, credit}
  const ccUnkOn = Object.values(ccAgg).some(x => x._unk && Math.abs(x._unk.debit - x._unk.credit) > 0.004);
  const centers = [...(org.branches || []).map(b => ({ id: b.id, ar: b.name })), { id: 'central', ar: 'المركز الرئيسي' }, ...(ccUnkOn ? [{ id: '_unk', ar: 'فرع غير معرّف' }] : [])];
  // v56.98 (§6.3): عدد سطور الفروع غير المعرّفة للتنبيه تحت التقرير · (§6.4): فرق التوزيع لكل مركز بين فرع السطر وفرع القيد (الإيراد والمصروف)
  const ccUnkN = ccUnkOn ? ccA.unk : 0;
  const ccShift = useMemo(() => { const kd = {}; A.accounts.forEach(a => { kd[a.code] = a.kind; }); return ccShiftOf(fsEntries, (c) => kd[c]); }, [fsEntries, A.accounts]);
  // عزل LTR (LRI…PDI) حول المبلغ بإشارته فلا تنقلب في RTL
  const ccShiftTxt = (() => { const ks = Object.keys(ccShift); if (!ks.length) return '';
    const sg = (v) => '\u2066' + (v < 0 ? '−' : '+') + money(Math.abs(v)) + '\u2069'; const seg = (kd, lb) => { const xs = ks.filter(b => Math.abs(ccShift[b][kd]) >= 0.005); return xs.length ? lb + ': ' + xs.map(b => brNm(b) + ' ' + sg(ccShift[b][kd])).join('، ') : ''; };
    return [seg('rev', 'الإيرادات'), seg('exp', 'المصروفات')].filter(Boolean).join(' · '); })();
  const ccShiftNote = ccShiftTxt ? <div className="card" data-ccshift style={{ padding: '8px 12px', fontSize: 12, borderInlineStart: '3px solid var(--amber)', color: 'var(--amber)' }}>
    <span>قيود موزّعة على أكثر من مركز —</span>{' '}
    {[['rev', 'الإيرادات'], ['exp', 'المصروفات']].filter(([kd]) => Object.keys(ccShift).some(b => Math.abs(ccShift[b][kd]) >= 0.005)).map(([kd, lb], si) => { const xs = Object.keys(ccShift).filter(b => Math.abs(ccShift[b][kd]) >= 0.005);
      return <span key={kd} data-ccshift-k={kd}>{si ? ' · ' : ''}<span>{lb}</span>{': '}{xs.map((b, i) => <React.Fragment key={b}>{i ? (isEn() ? ', ' : '، ') : ''}<bdi>{brNm(b)}</bdi>{' '}<bdi dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }} data-ccshift-v={b}>{(ccShift[b][kd] < 0 ? '−' : '+') + money(Math.abs(ccShift[b][kd]))}</bdi></React.Fragment>)}</span>; })}
    <span data-ccshift-sep>.</span>{' '}<span>الميزان بفرع القيد، وقائمة الدخل ومراكز التكلفة بفرع السطر.</span></div> : null;   // أجزاء نصية مستقلة (ترجمة بالقاموس) والمبلغ بإشارته معزول LTR
  const ccVal = (a, cid) => {
    const x = (ccAgg[a.code] || {})[cid] || { debit: 0, credit: 0 };
    return Math.round(((a.kind === 'asset' || a.kind === 'exp') ? x.debit - x.credit : x.credit - x.debit) * 100) / 100;
  };
  const ccSum = (kind, cid) => Math.round(sum(A.accounts.filter(a => a.kind === kind), a => ccVal(a, cid)) * 100) / 100;
  const ccNet = (cid) => Math.round((ccSum('rev', cid) - ccSum('exp', cid)) * 100) / 100;

  // ===== v8.3: توزيع مصروفات المركز على الفروع — الأساس اختياري حسب الحاجة =====
  // إما تلقائيًا بنسبة مبيعات كل فرع من الإجمالي، أو بنسب يدوية يحددها صاحب المنشأة
  // توزيع تقريري في التقارير فقط — لا يولّد قيودًا
  const ccCfg = org.ccAlloc || { enabled: true, basis: 'sales' };
  const ccBasis = ccCfg.basis || 'sales';
  const ccManual = ccCfg.manual || {};
  const branchRev = {}; let totBranchRev = 0;
  (org.branches || []).forEach(b => { const r = ccSum('rev', b.id); branchRev[b.id] = r; totBranchRev = Math.round((totBranchRev + r) * 100) / 100; });
  const centralExp = ccSum('exp', 'central');
  const manualTot = Math.round(sum(org.branches || [], b => Number(ccManual[b.id]) || 0) * 10) / 10;
  const allocOf = {};
  if (ccCfg.enabled && centralExp > 0) {
    const bs2 = org.branches || [];
    if (ccBasis === 'manual') {
      let accum2 = 0;
      bs2.forEach((b, i) => {
        const pct = Number(ccManual[b.id]) || 0;
        let v = Math.round(centralExp * pct) / 100;
        if (Math.abs(manualTot - 100) < 0.05 && i === bs2.length - 1) v = Math.round((centralExp - accum2) * 100) / 100;
        allocOf[b.id] = v; accum2 = Math.round((accum2 + v) * 100) / 100;
      });
    } else if (totBranchRev > 0) {
      let accum2 = 0;
      bs2.forEach((b, i) => {
        const v = i === bs2.length - 1
          ? Math.round((centralExp - accum2) * 100) / 100
          : Math.round(centralExp * (branchRev[b.id] / totBranchRev) * 100) / 100;
        allocOf[b.id] = v; accum2 = Math.round((accum2 + v) * 100) / 100;
      });
    }
  }
  const allocTot = Math.round(sum(org.branches || [], b => allocOf[b.id] || 0) * 100) / 100;
  const unalloc = Math.round((centralExp - allocTot) * 100) / 100;
  const shareOf = (bid) => ccBasis === 'manual'
    ? (Number(ccManual[bid]) || 0)
    : (totBranchRev > 0 ? Math.round(branchRev[bid] / totBranchRev * 1000) / 10 : 0);
  const netAfter = (bid) => Math.round((ccNet(bid) - (allocOf[bid] || 0)) * 100) / 100;
  const ccReady = ccBasis === 'manual' ? manualTot > 0 : totBranchRev > 0;
  const saveCcAlloc = async (patch, title, details) => {
    if (await commitOrg(d => ({ ...d, ccAlloc: { enabled: true, basis: 'sales', ...(d.ccAlloc || {}), ...patch } }), {
      actionType: 'update', targetType: 'tax_settings', targetId: 'ccAlloc', need: 'post', title, details: details || ''
    }) === false) return;
  };

  // ===== v8.2: طباعة موحّدة لكل تقارير المحاسبة =====
  const periodSub = (from || to) ? ('الفترة: ' + (from || 'البداية') + ' ← ' + (to || today())) : 'كامل المدة حتى ' + arDate(today());
  const printTB = () => {
    const rows = A.accounts.filter(tbShow).map(a => {
      const x = tbMov(a); const bl = tbClose(a); const op = tbOpen(a);
      return `<tr${TB_VAT.includes(a.code) ? ' style="background:#fbf6ea"' : ''}><td>${_xe(a.code)} · ${_xe(a.name)}</td>${from ? `<td class="n">${op ? fmtBal(op) : '—'}</td>` : ''}<td class="n">${x.debit ? money(x.debit) : '—'}</td><td class="n">${x.credit ? money(x.credit) : '—'}</td><td class="n ${bl < 0 ? 'neg' : ''}">${fmtBal(bl)}</td></tr>`;
    }).join('');
    const rec = vatRec ? `<h3 style="margin:14px 0 4px;font-size:13px">مطابقة حسابات الضريبة مع الإقرار — ${vatRec.ok ? 'مطابق ✓' : 'يوجد فرق'}</h3>
      <table><thead><tr><th>البند</th><th>ميزان المراجعة</th><th>الإقرار</th><th>الفرق</th></tr></thead><tbody>
      <tr><td>ضريبة المخرجات (2301)</td><td class="n">${money(vatRec.tbOut)}</td><td class="n">${money(vsum.out)}</td><td class="n">${fmtBal(vatRec.dOut)}</td></tr>
      <tr><td>ضريبة المدخلات (1501)</td><td class="n">${money(vatRec.tbIn)}</td><td class="n">${money(vsum.inn)}</td><td class="n">${fmtBal(vatRec.dIn)}</td></tr>
      <tr class="tot"><td>الصافي</td><td class="n">${fmtBal(r2x(vatRec.tbOut - vatRec.tbIn))}</td><td class="n">${fmtBal(vatDue)}</td><td class="n">${fmtBal(r2x(vatRec.dOut - vatRec.dIn))}</td></tr></tbody></table>
      ${vatRec.causes.length ? '<div class="box">القيود المسببة للفرق: ' + vatRec.causes.map(c => _xe(c.date + ' · ' + c.title + ' (' + c.why + ')')).join(' — ') + '</div>' : ''}` : '';
    printA4(org, tbPreOn ? 'ميزان المراجعة قبل الإقفال' : 'ميزان المراجعة', periodSub + (bf ? ' · ' + (bf === 'central' ? 'القيود المركزية' : (((org.branches || []).find(b => b.id === bf) || {}).name || '')) : ' · كل الفروع'),
      `<table><thead><tr><th>الحساب</th>${from ? '<th>أول المدة</th>' : ''}<th>مدين</th><th>دائن</th><th>${from ? 'آخر المدة' : 'الرصيد'}</th></tr></thead><tbody>${rows}
      ${Math.abs(tbUpl) > 0.004 ? `<tr><td>نتيجة سنوات سابقة غير مقفلة</td><td class="n">${fmtBal(tbUpl)}</td><td></td><td></td><td class="n">${fmtBal(tbUpl)}</td></tr>` : ''}
      <tr class="tot"><td${from ? ' colspan="2"' : ''}>الإجمالي ${_xe(tbBalTxt)}</td><td class="n">${money(tbD)}</td><td class="n">${money(tbC)}</td><td></td></tr></tbody></table>${rec}`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printCC = () => {
    const head = centers.map(c => `<th>${_xe(c.ar)}</th>`).join('');
    const rowOf = (a) => `<tr><td>${_xe(a.name)}</td>${centers.map(c => `<td class="n">${ccVal(a, c.id) ? money(ccVal(a, c.id)) : '—'}</td>`).join('')}<td class="n">${money(sum(centers, c => ccVal(a, c.id)))}</td></tr>`;
    const revRows = A.accounts.filter(a => a.kind === 'rev' && ccAgg[a.code]).map(rowOf).join('');
    const expRows = A.accounts.filter(a => a.kind === 'exp' && ccAgg[a.code]).map(rowOf).join('');
    printA4(org, 'مراكز التكلفة والربحية', periodSub,
      `<table><thead><tr><th>الحساب</th>${head}<th>الإجمالي</th></tr></thead><tbody>
      <tr class="tot"><td colspan="${centers.length + 2}">الإيرادات</td></tr>${revRows}
      <tr class="tot"><td colspan="${centers.length + 2}">المصروفات</td></tr>${expRows}
      <tr class="tot"><td>صافي كل مركز</td>${centers.map(c => `<td class="n ${ccNet(c.id) < 0 ? 'neg' : ''}">${ccNet(c.id) < 0 ? '(' + money(-ccNet(c.id)) + ')' : money(ccNet(c.id))}</td>`).join('')}<td class="n">${money(sum(centers, c => ccNet(c.id)))}</td></tr></tbody></table>
      ${ccUnkN ? '<div class="box">سطور بفرع غير معرّف: ' + _xe(ccUnkN) + ' — راجعها</div>' : ''}${ccShiftTxt ? '<div class="box">قيود موزّعة على أكثر من مركز — ' + _xe(ccShiftTxt) + '. الميزان بفرع القيد، وقائمة الدخل ومراكز التكلفة بفرع السطر.</div>' : ''}
      ${ccCfg.enabled && ccReady ? `<h1 style="font-size:14px;margin:14px 0 4px">توزيع مصروفات المركز على الفروع — ${ccBasis === 'manual' ? 'نسب يدوية' : 'بنسبة المبيعات'}</h1>
      <table><thead><tr><th>الفرع</th><th>مبيعاته</th><th>نسبته</th><th>حصته من مصروفات المركز</th><th>صافيه المباشر</th><th>صافيه بعد التحميل</th></tr></thead><tbody>
      ${(org.branches || []).map(b => `<tr><td>${_xe(b.name)}</td><td class="n">${money(branchRev[b.id] || 0)}</td><td class="n">${shareOf(b.id)}%</td><td class="n neg">(${money(allocOf[b.id] || 0)})</td><td class="n">${money(ccNet(b.id))}</td><td class="n">${money(netAfter(b.id))}</td></tr>`).join('')}
      <tr class="tot"><td>الإجمالي</td><td class="n">${money(totBranchRev)}</td><td class="n">100%</td><td class="n">(${money(centralExp)})</td><td class="n">${money(sum(org.branches || [], b => ccNet(b.id)))}</td><td class="n">${money(sum(org.branches || [], b => netAfter(b.id)))}</td></tr></tbody></table>
      <div class="box">${ccBasis === 'manual' ? 'الأساس: نسب يدوية حددها صاحب المنشأة (المجموع ' + manualTot + '%)' : 'القاعدة: حصة الفرع = مصروفات المركز × (مبيعاته ÷ إجمالي مبيعات الفروع)'} — توزيع تقريري لا يولّد قيودًا.</div>` : '<div class="box">عمود «المركز الرئيسي» يضم ما لا يخص فرعًا بعينه.</div>'}`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printJR = () => {
    const list = entries.slice(0, 300);
    const rows = list.map(e => `<tr><td class="n">${_xe(e.no ?? '')}</td><td class="n">${_xe(e.date ?? '')}</td><td>${_xe(e.title ?? '')}${JM.on && e.memo ? _xe(' — ' + e.memo) : ''}</td><td>${_xe(e.manual ? e.src : 'تلقائي · ' + e.src)}</td><td class="n">${money(e.debit)}</td></tr>`).join('');
    printA4(org, 'دفتر اليومية', periodSub + (month ? ' · شهر ' + month : '') + (q.trim() ? ' · بحث: ' + q.trim() : '') + ' · ' + list.length + ' قيدًا',
      `<table><thead><tr><th>رقم</th><th>التاريخ</th><th>البيان</th><th>المصدر</th><th>المبلغ</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="4">إجمالي القيود المعروضة</td><td class="n">${money(sum(list, e => e.debit))}</td></tr></tbody></table>
      <div class="box">تفاصيل أطراف كل قيد (مدين/دائن) متاحة داخل النظام بفتح القيد — وكلها متوازنة.</div>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printVAT = () => {
    const tr = (cells, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.join('') + '</tr>';
    const td = (x, n) => '<td' + (n ? ' class="n"' : '') + '>' + x + '</td>';   // x: HTML جاهز — النص يُهرَّب عند النداء (v56.94)
    const form = vatFormRows().map(r => tr([td(_xe(r.n)), td(_xe(r.t) + (r.na ? ' <span style="color:#999;font-size:10px">(غير مسجّل)</span>' : '')), td(r.only ? '' : fmtBal(r.a), 1), td(r.only ? '' : fmtBal(r.adj), 1), td(fmtBal(r.v), 1)], r.net || r.tot ? 'tot' : '')).join('');
    const br = vatX.br.map(b2 => tr([td(_xe(b2.name)), td(fmtBal(b2.ns), 1), td(fmtBal(b2.out), 1), td(fmtBal(b2.np), 1), td(fmtBal(b2.inn), 1), td(fmtBal(r2x(b2.out - b2.inn)), 1)])).join('');
    const mon = vatX.mon.map(m => tr([td(_xe(m.k)), td(fmtBal(m.ns), 1), td(fmtBal(m.out), 1), td(fmtBal(m.inn), 1), td(fmtBal(r2x(m.out - m.inn)), 1)])).join('');
    const sup = vatX.sup.slice(0, 15).map(u => tr([td(_xe(u.name)), td(u.vatNo ? _xe(u.vatNo) : '<span class="neg">غير مسجّل</span>'), td(_xe(u.n), 1), td(fmtBal(u.net), 1), td(fmtBal(u.vat), 1)])).join('');
    const ck = vatChecks.map(c => '<div style="margin:3px 0;color:' + (c.s === 'bad' ? '#C0392B' : c.s === 'warn' ? '#B7791F' : '#2E8B62') + '">' + (c.s === 'ok' ? '✓ ' : c.s === 'bad' ? '✗ ' : '! ') + _xe(c.t) + '</div>').join('');
    printA4(org, 'مسودة الإقرار الضريبي', periodSub + ' · النسبة ' + taxRate + '%',
      `<div class="box">${ck}</div>
      <h3 style="margin:10px 0 4px;font-size:13px">نموذج الإقرار</h3>
      <table><thead><tr><th>#</th><th>البند</th><th>المبلغ</th><th>التعديلات</th><th>الضريبة ${taxRate}%</th></tr></thead><tbody>${form}</tbody></table>
      <h3 style="margin:12px 0 4px;font-size:13px">حسب الفرع</h3>
      <table><thead><tr><th>الفرع</th><th>مبيعات صافية</th><th>مخرجات</th><th>مشتريات صافية</th><th>مدخلات</th><th>الصافي</th></tr></thead><tbody>${br}
      <tr class="tot"><td>الإجمالي</td><td class="n">${money(vsum.netSales)}</td><td class="n">${money(vsum.out)}</td><td class="n">${money(vsum.netPurch)}</td><td class="n">${money(vsum.inn)}</td><td class="n">${fmtBal(vatDue)}</td></tr></tbody></table>
      <h3 style="margin:12px 0 4px;font-size:13px">حسب الشهر</h3>
      <table><thead><tr><th>الشهر</th><th>مبيعات صافية</th><th>مخرجات</th><th>مدخلات</th><th>الصافي</th></tr></thead><tbody>${mon}</tbody></table>
      ${sup ? `<h3 style="margin:12px 0 4px;font-size:13px">أكبر الموردين بضريبة المدخلات</h3><table><thead><tr><th>المورد</th><th>الرقم الضريبي</th><th>الفواتير</th><th>مشتريات صافية</th><th>مدخلات</th></tr></thead><tbody>${sup}</tbody></table>` : ''}
      <div class="box">مسودة داخلية تساعد على تعبئة الإقرار في بوابة الهيئة — وليست تقديمًا رسميًا. البنود غير المسجّلة في المنصة تظهر صفرًا.</div>
      <div class="sign"><div>المحاسب</div><div>الإدارة المالية</div><div>اعتماد الإدارة</div></div>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printAST = () => {
    const act = A.assetRows.filter(a => !a.disposed);
    const rows = A.assetRows.map(a => `<tr${a.disposed ? ' style="color:#999"' : ''}><td>${_xe(a.name)}</td><td class="n">${_xe(a.buyDate ?? '')}</td><td class="n">${money(a.cost)}</td><td class="n">${money(a.monthly)}</td><td class="n">${money(a.accum)}</td><td class="n">${a.disposed ? '—' : money(a.book)}</td><td>${a.disposed ? 'مُستبعَد ' + _xe(a.disposedDate ?? '') + (Math.abs(a.gain) >= 0.005 ? (a.gain > 0 ? ' (ربح ' : ' (خسارة ') + money(Math.abs(a.gain)) + ')' : '') : a.done ? 'مُهلك بالكامل' : 'قيد الإهلاك ' + _xe(a.monthsDone) + '/' + _xe(a.nM)}</td></tr>`).join('');
    printA4(org, 'سجل الأصول الثابتة والإهلاك', arDate(today()),
      `<table><thead><tr><th>الأصل</th><th>الشراء</th><th>التكلفة</th><th>القسط الشهري</th><th>المجمّع</th><th>القيمة الدفترية</th><th>الحالة</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="2">إجمالي الأصول القائمة</td><td class="n">${money(sum(act, a => a.cost))}</td><td></td><td class="n">${money(sum(act, a => a.accum))}</td><td class="n">${money(sum(act, a => a.book))}</td><td></td></tr></tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  // ===== v10.4: طباعة قائمة التدفقات النقدية A4 =====
  const printCF = () => {
    const secHtml = (cls, title, sub) => {
      const rows = cfRows(cls).map(r => `<tr><td>${_xe(r.label)}</td><td class="n">${r.amt < 0 ? '(' + money(-r.amt) + ')' : money(r.amt)}</td></tr>`).join('') || '<tr><td>لا حركة في الفترة</td><td class="n">0.00</td></tr>';
      const n = cfNet(cls);
      return `<tr class="sec"><td colspan="2">${title}</td></tr>${rows}<tr class="sub"><td>${sub}</td><td class="n">${n < 0 ? '(' + money(-n) + ')' : money(n)}</td></tr>`;
    };
    const period = (from || to) ? ('الفترة: ' + (from || 'البداية') + ' ← ' + (to || arDate(today()))) : 'حتى ' + arDate(today());
    printA4(org, 'قائمة التدفقات النقدية' + (bfLabel ? ' — ' + bfLabel : ''), period,
      `<table><tbody>
        <tr class="tot"><td>النقد في بداية الفترة</td><td class="n">${money(cfBegin)}</td></tr>
        ${secHtml('op', 'الأنشطة التشغيلية', 'صافي النقد من الأنشطة التشغيلية')}
        ${secHtml('inv', 'الأنشطة الاستثمارية', 'صافي النقد من الأنشطة الاستثمارية')}
        ${secHtml('fin', 'الأنشطة التمويلية', 'صافي النقد من الأنشطة التمويلية')}
        <tr class="tot"><td>صافي التغيّر في النقد</td><td class="n">${cfChange < 0 ? '(' + money(-cfChange) + ')' : money(cfChange)}</td></tr>
        <tr class="tot"><td>النقد في نهاية الفترة (محسوب)</td><td class="n">${money(cfEndComputed)}</td></tr>
        <tr class="tot"><td>مطابقة رصيد النقد الدفتري ${cfOk ? '✓' : '(لا يطابق)'}</td><td class="n">${money(cfEndBook)}</td></tr>
      </tbody></table>${cfPol ? cfPrintNote() : ''}`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const cfPrintNote = () => {   // v56.138
    const C = cfCompare(org, A, byBranch, from, to), n = (x) => x < 0 ? '(' + money(-x) + ')' : money(x);
    const rows = C ? [['فوائد مدفوعة', 'paid'], ['صافي التشغيلية', 'op'], ['صافي الاستثمارية', 'inv'], ['صافي التمويلية', 'fin'], ['صافي التغير', 'net']].map(([l, k]) => `<tr><td>${_xe(l)}</td><td class="n">${_xe(n(C.now[k]))}</td><td class="n">${_xe(n(C.rest[k]))}</td></tr>`).join('') : '';
    const tbl = C ? `<table><tbody><tr class="sec"><td>أرقام المقارنة</td><td class="n">${_xe(from)} — ${_xe(to)}</td><td class="n">${_xe(C.pr.from)} — ${_xe(C.pr.to)}${C.changed ? ' (معاد عرضها)' : ''}</td></tr>${rows}</tbody></table>` : '';
    return `<p>الفوائد المدفوعة: ${_xe(CF_CLS[cfPol.cls])} — ${_xe(CF_STD[cfPol.std])}. ${_xe(cfPol.why)}.</p>${tbl}`; };

  // ===== v10.5: طباعة الموازنة والانحرافات A4 =====
  const printBudget = () => {
    const rows = budRows.map(r => {
      const vtxt = r.variance < 0 ? '(' + money(-r.variance) + ')' : money(r.variance);
      const state = r.a.kind === 'exp' ? (r.over ? 'تجاوز' : 'ضمن الميزانية') : (r.actual + 0.005 >= r.budget ? 'تحقّق الهدف' : 'دون الهدف');
      return `<tr><td>${_xe(r.a.name)}</td><td class="n">${money(r.budget)}</td><td class="n">${money(r.actual)}</td><td class="n">${vtxt}</td><td class="n">${r.pct == null ? '—' : _xe(r.pct) + '%'}</td><td>${state}</td></tr>`;
    }).join('');
    printA4(org, 'الموازنة التقديرية والانحرافات — شهر ' + bMonth, arDate(today()),
      `<table><thead><tr><th>البند</th><th>الموازنة</th><th>الفعلي</th><th>الفرق</th><th>النسبة</th><th>الحالة</th></tr></thead><tbody>${rows}
      <tr class="tot"><td>إجمالي الإيرادات</td><td class="n">${money(budRevB)}</td><td class="n">${money(budRevA)}</td><td class="n">${(budRevA - budRevB) < 0 ? '(' + money(budRevB - budRevA) + ')' : money(budRevA - budRevB)}</td><td></td><td></td></tr>
      <tr class="tot"><td>إجمالي المصروفات</td><td class="n">${money(budExpB)}</td><td class="n">${money(budExpA)}</td><td class="n">${(budExpA - budExpB) < 0 ? '(' + money(budExpB - budExpA) + ')' : money(budExpA - budExpB)}</td><td></td><td></td></tr>
      <tr class="tot"><td>صافي الربح</td><td class="n">${money(budNetB)}</td><td class="n">${money(budNetA)}</td><td class="n">${(budNetA - budNetB) < 0 ? '(' + money(budNetB - budNetA) + ')' : money(budNetA - budNetB)}</td><td></td><td></td></tr>
      </tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  // ===== v10.6: طباعة التحليل والنِسَب A4 =====
  const printAnalysis = () => {
    const rr = (label, val) => `<tr><td>${label}</td><td class="n">${val}</td></tr>`;
    const trend = anlTrend.map(m => `<tr><td>${_xe(m.ym)}</td><td class="n">${money(m.rev)}</td><td class="n">${money(m.exp)}</td><td class="n">${money(m.net)}</td></tr>`).join('');
    const period = (from || to) ? ('الفترة: ' + (from || 'البداية') + ' ← ' + (to || arDate(today()))) : 'حتى ' + arDate(today());
    printA4(org, 'التحليل المالي والنِسَب' + (bfLabel ? ' — ' + bfLabel : ''), period,
      `<div style="display:flex;gap:16px">
        <table style="flex:1"><thead><tr><th colspan="2">الربحية</th></tr></thead><tbody>
          ${rr('هامش الربح الصافي', pctTxt(ratios.netMargin))}${rr('نسبة المصروفات للإيراد', pctTxt(ratios.expRatio))}${rr('العائد على الأصول', pctTxt(ratios.roa))}${rr('العائد على حقوق الملكية', pctTxt(ratios.roe))}
        </tbody></table>
        <table style="flex:1"><thead><tr><th colspan="2">السيولة</th></tr></thead><tbody>
          ${rr('النسبة الجارية', xTxt(ratios.current))}${rr('النسبة السريعة', xTxt(ratios.quick))}${rr('نسبة النقد', xTxt(ratios.cashRatio))}${rr('رأس المال العامل', money(ratios.workingCap))}
        </tbody></table>
        <table style="flex:1"><thead><tr><th colspan="2">الرفع والكفاءة</th></tr></thead><tbody>
          ${rr('الدين إلى حقوق الملكية', xTxt(ratios.de))}${rr('الخصوم إلى الأصول', pctTxt(ratios.da))}${rr('معدل دوران الأصول', xTxt(ratios.turnover))}
        </tbody></table>
      </div>
      <h3 style="margin:14px 0 6px;color:var(--tb-p,#1F2A37)">الاتجاه الشهري (آخر 6 أشهر)</h3>
      <table><thead><tr><th>الشهر</th><th>الإيرادات</th><th>المصروفات</th><th>صافي الربح</th></tr></thead><tbody>${trend}</tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  // ===== v10.7: طباعة أعمار الموردين وكشف الحساب A4 =====
  const printAging = () => {
    const rows = apRows.map(r => `<tr><td>${_xe(r.p.name)}</td><td class="n">${r.p.terms ? _xe(r.p.terms) + ' يوم' : '—'}</td><td class="n">${money(r.b0)}</td><td class="n">${money(r.b30)}</td><td class="n">${money(r.b60)}</td><td class="n">${money(r.b90)}</td><td class="n">${money(r.total)}</td></tr>`).join('');
    printA4(org, 'أعمار ديون الموردين', 'حتى ' + arDate(apToday),
      `<table><thead><tr><th>المورد</th><th>المهلة</th><th>جاري ≤30</th><th>31–60</th><th>61–90</th><th>أكثر من 90</th><th>الإجمالي</th></tr></thead><tbody>${rows}
      <tr class="tot"><td>الإجمالي</td><td></td><td class="n">${money(apTot.b0)}</td><td class="n">${money(apTot.b30)}</td><td class="n">${money(apTot.b60)}</td><td class="n">${money(apTot.b90)}</td><td class="n">${money(apTot.owed)}</td></tr>
      </tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printSupStatement = (p) => {
    const rows = apStmt(p).map(t => `<tr><td class="n">${_xe(t.date ?? '')}</td><td>${_xe(t.desc ?? '')}</td><td class="n">${t.credit ? money(t.credit) : ''}</td><td class="n">${t.debit ? money(t.debit) : ''}</td><td class="n">${money(t.run)}</td></tr>`).join('');
    printA4(org, 'كشف حساب مورد — ' + p.name, 'حتى ' + arDate(apToday),
      `<table><thead><tr><th>التاريخ</th><th>البيان</th><th>فاتورة/عليك</th><th>سداد</th><th>الرصيد</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="4">الرصيد المستحق للمورد</td><td class="n">${money(p.balance)}</td></tr></tbody></table>`, { proKind: 'stmtS' }) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printArAging = () => {
    const rows = arRows.map(r => `<tr><td>${_xe(r.p.name)}</td><td class="n">${r.limit ? money(r.limit) : '—'}</td><td class="n">${money(r.b0)}</td><td class="n">${money(r.b30)}</td><td class="n">${money(r.b60)}</td><td class="n">${money(r.b90)}</td><td class="n">${money(r.total)}</td></tr>`).join('');
    printA4(org, 'أعمار الذمم المدينة (العملاء)', 'حتى ' + arDate(arToday),
      `<table><thead><tr><th>العميل</th><th>حد الائتمان</th><th>جاري ≤30</th><th>31–60</th><th>61–90</th><th>أكثر من 90</th><th>الإجمالي</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="2">الإجمالي</td><td class="n">${money(arTot.b0)}</td><td class="n">${money(arTot.b30)}</td><td class="n">${money(arTot.b60)}</td><td class="n">${money(arTot.b90)}</td><td class="n">${money(arTot.owed)}</td></tr>
      </tbody></table>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const printCustStatement = (p) => {
    const rows = arStmt(p).map(t => `<tr><td class="n">${_xe(t.date ?? '')}</td><td>${_xe(t.desc)}</td><td class="n">${t.debit ? money(t.debit) : ''}</td><td class="n">${t.credit ? money(t.credit) : ''}</td><td class="n">${money(t.run)}</td></tr>`).join('');
    printA4(org, 'كشف حساب عميل — ' + p.name, 'حتى ' + arDate(arToday),
      `<table><thead><tr><th>التاريخ</th><th>البيان</th><th>على العميل</th><th>تحصيل</th><th>الرصيد المدين</th></tr></thead><tbody>${rows}
      <tr class="tot"><td colspan="4">إجمالي المستحق على العميل</td><td class="n">${money(r2(-p.balance))}</td></tr></tbody></table>`, { proKind: 'stmtC' }) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };

  // ===== v8.0: طباعة القوائم المالية A4 =====
  const printFS = () => {
    const w = openDocWin('width=900,height=1000');
    if (!w) return say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
    const co = org.company || {};
    const period = (from || to) ? ('الفترة: ' + (from || 'البداية') + ' ← ' + (to || today())) : 'كامل المدة حتى ' + arDate(today());
    const isTitle = bfLabel ? ' — ' + bfLabel : ' (موحدة)';
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>القوائم المالية — ${_xe(co.name || '')}</title>
    <style>${tbCss(tenantBrand(org))}${NUM_FACE}*{font-family:'MizanNum','IBM Plex Sans Arabic','Noto Sans Arabic','Segoe UI',Tahoma,sans-serif;box-sizing:border-box}body{margin:0;padding:26px;color:#1a1a1a;font-size:12.5px}
    .h{display:flex;justify-content:space-between;border-bottom:2px solid var(--tb-p,#1F2A37);padding-bottom:10px;margin-bottom:14px}
    .co{font-size:19px;font-weight:800;color:var(--tb-p,#1F2A37)}.sub{font-size:11px;color:#666;margin-top:2px}
    h2{font-size:15px;margin:14px 0 8px;color:var(--tb-p,#1F2A37)}table{width:100%;border-collapse:collapse;margin-bottom:8px}
    td{padding:6px 8px;border:1px solid #DDE2EA}.n{text-align:left;direction:ltr;font-variant-numeric:tabular-nums;white-space:nowrap}
    .tot td{background:#FBF4E4;font-weight:800;border-top:2px solid var(--tb-p,#1F2A37)}
    .hd td{font-weight:800;color:var(--tb-p,#1F2A37);border:0;padding-top:10px}.grp td{font-weight:700;background:#F7F8FA}.net td{border-top:3px double #1a1a1a;font-size:13.5px}
    .ft{margin-top:14px;font-size:10px;color:#888;text-align:center}.grid2{display:flex;gap:16px}.grid2>div{flex:1}</style></head><body>
    <div class="h"><div><div class="co">${_xe(co.name || 'الشركة')}</div><div class="sub">${co.taxNumber ? 'الرقم الضريبي: ' + _xe(co.taxNumber) : ''}</div></div>
    <div style="text-align:left"><div style="font-size:17px;font-weight:800">القوائم المالية</div><div class="sub">${_xe(period)}</div></div></div>
    <div class="grid2"><div>
    <h2>قائمة الدخل${_xe(isTitle)}</h2><table>
    ${isRowsOf(isY).map(r => r.t === 'head' ? `<tr class="hd"><td colspan="2">${_xe(r.label)}</td></tr>`
      : `<tr class="${r.t === 'line' ? '' : r.t === 'grp' ? 'grp' : 'tot'}${r.t === 'net' ? ' net' : ''}"><td${r.ind ? ' style="padding-right:22px"' : ''}>${_xe(r.label)}</td><td class="n">${fmtBal(r.amt)}</td></tr>`).join('')}</table>
    </div><div>
    <h2>قائمة المركز المالي (موحدة — البنك والخزينة ورأس المال مركزية)</h2><table>
    ${bsRowsOf(bsY, bsOk).map(r => r.t === 'head' ? `<tr class="hd"><td colspan="2">${_xe(r.label)}</td></tr>` : r.t === 'grp' ? `<tr class="grp"><td colspan="2">${_xe(r.label)}</td></tr>`
      : `<tr class="${r.t === 'line' ? '' : 'tot'}${r.t === 'net' ? ' net' : ''}"><td${r.t === 'line' ? ' style="padding-right:18px"' : ''}>${_xe(r.label)}</td><td class="n">${fmtBal(r.amt)}</td></tr>`).join('')}</table>
    </div></div>
    ${taxOn ? '<div class="sub">الأرقام صافية — ضريبة القيمة المضافة مفصولة في حسابَي المدخلات والمخرجات.</div>' : '<div class="sub">الأرقام إجمالية شاملة الضريبة.</div>'}
    <div class="ft">صادر من منصة ميزان — ${arDate(today())} · القيود مشتقة تلقائيًا ومتوازنة (مدين = دائن)</div></body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };

  // ===== القيد اليدوي/الافتتاحي =====
  const newJm = () => {
    if (jeCtlOn(org)) { let dr = null; try { dr = JSON.parse(localStorage.getItem(jeDraftKey(me)) || 'null'); } catch { }   // v56.145 (JE-11): مسودة على هذا الجهاز
      if (dr && Array.isArray(dr.lines)) { try { localStorage.removeItem(jeDraftKey(me)); } catch { } if (window.confirm('توجد مسودة قيد محفوظة (' + (dr.title || 'بلا بيان') + '). استعادتها؟')) return setJm({ ...dr, img: null, editOf: undefined }); } }
    setJm({
    date: today(), title: '', opening: false, branchId: '', projectId: '',
    lines: [{ code: '', debit: '', credit: '', projectId: '', deptId: '' }, { code: '', debit: '', credit: '', projectId: '', deptId: '' }]
  }); };
  const closeJm = () => {   // v56.145 (JE-11): الإلغاء بعد إدخال بيانات يعرض حفظ مسودة
    if (jeCtlOn(org) && jm && !jm.editOf && (String(jm.title || '').trim() || (jm.lines || []).some(l => l.code || Number(l.debit) || Number(l.credit))) && window.confirm('حفظ القيد مسودة على هذا الجهاز لاستعادته لاحقًا؟ (إلغاء = تجاهله)')) {
      try { const { img, ...keep } = jm; localStorage.setItem(jeDraftKey(me), JSON.stringify(keep)); say('حُفظت المسودة — تُعرض عند فتح قيد جديد'); } catch { say('تعذّر حفظ المسودة', 'no'); } }
    setJm(null); };
  const jmImport = async (fl) => {   // v56.145 (JE-12): سطور من Excel أو CSV تُملأ في النموذج وتمر بالفحوص نفسها
    try { const buf = await fl.arrayBuffer(); const grid = /\.csv$/i.test(fl.name) ? new TextDecoder().decode(buf).replace(/^\uFEFF/, '').split(/\r?\n/).map(r => r.split(/[,;\t]/)) : await parseXlsxGrid(buf);
      const R = jeGridLines(grid, A.accounts); if (!R.lines.length) return say(R.errs[0] || 'لا سطور', 'no');
      setJm(m => ({ ...m, lines: R.lines })); say('استُوردت ' + R.lines.length + ' سطور' + (R.errs.length ? ' — وتُرك ' + R.errs.length + ': ' + R.errs.slice(0, 3).join('؛ ') : ' ✓') + ' — راجعها ثم سجّل', R.errs.length ? 'no' : undefined);
    } catch { say('تعذّرت قراءة الملف', 'no'); } };
  const jmArchive = async (r) => {   // v56.145 (JE-06): صورة المستند المؤيد في «أرشيف المستندات»
    const key = jeBfKey(r.branchId || 'hq'), d = (await jeCloud.get(key, { items: [] })) || { items: [] };
    const it = { id: uid('fl'), title: 'مستند قيد — ' + (r.title || '') + (r.docRef ? ' · ' + r.docRef : ''), category: 'receipt', branchId: r.branchId || '', fileUrl: jm.img.url, fileType: 'image', fileName: jm.img.name || 'je.jpg', fileSizeKb: Math.round(jm.img.url.length * 0.75 / 1024), uploadDate: today(), uploadedBy: me.name, amount: Math.round(sum(r.lines, l => l.debit || 0) * 100) / 100, jeId: r.id };
    return (await jeCloud.set(key, { ...d, items: [it, ...(d.items || [])] })) ? it.id : null; };
  const jeDocOpen = async (j) => { const d = await jeCloud.get(jeBfKey(j.branchId || 'hq'), { items: [] }); const it = ((d && d.items) || []).find(x => x.id === j.docId);
    if (!it) return say('المرفق غير موجود في الأرشيف', 'no'); const w = window.open('', '_blank'); if (!w) return say('اسمح بالنوافذ المنبثقة', 'no'); w.document.title = it.title; const im = w.document.createElement('img'); im.src = it.fileUrl; im.style.maxWidth = '100%'; w.document.body.appendChild(im); };
  const jmUp = (i, k, v) => setJm(m => ({ ...m, lines: m.lines.map((l, x) => x === i ? { ...l, [k]: v } : l) }));
  const jmD = jm ? sum(jm.lines, l => Number(l.debit) || 0) : 0;
  const jmC = jm ? sum(jm.lines, l => Number(l.credit) || 0) : 0;
  const jmErr = jm ? jeLinesErr(jm.lines) : '';   // v56.140 (JE-01): الفحص على ما سيُحفظ فعلًا — سطر بمبلغ بلا حساب يُرفض
  const jmOk = !!jm && !jmErr;
  // v47.8 — نسخة مطابقة من قيد يدوي (تاريخ اليوم، تُراجع ثم تُحفظ كقيد جديد)
  // v56.98 (§5.5، §11.1): النسخ والتعديل من القيد الفعّال (jeEffLines) فيحملان بيان السطر ومركزه — والقديم بلا الحقلين كما كان
  const jmLn = (l) => ({ code: l.code, debit: l.debit ? String(l.debit) : '', credit: l.credit ? String(l.credit) : '', projectId: l.projectId || '', deptId: l.deptId || '', ...(l.memo ? { memo: l.memo } : {}), ...(l.branchId ? { branchId: String(l.branchId) } : {}) });
  const copyJm = (j) => setJm({ date: today(), title: j.title || '', opening: false, branchId: j.branchId || '', projectId: j.projectId || '', copyOf: j.id,
    lines: jeEffLines(A, j).map(jmLn) });
  const jmMove = (a, b) => setJm(m => ({ ...m, lines: moveIdx(m.lines, a, b) }));
  // v56.98: مركز سطر صريح ليس فرعًا معرّفًا ولا المركز الرئيسي ⇒ رقم السطر (يُمنع حفظه من النموذج)، وتنبيه الإخفاء حين يغيّر piiMask النص
  const jmCcBad = (m) => { if (!m || m.opening) return 0; const ok = new Set([CC_HQ, ...(org.branches || []).map(b => b.id)]); const i = (m.lines || []).findIndex(l => l.branchId && ccPL(l.code) && !ok.has(String(l.branchId)) && l.code && ((Number(l.debit) || 0) + (Number(l.credit) || 0)) > 0); return i < 0 ? 0 : i + 1; };
  const piiHit = (t) => { const c = memoClean(t); return !!c && piiMask(c) !== c; };
  // v51.9 — تعديل القيد اليدوي بصلاحية شخصية يحددها المسؤول: المعلّق يُستبدل، والمرحّل يُصحَّح بقيد عكسي + قيد جديد (لا يُمسح أثره)
  const jeEditable = (j) => !!j && !j.deferredRevenue && !j.vatClose && !j.vatPay && !j.vatUndo && !j.closing && !j.reverses && !j.recurTplOnly && j.status !== 'rejected'
    && !(ops.journalManual || []).some(x => x.reverses === j.id && x.status !== 'rejected') && canEditRec(me, 'je', j);
  const editJm = (j) => { if (!jeEditable(j)) return say('لا تملك صلاحية تعديل هذا القيد', 'no');
    const lockedDate = periodLocked(org, j.date);
    setJm({ date: lockedDate ? today() : j.date, title: j.title || '', opening: !!j.opening, branchId: j.branchId || '', projectId: j.projectId || '', editOf: j.id, editPosted: j.status === 'posted', docRef: j.docRef || '', docId: j.docId || '',
      lines: jeEffLines(A, j).map(jmLn) });
    if (lockedDate) say('فترة القيد مقفلة — يُسجَّل التصحيح بتاريخ اليوم', 'no'); };
  // v47.8 — القيود الدورية: قالب يُكرَّر حسب الدورية؛ المستحق منها يُنشأ بضغطة (لا ترحيل خفي بلا علم المستخدم)
  const recurs = ops.jeRecurring || [];
  const recDue = recurDue(recurs, today());
  const [recMng, setRecMng] = useState(false);
  const runRecurring = async () => {
    // v51.8: المنطق في recurApply (App.jsx) — مشترك مع التشغيل التلقائي، ومعرّفات ثابتة تمنع التكرار
    const direct = jePoster(me); const pre = recurApply(ops, me, org, today()).recs;
    if (!pre.length) return say('لا قيود دورية مستحقة (أو أن فتراتها مقفلة)', 'no');
    let made = [];
    const ok = await commit(d => { const r = recurApply(d, me, org, today()); made = r.recs; return r.next; },
      { actionType: 'create', targetType: 'journal_entry', targetId: pre.map(r => r.id).join(','), need: 'post', title: 'أنشأ القيود الدورية المستحقة', details: pre.length + ' قيد · ' + money(sum(pre, r => sum(r.lines, l => l.debit || 0))) + ' ر.س' });
    if (ok) say('أُنشئ ' + (made.length || pre.length) + ' قيد دوري' + (direct ? ' ورُحّل ✓' : ' — بانتظار الاعتماد ✓'));
  };
  // v56.106 ت5: عكس مجدول للقيد اليدوي (org.autoRev.on) — الجدولة في ops.revSched بلا تعديل القيد المرحَّل، والعكس بزر ينشئ قيدًا — v56.111: يُرحَّل مباشرة للمالك (jeOwner) وإلا بانتظار الاعتماد، بتاريخ الجدولة، بعد نافذة تأكيد
  const revDue = autoRevOn(org) ? revDueList(ops, today()) : [];
  const schedRev = async (srcId) => {
    const j = (ops.journalManual || []).find(x => x.id === srcId); if (!j) return;
    const v = (window.prompt('تاريخ العكس (YYYY-MM-DD) للقيد «' + (j.title || '') + '» — يُنشأ القيد العكسي بهذا التاريخ (يُرحَّل مباشرة للمالك، وإلا بانتظار الاعتماد):') || '').trim(); if (!v) return;
    const er = revSchedOk(j, v, ops.journalManual, ops.revSched); if (er) return say(er, 'no');
    if (periodLocked(org, v)) return say(LOCK_MSG(v), 'no');
    const rec = { id: uid('rvs'), jeId: j.id, revOn: v, by: me?.name || '', byId: me?.id || '', at: nowISO() };
    const ok = await commit(d => (revSchedOk((d.journalManual || []).find(x => x.id === j.id), v, d.journalManual, d.revSched) ? d : { ...d, revSched: [...(d.revSched || []), rec] }),
      { actionType: 'create', targetType: 'journal_entry', targetId: j.id, need: 'post', title: 'جدولة عكس قيد يدوي', details: (j.title || '') + ' · العكس في ' + v });
    if (ok) say('جُدول العكس في ' + v + ' ✓ — يظهر زر الإنشاء عند حلول التاريخ');
  };
  const unschedRev = async (srcId) => {
    const s = (ops.revSched || []).find(x => x.jeId === srcId); if (!s) return;
    if (!window.confirm('إلغاء العكس المجدول في ' + s.revOn + '؟')) return;
    const ok = await commit(d => ({ ...d, revSched: (d.revSched || []).filter(x => x.jeId !== srcId) }), { actionType: 'delete', targetType: 'journal_entry', targetId: srcId, need: 'post', title: 'إلغاء عكس مجدول', details: s.revOn });
    if (ok) say('أُلغيت الجدولة');
  };
  const runRev = async () => {
    const pre = revApply(ops, me, org, today(), (j) => revLines(j.lines, j)).recs;
    if (!pre.length) return say('لا عكس مجدول مستحق (أو أن فتراته مقفلة)', 'no');
    const direct = pre.length > 0 && pre[0].status === 'posted', cur = today().slice(0, 7);
    const amt = (r) => money(sum(r.lines, l => l.debit)), past = pre.filter(r => String(r.date).slice(0, 7) < cur);
    if (!window.confirm((direct ? 'سيُرحَّل مباشرة في الدفاتر' : 'سيُنشأ بانتظار الاعتماد') + ' ' + pre.length + ' قيد عكسي بتاريخ الجدولة:\n\n' + pre.map(r => '• ' + r.date + ' · ' + r.title + ' · ' + amt(r) + ' ر.س').join('\n')
      + (past.length ? '\n\n⚠ ' + past.length + ' منها بتاريخ شهر سابق — سيدخل في ذلك الشهر وقد يغيّر تقارير أُعدّت (الفترة غير مقفلة).' : '') + '\n\nمتابعة؟')) return;
    let made = [];
    const ok = await commit(d => { const r = revApply(d, me, org, today(), (j) => revLines(j.lines, j)); made = r.recs; return r.next; },
      { actionType: 'create', targetType: 'journal_entry', targetId: pre.map(r => r.id).join(','), need: 'post', title: 'أنشأ القيود العكسية المجدولة المستحقة', details: pre.length + ' قيد · ' + (direct ? 'رُحِّل مباشرة' : 'بانتظار الاعتماد') });
    if (ok) say('أُنشئ ' + (made.length || pre.length) + ' قيد عكسي — ' + (direct ? 'رُحِّل مباشرة' : 'بانتظار الاعتماد') + ' ✓');
  };
  const setRecur = async (t, patch) => { await commit(d => ({ ...d, jeRecurring: patch === null ? (d.jeRecurring || []).filter(x => x.id !== t.id) : (d.jeRecurring || []).map(x => x.id === t.id ? { ...x, ...patch } : x) }),
    { actionType: patch === null ? 'delete' : 'update', targetType: 'journal_entry', targetId: t.id, need: 'post', title: patch === null ? 'حذف قيدًا دوريًا' : 'عدّل قيدًا دوريًا', details: t.title }); };
  const jmSaving = useRef(false);
  const jmPlan = jm?.distribution ? distributeJournal(jm.distribution.from, jm.distribution.to, jm.lines) : null;
  const jeCtl = jeCtlOn(org), jeNum = jeNumOn(org), jePer = jeNumPer(org), stamp = (d, rs) => jeNum ? jeStamp(d.journalManual, rs, jePer, org) : rs;   // v56.338: MISC عند الرموز الموحّدة   // v56.144   // v56.142
  const saveJm = async () => {
    if (jmSaving.current) return;
    if (!jm.distribution && periodLocked(org, jm && jm.date)) return say(LOCK_MSG(jm.date), 'no');
    { const me0 = today().slice(0, 7); if (!jm.distribution && sodOn(org, 'jeFuture') && String(jm.date || today()).slice(0, 7) > me0) return say('تاريخ القيد بعد نهاية الشهر الحالي — الضابط مفعّل من صيانة النظام', 'no'); }   // v56.130 (قرار المالك)
    if (jm.recur && jm.recurEnd && jm.recurEnd < (jm.date || today())) return say('تاريخ انتهاء التكرار قبل تاريخ القيد', 'no');
    if (jeCtl && String(jm.title || '').trim().length < 3) return say('اكتب بيان القيد (3 أحرف على الأقل)', 'no');   // v56.142 (JE-09)
    if (!jmOk) return say(/^السطر/.test(jmErr) ? jmErr : 'القيد غير مكتمل — اختر الحسابات وتأكد أن مجموع المدين يساوي الدائن', 'no');
    if (coaV2On(org)) {   // v56.136 (COA-07، COA-11)
      const used = jm.lines.filter(l => l.code && ((Number(l.debit) || 0) + (Number(l.credit) || 0)) > 0).map(l => String(l.code));
      const off = used.find(c => (accByCode[c] || {}).off); if (off) return say('الحساب ' + off + ' موقوف — اختر حسابًا نشطًا', 'no');
      const CT = coaCtlCodes(org), ct = [...new Set(used.filter(c => CT.has(c)))];   // v56.141 (JE-05): الافتتاحي لا يتجاوز المنع
      if (ct.length && !jeOwner(me)) return say('الحساب ' + ct.join('، ') + ' حساب رقابة يتحرك من سجله الفرعي — القيد اليدوي عليه لمسؤول النظام فقط', 'no');
      if (ct.length && !jm.opening && !window.confirm('الحساب ' + ct.join('، ') + ' حساب رقابة، والقيد اليدوي عليه قد يُخلّ بمطابقته مع السجل الفرعي.\n\nمتابعة كاستثناء؟')) return;
    }
    { const bad = jmCcBad(jm); if (bad) return say('مركز تكلفة السطر ' + bad + ' غير معرّف — اختر فرعًا أو المركز الرئيسي', 'no'); }   // v56.98 (§5.1): لا يُحفظ مركز غير معرّف من النموذج
    { const ww = whtSettleWarn(org, { lines: (jm.lines || []).map(l => ({ code: l.code, debit: Number(l.debit) || 0 })) }); if (ww && !window.confirm(ww + '\n\nمتابعة حفظ القيد؟')) return; }   // v56.51 (2-ج) تحذير لا منع
    if (brOn(org)) { const d0 = jm.date || today(), hit = [...new Set(jm.lines.filter(l => l.code && ((Number(l.debit) || 0) + (Number(l.credit) || 0)) > 0).map(l => String(l.code)))].map(c => [c, fiRecDate(ops, c)]).filter(([, rd]) => rd && d0 <= rd);   // v56.149 (BK-02) قرار المالك: تنبيه
      if (hit.length && !window.confirm('تاريخ القيد ' + d0 + ' داخل تسوية بنكية سابقة: ' + hit.map(([c, rd]) => c + ' حتى ' + rd).join('، ') + '.\nسيُقبل القيد وتُعلَّم التسوية «تحتاج إعادة».\n\nمتابعة؟')) return; }
    const direct = jePoster(me);   // v47.1: قيد المالك يُرحَّل مباشرة، وغيره ينتظر اعتماد المحاسب أو المالك
    const rec = {
      id: uid('jm'), date: jm.date || today(), title: (JM.on ? memoFix(jm.title, 300) : jm.title.trim()) || (jm.opening ? 'قيد افتتاحي' : 'قيد يدوي'),   // v56.98 (§4.4): بيان القيد بالتنظيف والإخفاء والمفتاح مشغّل
      opening: !!jm.opening, by: me?.name || '', byId: me?.id || '', createdAt: nowISO(),
      status: direct ? 'posted' : 'pending', ...(direct ? { approvedBy: me?.name || '', approvedAt: nowISO() } : {}),
      ...(jeCtl && String(jm.docRef || '').trim() ? { docRef: String(jm.docRef).trim().slice(0, 120) } : {}), ...(jm.docId ? { docId: jm.docId } : {}),   // v56.145 (JE-06)
      ...(jm.branchId ? { branchId: jm.branchId } : {}), ...(jm.projectId ? { projectId: jm.projectId } : {}),   // v47.4 مركز التكلفة (الفرع) والمشروع
      lines: jm.lines.filter(l => l.code && ((Number(l.debit) || 0) + (Number(l.credit) || 0)) > 0)
        .map(l => { const lm = l.memo ? memoFix(l.memo, 200) : ''; const lb = jm.opening || !ccPL(l.code) ? '' : String(l.branchId || '');   // قرار المالك 2026-12-02: مركز السطر للإيراد والمصروف وحدهما   // v56.98 (فئة أ): بيان السطر بعد التنظيف والإخفاء (≤ 200) ومركزه الصريح — الغياب = وراثة فرع القيد
          return { code: l.code, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0, ...(JM.partnerLine && !jm.opening && jeLinePartnerOk(l.code, l.partnerKey) ? { partnerKey: l.partnerKey } : {}), ...(l.projectId && l.projectId !== jm.projectId ? { projectId: l.projectId } : {}), ...(l.deptId ? { deptId: l.deptId } : {}), ...(lm ? { memo: lm } : {}), ...(lb ? { branchId: lb } : {}) }; })
    };
    if (jeCtl && jm.img) { const id = await jmArchive(rec); if (!id) return say('تعذّر حفظ صورة المستند في الأرشيف — لم يُسجَّل القيد', 'no'); rec.docId = id; }   // v56.145 (JE-06)
    if (jm.distribution) {
      if (jm.opening || jm.editOf || jm.recur || jmPlan?.error || !jmPlan?.periods?.length)
        return say(isEn() ? 'Complete the date range for a new manual entry.' : 'أكمل نطاق التوزيع لقيد يدوي جديد.', 'no');
      const locked = jmPlan.periods.find(period => periodLocked(org, period.date));
      if (locked) return say(LOCK_MSG(locked.date), 'no');
      if (sodOn(org, 'jeFuture') && jmPlan.periods.some(period => period.date.slice(0, 7) > today().slice(0, 7))) return say('تاريخ القيد بعد نهاية الشهر الحالي — الضابط مفعّل من صيانة النظام', 'no');   // v56.130: الضابط يسري على كل فترات التوزيع
      if (!direct && jmPlan.periods.some(period => wfRequired(org, 'je', period.cents / 100).length !== wfRequired(org, 'je', jmD).length))
        return say(isEn() ? 'The split changes the required approval levels.' : 'يغيّر التوزيع مستويات الاعتماد المطلوبة للمبلغ الإجمالي.', 'no');
      const records = distributeJournal(jm.distribution.from, jm.distribution.to, rec.lines).periods.map((period, index) => ({
        ...rec, id: rec.id + '_' + (index + 1), date: period.date, lines: period.lines,
        title: rec.title + ' · ' + period.date.slice(0, 7)
      }));
      jmSaving.current = true;
      try {
        const ok = await commit(d => ({ ...d, journalManual: [...stamp(d, records), ...(d.journalManual || [])] }), {
          actionType: 'create', targetType: 'journal_entry', targetId: records.map(record => record.id).join(','),
          need: 'post', title: 'وزّع قيدًا على فترات', details: rec.title + ' · ' + money(jmD) + ' ر.س'
        });
        if (!ok) return;
        setJm(null);
        say(isEn() ? records.length + ' period entries created' : 'سُجّل ' + records.length + ' قيد حسب الفترات' + (direct ? '' : ' — بانتظار الاعتماد'));
      } finally { jmSaving.current = false; }
      return;
    }
    const tpl = jm.recur ? { id: uid('jr'), title: rec.title, every: jm.recurEvery || 'm', day: Number(rec.date.slice(8, 10)), next: recurNext(rec.date, jm.recurEvery || 'm', Number(rec.date.slice(8, 10))),
      ...(jm.recurEnd ? { end: jm.recurEnd } : {}), active: true, lines: rec.lines, ...(rec.branchId ? { branchId: rec.branchId } : {}), ...(rec.projectId ? { projectId: rec.projectId } : {}), by: me?.name || '', byId: me?.id || '', at: nowISO() } : null;   // v56.130: byId لفصل المهام في القيود المولّدة
    if (tpl) rec.recurId = tpl.id;
    if (jm.editOf) {
      const orig = (ops.journalManual || []).find(x => x.id === jm.editOf);
      if (!jeEditable(orig)) return say('لا تملك صلاحية تعديل هذا القيد', 'no');
      rec.replaces = orig.id;
      if (orig.pair) rec.pair = orig.pair;   // v56.142 (JE-04): تعديل المصحّح المعلّق يبقيه مرتبطًا بعكسه
      const rev = orig.status === 'posted' ? { id: uid('jm'), date: rec.date, title: 'عكس للتصحيح: ' + (orig.title || 'قيد يدوي'), reverses: orig.id, opening: false, by: me?.name || '', byId: me?.id || '', createdAt: nowISO(),
        status: rec.status, ...(direct ? { approvedBy: me?.name || '', approvedAt: nowISO() } : {}), ...revDims(orig), lines: revLines(orig.lines, orig) } : null;
      if (rev && !direct) { rec.pair = rev.pair = uid('jp'); }   // v56.142 (JE-04): العكس والمصحّح يُعتمدان معًا
      let race = ''; const elog = {
        actionType: 'update', targetType: 'journal_entry', targetId: orig.id + ' → ' + rec.id, need: 'post', perm: { kind: 'je', rec: orig }, ms: rec.status === 'posted' ? 'posted' : 'pending',   // v56.132 عرض فقط
        title: orig.status === 'posted' ? 'صحّح قيدًا مرحّلًا (عكس + قيد مصحّح)' : 'عدّل قيدًا قبل اعتماده', details: (orig.title || '') + ' · ' + money(sum(orig.lines, l => l.debit)) + ' ← ' + money(sum(rec.lines, l => l.debit)) + ' ر.س' };
      const ok = await commit(d => { race = jeEditRace(d.journalManual, orig.id, orig.status); return race ? d : { ...d, journalManual: [...stamp(d, rev ? [rev, rec] : [rec]), ...(d.journalManual || []).filter(x => rev || x.id !== orig.id)] }; },
        Object.assign(() => race ? null : elog, { need: elog.need, perm: elog.perm }));   // v56.141 (JE-08)
      if (race) return say(race, 'no');
      if (ok === false) return;
      setJm(null); return say(orig.status === 'posted' ? 'سُجّل التصحيح: قيد عكسي + قيد مصحّح' + (direct ? ' ✓' : ' — بانتظار الاعتماد') : 'عُدّل القيد ✓' + (direct ? '' : ' — بانتظار الاعتماد'));
    }
    // v56.128 (إصلاح — قرار المالك 2026-12-08): لا نجاح زائف — فشل الحفظ يُبقي النموذج مفتوحًا ببياناته (رسالة الفشل يعرضها commit)
    const okJe = await commit(d => ({ ...d, journalManual: [...stamp(d, [rec]), ...(d.journalManual || [])], ...(tpl ? { jeRecurring: [...(d.jeRecurring || []), tpl] } : {}) }), {
      actionType: 'create', targetType: 'journal_entry', targetId: rec.id, ms: rec.status === 'posted' ? 'posted' : 'pending',   // v56.132 حالة رسالة الحفظ (عرض فقط)
      need: 'post', title: (rec.opening ? 'أضاف قيدًا افتتاحيًا' : 'أضاف قيدًا محاسبيًا يدويًا') + (direct ? '' : ' (بانتظار الاعتماد)'),
      details: rec.title + ' · ' + money(sum(rec.lines, l => l.debit)) + ' ر.س'
    });
    if (okJe === false) return;
    if (tpl) say('سُجّل القيد وأُنشئ قيد دوري ' + RECUR_AR[tpl.every] + ' — القادم ' + tpl.next + ' ✓');
    setJm(null); if (!tpl) say(direct ? 'سُجّل القيد ✓ — التصحيح لاحقًا يكون بقيد عكسي لا بالحذف' : 'أُرسل القيد للاعتماد ✓ — يعتمده المحاسب أو المالك، ولا يدخل الدفاتر قبل ذلك');
  };
  // v47.1 — القيود اليدوية بانتظار الاعتماد
  const [jePend, setJePend] = useState(false);
  const pendJe = (ops.journalManual || []).filter(j => j.status === 'pending');
  // v49.5 — مسار اعتماد القيود المهيّأ: يعتمد كل مستوى دوره، والقيد يُرحَّل بعد آخر مستوى
  const jeAmt = (j) => Math.round(sum(j.lines || [], l => Number(l.debit) || 0) * 100) / 100;
  const jeApprovalAmount = j => j.deferredRevenue ? j.deferredRevenue.total / 100 : jeAmt(j);
  const jeWfOn = wfOn(org, 'je');
  const canDecideJe = (j) => jeWfOn ? wfCanAct(org, 'je', j, jeApprovalAmount(j), me).ok || (canApproveJe(me, j) && !wfRequired(org, 'je', jeApprovalAmount(j)).length) : canApproveJe(me, j);
  const decideJe = async (j, ok) => {
    const P = jePairIds(ops.journalManual, j), inP = (x) => P.has(x.id) && x.status === 'pending';   // v56.142 (JE-04)
    const numP = (d) => ok && jeNum ? { ...d, journalManual: docStamp(d.journalManual, [...P], jePre(org), 'jeNo', jePer, false, jeAlias(org)) } : d;   // v56.143: الرقم عند الترحيل
    const W = ok && jeWfOn && wfRequired(org, 'je', jeApprovalAmount(j)).length ? wfCanAct(org, 'je', j, jeApprovalAmount(j), me) : null;
    const checkDeferred = (record, data) => {
      if (record.deferredRevenue && !(org.customAccounts || []).some(account =>
        String(account.code) === record.deferredRevenue.liability && account.kind === 'liab' && !account.cash))
        return 'حساب الالتزام لم يعد صالحًا. راجع دليل الحسابات.';
      return deferredJournalApprovalError(record, data, today());
    };
    const deferredError = ok && checkDeferred(j, ops);
    if (deferredError) return say(deferredError, 'no');
    const commitDecision = async (update, log) => {
      if (!ok || !j.deferredRevenue) return commit(update, log);
      let error;
      const done = await commit(data => {
        const latest = (data.journalManual || []).find(record => record.id === j.id);
        const currentTier = latest && W ? wfCanAct(org, 'je', latest, jeApprovalAmount(latest), me) : null;
        error = !latest || latest.status !== 'pending' || !canDecideJe(latest) ||
          (W && (!currentTier?.ok || currentTier.tier.id !== W.tier.id))
          ? 'تغيّرت حالة القيد أو الاعتماد. أعد فتح السجل.'
          : checkDeferred(latest, data);
        return error ? data : update(data);
      }, Object.assign(() => error ? null : log, { need: log.need }));
      if (error) say(error, 'no');
      return done && !error;
    };
    if (W && !W.ok) return say(W.why, 'no');
    if (W && !W.last) {
      if (periodLocked(org, j.date)) return say(LOCK_MSG(j.date), 'no');
      const done = await commitDecision(d => ({ ...d, journalManual: (d.journalManual || []).map(x => inP(x) ? wfApprove(x, W.tier, me) : x) }),
        { actionType: 'approve', targetType: 'journal_entry', targetId: j.id, need: 'post', title: 'اعتمد مستوى من قيد — ' + W.tier.label, details: (j.title || '') + ' · ' + money(jeApprovalAmount(j)) });
      if (done) { const n = wfState(org, 'je', wfApprove(j, W.tier, me), jeApprovalAmount(j)).next; say('اعتُمد «' + W.tier.label + '» ✓ — بانتظار «' + (n ? n.label : '') + '» قبل الترحيل'); } return;
    }
    if (!W && !canDecideJe(j)) return say(j.byId === me?.id || j.by === me?.name ? 'لا تعتمد قيدًا أدخلته بنفسك — يعتمده محاسب آخر أو المالك' : 'اعتماد القيود للمحاسب أو المالك', 'no');
    if (P.size > 1) { const mates = (ops.journalManual || []).filter(x => P.has(x.id) && x.id !== j.id);
      if (mates.some(x => !canDecideJe(x))) return say('القيد مرتبط بقيد تصحيح آخر لا تملك اعتماده', 'no');
      const lk = mates.find(x => ok && periodLocked(org, x.date)); if (lk) return say(LOCK_MSG(lk.date), 'no'); }
    if (ok && periodLocked(org, j.date)) return say(LOCK_MSG(j.date), 'no');
    let reason = '';
    if (!ok) { reason = (window.prompt('سبب رفض القيد «' + (j.title || '') + '»:') || '').trim(); if (!reason) return; }
    const done = await commitDecision(d => numP({ ...d, journalManual: (d.journalManual || []).map(x => inP(x) ? { ...(W ? wfApprove(x, W.tier, me) : x), status: ok ? 'posted' : 'rejected', ...(ok ? { approvedBy: me?.name || '', approvedAt: nowISO() } : { rejectedBy: me?.name || '', rejectedAt: nowISO(), rejectReason: reason }) } : x) }),
      { actionType: ok ? 'approve' : 'reject', targetType: 'journal_entry', targetId: j.id, need: 'post', title: (ok ? 'اعتمد' : 'رفض') + ' قيدًا يدويًا — ' + (j.title || ''), details: money(sum(j.lines || [], l => l.debit || 0)) + ' ر.س · أدخله ' + (j.by || '') + (reason ? ' · السبب: ' + reason : '') });
    if (done) say((ok ? 'اعتُمد القيد ورُحّل للدفاتر ✓' : 'رُفض القيد') + (P.size > 1 ? ' — مع قيد التصحيح المرتبط به' : ''));
  };
  // v47.2 — عكس القيد اليدوي: قيد جديد بأطراف معكوسة بتاريخ اليوم، يمر بالاعتماد نفسه، ومرة واحدة لكل قيد
  const reverseJe = async (srcId) => {
    const j = (ops.journalManual || []).find(x => x.id === srcId); if (!j) return;
    if (j.deferredRevenue && (ops.journalManual || []).some(record =>
      record.deferredRevenue?.invoiceId === j.deferredRevenue.invoiceId && record.deferredRevenue.index > j.deferredRevenue.index &&
      record.status !== 'rejected' && !(ops.journalManual || []).some(reverse => reverse.reverses === record.id && reverse.status === 'posted')))
      return say('اعكس القيود اللاحقة للإيراد المؤجل أولًا.', 'no');
    if ((ops.journalManual || []).some(x => x.reverses === j.id && x.status !== 'rejected')) return say('هذا القيد عُكس مسبقًا', 'no');
    let d0 = today(), why = '';
    if (jeCtl) {   // v56.142 (JE-09): سبب إلزامي وتاريخ يُختار (افتراضه اليوم)
      why = (window.prompt('سبب عكس القيد «' + (j.title || '') + '»:') || '').trim(); if (!why) return;
      const dd = window.prompt('تاريخ القيد العكسي (سنة-شهر-يوم):', d0); if (dd == null) return; d0 = dd.trim();
      const er = jeRevErr(why, d0, j); if (er) return say(er, 'no');
      if (sodOn(org, 'jeFuture') && d0.slice(0, 7) > today().slice(0, 7)) return say('تاريخ القيد بعد نهاية الشهر الحالي — الضابط مفعّل من صيانة النظام', 'no');
    }
    if (periodLocked(org, d0)) return say(LOCK_MSG(d0), 'no');
    if (!jeCtl && !window.confirm('إنشاء قيد عكسي للقيد «' + (j.title || '') + '» بتاريخ اليوم؟')) return;
    const direct = jePoster(me);
    const rec = { id: uid('jm'), date: d0, title: 'عكس: ' + (j.title || 'قيد يدوي') + (why ? ' — ' + why.slice(0, 200) : ''), reverses: j.id, ...(why ? { revReason: why.slice(0, 300) } : {}), opening: false, by: me?.name || '', byId: me?.id || '', createdAt: nowISO(),
      status: direct ? 'posted' : 'pending', ...(direct ? { approvedBy: me?.name || '', approvedAt: nowISO() } : {}),
      ...revDims(j), lines: revLines(j.lines, j) };
    let race = ''; const rlog = { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post',
      title: 'عكس قيدًا يدويًا' + (direct ? '' : ' (بانتظار الاعتماد)'), details: (j.title || '') + ' · ' + money(sum(rec.lines, l => l.debit)) + ' ر.س' + (why ? ' · بتاريخ ' + d0 + ' · السبب: ' + why : '') };
    const ok = await commit(d => { race = jeEditRace(d.journalManual, j.id, j.status); return race ? d : { ...d, journalManual: [...stamp(d, [rec]), ...(d.journalManual || [])] }; }, Object.assign(() => race ? null : rlog, { need: rlog.need }));   // v56.141
    if (race) return say(race, 'no');
    if (ok) say(direct ? 'سُجّل القيد العكسي ✓' : 'أُرسل القيد العكسي للاعتماد ✓');
  };
  const [riskOpen, setRiskOpen] = useState(false);   // v56.145 (JE-13)
  const flipJeCtl = async () => { const on = !jeCtl; if (await commitOrg(g => ({ ...g, jeCtl: { ...(g.jeCtl || {}), on } }), { actionType: 'update', targetType: 'accounting_policy', targetId: 'jeCtl', need: 'edit', title: (on ? 'فعّل' : 'أوقف') + ' ضوابط القيود اليدوية', details: 'رقم ثابت، بيان إلزامي، سبب العكس وتاريخه' }) !== false) say(on ? 'فُعّلت ضوابط القيود ✓' : 'أُوقفت ضوابط القيود'); };
  const flipJePer = async () => { const per = jeNoPer(org) === 'm' ? 'y' : 'm'; if (await commitOrg(g => ({ ...g, jeCtl: { ...(g.jeCtl || {}), per } }), { actionType: 'update', targetType: 'accounting_policy', targetId: 'jeCtl', need: 'edit', title: 'غيّر دورة ترقيم القيود', details: per === 'm' ? 'سنوي ← شهري (JV-سنة-شهر-0001)' : 'شهري ← سنوي (JV-سنة-000001)' }) !== false) say('دورة الترقيم: ' + (per === 'm' ? 'شهرية' : 'سنوية') + ' ✓ — الأرقام السابقة لا تتغير'); };
  const delPendJe = async (j) => {
    if (!(j.byId === me?.id || j.by === me?.name || canApproveJe(me))) return say('الحذف لمن أدخل القيد أو للمعتمِد', 'no');
    if (!window.confirm('حذف القيد «' + (j.title || '') + '» قبل اعتماده؟')) return;
    if (await commit(d => ({ ...d, journalManual: (d.journalManual || []).filter(x => !(jePairIds(ops.journalManual, j).has(x.id) && x.status === 'pending')) }), { actionType: 'delete', targetType: 'journal_entry', targetId: j.id, need: 'post', title: 'حذف قيدًا يدويًا قبل اعتماده — ' + (j.title || '') }) === false) return;
  };
  /* v56.92 «واجهة العمل v2» (org.uiShell.v2 فقط): إجراءات القيد بشروط الشكل القديم حرفيًا — نافذة «قيود بانتظار الاعتماد» للمعلّق، وتفاصيل «القيود اليومية» للمرحّل
     (والنافذة لا تُفتح إلا لمن له canPost). نفس الدوال (decideJe/editJm/delPendJe/reverseJe/copyJm) — لا مسار كتابة جديد */
  const jeActs = (j) => { const jj = j, jid = j.id;
    if (j.status === 'pending') return !canPost ? [] : [
      canDecideJe(j) && { k: 'ok', pri: true, ar: 'اعتماد وترحيل', en: 'Approve & post', icon: Check, on: () => decideJe(j, true) },
      canDecideJe(j) && { k: 'no', ar: 'رفض', en: 'Reject', on: () => decideJe(j, false) },
      jeEditable(j) && { k: 'edit', ar: 'تعديل', en: 'Edit', on: () => editJm(j) },
      (j.byId === me?.id || j.by === me?.name) && { k: 'del', ar: 'حذف', en: 'Delete', icon: Trash2, on: () => delPendJe(j) }];
    if (j.status && j.status !== 'posted') return [];   // المرفوض: لا إجراء (كما في الشكل القديم)
    const rv = (ops.journalManual || []).find(x => x.reverses === jid && x.status !== 'rejected');
    const base = canPost && jj && !jj.vatClose && !jj.vatPay && !jj.vatUndo;
    return [
      base && !rv && !jj.reverses && { k: 'rev', ar: 'عكس القيد', en: 'Reverse the entry', icon: RotateCcw, on: () => reverseJe(jid) },
      autoRevOn(org) && base && !rv && !jj.reverses && ((ops.revSched || []).some(x => x.jeId === jid) ? { k: 'unsched', ar: 'إلغاء العكس المجدول', en: 'Cancel scheduled reversal', on: () => unschedRev(jid) } : { k: 'sched', ar: 'جدولة عكس', en: 'Schedule a reversal', on: () => schedRev(jid) }),
      base && !rv && !jj.reverses && jeEditable(jj) && { k: 'edit', ar: 'تعديل', en: 'Edit', on: () => editJm(jj) },
      canPost && jj && !jj.vatClose && !jj.vatPay && !jj.vatUndo && !jj.closing && { k: 'copy', ar: 'نسخ القيد', en: 'Copy the entry', on: () => copyJm(jj) }];
  };

  // v9.7 — الحسابات القابلة لإدخال رصيد افتتاحي (أصول/خصوم، عدا ضريبة ومجمع إهلاك وأصول ثابتة ورأس المال المحسوب)
  const obAccounts = A.accounts.filter(a => !a.susp && (a.kind === 'asset' || a.kind === 'liab') && !['1501', '2301', '1701', '1791'].includes(a.code));
  const saveOB = async () => {
    const asOf = (obD.asOf || today()).slice(0, 10);
    if (periodLocked(org, asOf)) return say(LOCK_MSG(asOf), 'no');
    const lines = obAccounts.map(a => {
      const amt = Math.round((Number(obD.map[a.code]) || 0) * 100) / 100;
      if (!amt) return null;
      return a.kind === 'asset' ? { code: a.code, debit: amt, credit: 0 } : { code: a.code, debit: 0, credit: amt };
    }).filter(Boolean);
    if (await commitOrg(d => ({ ...d, openingBalances: { asOf, enabled: obD.enabled !== false, lines } }), {
      actionType: 'update', targetType: 'opening_balances', targetId: 'ob',
      need: 'post', title: 'حدّث الأرصدة الافتتاحية', details: lines.length + ' حساب · بتاريخ ' + asOf
    }) === false) return;
    say('حُفظت الأرصدة الافتتاحية — يظهر القيد الافتتاحي في اليومية والميزان');
  };

  // v10.3 — حفظ إعداد إقفال السنة المالية (قيد إقفال آلي يُصفّر الإيرادات/المصروفات إلى الأرباح المبقاة)
  /* v56.248 (AC-3، قرار المجلس واعتماد المالك 2026-12-14): إقفال السنة وقفل فتراتها إجراء واحد — قيد الإقفال مشتق من القيود،
     فبلا قفل يغيّر أي قيد متأخر داخل السنة الأرباح المبقاة بصمت. الحفظ (أو الاعتماد) يقفل حتى شهر تاريخ الإقفال في الحفظ نفسه،
     بعد موانع القفل كلها؛ وإن فشل أي مانع لا يُحفظ الإقفال ولا يُقفل الشهر. */
  const yeLockAndSave = async (cd, nextYe, title, details) => {
    const ym = cd.slice(0, 7), lt = plCfg.lockedThrough || '';
    const needLock = !lt || lt < ym;
    if (needLock) {
      const o2 = { ...org, yearEnd: nextYe(org) };
      const g = lockGate(ym, o2); if (g) { say('لم يُحفظ إقفال السنة — يجب قفل الفترات حتى ' + ym + ' معه، والقفل ممنوع: ' + g.replace(/^لا قفل( —)? ?/, ''), 'no'); return false; }
      if (!window.confirm('إقفال السنة حتى ' + cd + ' يقفل معه الفترات المحاسبية حتى نهاية شهر ' + ym + ' (الشهر كله) 🔒\nبعدها لا يُقبل قيد بتاريخ داخل السنة المُقفلة إلا بفتح استثنائي موثّق.\nهل تتابع؟')) return false;
      if (!(await opsrAck(ym))) return false;
    }
    if (await commitOrg(d => {
      const out = { ...d, yearEnd: nextYe(d) };
      if (!needLock) return out;
      const cur = d.periodLocks || {};
      const log = [{ id: uid('pl'), at: nowISO(), by: me.name, action: 'lock', month: ym, via: 'year_end' }, ...(cur.log || [])].slice(0, 60);
      if (cur.lockedThrough && cur.lockedThrough >= ym) return out;   // لا يُخفَّض قفل أحدث (مستخدم آخر أقفل أبعد في اللحظة نفسها)
      return { ...out, periodLocks: { ...cur, lockedThrough: ym, log } };
    }, { actionType: 'update', targetType: 'year_end', targetId: 'yearend', need: 'edit', title, details: details + (needLock ? ' · وقُفلت الفترات حتى ' + ym : '') }) === false) return false;
    return needLock ? ' — وقُفلت الفترات حتى ' + ym + ' 🔒' + await freezeSnaps(ym, { ...org, yearEnd: nextYe(org), periodLocks: { ...(org.periodLocks || {}), lockedThrough: ym } }) : '';
  };

  // v10.3 — حفظ إعداد إقفال السنة المالية (قيد إقفال آلي يُصفّر الإيرادات/المصروفات إلى الأرباح المبقاة)
  const saveYearEnd = async () => {
    const cd = (yeD.closeDate || '').slice(0, 10);
    if (yeD.enabled && !cd) return say('اختر تاريخ إقفال السنة', 'no');
    if (yeD.enabled && cd > today()) return say('تاريخ الإقفال في المستقبل — اختر تاريخًا منتهيًا', 'no');
    const nextYe = (d) => yearEndNext(d.yearEnd, yeD.enabled, cd, yeD.enabled && yeD.auto, [...yearEndPending(d, A), ...yearEndDue(d)]);   // v56.0: السنوات السابقة تبقى مُقفلة
    if (!yeD.enabled) {   // الإيقاف: بلا شرط قفل (الحارس المركزي يمنعه إن مسّ شهرًا مقفلًا)
      if (await commitOrg(d => ({ ...d, yearEnd: nextYe(d) }), { actionType: 'update', targetType: 'year_end', targetId: 'yearend', need: 'edit', title: 'أوقف إقفال السنة المالية', details: 'موقوف' }) === false) return;
      return say('أُوقف إقفال السنة');
    }
    const r = await yeLockAndSave(cd, nextYe, 'فعّل إقفال السنة المالية', 'حتى ' + cd + (yeD.auto ? ' · تلقائي للسنوات التالية' : ''));
    if (r === false) return;
    say('فُعّل الإقفال — تولّد قيد إقفال السنة وحُوّل الصافي إلى الأرباح المبقاة ✓' + r + ((org.ledger || {}).on && r ? ' — رحّل قيد الإقفال إلى الدفتر المخزّن من «صيانة النظام ← ترحيل الناقص» (افتح نافذة الترحيل أولًا)' : ''), r.includes('⚠') ? 'no' : undefined);
  };

  // v56.183 (YE-AUTO): اعتماد إقفال سنة أُقفلت تلقائيًا — يحفظها في السجل فتصير دائمة، ويُسجَّل في سجل الإجراءات
  // v56.248 (AC-3): والاعتماد يقفل الفترات حتى شهر نهايتها في الإجراء نفسه
  const approveYearEnd = async (cd) => {
    const yrs = yearEndDue(org).filter(x => x <= cd);
    const r = await yeLockAndSave(cd, (d) => yearEndNext(d.yearEnd, true, cd, true, yearEndDue(d).filter(x => x <= cd)), 'اعتمد إقفال السنة المالية', 'السنوات المنتهية في: ' + (yrs.length ? yrs.join('، ') : cd));
    if (r === false) return;
    setYeD(s => ({ ...s, closeDate: cd }));
    say('اعتُمد إقفال السنة حتى ' + cd + ' ✓' + r + ((org.ledger || {}).on ? ' — رحّل قيد الإقفال إلى الدفتر المخزّن من «صيانة النظام ← ترحيل الناقص»' + (r ? ' (شهره صار مقفلًا: افتح نافذة الترحيل أولًا)' : '') : ''), r.includes('⚠') ? 'no' : undefined);
  };

  // v10.5 — حفظ الموازنة التقديرية (مبالغ شهرية لكل حساب إيراد/مصروف)
  const saveBudget = async () => {
    const lines = Object.keys(budD.map).map(code => { const amount = Math.round((Number(budD.map[code]) || 0) * 100) / 100; return amount > 0 ? { code, amount } : null; }).filter(Boolean);
    if (await commitOrg(d => ({ ...d, budget: { enabled: !!budD.enabled, lines } }), {
      actionType: 'update', targetType: 'budget', targetId: 'budget',
      need: 'post', title: budD.enabled ? 'حدّث/فعّل الموازنة التقديرية' : 'أوقف الموازنة التقديرية',
      details: lines.length + ' بند'
    }) === false) return;
    say(budD.enabled ? 'حُفظت الموازنة — قارِن الفعلي بالمخطّط شهريًا ✓' : 'حُفظت الموازنة (موقوفة)');
  };

  // v11.4 — حفظ افتراضات التوقّع النقدي (فارغ = يستخدم المتوسط التاريخي تلقائيًا)
  const saveForecast = async () => {
    const num = (s) => s === '' ? null : (Math.round((Number(s) || 0) * 100) / 100);
    if (await commitOrg(d => ({ ...d, forecastCfg: { monthlySales: num(fcD.monthlySales), monthlyOpex: num(fcD.monthlyOpex), safetyBuffer: num(fcD.buffer), horizon: Number(fcD.horizon) || 6 } }), {
      actionType: 'update', targetType: 'year_end', targetId: 'forecast',
      need: 'post', title: 'حدّث افتراضات التوقّع النقدي', details: 'أفق ' + (fcD.horizon || 6) + ' أشهر'
    }) === false) return;
    say('حُفظت افتراضات التوقّع ✓');
  };

  // v11.6 — حفظ عتبة التدقيق
  const saveAudit = async () => {
    if (await commitOrg(d => ({ ...d, auditCfg: { largeAmount: Math.round((Number(audD.largeAmount) || 0) * 100) / 100 } }), {
      actionType: 'update', targetType: 'year_end', targetId: 'audit', need: 'edit', title: 'حدّث عتبة التدقيق الداخلي', details: 'حد المبلغ الكبير ' + money(Number(audD.largeAmount) || 0)
    }) === false) return;
    say('حُفظت عتبة التدقيق ✓');
  };

  // v9.9 — حفظ تسوية كشف تطبيق توصيل
  const saveStl = async () => {
    if (!stlF) return;
    if (periodLocked(org, stlF.date)) return say(LOCK_MSG(stlF.date), 'no');
    if (!stlF.appId) return say('اختر تطبيق التوصيل', 'no');
    const dep = Math.round((Number(stlF.deposit) || 0) * 100) / 100;
    const ded = Math.round((Number(stlF.deductions) || 0) * 100) / 100;
    const invOnly = !!stlF.invOnly;   // v56.222 (قرار المالك): فاتورة عمولة شهرية مستقلة عن الإيداع
    if (invOnly && !appCommVatOn(org, stlF.date)) return say('ضريبة مدخلات العمولة غير مفعّلة لهذا التاريخ', 'no');
    if (!invOnly && dep + ded <= 0) return say('أدخل مبلغ الإيداع', 'no');
    const stApp = (org.deliveryApps || []).find(a => a.id === stlF.appId) || {};
    const appNm = stApp.n || 'تطبيق';
    // v56.222 (RC-07): ضريبة فاتورة التطبيق — فقط حين الميزة مفعّلة لتاريخ التسوية وأُدخل مبلغ
    let cvx = {};
    if (appCommVatOn(org, stlF.date)) {
      const vat = Math.round((Number(stlF.vat) || 0) * 100) / 100, commNet = Math.round((Number(stlF.commNet) || 0) * 100) / 100, invNo = String(stlF.invNo || '').trim();
      const invDate = String(stlF.invDate || '').slice(0, 10);
      const err = (invOnly && !(vat > 0)) ? 'أدخل ضريبة الفاتورة' : acvCheck({ vat, commNet, invNo, rate: appVatRate(stApp), invDate: vat > 0 ? invDate : undefined, date: stlF.date });
      if (err) return say(err, 'no');
      const dup = vat > 0 ? acvDupInv(ops.appSettlements, stlF.appId, invNo) : null;   // مراجعة: منع الخصم المزدوج
      if (dup) return say('رقم الفاتورة ' + invNo + ' مسجّل في تسوية ' + appNm + ' بتاريخ ' + String(dup.date || '').slice(0, 10) + ' — لا تُخصم الفاتورة مرتين', 'no');
      if (vat > 0) cvx = { vat, commNet, invNo, invDate, appName: appNm, appVatNo: String(stApp.vatNo || ''), ...(invOnly ? { invOnly: true } : {}) };   // لقطة الاسم والرقم الضريبي وقت التسجيل
    }
    const rec = { id: uid('astl'), appId: stlF.appId, date: stlF.date || today(), deposit: invOnly ? 0 : dep, deductions: invOnly ? 0 : ded, ...cvx, note: stlF.note || '', by: me?.name || '', createdAt: nowISO() };
    if (await commit(d => ({ ...d, appSettlements: [rec, ...(d.appSettlements || [])] }), {
      actionType: 'create', targetType: 'app_settlement', targetId: rec.id,
      need: 'post', title: 'سجّل تسوية كشف تطبيق', details: appNm + ' · إيداع ' + money(dep) + (ded ? ' · خصم ' + money(ded) : '') + (cvx.vat ? ' · ضريبة مدخلات ' + money(cvx.vat) + ' (فاتورة ' + cvx.invNo + ')' : '')
    }) === false) return;
    setStlF(null); say(invOnly ? 'سُجّلت فاتورة العمولة — نُقلت ضريبتها ' + money(cvx.vat) + ' من الخصومات إلى ضريبة المدخلات' : 'سُجّلت التسوية — أُقفلت ذمة ' + appNm + ' بمقدار ' + money(dep + ded));
  };

  // ===== v11.2: تصدير للمحاسب — CSV بترميز UTF-8 (يفتح في Excel بالعربية)، يحترم الفترة والفرع =====
  const toCsv = (rows) => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const dlFile = (name, text) => {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  const kindAr = { asset: 'أصول', liab: 'خصوم', equity: 'حقوق ملكية', rev: 'إيرادات', exp: 'مصروفات' };
  const expTag = (from || to) ? ((from || 'البداية') + '_' + (to || today())) : ('حتى_' + today());
  const journalRows = () => {
    // v56.98 (§11.3): والمفتاح مشغّل — البيان «العنوان — البيان»، وبعد «اسم الحساب» «بيان السطر» و«مركز التكلفة»؛ والمفتاح مطفأ: 8 أعمدة كما هي
    const ex = JM.on;
    const rows = [['رقم القيد', 'التاريخ', 'البيان', 'المصدر', 'رمز الحساب', 'اسم الحساب', ...(ex ? ['الشريك', 'بيان السطر', 'مركز التكلفة'] : []), 'مدين', 'دائن']];
    jrEntries.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.no || '').localeCompare(b.no || ''))
      .forEach(e => e.lines.forEach(l => rows.push([e.no, e.date, dsc(e), e.src, l.code, l.name, ...(ex ? [jpn(e, l), l.memo || '', brNm(lnCc(e, l))] : []), l.debit || '', l.credit || ''])));
    rows.push(['', '', '', '', '', 'الإجمالي', ...(ex ? ['', '', ''] : []), Math.round(tbD * 100) / 100, Math.round(tbC * 100) / 100]);
    return rows;
  };
  const tbRows = () => {
    const rows = [['رمز الحساب', 'اسم الحساب', 'النوع', 'رصيد أول المدة', 'مدين', 'دائن', 'رصيد آخر المدة']];
    A.accounts.filter(tbShow).forEach(a => { const x = tbMov(a); rows.push([a.code, a.name, kindAr[a.kind] || a.kind, Math.round(tbOpen(a) * 100) / 100, Math.round(x.debit * 100) / 100, Math.round(x.credit * 100) / 100, tbClose(a)]); });
    if (Math.abs(tbUpl) > 0.004) rows.push(['', 'نتيجة سنوات سابقة غير مقفلة', 'حقوق الملكية', tbUpl, 0, 0, tbUpl]);
    rows.push(['', 'الإجمالي', '', '', Math.round(tbD * 100) / 100, Math.round(tbC * 100) / 100, '']);
    if (vatRec) { rows.push(['', '', '', '', '', '', ''], ['', 'مطابقة الضريبة مع الإقرار', '', 'ميزان المراجعة', 'الإقرار', 'الفرق', ''],
      ['2301', 'ضريبة المخرجات', '', vatRec.tbOut, r2x(vsum.out), vatRec.dOut, ''], ['1501', 'ضريبة المدخلات', '', vatRec.tbIn, r2x(vsum.inn), vatRec.dIn, '']); }
    return rows;
  };
  const fsRows = () => {
    const R = (n) => Math.round(n * 100) / 100;
    const rows = [['قائمة الدخل', ''], ['الحساب', 'المبلغ']];
    isRowsOf(isY).forEach(r => rows.push(r.t === 'head' ? [r.label, ''] : [(r.ind ? '    ' : '') + r.label, R(r.amt)]));
    rows.push(['', '']);
    rows.push(['قائمة المركز المالي', ''], ['الحساب', 'المبلغ']);
    bsRowsOf(bsY, bsOk).forEach(r => rows.push(r.t === 'head' || r.t === 'grp' ? [r.label, ''] : [(r.t === 'line' ? '    ' : '') + r.label, R(r.amt)]));
    return rows;
  };
  const coaRows = () => { const rows = [['رمز الحساب', 'اسم الحساب', 'النوع']]; A.accounts.forEach(a => rows.push([a.code, a.name, kindAr[a.kind] || a.kind])); return rows; };
  const isRows = () => {
    const R = (n) => Math.round(n * 100) / 100; const rows = [['الحساب', 'المبلغ']];
    isRowsOf(isY).forEach(r => rows.push(r.t === 'head' ? [r.label, ''] : [(r.ind ? '    ' : '') + r.label, R(r.amt)]));
    return rows;
  };
  const bsRows = () => {
    const R = (n) => Math.round(n * 100) / 100; const rows = [['الحساب', 'المبلغ']];
    bsRowsOf(bsY, bsOk).forEach(r => rows.push(r.t === 'head' || r.t === 'grp' ? [r.label, ''] : [(r.t === 'line' ? '    ' : '') + r.label, R(r.amt)]));
    return rows;
  };
  const dlBlob = (name, blob) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1500); };
  const exportExcel = () => {
    try {
      const blob = makeXlsx([
        { name: 'دليل الحسابات', rows: coaRows() },
        { name: 'اليومية', rows: journalRows() },
        { name: 'ميزان المراجعة', rows: tbRows() },
        { name: 'قائمة الدخل', rows: isRows() },
        { name: 'المركز المالي', rows: bsRows() }
      ]);
      dlBlob('حزمة_المحاسب_' + expTag + '.xlsx', blob);
    } catch (e) { say('تعذّر توليد ملف Excel — جرّب تصدير CSV', 'no'); }
  };
  const exportJournal = () => dlFile('يومية_' + expTag + '.csv', toCsv(journalRows()));
  const exportTB = () => dlFile((tbPreOn ? 'ميزان_المراجعة_قبل_الإقفال_' : 'ميزان_المراجعة_') + expTag + '.csv', toCsv(tbRows()));
  const exportFS = () => dlFile('القوائم_المالية_' + expTag + '.csv', toCsv(fsRows()));
  // v15.4: تصدير كل تقرير في ملف Excel (.xlsx) مستقل — بدل الملف المجمّع
  const xlOne = (base, rows) => { try { dlBlob(base + '_' + expTag + '.xlsx', makeXlsx([{ name: base.replace(/_/g, ' ').slice(0, 28), rows }])); } catch (e) { say('تعذّر توليد Excel', 'no'); } };
  const xlCoa = () => xlOne('دليل_الحسابات', coaRows());
  // v50.0 (G2): اليومية والميزان بالقالب الموحد — ترويسة ورأس مجمّد وتنسيق أرقام ومجاميع بصيغ SUM حقيقية
  const rptMeta = { user: me?.name || '', source: 'مُكتسَب — المحاسبة' };
  const rptPer = (from || to) ? ((from || '…') + ' ← ' + (to || '…')) : 'كل الفترات';
  const xlRpt = (base, spec) => { try { dlBlob(base + '_' + expTag + '.xlsx', makeRptXlsx(org, spec)); } catch (e) { say('تعذّر توليد Excel', 'no'); } };
  const xlJournal = () => xlRpt('دفتر_اليومية', { id: 'journal', title: 'دفتر اليومية', sub: rptPer, meta: rptMeta, filters: bfLabel ? [['الفرع', bfLabel]] : [],
    columns: [{ key: 'no', label: 'رقم القيد', w: 10 }, { key: 'date', label: 'التاريخ', type: 'date' }, { key: 'title', label: 'البيان', w: 34 }, { key: 'src', label: 'المصدر', w: 16 }, { key: 'code', label: 'رمز الحساب', w: 10 }, { key: 'name', label: 'اسم الحساب', w: 26 },
      ...(JM.on ? [{ key: 'partner', label: 'الشريك', w: 24 }, { key: 'lmemo', label: 'بيان السطر', w: 28 }, { key: 'cc', label: 'مركز التكلفة', w: 16 }] : []), { key: 'debit', label: 'مدين', type: 'money', total: 'sum' }, { key: 'credit', label: 'دائن', type: 'money', total: 'sum' }],
    rows: jrEntries.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.no || '').localeCompare(b.no || '')).flatMap(e => e.lines.map(l => ({ no: e.no, date: e.date, title: dsc(e), src: e.src, code: l.code, name: l.name, ...(JM.on ? { partner: jpn(e, l), lmemo: l.memo || '', cc: brNm(lnCc(e, l)) } : {}), debit: l.debit || null, credit: l.credit || null }))) });
  const xlTB = () => xlRpt(tbPreOn ? 'ميزان_المراجعة_قبل_الإقفال' : 'ميزان_المراجعة', { id: 'tb', title: tbPreOn ? 'ميزان المراجعة قبل الإقفال' : 'ميزان المراجعة', sub: rptPer, meta: rptMeta, filters: bfLabel ? [['الفرع', bfLabel]] : [],
    columns: [{ key: 'code', label: 'رمز الحساب', w: 10 }, { key: 'name', label: 'اسم الحساب', w: 32 }, { key: 'kind', label: 'النوع', w: 12 }, { key: 'open', label: 'رصيد أول المدة', type: 'money' }, { key: 'debit', label: 'مدين', type: 'money', total: 'sum' }, { key: 'credit', label: 'دائن', type: 'money', total: 'sum' }, { key: 'close', label: 'رصيد آخر المدة', type: 'money' }],
    rows: A.accounts.filter(tbShow).map(a => { const x = tbMov(a); return { code: a.code, name: a.name, kind: kindAr[a.kind] || a.kind, open: Math.round(tbOpen(a) * 100) / 100, debit: Math.round(x.debit * 100) / 100, credit: Math.round(x.credit * 100) / 100, close: tbClose(a) }; }),
    notes: [Math.abs(tbD - tbC) < 0.01 ? 'المدين = الدائن — متوازن' : 'تنبيه: ' + tbBalTxt.replace(/^— /, '')] });
  const xlIS = () => xlOne('قائمة_الدخل', isRows());
  const xlBS = () => xlOne('المركز_المالي', bsRows());

  // ===== v11.4: محرك التوقّع النقدي — رصيد حالي + مبيعات متوقّعة + تحصيل ذمم التطبيقات − (موردون مستحقون + رواتب + مصروفات تشغيل) =====
  const fcastData = () => {
    const R = (n) => Math.round(n * 100) / 100;
    const cashNow = R(sum(A.accounts.filter(a => a.cash), a => a.balance));
    const appRecv = R(sum(A.accounts.filter(a => /^13/.test(a.code)), a => a.balance));   // ذمم التطبيقات — تُحصّل قريبًا
    const cc = (ops.closings || []).filter(countedClosing);
    const recent = [...new Set(cc.map(c => (c.date || '').slice(0, 7)))].sort().slice(-6);
    const nMo = Math.max(1, recent.length);
    const inRecent = (c) => recent.includes((c.date || '').slice(0, 7));
    const avgSales = Math.round(sum(cc.filter(inRecent), c => c.totalRevenue || 0) / nMo);
    const avgOpex = Math.round(sum(cc.filter(inRecent), c => sum(c.expenses || [], e => e.amount || 0)) / nMo);
    const gcfg = org.gosiCfg || {};
    // v56.241 (H2b) قرار المالك: بلا صلاحية الرواتب ⇒ إجمالي واحد بلا أسماء (محسوب على جهاز مخوّل ومخزّن في org.hrPii.tot)
    const payNA = !hrpCalc(org) && !hrpTot(org), payAge = !hrpCalc(org) ? hrpTotAge(org) : null;   // غائب ⇒ «غير متاح»، ومخزّن ⇒ «محسوب في»
    const payroll = !hrpCalc(org) ? (payNA ? 0 : R(hrpTot(org).fc)) : R(sum((org.employees || []).filter(e => e.isActive !== false), e => {
      const gross = (e.baseSalary || 0) + (e.housingAllowance || 0) + (e.transportAllowance || 0) + (e.otherAllowance || 0);
      const grr = gosiRatesFor(e, gcfg); const gEr = (gcfg.enabled && e.gosiSubject) ? Math.round(grr.base * grr.er) / 100 : 0;
      return gross + gEr;
    }));
    const cnIx = invRemCtx(ops);   // v56.67 (قرار المجلس ج و9) المعادلة الموحّدة: الدفعات وسداد الفروع والمخصّص والإشعارات الدائنة
    const outstanding = (ops.invoices || []).map(i => ({ due: ((i.dueDate || i.date || today()) + '').slice(0, 7), rem: invOpenRem(i, cnIx) })).filter(x => x.rem > 0.004);
    const monthlySales = fcD.monthlySales !== '' ? (Number(fcD.monthlySales) || 0) : avgSales;
    const monthlyOpex = fcD.monthlyOpex !== '' ? (Number(fcD.monthlyOpex) || 0) : avgOpex;
    const buffer = fcD.buffer !== '' ? (Number(fcD.buffer) || 0) : 0;
    const horizon = Math.max(1, Math.min(12, Number(fcD.horizon) || 6));
    const ymAddL = (ym, k) => { const pr = ym.split('-').map(Number); const t = pr[0] * 12 + (pr[1] - 1) + k; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String((t % 12) + 1).padStart(2, '0'); };
    const curYm = today().slice(0, 7);
    let opening = cashNow; const rows = [];
    for (let k = 0; k < horizon; k++) {
      const ym = ymAddL(curYm, k);
      const recv = k === 0 ? appRecv : 0;
      const payDue = R(sum(outstanding.filter(o => k === 0 ? o.due <= ym : o.due === ym), o => o.rem));
      const inflow = R(monthlySales + recv);
      const outflow = R(payDue + payroll + monthlyOpex);
      const closing = R(opening + inflow - outflow);
      rows.push({ ym, opening: R(opening), sales: monthlySales, recv, payDue, payroll, opex: monthlyOpex, inflow, outflow, closing });
      opening = closing;
    }
    const minClosing = rows.length ? Math.min(...rows.map(r => r.closing)) : cashNow;
    const gap = rows.find(r => r.closing < buffer - 0.004);
    return { cashNow, appRecv, avgSales, avgOpex, payroll, payNA, payAge, monthlySales, monthlyOpex, buffer, horizon, rows, minClosing, gap };
  };
  const printForecast = () => {
    const f = fcastData();
    const rws = f.rows.map(r => `<tr><td>${_xe(r.ym)}</td><td class="n">${money(r.opening)}</td><td class="n">${money(r.sales)}</td><td class="n">${r.recv ? money(r.recv) : '—'}</td><td class="n">${r.payDue ? money(r.payDue) : '—'}</td><td class="n">${(f.payNA ? 'غير متاح' : money(r.payroll))}</td><td class="n">${money(r.opex)}</td><td class="n">${money(r.closing)}</td></tr>`).join('');
    printA4(org, 'التوقّع النقدي — ' + f.horizon + ' أشهر', 'من ' + arDate(today()) + ' · النقد الآن ' + money(f.cashNow),
      `<table><thead><tr><th>الشهر</th><th>أول المدة</th><th>مبيعات متوقّعة</th><th>تحصيل تطبيقات</th><th>موردون مستحقون</th><th>رواتب</th><th>مصروفات تشغيل</th><th>آخر المدة</th></tr></thead><tbody>${rws}
      <tr class="tot"><td colspan="7">أدنى رصيد متوقّع خلال المدة</td><td class="n">${money(f.minClosing)}</td></tr></tbody></table>${f.payNA ? '<p>الرواتب غير متاحة على هذا الجهاز (بلا صلاحية الرواتب ولا إجمالي محسوب بعد) — التدفق الخارج لا يشملها، فالأرصدة أعلى من الواقع.</p>' : f.payAge ? '<p>الرواتب إجمالي بلا أسماء، محسوب في ' + _xe(f.payAge.at) + (f.payAge.stale ? ' — مضى عليه أكثر من 30 يومًا' : '') + '</p>' : ''}`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  };
  const exportPack = () => {
    const co = (org.company && org.company.name) || 'المنشأة';
    const all = [['حزمة المحاسب — ' + co], ['الفترة', expTag], [''], ['— دليل الحسابات —']]
      .concat(coaRows(), [[''], ['— دفتر اليومية —']], journalRows(), [[''], ['— ميزان المراجعة —']], tbRows(), [[''], ['— القوائم المالية —']], fsRows());
    dlFile('حزمة_المحاسب_' + expTag + '.csv', toCsv(all));
  };

  // v56.27 (E4 — مراجعة رئيس المحاسبين): القيد العكسي يحمل أبعاد الأصل (الفرع والمشروع على القيد، والمشروع والقسم على كل سطر) فيصفّرها
  // v56.98 (§5.5): السطور المعكوسة من القيد الفعّال في المحرك فتحمل المركز الصريح والبيان (jeEffLines) — والقديم بلا الحقلين كما هو
  const revLines = (ls, j) => jeRevLines(j ? jeEffLines(A, j) : ls);
  const revDims = (o) => ({ ...(o.branchId ? { branchId: o.branchId } : {}), ...(o.projectId ? { projectId: o.projectId } : {}) });
  // v56.24 (G2 المرحلة 2): مع شريط التحكم تنتقل مرشحات الفترة/الفرع من داخل البطاقة إلى الشريط (مرة واحدة، لا تكرار)
  const ctlOn = ctlBarOn(org);
  const PB_VIEWS = ['gl', 'actmv', 'tb', 'fs', 'cf', 'food', 'anl', 'prj', 'cc', 'export'];
  const pbMoved = ctlOn && PB_VIEWS.includes(view);
  const drillOn = ctlOn;   // v56.26 (G2 — التنقيب الموحّد): مبالغ القوائم المالية تفتح قيود حسابها ← القيد ← المستند (مع شريط التحكم)
  const pbN = (from || to ? 1 : 0) + (bf && view === 'tb' ? 1 : 0);
  const periodBar = (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ fontSize: 11.5, color: 'var(--dim)' }}>من</span>
      <input type="date" className="inp" style={{ width: 150 }} value={from} onChange={e => setFrom(e.target.value)} />
      <span style={{ fontSize: 11.5, color: 'var(--dim)' }}>إلى</span>
      <input type="date" className="inp" style={{ width: 150 }} value={to} onChange={e => setTo(e.target.value)} />
      {view === 'tb' && (
        <select className="sel" style={{ width: 170 }} value={bf} onChange={e => setBf(e.target.value)}>
          <option value="">كل الفروع والمركز</option>
          <option value="central">القيود المركزية فقط</option>
          {(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}
      {(() => { const n = new Date(); const ms = (y, m) => isoD(new Date(y, m, 1)), me2 = (y, m) => isoD(new Date(y, m + 1, 0));
        const P = [['هذا الشهر', ms(n.getFullYear(), n.getMonth()), me2(n.getFullYear(), n.getMonth())], ['الشهر السابق', ms(n.getFullYear(), n.getMonth() - 1), me2(n.getFullYear(), n.getMonth() - 1)], ['هذه السنة', n.getFullYear() + '-01-01', n.getFullYear() + '-12-31']];
        return P.map(([l, f2, t2]) => <button key={l} className={'btn sm' + (from === f2 && to === t2 ? ' pri' : ' gh')} onClick={() => { setFrom(f2); setTo(t2); }}>{l}</button>); })()}
      {(from || to || bf) && <button className="btn sm gh" onClick={() => { setFrom(''); setTo(''); setBf(''); }}>إظهار الكل</button>}
    </div>
  );

  // v56.92: أسماء الأقسام (كانت داخل شريط الأقسام) — مرفوعة لتستعملها قائمة الواجهة الجديدة أيضًا، بلا تغيير
  const ACCT_IT = {
    jr: ['القيود اليومية', FileText], coa: ['دليل الحسابات', Landmark], tb: ['ميزان المراجعة', Scale], gl: ['دفتر الأستاذ', FileText], actmv: ['حركة الحسابات', ArrowLeftRight], ob: ['الأرصدة الافتتاحية', Landmark],
    fs: ['القوائم المالية', FileBarChart], eqs: ['التغيرات في حقوق الملكية', Scale], cf: ['التدفقات النقدية', ArrowLeftRight], fcast: ['التوقّع النقدي', TrendingUp], bud: ['الموازنة', BarChart3], anl: ['التحليل والنِسَب', TrendingUp], cc: ['مراكز التكلفة', BarChart3],
    prj: ['المشاريع', Grid3x3], food: ['تكلفة الطعام بالفروع', Store], apage: ['أعمار الموردين', Users], arage: ['أعمار العملاء', Users], unbilled: ['مستلم لم يُفوتر', Truck],
    vat: ['الضريبة (ق.م)', Receipt], vatreg: ['سجلات الضريبة المفصلة', FileText], suprep: ['مشتريات الموردين بطرق الدفع', Truck], einv: ['الفوترة (زاتكا)', QrCode], zakat: ['الزكاة وضريبة الدخل', Landmark],
    bank: ['التسوية البنكية', Landmark], chq: ['الشيكات', Receipt], ast: ['الأصول والإهلاك', Building2], astl: ['تسوية التطبيقات', Truck],
    mclose: ['حزمة الإقفال', ClipboardCheck], ctrl: ['الضوابط والتدقيق', ShieldCheck], lock: ['الإقفال الشهري', Lock], yend: ['إقفال السنة', CalendarDays],
    export: ['تصدير للمحاسب', Download], mizan: ['استيراد البيانات التاريخية', Upload], docno: ['ترقيم المستندات', Settings]   // v56.344
  };
  const shellRec = shell && view === 'jm';   // الشاشة بالواجهة الجديدة (بقية الأقسام كما هي تحت الشريط العلوي)
  const canAudit = !!((ROLES[me?.role] || {}).admin || roleHasTab(me, 'audit'));
  const jeNo = useMemo(() => { const m = {}; A.entries.forEach(e => { if (String(e.id || '').startsWith('man:')) m[String(e.id).slice(4)] = e.no; }); return m; }, [A]);
  const accNm = useMemo(() => { const m = {}; A.accounts.forEach(a => { m[a.code] = a.name; }); return m; }, [A]);
  return (
    <div className={shell ? 'grid shv-root' : 'grid'} style={{ gap: 14 }} {...(shell ? { 'data-shv-root': 'acct' } : {})}>
      {shell && <AcctTopMenu cur={view} onPick={(v) => { setView(v); if (v === 'apage') setApSel(null); if (v === 'arage') setArSel(null); }} onHome={() => setTab && setTab('home')} nav={shellNav} end={shellNav && shellNav.end}
        groups={ACCT_GROUPS.map(g => ({ id: g.id, ar: g.ar, items: [...(g.id === 'daily' && viewOK('jm') ? [{ k: 'jm', ar: 'القيود اليدوية' }] : []), ...g.items.filter(v => viewOK(v) && (v !== 'mizan' || canPost) && (v !== 'docno' || !!(ROLES[(me || {}).role] || {}).admin)).map(v => ({ k: v, ar: ACCT_IT[v][0] }))] })).filter(g => g.items.length)}
        prints={[viewOK('jr') && { k: 'jr', ar: 'دفتر اليومية', en: 'Journal', on: printJR }, viewOK('tb') && { k: 'tb', ar: 'ميزان المراجعة', en: 'Trial balance', on: printTB }, viewOK('fs') && { k: 'fs', ar: 'القوائم المالية', en: 'Financial statements', on: printFS },
          viewOK('cc') && { k: 'cc', ar: 'مراكز التكلفة والربحية', en: 'Cost centers & profitability', on: printCC }, viewOK('ast') && { k: 'ast', ar: 'سجل الأصول والإهلاك', en: 'Asset & depreciation register', on: printAST }, viewOK('vat') && { k: 'vat', ar: 'الإقرار الضريبي', en: 'VAT return', on: printVAT }]} />}
      {/* شريط التطبيق — v9.4: اسم المحاسبة + قائمة تقاريره + إعداداته (مع shell: شريط القوائم العلوي بدله) */}
      {!shell && <div className="abar">
        <div className="abar-id"><span className="abar-ic"><Scale size={17} /></span>المحاسبة<small>القيود · الحسابات · الميزان · القوائم · مراكز التكلفة · الأصول · التسوية · الإقفال</small></div>
        <div className="abar-sp" />
        <div className="abar-dd">
          <button className="btn sm" onClick={() => { setRepOpen(o => !o); setStgOpen(false); }}><FileBarChart size={14} />التقارير<ChevronDown size={13} /></button>
          {repOpen && (<>
            <div className="abar-back" onClick={() => setRepOpen(false)} />
            <div className="abar-menu">
              <div className="abar-hd">تقارير المحاسبة</div>
              {viewOK('jr') && <button onClick={() => { setRepOpen(false); printJR(); }}><Printer size={13} />دفتر اليومية</button>}
              {viewOK('tb') && <button onClick={() => { setRepOpen(false); printTB(); }}><Printer size={13} />ميزان المراجعة</button>}
              {viewOK('fs') && <button onClick={() => { setRepOpen(false); printFS(); }}><Printer size={13} />القوائم المالية</button>}
              {viewOK('cc') && <button onClick={() => { setRepOpen(false); printCC(); }}><Printer size={13} />مراكز التكلفة والربحية</button>}
              {viewOK('ast') && <button onClick={() => { setRepOpen(false); printAST(); }}><Printer size={13} />سجل الأصول والإهلاك</button>}
              {viewOK('vat') && <button onClick={() => { setRepOpen(false); printVAT(); }}><Printer size={13} />الإقرار الضريبي</button>}
            </div>
          </>)}
        </div>
        <div className="abar-dd">
          <button className="btn sm gh" onClick={() => { setStgOpen(o => !o); setRepOpen(false); }}><Settings size={14} />إعدادات<ChevronDown size={13} /></button>
          {stgOpen && (<>
            <div className="abar-back" onClick={() => setStgOpen(false)} />
            <div className="abar-menu">
              <div className="abar-hd">إعدادات المحاسبة</div>
              {viewOK('vat') && <button onClick={() => { setStgOpen(false); setView('vat'); }}><Receipt size={13} />ضريبة القيمة المضافة</button>}
              {viewOK('cc') && <button onClick={() => { setStgOpen(false); setView('cc'); }}><BarChart3 size={13} />توزيع مراكز التكلفة</button>}
              {viewOK('lock') && <button onClick={() => { setStgOpen(false); setView('lock'); }}><Lock size={13} />الإقفال الشهري</button>}
              <button onClick={() => { setStgOpen(false); setView('ob'); }}><Landmark size={13} />الأرصدة الافتتاحية</button>
            </div>
          </>)}
        </div>
      </div>}

      {(A.unknownCodes || []).length > 0 && (
        <div className="card" style={{ borderColor: 'var(--rose)', background: 'rgba(217,84,77,.08)' }}>
          <b style={{ color: 'var(--rose)' }}>⚠ قيود تشير لحسابات غير موجودة في الدليل:</b> {A.unknownCodes.join('، ')}
          <div style={{ fontSize: 12.5, marginTop: 4 }}>تظهر مبالغها في الدليل والقوائم كحساب معلّق برمزها. صحّحها بقيد يدوي ينقلها للحساب الصحيح، أو أعِد إنشاء الحساب بالرمز نفسه.</div>
        </div>
      )}
      {!shellRec && <div className="grid g4 acct-sum" data-acct-sum>   {/* v56.0 (DESIGN-V56-009): مضغوطة على الجوال */}
        <Kpi label="القيود المسجّلة" value={String(A.entries.length)} sub="تلقائية من عملياتك + يدوية المحاسب" icon={FileText} color="#4FB286" />
        <Kpi label={A.balanced ? 'كل القيود متوازنة ✓' : 'يوجد قيد غير متوازن!'} value={money(A.totalDebit)}
          sub="إجمالي المدين = إجمالي الدائن" icon={Scale} color={A.balanced ? '#D9A83E' : '#D9544D'} />
        <Kpi label="صافي نتيجة الفترة المعروضة" value={money(netP)} sub={netP >= 0 ? 'ربح' : 'خسارة'} icon={TrendingUp} color={netP >= 0 ? '#4FB286' : '#D9544D'} />
        <Kpi label="حسابات نشطة" value={String(A.accounts.filter(a => a.active).length) + ' / ' + A.accounts.length}
          sub="من دليل الحسابات" icon={Landmark} color="#5B93C4" />
      </div>}

      {/* v28.8: أقسام المحاسبة في قوائم منسدلة مجمّعة بدل صف الأزرار الطويل — v28.9: + عرض شبكة اختياري. نفس الأقسام ونفس الصلاحيات (viewOK) */}
      {(() => {
        const go = (v) => { setAcctNavOpen(null); setAcctGridOpen(false); setView(v); if (v === 'apage') setApSel(null); if (v === 'arage') setArSel(null); };
        const IT = ACCT_IT;   // v56.92: مرفوعة أعلاه بلا تغيير
        // v50.2 (المرحلة 06 — G2 معتمد): خمس مجموعات حسب دورة العمل — ACCT_GROUPS في App.jsx (كل الأقسام موجودة، لا حذف)
        const GI = { daily: ClipboardCheck, books: FileText, reports: FileBarChart, close: Lock, setup: Download };
        const GROUPS = ACCT_GROUPS.map(g => ({ ...g, ar: TX(g.ar), icon: GI[g.id] || FileText }));
        const ok = (v) => viewOK(v) && (v !== 'mizan' || canPost) && (v !== 'docno' || !!(ROLES[(me || {}).role] || {}).admin);
        const manualBtn = canPost && ACCT_SECTIONS.some(s => viewOK(s.v)) && <>
          {pendJe.length > 0 && <button className="btn sm" style={{ marginInlineStart: 'auto', color: 'var(--amber)' }} onClick={() => setJePend(true)}><ClipboardCheck size={14} />قيود بانتظار الاعتماد ({pendJe.length})</button>}
          {revDue.length > 0 && canPost && <button className="btn sm" data-revdue style={{ color: 'var(--amber)' }} onClick={runRev}><RotateCcw size={14} />إنشاء القيود العكسية المستحقة ({revDue.length})</button>}
          {recDue.length > 0 && <button className="btn sm" data-recdue style={{ color: 'var(--amber)', ...(pendJe.length ? {} : { marginInlineStart: 'auto' }) }} onClick={runRecurring}><RotateCcw size={14} />إنشاء القيود الدورية المستحقة ({sum(recDue, x => x.dates.length)})</button>}
          {recurs.length > 0 && <button className="btn sm gh" data-recmng onClick={() => setRecMng(true)}>القيود الدورية ({recurs.length})</button>}
          <button className="btn sm" style={pendJe.length || recDue.length ? undefined : { marginInlineStart: 'auto' }} onClick={newJm}><Plus size={14} />قيد يدوي / افتتاحي</button>
          {jeCtl && (canAudit || canPost) && <button className="btn sm gh" data-jerisk onClick={() => setRiskOpen(true)}>القيود عالية المخاطر</button>}
          {(ROLES[me?.role] || {}).admin && <button className="btn sm gh" data-jectl onClick={flipJeCtl} title="رقم ثابت للقيد، وبيان إلزامي، وسبب وتاريخ للعكس">ضوابط القيود: {jeCtl ? 'مفعّلة' : 'معطّلة'}</button>}
          {(ROLES[me?.role] || {}).admin && jeCtl && !docNoOn(org) && !docCodesOn(org) && <button className="btn sm gh" data-jeper onClick={flipJePer} title="يبدأ التسلسل من 1 كل سنة أو كل شهر">ترقيم القيود: {jeNoPer(org) === 'm' ? 'شهري' : 'سنوي'}</button>}</>;
        const modeSw = (
          <div className="acct-mode" role="group" aria-label="طريقة عرض الأقسام">
            <button className={acctNavMode === 'dd' ? 'on' : ''} onClick={() => switchAcctNav('menu')} title="شريط قوائم"><ChevronDown size={14} /><span>قوائم</span></button>
            <button className={acctNavMode === 'grid' ? 'on' : ''} onClick={() => switchAcctNav('grid')} title={isEn() ? 'Grid' : 'شبكة'}><Grid3x3 size={14} /><span>{isEn() ? 'Grid' : 'شبكة'}</span></button>
          </div>
        );
        // v51.8: السابق / التالي / رجوع بين أقسام المحاسبة بترتيب المجموعات الخمس
        const pager = <SecPager items={GROUPS.flatMap(g => g.items.filter(ok)).map(v => ({ id: v, ar: IT[v][0] }))} cur={view} onPick={go} />;
        const pagerC = <SecPager compact items={GROUPS.flatMap(g => g.items.filter(ok)).map(v => ({ id: v, ar: IT[v][0] }))} cur={view} onPick={go} />;
        // v56.92 (واجهة العمل v2): الأقسام في شريط القوائم العلوي؛ أزرار القيد اليدوي والدورية والمعلّقة كما هي في سطر تحته (عدا «القيود اليدوية» حيث هي داخل مساحة العمل)
        if (shell) return shellRec || !manualBtn ? null : <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }} data-shv-acct-acts>{manualBtn}</div>;
        if (acctNavMode === 'grid') {
          const cur = IT[view];
          const CurI = cur ? cur[1] : FileText;
          return (
            <div className="acct-gridnav">
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {acctGridOpen
                  ? <div className="acct-gtitle"><Grid3x3 size={15} />أقسام المحاسبة</div>
                  : <button className="btn sm pri" onClick={() => setAcctGridOpen(true)}><Grid3x3 size={14} />كل الأقسام</button>}
                {!acctGridOpen && cur && <div className="acct-gcur"><CurI size={14} />{cur[0]}</div>}
                {acctGridOpen && cur && <button className="btn sm gh" onClick={() => setAcctGridOpen(false)}>إخفاء الشبكة<ChevronDown size={13} style={{ transform: 'rotate(180deg)' }} /></button>}
                {modeSw /* في الشبكة فقط: للعودة إلى القوائم حتى لو لم يظهر المبدّل الموحّد */}
                {manualBtn}
              </div>
              {acctGridOpen && GROUPS.map(g => {
                const its = g.items.filter(ok);
                if (!its.length) return null;
                return (
                  <div className="acct-gsec" key={g.id}>
                    <div className="acct-ghd"><g.icon size={13} />{g.ar}</div>
                    <div className="acct-grid">
                      {its.map(v => { const [n, I] = IT[v]; return (
                        <button key={v} className={'acct-tile' + (view === v ? ' on' : '')} onClick={() => go(v)}><I size={20} /><span>{n}</span></button>
                      ); })}
                    </div>
                  </div>
                );
              })}
              {pager}
            </div>
          );
        }
        // v41.0: شريط القوائم بنمط أودو (موحّد مع بقية التطبيقات)
        // v56.16 (بلاغ المالك 2026-11-26: «عناصر المحاسبة غير ظاهرة ولا مرتبة»): أقسام المجموعة الحالية صف ظاهر تحت المجموعات،
        // والسابق/التالي باسم القسم في نهاية الصف نفسه بدل سطر مستقل، وحُذف مبدّل العرض المكرر (المبدّل الموحّد أعلى التطبيق يكفي)
        // v56.23 (G2): النموذج 2 — مسار الموقع والإجراءات في سطر واحد فوق صف الأقسام (معطّل افتراضيًا)
        const ctl = ctlBarOn(org);
        return <OdooBar groups={GROUPS.map(g => ({ id: g.id, ar: g.ar, items: g.items.filter(ok).map(v => ({ id: v, ar: IT[v][0] })) }))} cur={view} onPick={go} extra={ctl ? null : manualBtn} showSub subEnd={pagerC} crumb={ctl ? { app: 'المحاسبة', primary: manualBtn || null, tools: pbMoved ? periodBar : null, nf: pbN } : null} />;
      })()}

      {/* v15.11: لا قسم متاح (أُخفيت كل الأقسام لهذا المستخدم) — رسالة بدل تسريب اليومية */}
      {!ACCT_SECTIONS.some(s => viewOK(s.v)) && (
        <div className="card"><div className="empty">لا توجد أقسام محاسبة متاحة لحسابك حاليًا — تواصل مع مدير النظام لتخصيص الأقسام من «ظهور التطبيقات للمستخدمين».</div></div>
      )}

      {shellRec && viewOK('jm') && <JeApp jm={JM} me={me} pulse={pulse} list={ops.journalManual || []} noOf={(j) => jeNo[j.id]} accName={(c) => accNm[c]} brName={(id) => ((org.branches || []).find(b => b.id === id) || {}).name}
        locked={(d) => periodLocked(org, d)} wfOf={(j) => (jeWfOn ? wfState(org, 'je', j, jeApprovalAmount(j)) : null)} acts={jeActs} onNew={canPost ? newJm : null} canAudit={canAudit}
        more={canPost ? [pendJe.length > 0 && { ar: 'قيود بانتظار الاعتماد (' + pendJe.length + ')', en: 'Entries awaiting approval (' + pendJe.length + ')', icon: ClipboardCheck, onClick: () => setJePend(true), data: 'data-shv-jepend' },
          revDue.length > 0 && canPost && { ar: 'إنشاء القيود العكسية المستحقة (' + revDue.length + ')', en: 'Create due scheduled reversals (' + revDue.length + ')', icon: RotateCcw, onClick: runRev, data: 'data-shv-revdue' },
          recDue.length > 0 && { ar: 'إنشاء القيود الدورية المستحقة (' + sum(recDue, x => x.dates.length) + ')', en: 'Create due recurring entries (' + sum(recDue, x => x.dates.length) + ')', icon: RotateCcw, onClick: runRecurring, data: 'data-shv-recdue' },
          recurs.length > 0 && { ar: 'القيود الدورية (' + recurs.length + ')', en: 'Recurring entries (' + recurs.length + ')', icon: RefreshCw, onClick: () => setRecMng(true), data: 'data-shv-recmng' }] : []} />}
      {view === 'jr' && viewOK('jr') && (
        <div className="card">
          <div className="card-h">
            <div className="card-t"><FileText size={15} color="var(--brass)" />القيود اليومية — اضغط أي قيد لتفاصيله</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn sm" onClick={printJR}><Printer size={13} />طباعة دفتر اليومية</button>
              <input className="inp" style={{ width: 190 }} placeholder="بحث في القيود…" value={q} onChange={e => setQ(e.target.value)} />
              <input type="month" className="inp" style={{ width: 150 }} value={month} onChange={e => setMonth(e.target.value)} />
              {month && <button className="btn sm gh" onClick={() => setMonth('')}>كل الشهور</button>}
            </div>
          </div>
          <div className="tw">
            <table className="tb">
              <thead><tr><th>رقم</th><th>التاريخ</th><th>البيان</th><th>المصدر</th><th style={{ textAlign: 'end' }}>المبلغ</th></tr></thead>
              <tbody>
                {entries.map(e => (
                  <React.Fragment key={e.id}>
                    <tr onClick={() => setOpen(o => ({ ...o, [e.id]: !o[e.id] }))} style={{ cursor: 'pointer' }}>
                      <td className="num" style={{ fontSize: 11, whiteSpace: 'nowrap' }}><DocLink to={{ e: e.id }} title="استعراض القيد">{e.no}</DocLink>{e.fix && <div data-fixno style={{ fontSize: 9.5, color: 'var(--gold, #B8862B)' }}>{e.fix}</div>}</td>
                      <td className="num" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{e.date}{periodLocked(org, e.date) ? ' 🔒' : ''}</td>
                      <td style={{ fontSize: 12.5 }}>{JM.on ? <bdi data-je-desc>{dsc(e)}</bdi> : e.title}
                        {!e.balanced && <span className="badge b-rose" style={{ marginInlineStart: 6 }}>غير متوازن!</span>}
                        {e.auto && <span className="badge b-dim" data-jeauto style={{ marginInlineStart: 6 }} title="أنشأه قالب دوري ورُحّل دون مراجعة">{e.auto}</span>}</td>
                      <td><span className={'badge ' + srcBadge(e.src)} style={{ fontSize: 9.5 }}>{e.manual ? '' : 'تلقائي · '}{e.src}</span></td>
                      <td className="num" style={{ textAlign: 'end', fontWeight: 600 }}>{money(e.debit)}</td>
                    </tr>
                    {open[e.id] && (
                      <tr><td colSpan={5} style={{ padding: 0 }}>
                        <div style={{ background: 'var(--ink)', border: '1px solid var(--line-g)', borderRadius: 10, margin: '4px 2px 10px', padding: 12 }}>
                          {(() => { const pC = JM.on && e.lines.some(l => jpn(e, l)), mC = JM.on && e.lines.some(l => l.memo), cC = (JM.on || JM.lineCc) && e.lines.some(l => lnCc(e, l) !== String(e.branchId || ''));   // v56.98 (§11.1): «البيان» و«المركز» (الثاني إن اختلف مركز سطر عن فرع القيد)
                            return <table className="tb" style={{ fontSize: 12 }}>
                            <thead><tr><th>الحساب</th>{pC && <th>الشريك</th>}{mC && <th>بيان السطر</th>}{cC && <th>مركز التكلفة</th>}<th style={{ textAlign: 'end' }}>مدين</th><th style={{ textAlign: 'end' }}>دائن</th></tr></thead>
                            <tbody>
                              {e.lines.map((l, i) => (
                                <tr key={i}>
                                  <td>{codeChip(l.code)} <span style={{ marginInlineStart: 4 }}>{l.name}</span></td>
                                  {pC && <td data-je-partner data-noi18n style={{ fontSize: 11.5 }}>{jpn(e, l) ? <bdi>{jpn(e, l)}</bdi> : '—'}</td>}
                                  {mC && <td data-je-lmemo data-noi18n style={{ fontSize: 11.5 }}>{l.memo ? <bdi>{l.memo}</bdi> : '—'}</td>}
                                  {cC && <td data-je-lcc style={{ fontSize: 11.5 }}><bdi>{brNm(lnCc(e, l))}</bdi></td>}
                                  <td className="num" style={{ textAlign: 'end' }}>{l.debit ? money(l.debit) : '—'}</td>
                                  <td className="num" style={{ textAlign: 'end' }}>{l.credit ? money(l.credit) : '—'}</td>
                                </tr>
                              ))}
                              <tr style={{ fontWeight: 700 }}>
                                <td colSpan={1 + (pC ? 1 : 0) + (mC ? 1 : 0) + (cC ? 1 : 0)}>الإجمالي {e.balanced ? '— متوازن ✓' : ''}</td>
                                <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(e.debit)}</td>
                                <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(e.credit)}</td>
                              </tr>
                            </tbody>
                          </table>; })()}
                          <div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 6 }}>
                            {e.manual
                              ? <>قيد {e.src === 'قيد افتتاحي' ? 'افتتاحي' : 'يدوي'} أدخله: {e.ref || '—'} — التصحيح يكون بقيد عكسي، لا حذف حفاظًا على سلامة السجل.
                                {(() => { const jid = String(e.id || '').replace(/^man:/, ''); const jj = (ops.journalManual || []).find(x => x.id === jid); if (!canPost || !jj || jj.vatClose || jj.vatPay || jj.vatUndo) return null;
                                  const rv = (ops.journalManual || []).find(x => x.reverses === jid && x.status !== 'rejected');
                                  return rv ? <span className="badge b-dim" style={{ marginInlineStart: 8 }}>{rv.status === 'pending' ? 'عكسه بانتظار الاعتماد' : 'معكوس'}</span>
                                    : jj.reverses ? null : <>{(jj.docRef || jj.docId) && <span data-jedoc style={{ marginInlineStart: 8, fontSize: 11 }}>📎 {jj.docRef || ''}{jj.docId && <button className="btn sm gh" style={{ padding: '3px 9px', fontSize: 10.5 }} onClick={() => jeDocOpen(jj)}>عرض المرفق</button>}</span>}<button className="btn sm gh" style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => reverseJe(jid)}>↺ عكس القيد</button>
                                      {autoRevOn(org) && ((ops.revSched || []).some(x => x.jeId === jid) ? <button className="btn sm gh" data-unschedrev style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => unschedRev(jid)}>⏱ إلغاء العكس المجدول ({(ops.revSched.find(x => x.jeId === jid) || {}).revOn})</button> : <button className="btn sm gh" data-schedrev style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => schedRev(jid)}>⏱ جدولة عكس</button>)}
                                      {jeEditable(jj) && <button className="btn sm gh" data-editje style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => editJm(jj)}>✎ تعديل</button>}</>; })()}
                                {(() => { const jid = String(e.id || '').replace(/^man:/, ''); const jj = (ops.journalManual || []).find(x => x.id === jid); return canPost && jj && !jj.vatClose && !jj.vatPay && !jj.vatUndo && !jj.closing
                                  ? <button className="btn sm gh" data-copyje style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => copyJm(jj)}>⧉ نسخ القيد</button> : null; })()}</>
                              : <>المصدر: {e.src} · المرجع: <span className="num">{e.ref}</span> — لم يُدخل هذا القيد يدويًا؛ تصحيح المصدر ينعكس هنا تلقائيًا.
                                {(() => { const SRC_TAB = { 'إغلاق وردية': 'closing', 'مصروف وردية': 'closing', 'سداد مورد بالوردية': 'closing', 'تحويل خزينة': 'treasury', 'الخزينة الرئيسية': 'treasury', 'فاتورة مورد': 'suppliers', 'سداد مركزي': 'suppliers', 'كشف الرواتب': 'payroll', 'الرواتب والسلف': 'payroll' };
                                  const t = SRC_TAB[e.src];
                                  return t && setTab && (ROLES[me?.role]?.tabs || []).includes(t)
                                    ? <button className="btn sm gh" style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => setTab(t)}>↗ فتح المصدر</button>
                                    : null; })()}</>}
                            {dpOn(org) && <button className="btn sm gh" data-printjv style={{ marginInlineStart: 8, padding: '3px 9px', fontSize: 10.5 }} onClick={() => { const jj = (ops.journalManual || []).find(x => x.id === String(e.id || '').replace(/^man:/, '')); printA4(org, 'سند قيد — ' + (e.no || ''), '', jvHtml(org, A, e, jj), { proKind: 'je', proNo: e.no || '', branchId: e.branchId }) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no'); }}>🖨 سند قيد</button>}   {/* v56.205 */}
                          </div>
                        </div>
                      </td></tr>
                    )}
                  </React.Fragment>
                ))}
                {entries.length === 0 && <tr><td colSpan={5}><div className="empty">لا قيود مطابقة — القيود تتولّد تلقائيًا من الإغلاقات المعتمدة والسدادات والرواتب والتحويلات.</div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {view === 'export' && (
        <div className="grid" style={{ gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {pbMoved ? null : periodBar}
            <select className="sel" style={{ width: 200 }} value={bf} onChange={e => setBf(e.target.value)}>
              <option value="">كل الفروع والمركز</option>
              <option value="central">القيود المركزية فقط</option>
              {(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brass-t)', marginTop: 2 }}>كل تقرير في ملف Excel (.xlsx) مستقل — لكل عنصر ملفّه وحده</div>
          <div className="grid g2">
            <div className="card">
              <div className="card-t" style={{ marginBottom: 6 }}><Landmark size={15} color="var(--brass)" />دليل الحسابات</div>
              <InfoNote t="دليل الحسابات" className="note" style={{ marginBottom: 10 }}>كل حساب برمزه واسمه ونوعه (أصول/خصوم/حقوق ملكية/إيرادات/مصروفات) — بما فيها حساباتك المخصّصة.</InfoNote>
              <button className="btn pri" onClick={xlCoa}><Download size={14} />تصدير دليل الحسابات (Excel)</button>
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 6 }}><FileText size={15} color="var(--brass)" />دفتر اليومية</div>
              <InfoNote t="دفتر اليومية" className="note" style={{ marginBottom: 10 }}>كل القيود سطرًا سطرًا (رقم القيد، التاريخ، البيان، رمز الحساب واسمه، مدين، دائن) للفترة والفرع المحددين.</InfoNote>
              <button className="btn pri" onClick={xlJournal}><Download size={14} />تصدير اليومية (Excel)</button>
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 6 }}><Scale size={15} color="var(--brass)" />ميزان المراجعة</div>
              <InfoNote t="ميزان المراجعة" className="note" style={{ marginBottom: 10 }}>كل حساب برمزه ونوعه ومجموع مدينه ودائنه ورصيده — جاهز للمراجعة.</InfoNote>
              <button className="btn pri" onClick={xlTB}><Download size={14} />تصدير الميزان (Excel)</button>
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 6 }}><FileBarChart size={15} color="var(--brass)" />قائمة الدخل</div>
              <InfoNote t="قائمة الدخل" className="note" style={{ marginBottom: 10 }}>الإيرادات والمصروفات وصافي الربح/الخسارة بأرقام الفترة المحددة.</InfoNote>
              <button className="btn pri" onClick={xlIS}><Download size={14} />تصدير قائمة الدخل (Excel)</button>
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 6 }}><Landmark size={15} color="var(--brass)" />قائمة المركز المالي</div>
              <InfoNote t="قائمة المركز المالي" className="note" style={{ marginBottom: 10 }}>الأصول والخصوم وحقوق الملكية وأرباح الفترة — الميزانية العمومية للفترة المحددة.</InfoNote>
              <button className="btn pri" onClick={xlBS}><Download size={14} />تصدير المركز المالي (Excel)</button>
            </div>
            <div className="card" style={{ borderColor: 'var(--frame)' }}>
              <div className="card-t" style={{ marginBottom: 6 }}><Download size={15} color="var(--brass)" />أو ملف واحد بكل الأوراق</div>
              <InfoNote t="تصدير كل الأوراق في ملف واحد" className="note" style={{ marginBottom: 10 }}>إذا فضّلت ملفًا واحدًا: كتاب Excel بخمس أوراق (دليل الحسابات · اليومية · الميزان · قائمة الدخل · المركز المالي).</InfoNote>
              <button className="btn" onClick={exportExcel}><Download size={14} />الكل في ملف واحد (Excel)</button>
            </div>
          </div>
          <div className="note">ملفات <b>.xlsx</b> حقيقية مبنيّة داخل متصفحك بلا أي خدمة خارجية، تفتح مباشرةً في Excel وGoogle Sheets بالعربية من اليمين لليسار، والأرقام أرقامٌ قابلة للحساب والعناوين عريضة. كل ملف يحمل اسم الفترة ويحترم فلتر الفترة (من/إلى) والفرع المحدد أعلاه.
            <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, color: 'var(--faint)' }}>تحتاج CSV لنظام محاسبي قديم؟</span>
              <button className="btn sm gh" onClick={exportJournal}>اليومية CSV</button>
              <button className="btn sm gh" onClick={exportTB}>الميزان CSV</button>
              <button className="btn sm gh" onClick={exportFS}>القوائم CSV</button>
              <button className="btn sm gh" onClick={exportPack}>الحزمة الكاملة CSV</button>
            </div>
          </div>
        </div>
      )}

      {view === 'coa' && (
        <div className="card">
          <div className="card-h">
            <div className="card-t"><Landmark size={15} color="var(--brass)" />دليل الحسابات — أرصدة حيّة</div>
            {canPost && <button className="btn pri" onClick={() => setCoaF({ code: '', name: '', kind: 'exp', origCode: '' })}><Plus size={15} />{coaAsk ? 'طلب حساب جديد' : 'إضافة حساب جديد'}</button>}
          </div>
          {canPost && !coaF && !coaAsk && (
            <div className="note" style={{ background: 'rgba(200,162,74,.07)', border: '1px solid var(--brass-d)', borderRadius: 10, padding: '9px 12px', marginBottom: 10 }}>
              💡 <b>تقدر تضيف حساباتك الخاصة:</b> اضغط «<b>إضافة حساب جديد</b>» بالأعلى. وأي حساب تضيفه يظهر موسومًا بـ«<b>مخصّص</b>» ويظهر تحته زرّا «<b>تعديل</b>» و«<b>حذف</b>». الحسابات النظامية محميّة (لا تُعدَّل ولا تُحذف) لأنها مرتبطة بالترحيل التلقائي. {(A.accounts.filter(a => a.custom).length > 0) && <span>— لديك حاليًا <b>{A.accounts.filter(a => a.custom).length}</b> حساب مخصّص.</span>}
            </div>
          )}
          {coaF && (
            <div className="card" style={{ background: 'var(--ink3)', border: '1px dashed var(--brass-d)', marginBottom: 10 }}>
              <div className="grid g4" style={{ gap: 9, alignItems: 'end' }}>
                <Field label="الرمز"><input className="inp n" value={coaF.code} onChange={e => setCoaF(s => ({ ...s, code: e.target.value.replace(/[^0-9A-Za-z\-]/g, '') }))} placeholder="مثال 5205" /></Field>
                <Field label="اسم الحساب" style={{ gridColumn: 'span 2' }}><input className="inp" value={coaF.name} onChange={e => setCoaF(s => ({ ...s, name: e.target.value }))} placeholder="اسم الحساب" /></Field>
                <Field label="النوع"><select className="inp sel" value={coaF.kind} onChange={e => setCoaF(s => ({ ...s, kind: e.target.value }))}>{Object.keys(ACC_KIND).map(k => <option key={k} value={k}>{ACC_KIND[k].ar}</option>)}</select></Field>
              </div>
              {coaAsk && <Field label="سبب الحاجة إلى الحساب"><input className="inp" aria-label="سبب طلب الحساب" value={coaF.reason || ''} onChange={e => setCoaF(s => ({ ...s, reason: e.target.value }))} /></Field>}
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <button className="btn pri" onClick={saveAcct}><Check size={14} />{coaAsk ? 'إرسال الطلب' : coaF.origCode ? 'حفظ التعديل' : 'إضافة الحساب'}</button>
                <button className="btn gh" onClick={() => setCoaF(null)}>إلغاء</button>
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 8 }}>الحساب المخصّص يظهر في الدليل وميزان المراجعة، ويُستخدم في القيود اليدوية. الحسابات النظامية لا تُعدَّل ولا تُحذف.</div>
            </div>
          )}
          {coaV2On(org) && <CoaReqs org={org} ops={ops} A={A} me={me} commit={commit} commitOrg={commitOrg} say={say} />}
          <CoaReview org={org} ops={ops} A={A} me={me} commitOrg={commitOrg} say={say} />
          {coaV2On(org) ? <CoaTree org={org} ops={ops} A={A} canEdit={canEdit && !coaAsk} commitOrg={commitOrg} say={say} onEdit={a => setCoaF({ code: a.code, name: a.name, kind: a.kind, origCode: a.code })} onDelete={delAcct} /> :
          <div className="tw">
            {acctPickOn(org) && <input className="inp" data-coa-q aria-label="بحث في دليل الحسابات" placeholder="ابحث برقم الحساب أو بأي جزء من اسمه" value={coaQ} onChange={e => setCoaQ(e.target.value)} style={{ maxWidth: 360, minHeight: 44, marginBottom: 8 }} />}
            <table className="tb">
              <thead><tr><th>الرمز</th><th>الحساب</th><th style={{ textAlign: 'end' }}>مدين</th><th style={{ textAlign: 'end' }}>دائن</th><th style={{ textAlign: 'end' }}>الرصيد</th></tr></thead>
              <tbody>
                {kinds.map(k => (
                  <React.Fragment key={k}>
                    <tr><td colSpan={5} style={{ background: 'var(--acc-soft)', fontWeight: 800, color: 'var(--brass-t)', fontSize: 12.5 }}>
                      {ACC_KIND[k].ar} <span style={{ color: 'var(--faint)', fontWeight: 500, fontSize: 10.5 }}>· طبيعته {ACC_KIND[k].nature}</span></td></tr>
                    {A.accounts.filter(a => a.kind === k && (!coaQ || acctMatch(a, coaQ))).map(a => (
                      <tr key={a.code} style={{ opacity: a.active ? 1 : .55 }}>
                        <td>{codeChip(a.code)}</td>
                        <td style={{ fontSize: 12.5 }}>{a.name}
                          {a.custom && <span className="badge b-brass" style={{ fontSize: 8.5, marginInlineStart: 6, padding: '1px 6px' }}>مخصّص</span>}
                          {a.link && <div style={{ fontSize: 9.5, color: 'var(--sky)' }}>مرتبط: {a.link}</div>}
                          {a.custom && canEdit && <div className="row" style={{ gap: 7, marginTop: 5 }}>
                            <button className="btn sm" style={{ padding: '4px 12px', fontSize: 11.5 }} onClick={() => setCoaF({ code: a.code, name: a.name, kind: a.kind, origCode: a.code })}>✏️ تعديل</button>
                            <button className="btn sm gh" style={{ padding: '4px 12px', fontSize: 11.5, color: 'var(--rose)' }} onClick={() => delAcct(a)}><Trash2 size={12} />حذف</button>
                          </div>}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{a.debit ? money(a.debit) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{a.credit ? money(a.credit) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: a.balance < 0 ? 'var(--rose)' : 'var(--txt)' }}>{fmtBal(a.balance)}</td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
                <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                  <td colSpan={2}>الإجمالي {A.balanced ? '— متوازن ✓' : '— غير متوازن!'}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(A.totalDebit)}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(A.totalCredit)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>}
        </div>
      )}

      {(view === 'gl' || view === 'actmv') && <>{!pbMoved && <div className="card" style={{ padding: '10px 14px' }}>{periodBar}</div>}
        <GeneralLedger me={me} org={org} ops={ops} A={A} mode={view === 'actmv' ? 'act' : 'gl'} code={glCode} setCode={setGlCode} from={from} to={to} bf={bf} setBf={setBf} onMode={(m) => setView(m === 'gl' ? 'gl' : 'actmv')} /></>}
      {(view === 'tb' || view === 'fs' || view === 'cc') && ccShiftNote}
      {(view === 'fs' || view === 'food') && (() => { const u = cogsUnconfirmed(A, org); return u.length ? <div className="note" data-cogscls-est style={{ fontSize: 12, borderColor: 'rgba(224,164,88,.45)' }}>⚠ تقدير: {u.length} حساب مصروف موضعه في قائمة الدخل (تكلفة مبيعات أم تشغيل) مقترح من اسمه لا مؤكد — يحدد مجمل الربح ونسبة تكلفة الطعام. اعتمده من الإدارة ← بنود المصروفات.</div> : null; })()}   {/* v56.249 (AC-1) */}
      {(view === 'tb' || view === 'fs') && flFail && <div className="card mz-flerr" role="alert" data-flerr><b>⚠ تعذّر تحميل الدفتر المخزّن</b><span>{'السبب: ' + flRecs.err + ' — الأرقام المعروضة الآن من المحرك المحاسبي (لم تتغير). أعد المحاولة، وإن تكرر راجع «صيانة النظام ← مطابقة».'}</span><button type="button" className="btn sm" onClick={() => setFlTry(n => n + 1)} data-flretry>إعادة المحاولة</button></div>}
      {(view === 'tb' || view === 'fs') && flSrcNote && !flFail && <div data-flsrc className="card" style={{ padding: '8px 12px', fontSize: 12, borderInlineStart: '3px solid ' + (flSrcNote.ok ? 'var(--mint)' : 'var(--amber)'), color: flSrcNote.ok ? 'var(--mint)' : 'var(--amber)' }}>{flSrcNote.t}</div>}
      {(view === 'tb' || view === 'fs') && flWait && <AcctSkel kind={view} head={<>{pbMoved ? null : periodBar}</>} hasFrom={!!from} />}
      {view === 'tb' && !flWait && (
        <div className="card">
          <div className="card-h">
            <div className="card-t"><Scale size={15} color="var(--brass)" />ميزان المراجعة</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{pbMoved ? null : periodBar}<button className="btn sm" onClick={printTB}><Printer size={13} />طباعة</button>
              <label className="row" style={{ gap: 6, minHeight: 44, fontSize: 12.5 }}><input type="checkbox" checked={tbWide} onChange={e => setTbWide(e.target.checked)} aria-label="العرض الموسّع" />العرض الموسّع</label>
              {!tbWide && <label className="row" style={{ gap: 6, minHeight: 44, fontSize: 12.5 }} title="يعرض أرصدة الإيرادات والمصروفات قبل تصفيرها بقيد إقفال السنة — للمراجع الخارجي"><input type="checkbox" checked={tbPre} onChange={e => setTbPre(e.target.checked)} aria-label="قبل الإقفال" />قبل الإقفال</label>}</div>
          </div>
          {tbWide && <TbPlus A={A} LE={LE} from={from} to={to} lnOk={tbLnOk3} plFromOf={tbPlOf} jm={ops.journalManual} />}
          <div className="tw" style={tbWide ? { display: 'none' } : undefined}>
            <table className="tb">
              <thead><tr><th>الرمز</th><th>الحساب</th>{from && <th style={{ textAlign: 'end' }}>رصيد أول المدة</th>}<th style={{ textAlign: 'end' }}>مدين الفترة</th><th style={{ textAlign: 'end' }}>دائن الفترة</th><th style={{ textAlign: 'end' }}>{from ? 'رصيد آخر المدة' : 'الرصيد'}</th></tr></thead>
              <tbody>
                {A.accounts.filter(tbShow).map(a => {
                  const x = tbMov(a); const op = tbOpen(a); const b = tbClose(a); const isV = TB_VAT.includes(a.code);
                  return (
                    <tr key={a.code} className={isV ? 'tb-vat' : undefined}>
                      <td>{codeChip(a.code)}</td>
                      <td style={{ fontSize: 12.5 }}>{viewOK('gl') ? <button type="button" className="doclink" data-tbgl={a.code} title="دفتر الأستاذ لهذا الحساب" onClick={() => { setGlCode(a.code); setView('gl'); }}>{a.name}</button> : a.name}{isV && <span className="badge b-brass" style={{ marginInlineStart: 6, fontSize: 10 }}>ضريبة</span>}</td>
                      {from && <td className="num" style={{ textAlign: 'end', color: op < 0 ? 'var(--rose)' : 'var(--dim)' }}>{op ? fmtBal(op) : '—'}</td>}
                      <td className="num" style={{ textAlign: 'end' }}>{x.debit ? money(x.debit) : '—'}</td>
                      <td className="num" style={{ textAlign: 'end' }}>{x.credit ? money(x.credit) : '—'}</td>
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: b < 0 ? 'var(--rose)' : 'var(--txt)' }}>{fmtBal(b)}</td>
                    </tr>
                  );
                })}
                {Math.abs(tbUpl) > 0.004 && <tr data-tbupl><td>—</td><td style={{ fontSize: 12.5 }}>نتيجة سنوات سابقة غير مقفلة</td><td className="num" style={{ textAlign: 'end' }}>{fmtBal(tbUpl)}</td><td className="num" style={{ textAlign: 'end' }}>—</td><td className="num" style={{ textAlign: 'end' }}>—</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{fmtBal(tbUpl)}</td></tr>}
                {tbEntries.length === 0 && <tr><td colSpan={5}><div className="empty">لا حركة في هذه الفترة/الفرع.</div></td></tr>}
                <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                  <td colSpan={from ? 3 : 2} data-tbtot>إجمالي الفترة {tbBalTxt}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(tbD)}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(tbC)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <InfoNote t="ميزان المراجعة" style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 8 }}>كل قيد وحدة كاملة لا تتجزأ — لذلك يبقى الميزان متوازنًا مع أي تصفية بالفترة أو الفرع. القيود المركزية (رواتب، خزينة، فواتير المركز) تظهر ضمن خيار «القيود المركزية».</InfoNote>
        </div>
      )}

      {view === 'tb' && !flWait && vatRec && (
        <div className={'card vrec' + (vatRec.ok ? '' : ' bad')}>
          <div className="card-h">
            <div className="card-t"><Receipt size={15} color="var(--brass)" />مطابقة حسابات الضريبة مع الإقرار {from || to ? <span className="badge b-dim">من <span className="num">{from || 'البداية'}</span> إلى <span className="num">{to || today()}</span></span> : <span className="badge b-dim">كامل المدة</span>}</div>
            <span className={'badge ' + (vatRec.ok ? 'b-mint' : 'b-rose')}>{vatRec.ok ? 'مطابق ✓' : 'يوجد فرق'}</span>
          </div>
          <div className="tw">
            <table className="tb is-tb">
              <thead><tr><th>البند</th><th style={{ textAlign: 'end' }}>ميزان المراجعة</th><th style={{ textAlign: 'end' }}>الإقرار</th><th style={{ textAlign: 'end' }}>الفرق</th></tr></thead>
              <tbody>
                <tr className={'is-line' + (Math.abs(vatRec.dOut) >= 0.01 ? ' bad' : '')}><td>ضريبة المخرجات — حركة 2301 (دائن {money(vatRec.o.c)} − مدين {money(vatRec.o.d)})</td><td className="is-amt"><span className="num">{money(vatRec.tbOut)}</span></td><td className="is-amt"><span className="num">{money(vsum.out)}</span></td><td className={'is-amt' + (Math.abs(vatRec.dOut) >= 0.01 ? ' neg' : '')}><span className="num">{Math.abs(vatRec.dOut) < 0.01 ? '✓ 0.00' : fmtBal(vatRec.dOut)}</span></td></tr>
                <tr className={'is-line' + (Math.abs(vatRec.dIn) >= 0.01 ? ' bad' : '')}><td>ضريبة المدخلات — حركة 1501 (مدين {money(vatRec.i.d)} − دائن {money(vatRec.i.c)})</td><td className="is-amt"><span className="num">{money(vatRec.tbIn)}</span></td><td className="is-amt"><span className="num">{money(vsum.inn)}</span></td><td className={'is-amt' + (Math.abs(vatRec.dIn) >= 0.01 ? ' neg' : '')}><span className="num">{Math.abs(vatRec.dIn) < 0.01 ? '✓ 0.00' : fmtBal(vatRec.dIn)}</span></td></tr>
                <tr className="is-total"><td>صافي الضريبة للفترة</td><td className="is-amt"><span className="num">{fmtBal(r2x(vatRec.tbOut - vatRec.tbIn))}</span></td><td className="is-amt"><span className="num">{fmtBal(vatDue)}</span></td><td className={'is-amt' + (vatRec.ok ? '' : ' neg')}><span className="num">{fmtBal(r2x(vatRec.dOut - vatRec.dIn))}</span></td></tr>
                <tr className={'is-line' + (Math.abs(vatRec.dBase) >= 1 ? ' warnr' : '')}><td>فحص الوعاء: إيراد المبيعات 4101+4102 ({money(vatRec.revNet)}) × {taxRate}%{vatRec.r8 ? <div data-vat-r8 style={{ fontSize: 11, color: 'var(--dim)' }}>يشمل صافي حركة الدفعات المقدمة من العملاء 2108</div> : null}</td><td className="is-amt"><span className="num">{money(vatRec.expOut)}</span></td><td className="is-amt"><span className="num">{money(vsum.out - vatX.F.rcV)}</span></td><td className={'is-amt' + (Math.abs(vatRec.dBase) >= 1 ? ' neg' : '')}><span className="num">{Math.abs(vatRec.dBase) < 1 ? '✓' : fmtBal(vatRec.dBase)}</span></td></tr>
                {(vatRec.closeCr > 0 || vatRec.payDr > 0) && <tr className="is-line"><td>الحساب الوسيط 2302 في الفترة: إقفالات (دائن) / سداد (مدين)</td><td className="is-amt"><span className="num">{money(vatRec.closeCr)}</span></td><td className="is-amt"><span className="num">{money(vatRec.payDr)}</span></td><td className="is-amt"><span className="num">{fmtBal(r2x(vatRec.closeCr - vatRec.payDr))}</span></td></tr>}
              </tbody>
            </table>
          </div>
          {vatRec.causes.length > 0 && (<>
            <div className="vrec-h">✗ القيود المسببة لفرق الحسابين ({vatRec.causes.length})</div>
            <div className="tw"><table className="tb is-tb">
              <thead><tr><th>التاريخ</th><th>القيد</th><th>المصدر</th><th style={{ textAlign: 'end' }}>أثر على 2301</th><th style={{ textAlign: 'end' }}>أثر على 1501</th><th>السبب</th></tr></thead>
              <tbody>{vatRec.causes.map((c, i) => <tr key={i} className="is-line bad"><td><span className="num">{c.date}</span></td><td>{c.title}</td><td>{c.src}</td><td className="is-amt"><span className="num">{c.out ? fmtBal(c.out) : '—'}</span></td><td className="is-amt"><span className="num">{c.inn ? fmtBal(c.inn) : '—'}</span></td><td style={{ fontSize: 12 }}>{c.why}</td></tr>)}</tbody>
            </table></div>
            <div className="note" style={{ marginTop: 8 }}>التصحيح: قيد يدوي ينقل المبلغ إلى الحساب الصحيح (سداد الهيئة ← 2302، مصروف بلا ضريبة ← حساب المصروف). لا تُحذف القيود الأصلية.</div>
          </>)}
          {vatRec.untaxed.length > 0 && Math.abs(vatRec.dBase) >= 1 && (<>
            <div className="vrec-h warn">! إيرادات مبيعات سُجّلت بلا ضريبة مخرجات ({vatRec.untaxed.length}) — تفسّر فرق الوعاء</div>
            <div className="tw"><table className="tb is-tb">
              <thead><tr><th>التاريخ</th><th>القيد</th><th>المصدر</th><th style={{ textAlign: 'end' }}>الإيراد</th><th style={{ textAlign: 'end' }}>الضريبة المفترضة</th></tr></thead>
              <tbody>{vatRec.untaxed.slice(0, 50).map((c, i) => <tr key={i} className="is-line"><td><span className="num">{c.date}</span></td><td>{c.title}</td><td>{c.src}</td><td className="is-amt"><span className="num">{money(c.amt)}</span></td><td className="is-amt"><span className="num">{money(r2x(c.amt * taxRate / 100))}</span></td></tr>)}</tbody>
            </table></div>
          </>)}
          {vatRec.ok && !vatRec.causes.length && <div className="vck-i ok" style={{ marginTop: 10 }}><span>✓</span>كل قيد على 2301 و1501 في الفترة له أثر ضريبي مطابق في الإقرار — لا خلل.</div>}
          <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 8 }}>المطابقة موحّدة لكل الفروع (الإقرار على مستوى المنشأة)، وتستبعد قيود إقفال الفترة الضريبية وسدادها لأنها تسوية لا حركة.</div>
        </div>
      )}

      {view === 'eqs' && (() => {   /* v56.19 (FINANCE E1): قائمة التغيرات في حقوق الملكية — IFRS for SMEs 6.3 (قرار المالك) */
        const S = equityStatement(A, from, to); const C = S.cols; const bsEq = Math.round((bsEquity + bsProfit) * 100) / 100;
        const tie = !bf ? Math.abs(S.total.close - bsEq) < 0.01 : null;
        const per = (from || 'البداية') + ' ← ' + (to || 'اليوم');
        const rowsX = () => [['قائمة التغيرات في حقوق الملكية — ' + per], ['البيان', ...C.map(c => c.name), 'الإجمالي'], ...EQS_ROWS.filter(([k]) => (k !== 'prior' && k !== 'resv') || C.some(c => Math.abs(S.rows[k][c.code]) > 0.004)).map(([k, t]) => [t, ...C.map(c => S.rows[k][c.code]), S.total[k]])];
        const xl = () => dlBlob('التغيرات_في_حقوق_الملكية.xlsx', makeXlsx([{ name: 'حقوق الملكية', rows: rowsX() }]));
        const pr = () => printA4(org, 'قائمة التغيرات في حقوق الملكية', per, '<table><thead><tr><th>البيان</th>' + C.map(c => '<th>' + _xe(c.name) + '</th>').join('') + '<th>الإجمالي</th></tr></thead><tbody>' + EQS_ROWS.filter(([k]) => (k !== 'prior' && k !== 'resv') || C.some(c => Math.abs(S.rows[k][c.code]) > 0.004)).map(([k, t]) => '<tr' + (k === 'open' || k === 'close' ? ' class="tot"' : '') + '><td>' + _xe(t) + '</td>' + C.map(c => '<td class="n">' + fmtBal(S.rows[k][c.code]) + '</td>').join('') + '<td class="n">' + fmtBal(S.total[k]) + '</td></tr>').join('') + '</tbody></table>') || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
        return <div className="card" data-eqs>
          <div className="card-h"><div className="card-t"><Scale size={15} color="var(--brass)" />قائمة التغيرات في حقوق الملكية · {per}</div>
            <div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={xl} data-eqs-xl>Excel</button><button className="btn sm" onClick={pr}><Printer size={13} />طباعة A4</button></div></div>
          {bf && <div className="note" style={{ marginBottom: 8 }}>القائمة للمنشأة كلها — فلتر الفرع لا ينطبق على حقوق الملكية.</div>}
          <div className="tw"><table className="tb" data-eqs-table><thead><tr><th>البيان</th>{C.map(c => <th key={c.code} style={{ textAlign: 'end' }}>{c.name}</th>)}<th style={{ textAlign: 'end' }}>الإجمالي</th></tr></thead>
            <tbody>{EQS_ROWS.filter(([k]) => (k !== 'prior' && k !== 'resv') || C.some(c => Math.abs(S.rows[k][c.code]) > 0.004)).map(([k, t]) => <tr key={k} className={k === 'open' || k === 'close' ? 'is-sub' : 'is-line'} data-eqs-row={k}><td style={{ fontWeight: k === 'close' || k === 'open' ? 700 : 400 }}>{t}</td>
              {C.map(c => <td key={c.code} className={'num' + (S.rows[k][c.code] < 0 ? ' neg' : '')} style={{ textAlign: 'end' }}>{fmtBal(S.rows[k][c.code])}</td>)}<td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{fmtBal(S.total[k])}</td></tr>)}</tbody></table></div>
          {tie != null && <div className={'note'} style={{ marginTop: 8, color: tie ? 'var(--mint)' : 'var(--rose)' }} data-eqs-tie>{tie ? 'مطابق للمركز المالي ✓ (حقوق الملكية + أرباح الفترة غير المقفلة = ' + fmtBal(bsEq) + ')' : 'غير مطابق للمركز المالي: ' + fmtBal(bsEq) + ' مقابل ' + fmtBal(S.total.close)}</div>}
          <div className="hint" style={{ marginTop: 6 }}>إقفال السنة ينقل الربح من «أرباح الفترة غير المقفلة» إلى «الأرباح المبقاة» فمجموعه صفر — لا يُحسب الربح مرتين. المسحوبات والتوزيعات تُسجَّل بقيد يدوي على الحساب 3301.</div>
        </div>; })()}
      {view === 'eqs' && rsvSwOn(org) && <ReserveCard org={org} ops={ops} A={A} me={me} commit={commit} commitOrg={commitOrg} say={say} canPost={canPost} canEdit={canEdit} />}   {/* v56.169 (CL-04) */}
      {view === 'eqs' && ppfOn(org) && <PriorFixCard org={org} ops={ops} A={A} me={me} commit={commit} say={say} canPost={canPost} />}   {/* v56.168 (CL-03) */}
      {view === 'fs' && !flWait && fsNotesOn(org) && <NotesPack org={org} ops={ops} A={A} me={me} commitOrg={commitOrg} say={say} canEdit={canEdit} from={from} to={to} />}   {/* v56.171 (CL-02) — بعد القوائم */}
      {view === 'fs' && !flWait && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-h">
              <div className="card-t"><TrendingUp size={15} color="var(--mint)" />قائمة الدخل {bfLabel ? '— ' + bfLabel : '(موحدة)'} {from || to ? '· الفترة المحددة' : ''}</div>
              <button className="btn sm" onClick={printFS}><Printer size={13} />طباعة القوائم A4</button>
            </div>
            {pbMoved ? null : periodBar}
            <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <select className="sel" style={{ width: 200 }} value={bf} onChange={e => setBf(e.target.value)}>
                <option value="">قائمة دخل موحدة (كل الفروع)</option>
                <option value="central">القيود المركزية فقط</option>
                {(org.branches || []).map(b => <option key={b.id} value={b.id}>دخل {b.name}</option>)}
              </select>
              {bf && <span className="badge b-brass">عرض دخل: {bfLabel}</span>}
            </div>
            <div className="is-kpis">
              <div><span>صافي المبيعات</span><b className="num">{money(isY.netSales)}</b></div>
              <div><span>مجمل الربح</span><b className={'num' + (isY.gross < 0 ? ' neg' : '')}>{fmtBal(isY.gross)}</b><small>{isY.netSales ? (Math.round(isY.gross / isY.netSales * 1000) / 10) + '%' : '—'}</small></div>
              <div><span>{isY.net >= 0 ? 'صافي الربح' : 'صافي الخسارة'}</span><b className={'num' + (isY.net < 0 ? ' neg' : '')}>{fmtBal(isY.net)}</b><small>{isY.netSales ? 'هامش ' + (Math.round(isY.net / isY.netSales * 1000) / 10) + '%' : '—'}</small></div>
            </div>
            {isPmap ? <div className="note" style={{ marginTop: 8 }}>المقارنة مع الفترة السابقة: <b className="num">{prevRange.f}</b> ← <b className="num">{prevRange.t}</b>. السهم الأخضر يعني أثرًا أفضل على الربح (إيراد أعلى أو مصروف أقل).</div>
              : <div className="note" style={{ marginTop: 8 }}>اختر فترة (أو «هذا الشهر») لتظهر المقارنة مع الفترة السابقة.</div>}
            {isY.netSales > 0 && !isY.cogs.length && <div className="note" style={{ marginTop: 8 }}>⚠ لا توجد تكلفة مواد مسجّلة في الفترة — مجمل الربح يساوي المبيعات. سجّل مشتريات المواد أو صرف المستودعات لتظهر تكلفة الطعام الحقيقية.</div>}
            <div className="tw" style={{ marginTop: 10 }}>
              <table className="tb is-tb">
                <thead><tr><th>البند</th><th style={{ textAlign: 'end' }}>المبلغ (ر.س)</th><th className="c-pct" style={{ textAlign: 'end' }}>% من المبيعات</th>
                  {isPmap && <><th style={{ textAlign: 'end' }}>الفترة السابقة</th><th style={{ textAlign: 'end' }}>التغيّر</th></>}</tr></thead>
                <tbody>
                  {isRowsOf(isY).map((r, i) => r.t === 'head'
                    ? <tr key={i} className="is-head"><td colSpan={isPmap ? 5 : 3}>{r.label}</td></tr>
                    : <tr key={i} className={'is-' + r.t}>
                      <td style={r.ind ? { paddingInlineStart: 26 } : undefined}>{r.label}</td>
                      <td className={'is-amt' + (r.amt < 0 ? ' neg' : '')}>{drillOn && r.t === 'line' && /^\d+$/.test(String(r.k || '')) ? <DocLink to={{ acc: r.k, from, to, bf: bf || undefined }} title="قيود الحساب في الفترة"><span className="num" data-drill={r.k}>{fmtBal(r.amt)}</span></DocLink> : <span className="num">{fmtBal(r.amt)}</span>}</td>
                      <td className="is-pct"><span className="num">{isY.netSales && r.t !== 'line' ? (() => { const v = Math.round(r.amt / isY.netSales * 1000) / 10; return v < 0 ? '(' + (-v).toFixed(1) + '%)' : v.toFixed(1) + '%'; })() : ''}</span></td>
                      {isPmap && (() => { const pv = isPmap[r.k] || 0; const d = Math.round((r.amt - pv) * 100) / 100;
                        const pc = Math.abs(pv) > 0.004 ? Math.round(d / Math.abs(pv) * 1000) / 10 : null;
                        return <><td className={'is-amt is-prev' + (pv < 0 ? ' neg' : '')}><span className="num">{fmtBal(pv)}</span></td>
                          <td className={'is-pct is-chg' + (Math.abs(d) < 0.005 ? '' : d > 0 ? ' up' : ' dn')}><span className="num">{Math.abs(d) < 0.005 ? '—' : (d > 0 ? '▲ ' : '▼ ') + (pc == null ? 'جديد' : Math.abs(pc).toFixed(1) + '%')}</span></td></>; })()}
                    </tr>)}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 8 }}>{taxOn ? 'الإيرادات والمصروفات صافية — الضريبة مفصولة في حسابَي المدخلات (1501) والمخرجات (2301).' : 'الأرقام إجمالية شاملة الضريبة — فعّل الاحتساب من شاشة الضريبة لفصلها.'}</div>
          </div>
          <div className="card">
            <div className="card-t" style={{ marginBottom: 10 }}><Landmark size={15} color="var(--brass)" />قائمة المركز المالي {to ? 'حتى ' + to : '(حتى اليوم)'}</div>
            <div className="is-kpis">
              <div><span>إجمالي الأصول</span><b className="num">{money(bsY.assets)}</b></div>
              <div><span>رأس المال العامل</span><b className={'num' + (bsY.wc < 0 ? ' neg' : '')}>{fmtBal(bsY.wc)}</b><small>المتداولة − الخصوم المتداولة</small></div>
              <div><span>نسبة التداول</span><b className="num">{bsY.cr == null ? '—' : bsY.cr.toFixed(2) + '×'}</b><small>{bsY.cr == null ? 'لا خصوم متداولة' : bsY.cr >= 1 ? 'تغطي الالتزامات القصيرة' : 'أقل من 1 — راقب السيولة'}</small></div>
            </div>
            <div className="tw" style={{ marginTop: 10 }}>
              <table className="tb is-tb">
                <thead><tr><th>البند</th><th style={{ textAlign: 'end' }}>المبلغ (ر.س)</th></tr></thead>
                <tbody>
                  {bsRowsOf(bsY, bsOk).map((r, i) => r.t === 'head'
                    ? <tr key={i} className="is-head"><td colSpan={2}>{r.label}</td></tr>
                    : r.t === 'grp' ? <tr key={i} className="is-grp"><td colSpan={2}>{r.label}</td></tr>
                      : <tr key={i} className={'is-' + r.t + (r.t === 'net' && !bsOk ? ' bad' : '')}>
                        <td>{r.label}</td>
                        <td className={'is-amt' + (r.amt < 0 ? ' neg' : '')}>{drillOn && r.t === 'line' && /^\d+$/.test(String(r.k || '')) ? <DocLink to={{ acc: r.k, to }} title="قيود الحساب حتى التاريخ"><span className="num" data-drill={r.k}>{fmtBal(r.amt)}</span></DocLink> : <span className="num">{fmtBal(r.amt)}</span>}</td>
                      </tr>)}
                </tbody>
              </table>
            </div>
            <InfoNote t="قائمة المركز المالي" style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 8 }}>الأرصدة الافتتاحية (نقدية، بنك، ذمم، موردون…) تُدخل من تبويب «الأرصدة الافتتاحية» ورأس المال يُحسب تلقائيًا.</InfoNote>
          </div>
        </div>
      )}

      {view === 'cf' && coaV2On(org) && !bf && (() => { const F = finLiabRecon(A, from, to); if (!F.rows.length) return null;   /* v56.137 (القسم 7) */
        const c = (n) => <td className="num" style={{ textAlign: 'end' }}>{fmtBal(n)}</td>;
        return <div className="card" data-finliab><div className="card-t">مطابقة الالتزامات الناتجة عن التمويل</div><div className="tw"><table className="tb"><thead><tr><th>الحساب</th>{['أول المدة', 'متحصلات نقدية', 'سداد نقدي', 'تغيرات غير نقدية', 'آخر المدة'].map(h => <th key={h} style={{ textAlign: 'end' }}>{h}</th>)}</tr></thead>
          <tbody>{F.rows.map(o => <tr key={o.code}><td>{o.code} · {o.name}</td>{c(o.open)}{c(o.inn)}{c(o.out)}{c(o.non)}{c(o.close)}</tr>)}<tr style={{ fontWeight: 800 }}><td>الإجمالي</td>{c(F.total.open)}{c(F.total.inn)}{c(F.total.out)}{c(F.total.non)}{c(F.total.close)}</tr></tbody></table></div></div>; })()}
      {view === 'cf' && (() => {
        const Section = (cls, title, sub) => (
          <React.Fragment>
            <tr className="is-head"><td colSpan={2}>{title}</td></tr>
            {cfRows(cls).map(r => (
              <tr key={cls + r.label} className="is-line"><td>{r.label}</td>
                <td className={'is-amt' + (r.amt < 0 ? ' neg' : '')}><span className="num">{fmtBal(r.amt)}</span></td></tr>
            ))}
            {cfRows(cls).length === 0 && <tr className="is-line"><td style={{ color: 'var(--faint)' }}>لا حركة في الفترة</td><td className="is-amt"><span className="num" style={{ color: 'var(--faint)' }}>0.00</span></td></tr>}
            <tr className="is-sub"><td>{sub}</td>
              <td className={'is-amt' + (cfNet(cls) < 0 ? ' neg' : '')}><span className="num">{fmtBal(cfNet(cls))}</span></td></tr>
          </React.Fragment>
        );
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {pbMoved ? null : periodBar}
              <div className="row" style={{ gap: 8 }}>
                <select className="sel" style={{ width: 190 }} value={bf} onChange={e => setBf(e.target.value)}>
                  <option value="">تدفقات موحدة (كل الفروع)</option>
                  <option value="central">القيود المركزية فقط</option>
                  {(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <button className="btn sm" onClick={printCF}><Printer size={13} />طباعة A4</button>
              </div>
            </div>
            <div className="grid g3">
              <Kpi label="صافي التدفق التشغيلي" value={money(cfOp)} sub="من نشاطك اليومي" icon={RefreshCw} color={cfOp >= 0 ? '#4FB286' : '#D9544D'} />
              <Kpi label="صافي التدفق الاستثماري" value={money(cfInv)} sub="شراء/بيع الأصول" icon={Building2} color={cfInv >= 0 ? '#4FB286' : '#E0A458'} />
              <Kpi label="صافي التدفق التمويلي" value={money(cfFin)} sub="رأس المال والمسحوبات" icon={Landmark} color={cfFin >= 0 ? '#4FB286' : '#E0A458'} />
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><ArrowLeftRight size={15} color="var(--brass)" />قائمة التدفقات النقدية {from || to ? '· الفترة المحددة' : '(حتى اليوم)'} {bfLabel ? '— ' + bfLabel : ''}</div>
              <div className="tw">
                <table className="tb is-tb">
                  <thead><tr><th>البند</th><th style={{ textAlign: 'end' }}>المبلغ (ر.س)</th></tr></thead>
                  <tbody>
                    <tr className="is-total"><td>النقد في بداية الفترة</td><td className="is-amt"><span className="num">{money(cfBegin)}</span></td></tr>
                    {Section('op', 'الأنشطة التشغيلية', 'صافي النقد من الأنشطة التشغيلية')}
                    {Section('inv', 'الأنشطة الاستثمارية', 'صافي النقد من الأنشطة الاستثمارية')}
                    {Section('fin', 'الأنشطة التمويلية', 'صافي النقد من الأنشطة التمويلية')}
                    <tr className="is-total"><td>صافي التغيّر في النقد</td>
                      <td className={'is-amt' + (cfChange < 0 ? ' neg' : '')}><span className="num">{fmtBal(cfChange)}</span></td></tr>
                    <tr className="is-net"><td>النقد في نهاية الفترة</td><td className="is-amt"><span className="num">{money(cfEndComputed)}</span></td></tr>
                    <tr className={'is-sub' + (cfOk ? '' : ' bad')}>
                      <td>مطابقة رصيد النقد الدفتري {cfOk ? '— مطابق ✓' : '— لا يطابق!'}</td>
                      <td className={'is-amt' + (cfOk ? '' : ' neg')}><span className="num">{money(cfEndBook)}</span></td></tr>
                  </tbody>
                </table>
              </div>
              <div className="note" style={{ marginTop: 10 }}>
                «النقد وما في حكمه» = الخزائن + البنك. بالطريقة المباشرة تُصنَّف كل حركة نقدية: <b>تشغيلية</b> (مبيعات، مصروفات، موردون، رواتب)،
                <b> استثمارية</b> (شراء/بيع الأصول الثابتة)، أو <b>تمويلية</b> (رأس المال، المسحوبات). التحويلات بين خزائنك لا تظهر لأنها لا تُغيّر إجمالي النقد،
                وقيد إقفال السنة لا يمسّ النقد. صافي التغيّر يطابق حركة رصيد النقد الفعلية دائمًا.
              </div>
            </div>
          </div>
        );
      })()}

      {view === 'cf' && <CfPolicy org={org} A={A} me={me} commitOrg={commitOrg} say={say} byBranch={byBranch} from={from} to={to} />}

      {view === 'fcast' && (() => {
        const f = fcastData();
        const maxAbs = Math.max(1, ...f.rows.map(r => Math.abs(r.closing)));
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="card-h"><div className="card-t"><TrendingUp size={15} color="var(--brass)" />افتراضات التوقّع</div>
                <button className="btn sm" onClick={printForecast}><Printer size={13} />طباعة A4</button></div>
              <InfoNote t="افتراضات التوقّع" className="note" style={{ margin: '6px 0 10px' }}>القيم فارغةً تُحسب تلقائيًا من متوسط آخر 6 أشهر. الرواتب ومستحقات الموردين تُؤخذ من بياناتك الفعلية (بتواريخ الاستحقاق). عدّل التقديرات كما تتوقّع.</InfoNote>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <Field label="مبيعات شهرية متوقّعة" style={{ width: 160 }}><input className="inp n" inputMode="decimal" value={fcD.monthlySales} placeholder={'تلقائي: ' + money(f.avgSales)} onChange={e => setFcD(s => ({ ...s, monthlySales: e.target.value.replace(/[^\d.]/g, '') }))} disabled={!canPost} /></Field>
                <Field label="مصروفات تشغيل شهرية" style={{ width: 160 }}><input className="inp n" inputMode="decimal" value={fcD.monthlyOpex} placeholder={'تلقائي: ' + money(f.avgOpex)} onChange={e => setFcD(s => ({ ...s, monthlyOpex: e.target.value.replace(/[^\d.]/g, '') }))} disabled={!canPost} /></Field>
                <Field label="حد الأمان النقدي" style={{ width: 140 }}><input className="inp n" inputMode="decimal" value={fcD.buffer} placeholder="0.00" onChange={e => setFcD(s => ({ ...s, buffer: e.target.value.replace(/[^\d.]/g, '') }))} disabled={!canPost} /></Field>
                <Field label="الأفق" style={{ width: 110 }}>
                  <select className="sel" value={fcD.horizon} onChange={e => setFcD(s => ({ ...s, horizon: Number(e.target.value) }))} disabled={!canPost}>
                    <option value={3}>3 أشهر</option><option value={6}>6 أشهر</option><option value={12}>12 شهرًا</option>
                  </select>
                </Field>
                {canPost && <button className="btn pri" onClick={saveForecast}><Check size={14} />حفظ الافتراضات</button>}
              </div>
            </div>

            <div className="grid g3">
              <Kpi label="النقد الآن (خزائن + بنك)" value={money(f.cashNow)} sub={'+ ذمم تطبيقات ' + money(f.appRecv)} icon={Wallet} color="#D9A83E" />
              <Kpi label="أدنى رصيد متوقّع" value={money(f.minClosing)} sub={'خلال ' + f.horizon + ' أشهر'} icon={TrendingDown} color={f.minClosing < f.buffer - 0.004 ? '#D9544D' : '#4FB286'} />
              <Kpi label={f.gap ? 'أول شهر عجز متوقّع' : 'لا عجز متوقّع'} value={f.gap ? f.gap.ym : '✓'} sub={f.gap ? 'الرصيد ' + money(f.gap.closing) : 'ضمن حد الأمان'} icon={AlertTriangle} color={f.gap ? '#D9544D' : '#4FB286'} />
            </div>

            {f.gap && <div className="note" style={{ borderColor: 'rgba(217,84,77,.4)', color: 'var(--rose)' }}>⚠️ يُتوقّع أن ينخفض النقد دون حد الأمان في {f.gap.ym} (رصيد {money(f.gap.closing)}). راجع مواعيد سداد الموردين أو رتّب تمويلًا مسبقًا.</div>}

            <div className="card">
              <div className="card-t" style={{ marginBottom: 8 }}><TrendingUp size={15} color="var(--brass)" />التوقّع الشهري</div>
              <div className="tw">
                {(f.payNA || f.payAge) && <div className={'note' + (f.payNA || (f.payAge && f.payAge.stale) ? ' warn' : '')} data-pay-tot style={{ marginBottom: 8, fontSize: 11.5 }}>{f.payNA ? <span>الرواتب غير متاحة على هذا الجهاز (بلا صلاحية الرواتب ولا إجمالي محسوب بعد) — التدفق الخارج لا يشملها.</span> : <><span>الرواتب إجمالي بلا أسماء، محسوب في</span> <span className="num">{f.payAge.at}</span>{f.payAge.stale && <span> — مضى عليه أكثر من 30 يومًا: يُحدَّث بأي حفظ للإعدادات من جهاز يملك صلاحية الرواتب والجنسية.</span>}</>}</div>}
                <table className="tb">
                  <thead><tr><th>الشهر</th><th style={{ textAlign: 'end' }}>أول المدة</th><th style={{ textAlign: 'end' }}>مبيعات</th><th style={{ textAlign: 'end' }}>تحصيل تطبيقات</th><th style={{ textAlign: 'end' }}>موردون</th><th style={{ textAlign: 'end' }}>رواتب</th><th style={{ textAlign: 'end' }}>تشغيل</th><th style={{ textAlign: 'end' }}>آخر المدة</th><th style={{ width: '16%' }} /></tr></thead>
                  <tbody>
                    {f.rows.map(r => (
                      <tr key={r.ym}>
                        <td className="num" style={{ fontSize: 11.5 }}>{r.ym}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(r.opening)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{money(r.sales)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{r.recv ? money(r.recv) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{r.payDue ? money(r.payDue) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{f.payNA ? <span style={{ color: 'var(--faint)' }}>غير متاح</span> : money(r.payroll)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{money(r.opex)}</td>
                        <td className="num" style={{ textAlign: 'end', fontWeight: 800, color: r.closing < f.buffer - 0.004 ? 'var(--rose)' : 'var(--mint)' }}>{money(r.closing)}</td>
                        <td><div style={{ height: 9, borderRadius: 5, width: Math.max(2, Math.abs(r.closing) / maxAbs * 100) + '%', background: r.closing < f.buffer - 0.004 ? 'var(--rose)' : 'var(--mint)', opacity: .75 }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="note" style={{ marginTop: 10 }}>توقّع تقديري: المبيعات والمصروفات التشغيلية تقديرات (متوسط تاريخي قابل للتعديل)، بينما <b>الرواتب والتأمينات ومستحقات الموردين</b> من التزاماتك الفعلية بتواريخها. ذمم التطبيقات الحالية تُحصَّل في الشهر الأول. ليس ضمانًا — أداة تخطيط للسيولة.</div>
            </div>
          </div>
        );
      })()}

      {view === 'chq' && chqOn(org) && <Cheques org={org} ops={ops} me={me} commit={commit} say={say} canPost={canPost} />}
      {view === 'bud' && budVOn(org) && <BudgetV org={org} ops={ops} A={A} me={me} commit={commit} say={say} canPost={canPost} />}
      {view === 'bud' && !budVOn(org) && (() => {
        const setB = (code, v) => setBudD(s => ({ ...s, map: { ...s.map, [code]: v.replace(/[^\d.]/g, '') } }));
        const BudLine = (a) => (
          <div key={a.code} className="row" style={{ gap: 8, marginBottom: 6, alignItems: 'center' }}>
            <span style={{ flex: 1, fontSize: 12, minWidth: 0 }}>{a.name}</span>
            <input className="inp n" style={{ width: 120 }} inputMode="decimal" value={budD.map[a.code] || ''} placeholder="0.00"
              onChange={e => setB(a.code, e.target.value)} disabled={!canPost} />
          </div>
        );
        const revIn = budAccounts.filter(a => a.kind === 'rev');
        const expIn = budAccounts.filter(a => a.kind === 'exp');
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="card-t"><BarChart3 size={15} color="var(--brass)" />الموازنة التقديرية والانحرافات</div>
              <InfoNote t="الموازنة التقديرية والانحرافات" className="note" style={{ margin: '8px 0 12px' }}>
                حدّد <b>ميزانيتك الشهرية المتوقّعة</b> لكل بند (إيراد/مصروف)، ثم قارن الفعلي بالمخطّط لأي شهر مع نسبة الانحراف.
                الموازنة على مستوى المنشأة (كل الفروع)، و<b>موقوفة افتراضيًا</b> حتى تُدخل بنودك وتفعّلها.
              </InfoNote>
              <label className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer', marginBottom: 12 }}>
                <input type="checkbox" checked={budD.enabled} onChange={e => setBudD(s => ({ ...s, enabled: e.target.checked }))} disabled={!canPost} />
                تفعيل الموازنة والمقارنة
              </label>
              <div className="grid g2" style={{ alignItems: 'start' }}>
                <div className="card" style={{ background: 'rgba(79,178,134,.05)' }}>
                  <div className="lbl" style={{ marginBottom: 8 }}>الإيرادات — الهدف الشهري</div>
                  {revIn.map(BudLine)}
                </div>
                <div className="card" style={{ background: 'rgba(217,84,77,.05)' }}>
                  <div className="lbl" style={{ marginBottom: 8 }}>المصروفات — الموازنة الشهرية</div>
                  {expIn.map(BudLine)}
                </div>
              </div>
              {canPost && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn pri" onClick={saveBudget}><Check size={14} />{budD.enabled ? 'حفظ وتفعيل الموازنة' : 'حفظ (موقوفة)'}</button></div>}
            </div>

            {budgetOn ? (
              <div className="card">
                <div className="card-h">
                  <div className="card-t"><BarChart3 size={15} color="var(--brass)" />مقارنة الفعلي بالمخطّط</div>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--dim)' }}>الشهر</span>
                    <input type="month" className="inp" style={{ width: 150 }} value={bMonth} onChange={e => setBMonth(e.target.value)} />
                    <button className="btn sm" onClick={printBudget}><Printer size={13} />طباعة</button>
                  </div>
                </div>
                <div className="grid g3" style={{ marginTop: 10 }}>
                  <Kpi label="الإيرادات (فعلي)" value={money(budRevA)} sub={'الهدف ' + money(budRevB) + ' · ' + (budRevA + 0.005 >= budRevB ? 'محقَّق' : 'دونه')} icon={TrendingUp} color={budRevA + 0.005 >= budRevB ? '#4FB286' : '#E0A458'} />
                  <Kpi label="المصروفات (فعلي)" value={money(budExpA)} sub={'الموازنة ' + money(budExpB) + ' · ' + (budExpA <= budExpB + 0.005 ? 'ضمنها' : 'تجاوز')} icon={TrendingDown} color={budExpA <= budExpB + 0.005 ? '#4FB286' : '#D9544D'} />
                  <Kpi label="صافي الربح (فعلي)" value={money(budNetA)} sub={'المخطّط ' + money(budNetB)} icon={Scale} color={budNetA + 0.005 >= budNetB ? '#4FB286' : '#E0A458'} />
                </div>
                <div className="tw" style={{ marginTop: 12 }}>
                  <table className="tb">
                    <thead><tr><th>البند</th><th style={{ textAlign: 'end' }}>الموازنة الشهرية</th><th style={{ textAlign: 'end' }}>الفعلي ({bMonth})</th><th style={{ textAlign: 'end' }}>الفرق</th><th style={{ textAlign: 'end' }}>النسبة</th><th>الحالة</th></tr></thead>
                    <tbody>
                      {budRows.map(r => {
                        const stTxt = r.a.kind === 'exp' ? (r.over ? 'تجاوز' : 'ضمن الميزانية') : (r.actual + 0.005 >= r.budget ? 'تحقّق الهدف' : 'دون الهدف');
                        const stCls = r.a.kind === 'exp' ? (r.over ? 'b-rose' : 'b-mint') : (r.actual + 0.005 >= r.budget ? 'b-mint' : 'b-amber');
                        return (
                          <tr key={r.a.code}>
                            <td style={{ fontSize: 12.5 }}>{r.a.name}</td>
                            <td className="num" style={{ textAlign: 'end' }}>{r.budget ? money(r.budget) : '—'}</td>
                            <td className="num" style={{ textAlign: 'end' }}>{money(r.actual)}</td>
                            <td className="num" style={{ textAlign: 'end', color: r.over ? 'var(--rose)' : 'var(--mint)' }}>{fmtBal(r.variance)}</td>
                            <td className="num" style={{ textAlign: 'end', color: 'var(--dim)' }}>{r.pct == null ? '—' : (r.pct > 0 ? '+' : '') + r.pct + '%'}</td>
                            <td><span className={'badge ' + stCls}>{stTxt}</span></td>
                          </tr>
                        );
                      })}
                      {budRows.length === 0 && <tr><td colSpan={6}><div className="empty">لا بنود موازنة ولا حركة في {bMonth}. أدخل بنود الموازنة أعلاه.</div></td></tr>}
                      <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                        <td>صافي الربح</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(budNetB)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(budNetA)}</td>
                        <td className="num" style={{ textAlign: 'end', color: (budNetA + 0.005 >= budNetB) ? 'var(--mint)' : 'var(--rose)' }}>{fmtBal(Math.round((budNetA - budNetB) * 100) / 100)}</td>
                        <td /><td />
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="note" style={{ marginTop: 10 }}>الفعلي مصدره قيودك المرحّلة لذلك الشهر. المصروف يتجاوز حين يزيد الفعلي عن الموازنة، والإيراد يحقّق هدفه حين يبلغه أو يتخطّاه. البنود بلا موازنة تظهر فعليها للاطّلاع فقط.</div>
              </div>
            ) : (
              <div className="note">فعّل الموازنة أعلاه وأدخل بنودها الشهرية لتظهر مقارنة الفعلي بالمخطّط والانحرافات.</div>
            )}
          </div>
        );
      })()}

      {view === 'food' && (() => {
        // v36.0 — لوحة تكلفة الطعام بالفروع: تكلفة المبيعات ÷ صافي المبيعات لكل فرع مقابل الهدف — بنفس تصنيف قائمة الدخل
        const fTo = to || today();
        const fFrom = from || (fTo.slice(0, 8) + '01');
        const tgt = Number(((org.scorecard || {}).targets || {}).food) || 30;
        const ents = A.entries.filter(e => inPeriod(e, fFrom, fTo) && !e.closing);
        const fcOf = (es) => { const Y = isLayout(A.accounts, (a) => balOf(a, aggOf(es))); const cogs = -Y.cogsT; return { ns: Y.netSales, cogs, pct: Y.netSales > 0.004 ? Math.round(cogs / Y.netSales * 1000) / 10 : null }; };
        const brs = (org.branches || []).filter(b => b.isActive !== false);
        const rows = brs.map(b => ({ b, ...fcOf(ents.filter(e => e.branchId === b.id)) })).sort((x, y) => (y.pct ?? -1) - (x.pct ?? -1));
        const central = fcOf(ents.filter(e => !e.branchId));
        const all = fcOf(ents);
        const stOf = (r) => r.pct == null ? 'na' : r.cogs < 0.005 ? 'gap' : r.pct > tgt + 2 ? 'bad' : r.pct > tgt ? 'warn' : 'ok';
        const stAr = { ok: 'ضمن الهدف', warn: 'قريب من الحد', bad: 'فوق الهدف', gap: 'لا تكلفة مسجّلة', na: 'لا مبيعات' };
        const over = rows.filter(r => ['bad', 'warn'].includes(stOf(r)));
        const saving = Math.round(sum(over, r => (r.pct - tgt) / 100 * r.ns) * 100) / 100;
        const gaps = rows.filter(r => stOf(r) === 'gap');
        const maxPct = Math.max(tgt * 1.6, ...rows.map(r => r.pct || 0), 1);
        // الاتجاه: آخر 6 أشهر حتى نهاية الفترة
        const mons = (() => { const out = []; const d = new Date(fTo.slice(0, 7) + '-01T00:00:00'); for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(isoD(x).slice(0, 7)); } return out; })();
        const monE = {}; mons.forEach(m => { monE[m] = A.entries.filter(e => (e.date || '').slice(0, 7) === m && !e.closing); });
        const cell = (es) => fcOf(es);
        const saveTgt = async (v) => {
          const n = Number(String(v).replace(/[^\d.]/g, '')); if (!(n > 0 && n < 100)) return say('أدخل نسبة بين 1 و99', 'no');
          if (await commitOrg(d => ({ ...d, scorecard: { ...(d.scorecard || {}), targets: { ...((d.scorecard || {}).targets || {}), food: n } } }), { actionType: 'update', targetType: 'scorecard', targetId: 'food', need: 'edit', title: 'عدّل هدف تكلفة الطعام', details: n + '%' }) === false) return;
          say('هدف تكلفة الطعام الآن ' + n + '%');
        };
        const pctTxt = (p) => p == null ? '—' : p.toFixed(1) + '%';
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{pbMoved ? null : periodBar}</div>
            <div className="grid g4">
              <Kpi label="تكلفة الطعام — الشركة" value={pctTxt(all.pct)} sub={money(all.cogs) + ' من مبيعات ' + money(all.ns)} icon={Store} color={all.pct != null && all.pct > tgt ? '#D9544D' : '#4FB286'} />
              <Kpi label="الهدف" value={tgt + '%'} sub={canPost ? 'قابل للتعديل أدناه' : 'تحدده الإدارة المالية'} icon={Scale} color="#D9A83E" />
              <Kpi label="فروع فوق الهدف" value={String(over.length) + ' / ' + rows.length} sub={over.length ? over.map(r => r.b.name).slice(0, 2).join('، ') + (over.length > 2 ? '…' : '') : 'كل الفروع ضمن الهدف'} icon={AlertTriangle} color={over.length ? '#D9544D' : '#4FB286'} />
              <Kpi label="وفر ممكن عند بلوغ الهدف" value={money(saving)} sub="للفترة المعروضة" icon={TrendingDown} color="#5B93C4" />
            </div>
            <div className="card">
              <div className="card-h">
                <div className="card-t"><Store size={15} color="var(--brass)" />تكلفة الطعام حسب الفرع <span className="badge b-dim">من <span className="num">{fFrom}</span> إلى <span className="num">{fTo}</span></span></div>
                {canPost && <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--dim)' }}>الهدف %</span>
                  <input className="inp n" style={{ width: 80 }} inputMode="decimal" defaultValue={tgt} key={tgt} onBlur={e => { if (Number(e.target.value) !== tgt) saveTgt(e.target.value); }} onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }} />
                </div>}
              </div>
              <div className="fc-list">
                {rows.map(r => { const st = stOf(r); return (
                  <div key={r.b.id} className={'fc-row ' + st}>
                    <div className="fc-h"><b>{r.b.name}</b><span className={'fc-st ' + st}>{stAr[st]}</span><span className="fc-p num">{pctTxt(r.pct)}</span></div>
                    <div className="fc-bar"><span style={{ width: Math.min(100, (r.pct || 0) / maxPct * 100) + '%' }} /><i style={{ insetInlineStart: (tgt / maxPct * 100) + '%' }} title={'الهدف ' + tgt + '%'} /></div>
                    <div className="fc-s">تكلفة <span className="num">{money(r.cogs)}</span> · مبيعات صافية <span className="num">{money(r.ns)}</span>
                      {st === 'bad' || st === 'warn' ? <> · زيادة <span className="num">{money(Math.round((r.pct - tgt) / 100 * r.ns * 100) / 100)}</span> عن الهدف</> : null}</div>
                  </div>); })}
                {central.cogs > 0.004 && <div className="fc-row gap"><div className="fc-h"><b>تكلفة غير موزّعة على الفروع</b><span className="fc-st gap">مركزية</span><span className="fc-p num">{money(central.cogs)}</span></div>
                  <div className="fc-s">مشتريات أو صرف مواد سُجّل بلا فرع — تدخل في نسبة الشركة فقط. حدّد الفرع في الفاتورة أو أمر الصرف لتظهر في نسبة الفرع الصحيح.</div></div>}
              </div>
              {gaps.length > 0 && <div className="note" style={{ marginTop: 10 }}>⚠ {gaps.map(r => r.b.name).join('، ')}: مبيعات بلا أي تكلفة مواد مسجّلة — النسبة 0% مضللة. سجّل مشتريات المواد أو صرف المستودع لهذه الفروع.</div>}
            </div>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><TrendingUp size={15} color="var(--brass)" />الاتجاه — آخر 6 أشهر</div>
              <div className="tw">
                <table className="tb is-tb fc-tr">
                  <thead><tr><th>الفرع</th>{mons.map(m => <th key={m} style={{ textAlign: 'center' }}><span className="num">{m}</span></th>)}</tr></thead>
                  <tbody>
                    {[{ id: '*', name: 'الشركة' }, ...brs].map(b => (
                      <tr key={b.id} className={b.id === '*' ? 'is-total' : 'is-line'}>
                        <td>{b.name}</td>
                        {mons.map(m => { const c = cell(b.id === '*' ? monE[m] : monE[m].filter(e => e.branchId === b.id)); const st = c.pct == null ? 'na' : c.cogs < 0.005 ? 'gap' : c.pct > tgt + 2 ? 'bad' : c.pct > tgt ? 'warn' : 'ok';
                          return <td key={m} className={'fc-c ' + st}><span className="num">{pctTxt(c.pct)}</span></td>; })}
                      </tr>))}
                  </tbody>
                </table>
              </div>
              <InfoNote t="الاتجاه الشهري" className="note" style={{ marginTop: 10 }}>
                تكلفة الطعام = تكلفة المبيعات (صرف المواد، الهدر، فروقات الجرد، مشتريات المواد) ÷ صافي المبيعات — بنفس تصنيف قائمة الدخل.
                الأخضر ضمن الهدف، والكهرماني حتى نقطتين فوقه، والأحمر أكثر من ذلك. الأرقام من القيود مباشرة وتتحدث تلقائيًا.
              </InfoNote>
            </div>
          </div>
        );
      })()}

      {view === 'anl' && (() => {
        const chgTxt = (c, p) => { const v = pctChange(c, p); return v == null ? '—' : (v >= 0 ? '+' : '') + (Math.round(v * 10) / 10) + '%'; };
        const Ratio = (label, val, color) => (
          <div className="row" style={{ justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--line)' }}>
            <span style={{ fontSize: 12, color: 'var(--dim)' }}>{label}</span>
            <b className="num" style={{ fontSize: 12.5, color: color || 'var(--txt)' }}>{val}</b>
          </div>
        );
        const maxNet = Math.max(...anlTrend.map(m => Math.abs(m.net)), 1);
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {pbMoved ? null : periodBar}
              <div className="row" style={{ gap: 8 }}>
                <select className="sel" style={{ width: 190 }} value={bf} onChange={e => setBf(e.target.value)}>
                  <option value="">تحليل موحّد (كل الفروع)</option>
                  <option value="central">القيود المركزية فقط</option>
                  {(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <button className="btn sm" onClick={printAnalysis}><Printer size={13} />طباعة A4</button>
              </div>
            </div>
            {/* مقارنة شهر بشهر */}
            <div className="grid g3">
              <Kpi label={'الإيرادات — ' + anlCur.ym} value={money(anlCur.rev)} sub={'السابق ' + money(anlPrev.rev) + ' · ' + chgTxt(anlCur.rev, anlPrev.rev)} icon={TrendingUp} color={anlCur.rev + 0.005 >= anlPrev.rev ? '#4FB286' : '#D9544D'} />
              <Kpi label={'المصروفات — ' + anlCur.ym} value={money(anlCur.exp)} sub={'السابق ' + money(anlPrev.exp) + ' · ' + chgTxt(anlCur.exp, anlPrev.exp)} icon={TrendingDown} color={anlCur.exp <= anlPrev.exp + 0.005 ? '#4FB286' : '#D9544D'} />
              <Kpi label={'صافي الربح — ' + anlCur.ym} value={money(anlCur.net)} sub={'السابق ' + money(anlPrev.net) + ' · ' + chgTxt(anlCur.net, anlPrev.net)} icon={Scale} color={anlCur.net + 0.005 >= anlPrev.net ? '#4FB286' : '#E0A458'} />
            </div>
            {/* النِسَب */}
            <div className="grid g3">
              <div className="card">
                <div className="card-t" style={{ marginBottom: 8 }}><TrendingUp size={14} color="var(--mint)" />الربحية</div>
                {Ratio('هامش الربح الصافي', pctTxt(ratios.netMargin), ratios.netMargin == null ? null : ratios.netMargin >= 0 ? 'var(--mint)' : 'var(--rose)')}
                {Ratio('نسبة المصروفات للإيراد', pctTxt(ratios.expRatio))}
                {Ratio('العائد على الأصول (ROA)', pctTxt(ratios.roa))}
                {Ratio('العائد على حقوق الملكية (ROE)', pctTxt(ratios.roe))}
              </div>
              <div className="card">
                <div className="card-t" style={{ marginBottom: 8 }}><Wallet size={14} color="var(--brass)" />السيولة</div>
                {Ratio('النسبة الجارية', xTxt(ratios.current), ratios.current == null ? null : ratios.current >= 1 ? 'var(--mint)' : 'var(--amber)')}
                {Ratio('النسبة السريعة', xTxt(ratios.quick), ratios.quick == null ? null : ratios.quick >= 1 ? 'var(--mint)' : 'var(--amber)')}
                {Ratio('نسبة النقد', xTxt(ratios.cashRatio))}
                {Ratio('رأس المال العامل', money(ratios.workingCap), ratios.workingCap >= 0 ? 'var(--mint)' : 'var(--rose)')}
              </div>
              <div className="card">
                <div className="card-t" style={{ marginBottom: 8 }}><Scale size={14} color="var(--brass)" />الرفع والكفاءة</div>
                {Ratio('الدين إلى حقوق الملكية', xTxt(ratios.de))}
                {Ratio('الخصوم إلى الأصول', pctTxt(ratios.da))}
                {Ratio('معدل دوران الأصول', xTxt(ratios.turnover))}
                {Ratio('إجمالي الأصول', money(anTotAssets))}
              </div>
            </div>
            {/* الاتجاه الشهري */}
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><BarChart3 size={15} color="var(--brass)" />الاتجاه الشهري — آخر 6 أشهر {bfLabel ? '· ' + bfLabel : ''}</div>
              <div className="tw">
                <table className="tb">
                  <thead><tr><th>الشهر</th><th style={{ textAlign: 'end' }}>الإيرادات</th><th style={{ textAlign: 'end' }}>المصروفات</th><th style={{ textAlign: 'end' }}>صافي الربح</th><th style={{ width: '32%' }}>الاتجاه</th></tr></thead>
                  <tbody>
                    {anlTrend.map(m => (
                      <tr key={m.ym}>
                        <td className="num" style={{ fontSize: 11.5 }}>{m.ym}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{money(m.rev)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{money(m.exp)}</td>
                        <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: m.net >= 0 ? 'var(--mint)' : 'var(--rose)' }}>{fmtBal(m.net)}</td>
                        <td><div style={{ height: 10, borderRadius: 5, width: Math.max(2, Math.abs(m.net) / maxNet * 100) + '%', background: m.net >= 0 ? 'var(--mint)' : 'var(--rose)', opacity: .75 }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <InfoNote t="الاتجاه الشهري" className="note" style={{ marginTop: 10 }}>النِسَب مشتقّة من قوائمك مباشرةً: الربحية من قائمة الدخل للفترة المحددة، والسيولة والرفع من المركز المالي حتى نهايتها. الاتجاه يعرض آخر 6 أشهر منتهيةً بالفترة (أو الشهر الحالي). «×» تعني «مرّة»، والقيم بلا بسط/مقام صالح تظهر «—».</InfoNote>
            </div>
          </div>
        );
      })()}

      {view === 'apage' && (() => {
        const sel = apSel ? apSuppliers.find(p => p.id === apSel) : null;
        if (sel) {
          const stmt = apStmt(sel);
          return (
            <div className="grid" style={{ gap: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button className="btn sm gh" onClick={() => setApSel(null)}><ChevronRight size={14} />رجوع للأعمار</button>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <b style={{ fontSize: 14 }}>كشف حساب — {sel.name}</b>
                  <button className="btn sm" onClick={() => printSupStatement(sel)}><Printer size={13} />طباعة A4</button>
                </div>
              </div>
              <div className="grid g3">
                <Kpi label="الرصيد المستحق للمورد" value={money(sel.balance)} sub={sel.balance > 0 ? 'عليك سداده' : sel.balance < 0 ? 'دفعة مقدمة لصالحك' : 'مسوّى'} icon={Users} color={sel.balance > 0.004 ? '#D9544D' : '#4FB286'} />
                <Kpi label="مهلة السداد" value={sel.terms ? sel.terms + ' يوم' : '—'} sub={sel.phone || 'بلا هاتف'} icon={ClipboardCheck} color="#5B93C4" />
                <Kpi label="عدد الحركات" value={String(stmt.length)} sub={sel.tax ? 'ر.ض ' + sel.tax : 'مورد'} icon={FileText} color="#D9A83E" />
              </div>
              <div className="card">
                <div className="tw">
                  <table className="tb">
                    <thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>فاتورة/عليك</th><th style={{ textAlign: 'end' }}>سداد</th><th style={{ textAlign: 'end' }}>الرصيد</th></tr></thead>
                    <tbody>
                      {stmt.map((t, i) => (
                        <tr key={i}>
                          <td className="num" style={{ fontSize: 11 }}>{t.date}</td>
                          <td style={{ fontSize: 12 }}>{t.ref && ['si', 'inv', 'cv'].includes(t.src) ? <DocLink to={{ ref: t.ref, src: t.src }}>{t.desc}</DocLink> : t.desc}</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{t.credit ? money(t.credit) : '—'}</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{t.debit ? money(t.debit) : '—'}</td>
                          <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(t.run)}</td>
                        </tr>
                      ))}
                      {stmt.length === 0 && <tr><td colSpan={5}><div className="empty">لا حركات لهذا المورد بعد.</div></td></tr>}
                    </tbody>
                  </table>
                </div>
                <InfoNote t="كشف حساب المورد" className="note" style={{ marginTop: 10 }}>«فاتورة/عليك» يرفع رصيدك المستحق، و«سداد» يخفضه. الرصيد الجاري تراكمي حتى كل حركة. المصروفات المسدّدة فورًا تظهر بطرفيها (أثرها صافٍ صفر).</InfoNote>
              </div>
            </div>
          );
        }
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div className="grid g4" style={{ flex: 1, minWidth: 300 }}>
                <Kpi label="إجمالي المستحق للموردين" value={money(apTot.owed)} sub={apTot.debtors + ' مورد مدين'} icon={Users} color="#D9A83E" />
                <Kpi label="جاري (≤30 يوم)" value={money(apTot.b0)} sub="غير متأخر" icon={ClipboardCheck} color="#4FB286" />
                <Kpi label="متأخر 31–90" value={money(r2(apTot.b30 + apTot.b60))} sub="يستحق المتابعة" icon={AlertTriangle} color="#E0A458" />
                <Kpi label="متأخر أكثر من 90" value={money(apTot.b90)} sub="أولوية سداد" icon={AlertTriangle} color={apTot.b90 > 0.004 ? '#D9544D' : '#4FB286'} />
              </div>
              <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={printAging}><Printer size={13} />طباعة الأعمار</button>
            </div>
            <div className="card">
              <div className="card-h">
                <div className="card-t"><Users size={15} color="var(--brass)" />أعمار ديون الموردين</div>
                <label className="row" style={{ gap: 6, fontSize: 11.5, color: 'var(--dim)', alignItems: 'center' }}>كما في تاريخ:
                  <input type="date" className="inp" style={{ width: 150 }} value={apToday} onChange={e => setApToday(e.target.value || today())} />
                  {apToday !== today() && <button className="btn sm gh" onClick={() => setApToday(today())}>اليوم</button>}
                </label>
              </div>
              <div className="tw">
                <table className="tb">
                  <thead><tr><th>المورد</th><th style={{ textAlign: 'end' }}>جاري ≤30</th><th style={{ textAlign: 'end' }}>31–60</th><th style={{ textAlign: 'end' }}>61–90</th><th style={{ textAlign: 'end' }}>أكثر من 90</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th /></tr></thead>
                  <tbody>
                    {apRows.map(r => (
                      <tr key={r.p.id}>
                        <td style={{ fontWeight: 600, fontSize: 12.5 }}>{r.p.name}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{r.p.terms ? 'مهلة ' + r.p.terms + ' يوم' : 'بلا مهلة'}{r.credit > 0.004 ? ' · دفعة مقدمة ' + money(r.credit) : ''}</div></td>
                        <td className="num" style={{ textAlign: 'end' }}>{r.b0 ? money(r.b0) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b30 ? 'var(--amber)' : 'inherit' }}>{r.b30 ? money(r.b30) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b60 ? 'var(--amber)' : 'inherit' }}>{r.b60 ? money(r.b60) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b90 ? 'var(--rose)' : 'inherit', fontWeight: r.b90 ? 700 : 400 }}>{r.b90 ? money(r.b90) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', fontWeight: 800 }}>{money(r.total)}</td>
                        <td><button className="btn sm gh" onClick={() => setApSel(r.p.id)}>كشف حساب</button></td>
                      </tr>
                    ))}
                    {apRows.length === 0 && <tr><td colSpan={7}><div className="empty">لا ذمم موردين قائمة — كل الفواتير مسدّدة أو لا فواتير آجلة بعد.</div></td></tr>}
                    {apRows.length > 0 && (
                      <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                        <td>الإجمالي</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(apTot.b0)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(apTot.b30)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(apTot.b60)}</td>
                        <td className="num" style={{ textAlign: 'end', color: apTot.b90 > 0.004 ? 'var(--rose)' : 'inherit' }}>{money(apTot.b90)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(apTot.owed)}</td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <InfoNote t="أعمار ديون الموردين" className="note" style={{ marginTop: 10 }}>الأعمار تُحتسب بتطبيق سداداتك على أقدم الفواتير أولًا، ثم تصنيف المتبقّي المفتوح بعُمره من تاريخ الفاتورة. المجموع يطابق رصيد المورد في دفتر الذمم. اضغط «كشف حساب» لتفاصيل حركة أي مورد ورصيده الجاري.</InfoNote>
            </div>
          </div>
        );
      })()}

      {view === 'arage' && (() => {
        const sel = arSel ? arCustomers.find(p => p.id === arSel) : null;
        if (sel) {
          const stmt = arStmt(sel); const due = r2(-sel.balance); const lim = Number(custRec(sel.id).creditLimit) || 0;
          return (
            <div className="grid" style={{ gap: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button className="btn sm gh" onClick={() => setArSel(null)}><ChevronRight size={14} />رجوع للأعمار</button>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <b style={{ fontSize: 14 }}>كشف حساب — {sel.name}</b>
                  <button className="btn sm" onClick={() => printCustStatement(sel)}><Printer size={13} />طباعة A4</button>
                </div>
              </div>
              <div className="grid g3">
                <Kpi label="المستحق على العميل" value={money(due)} sub={due > 0.004 ? 'مدين لك' : due < -0.004 ? 'رصيد دائن لصالحه' : 'مسوّى'} icon={Users} color={due > 0.004 ? '#E0A458' : '#4FB286'} />
                <Kpi label="حد الائتمان" value={lim ? money(lim) : 'غير محدّد'} sub={lim && due > lim + 0.004 ? 'تجاوز الحد بـ ' + money(r2(due - lim)) : lim ? 'ضمن الحد' : 'اضبطه من الأعمار'} icon={ShieldCheck} color={lim && due > lim + 0.004 ? '#D9544D' : '#5B93C4'} />
                <Kpi label="عدد الحركات" value={String(stmt.length)} sub={sel.phone || (sel.tax ? 'ر.ض ' + sel.tax : 'عميل')} icon={FileText} color="#D9A83E" />
              </div>
              <div className="card">
                <div className="tw">
                  <table className="tb">
                    <thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>على العميل</th><th style={{ textAlign: 'end' }}>تحصيل</th><th style={{ textAlign: 'end' }}>الرصيد المدين</th></tr></thead>
                    <tbody>
                      {stmt.map((t, i) => (
                        <tr key={i}>
                          <td className="num" style={{ fontSize: 11 }}>{t.date}</td>
                          <td style={{ fontSize: 12 }}>{t.ref && ['si', 'inv', 'cv'].includes(t.src) ? <DocLink to={{ ref: t.ref, src: t.src }}>{t.desc}</DocLink> : t.desc}</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{t.debit ? money(t.debit) : '—'}</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{t.credit ? money(t.credit) : '—'}</td>
                          <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(t.run)}</td>
                        </tr>
                      ))}
                      {stmt.length === 0 && <tr><td colSpan={5}><div className="empty">لا حركات لهذا العميل بعد.</div></td></tr>}
                    </tbody>
                  </table>
                </div>
                <InfoNote t="كشف حساب العميل" className="note" style={{ marginTop: 10 }}>«على العميل» يرفع رصيده المدين (بيع آجل)، و«تحصيل» يخفضه. الرصيد الجاري تراكمي. تُسجَّل الحركات من دفتر الشركاء.</InfoNote>
              </div>
            </div>
          );
        }
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div className="grid g4" style={{ flex: 1, minWidth: 300 }}>
                <Kpi label="إجمالي الذمم المدينة" value={money(arTot.owed)} sub={arTot.debtors + ' عميل مدين'} icon={Users} color="#D9A83E" />
                <Kpi label="جاري (≤30 يوم)" value={money(arTot.b0)} sub="غير متأخر" icon={ClipboardCheck} color="#4FB286" />
                <Kpi label="متأخر 31–90" value={money(r2(arTot.b30 + arTot.b60))} sub="يستحق المتابعة" icon={AlertTriangle} color="#E0A458" />
                <Kpi label="تجاوزوا حد الائتمان" value={String(arTot.over)} sub={arTot.b90 > 0.004 ? 'متأخر +90: ' + money(arTot.b90) : 'راقب الحدود'} icon={ShieldAlert} color={arTot.over > 0 || arTot.b90 > 0.004 ? '#D9544D' : '#4FB286'} />
              </div>
              <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={printArAging}><Printer size={13} />طباعة الأعمار</button>
            </div>
            <div className="card">
              <div className="card-h">
                <div className="card-t"><Users size={15} color="var(--brass)" />أعمار الذمم المدينة — العملاء</div>
                <label className="row" style={{ gap: 6, fontSize: 11.5, color: 'var(--dim)', alignItems: 'center' }}>كما في تاريخ:
                  <input type="date" className="inp" style={{ width: 150 }} value={arToday} onChange={e => setArToday(e.target.value || today())} />
                  {arToday !== today() && <button className="btn sm gh" onClick={() => setArToday(today())}>اليوم</button>}
                </label>
              </div>
              <div className="tw">
                <table className="tb">
                  <thead><tr><th>العميل</th><th style={{ textAlign: 'end' }}>جاري ≤30</th><th style={{ textAlign: 'end' }}>31–60</th><th style={{ textAlign: 'end' }}>61–90</th><th style={{ textAlign: 'end' }}>أكثر من 90</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th style={{ textAlign: 'end' }}>حد الائتمان</th><th /></tr></thead>
                  <tbody>
                    {arRows.map(r => (
                      <tr key={r.p.id} style={r.over ? { background: 'rgba(217,84,77,.06)' } : null}>
                        <td style={{ fontWeight: 600, fontSize: 12.5 }}>{r.p.name}{r.over && <span className="badge b-rose" style={{ marginInlineStart: 6 }}>تجاوز الحد</span>}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{r.p.phone || (r.p.terms ? 'مهلة ' + r.p.terms + ' يوم' : 'عميل')}{r.credit > 0.004 ? ' · رصيد دائن ' + money(r.credit) : ''}</div></td>
                        <td className="num" style={{ textAlign: 'end' }}>{r.b0 ? money(r.b0) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b30 ? 'var(--amber)' : 'inherit' }}>{r.b30 ? money(r.b30) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b60 ? 'var(--amber)' : 'inherit' }}>{r.b60 ? money(r.b60) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.b90 ? 'var(--rose)' : 'inherit', fontWeight: r.b90 ? 700 : 400 }}>{r.b90 ? money(r.b90) : '—'}</td>
                        <td className="num" style={{ textAlign: 'end', fontWeight: 800 }}>{money(r.total)}</td>
                        <td className="num" style={{ textAlign: 'end', color: r.over ? 'var(--rose)' : 'var(--dim)' }}>{r.limit ? money(r.limit) : '—'}</td>
                        <td><div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                          {canEdit && <button className="btn sm gh" onClick={() => setArLimitF({ id: r.p.id, name: r.p.name, limit: r.limit ? String(r.limit) : '' })} title="حد الائتمان"><ShieldCheck size={13} /></button>}
                          <button className="btn sm gh" onClick={() => setArSel(r.p.id)}>كشف حساب</button>
                        </div></td>
                      </tr>
                    ))}
                    {arRows.length === 0 && <tr><td colSpan={8}><div className="empty">لا ذمم عملاء قائمة — سجّل بيعًا آجلًا لعميل من «دفتر الشركاء» لتظهر هنا بأعمارها.</div></td></tr>}
                    {arRows.length > 0 && (
                      <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                        <td>الإجمالي</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(arTot.b0)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(arTot.b30)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(arTot.b60)}</td>
                        <td className="num" style={{ textAlign: 'end', color: arTot.b90 > 0.004 ? 'var(--rose)' : 'inherit' }}>{money(arTot.b90)}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(arTot.owed)}</td>
                        <td /><td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {eclOn(org) && <InfoNote t="أعمار الذمم المدينة — العملاء" className="note" data-ar-bydue style={{ marginTop: 10 }}>الأعمار محسوبة من <b>تاريخ الاستحقاق</b> (الفاتورة القديمة بلا استحقاق تُقرأ بتاريخها).</InfoNote>}
              <div className="note" style={{ marginTop: 10 }}>مرآة أعمار الموردين: «على العميل» (بيع آجل) يرفع ذمّته المدينة، والتحصيلات تُطبَّق على الأقدم أولًا. تُسجَّل حركات العملاء من «دفتر الشركاء» (نوع: عميل). حدّ الائتمان اختياري؛ عند تجاوزه يُميَّز العميل بالأحمر.</div>
            </div>
            {eclOn(org) && <EclCard org={org} ops={ops} A={A} me={me} commit={commit} say={say} arRows={arRows} canPost={canPost} />}
            {arLimitF && (
              <Modal title={'حد ائتمان — ' + arLimitF.name} icon={ShieldCheck} onClose={() => setArLimitF(null)}
                foot={<><button className="btn gh" onClick={() => setArLimitF(null)}>إلغاء</button><button className="btn pri" onClick={saveArLimit}><Check size={14} />حفظ</button></>}>
                <Field label="حد الائتمان (ر.س) — اترّكه صفرًا لإلغائه">
                  <input className="inp n" inputMode="decimal" value={arLimitF.limit} placeholder="0.00" onChange={e => setArLimitF({ ...arLimitF, limit: e.target.value })} />
                </Field>
                <div className="note" style={{ marginTop: 10 }}>عند تجاوز رصيد العميل المدين هذا الحد، يظهر تنبيه أحمر في الأعمار. لا يمنع البيع — هو مؤشر رقابي.</div>
              </Modal>
            )}
          </div>
        );
      })()}

      {view === 'prj' && (() => {   // v47.4 بُعد المشروع — ربحية كل مشروع في الفترة
        const P = projList(org, true); const canEd = canPost;
        const addP = async () => { const nm = (prjF.name || '').trim(); if (!nm) return say('اكتب اسم المشروع', 'no');
          if (P.some(p => p.name === nm)) return say('يوجد مشروع بهذا الاسم', 'no');
          const rec = { id: uid('prj'), code: projNextCode(org), name: nm, ...(prjF.branchId ? { branchId: prjF.branchId } : {}), ...(prjF.budget ? { budget: Number(prjF.budget) || 0 } : {}), active: true, by: me.name, at: nowISO() };
          const ok = await commitOrg(g => ({ ...g, projects: [...(g.projects || []), rec] })); if (ok !== false) { setPrjF({ name: '', branchId: '', budget: '' }); say('أُضيف المشروع ' + rec.code + ' ✓'); } };
        const togP = async (p) => { if (await commitOrg(g => ({ ...g, projects: (g.projects || []).map(x => x.id === p.id ? { ...x, active: x.active === false } : x) })) === false) return; };
        const rows = P.map(p => ({ p, R: projectPL(A, p.id, from, to) }));
        return (
        <div className="grid" style={{ gap: 12 }} data-prjview>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{pbMoved ? null : periodBar}</div>
          <div className="card">
            <div className="card-t"><Grid3x3 size={15} color="var(--brass)" />المشاريع</div>
            <InfoNote t="المشاريع" className="note" style={{ marginBottom: 8 }}>المشروع بُعد تحليلي مستقل عن الفرع (عقد تموين، مناسبة، افتتاح فرع، تجهيز قاعة…). اختره في القيد اليدوي (للقيد كله أو لكل سطر)، وسندات القبض والصرف، وفواتير المبيعات، وفواتير الخدمات؛ وتظهر هنا ربحيته.</InfoNote>
            {canEd && <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 10 }}>
              <Field label="اسم المشروع" style={{ flex: 2, minWidth: 180 }}><input className="inp" aria-label="اسم المشروع" value={prjF.name} onChange={e => setPrjF(x => ({ ...x, name: e.target.value }))} /></Field>
              <Field label="الفرع (اختياري)" style={{ minWidth: 150 }}><select className="sel" value={prjF.branchId} onChange={e => setPrjF(x => ({ ...x, branchId: e.target.value }))}><option value="">—</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
              <Field label="الموازنة (اختياري)" style={{ width: 130 }}><input className="inp n" inputMode="decimal" value={prjF.budget} onChange={e => setPrjF(x => ({ ...x, budget: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
              <button className="btn pri sm" data-prjadd onClick={addP}><Plus size={13} />إضافة مشروع</button></div>}
            <div className="tw"><table className="tb" data-prjtable>
              <thead><tr><th>الرمز</th><th>المشروع</th><th style={{ textAlign: 'end' }}>الإيراد</th><th style={{ textAlign: 'end' }}>المصروف</th><th style={{ textAlign: 'end' }}>الصافي</th><th style={{ textAlign: 'end' }}>من الموازنة</th><th /></tr></thead>
              <tbody>
                {rows.map(({ p, R }) => <React.Fragment key={p.id}>
                  <tr style={{ cursor: 'pointer', opacity: p.active === false ? .55 : 1 }} onClick={() => setPrjOpen(o => o === p.id ? null : p.id)}>
                    <td className="num" style={{ fontSize: 11.5 }}>{p.code}</td><td>{p.name}{p.branchId && <div style={{ fontSize: 10, color: 'var(--faint)' }}>{((org.branches || []).find(b => b.id === p.branchId) || {}).name}</div>}{p.active === false && <span className="badge b-dim" style={{ marginInlineStart: 6 }}>مغلق</span>}</td>
                    <td className="num" style={{ textAlign: 'end' }}>{money(R.rev)}</td><td className="num" style={{ textAlign: 'end' }}>{money(R.exp)}</td>
                    <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: R.net < 0 ? 'var(--rose)' : 'var(--mint)' }}>{money(R.net)}</td>
                    <td className="num" style={{ textAlign: 'end' }}>{p.budget ? Math.round(R.exp / p.budget * 100) + '%' : '—'}</td>
                    <td>{canEd && <button className="btn sm gh" onClick={(ev) => { ev.stopPropagation(); togP(p); }}>{p.active === false ? 'إعادة فتح' : 'إغلاق'}</button>}</td></tr>
                  {prjOpen === p.id && <tr><td colSpan={7}>{R.accs.length ? <table className="tb" style={{ fontSize: 12 }}><tbody>{R.accs.map(a => <tr key={a.code}><td className="num">{a.code}</td><td>{a.name}</td><td>{a.kind === 'rev' ? 'إيراد' : 'مصروف'}</td><td className="num" style={{ textAlign: 'end' }}>{money(a.v)}</td></tr>)}</tbody></table> : <div className="empty">لا حركة على المشروع في الفترة.</div>}</td></tr>}
                </React.Fragment>)}
                {!rows.length && <tr><td colSpan={7}><div className="empty">لا مشاريع بعد.</div></td></tr>}
              </tbody></table></div>
          </div>
        </div>); })()}
      {view === 'cc' && (
        <div className="grid" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{pbMoved ? null : periodBar}</div>
          <DeptCard org={org} A={A} from={from} to={to} bf={bf} canPost={canPost} commitOrg={commitOrg} say={say} flNote={useFl} />
          {deptOn(org) && <DeptShiftMap org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} canPost={canPost} from={from} to={to} />}
          <div className="grid g4">
            {centers.map(c => {
              const n = ccNet(c.id);
              return <Kpi key={c.id} label={'صافي ' + c.ar} value={money(n)} sub={'إيراد ' + money(ccSum('rev', c.id)) + ' − مصروف ' + money(ccSum('exp', c.id))} icon={c.id === 'central' ? Landmark : Store} color={n >= 0 ? '#4FB286' : '#D9544D'} />;
            })}
          </div>
          <div className="card">
            <div className="card-h">
              <div className="card-t"><BarChart3 size={15} color="var(--brass)" />{JM.on || JM.lineCc ? 'مراكز التكلفة — أرقام مباشرة من سطور القيود الموسومة بالفرع' : 'مراكز التكلفة — أرقام مباشرة من القيود الموسومة بالفرع'}</div>
              <button className="btn sm" onClick={printCC}><Printer size={13} />طباعة</button>
            </div>
            <div className="tw">
              <table className="tb">
                <thead><tr><th>الحساب</th>{centers.map(c => <th key={c.id} style={{ textAlign: 'end' }}>{c.ar}</th>)}<th style={{ textAlign: 'end' }}>الإجمالي</th></tr></thead>
                <tbody>
                  <tr><td colSpan={centers.length + 2} style={{ background: 'var(--acc-soft)', fontWeight: 800, color: 'var(--brass-t)', fontSize: 12 }}>الإيرادات</td></tr>
                  {A.accounts.filter(a => a.kind === 'rev' && ccAgg[a.code]).map(a => (
                    <tr key={a.code}><td style={{ fontSize: 12 }}>{a.name}</td>
                      {centers.map(c => <td key={c.id} className="num" style={{ textAlign: 'end' }}>{ccVal(a, c.id) ? money(ccVal(a, c.id)) : '—'}</td>)}
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(sum(centers, c => ccVal(a, c.id)))}</td></tr>
                  ))}
                  <tr><td colSpan={centers.length + 2} style={{ background: 'var(--acc-soft)', fontWeight: 800, color: 'var(--brass-t)', fontSize: 12 }}>المصروفات</td></tr>
                  {A.accounts.filter(a => a.kind === 'exp' && ccAgg[a.code]).map(a => (
                    <tr key={a.code}><td style={{ fontSize: 12, color: 'var(--dim)' }}>{a.name}</td>
                      {centers.map(c => <td key={c.id} className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{ccVal(a, c.id) ? '(' + money(ccVal(a, c.id)) + ')' : '—'}</td>)}
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: 'var(--rose)' }}>({money(sum(centers, c => ccVal(a, c.id)))})</td></tr>
                  ))}
                  <tr style={{ fontWeight: 900, background: 'rgba(200,162,74,.05)' }}>
                    <td>صافي كل مركز</td>
                    {centers.map(c => <td key={c.id} className="num" style={{ textAlign: 'end', color: ccNet(c.id) >= 0 ? 'var(--mint)' : 'var(--rose)', fontSize: 13 }}>{ccNet(c.id) < 0 ? '(' + money(-ccNet(c.id)) + ')' : money(ccNet(c.id))}</td>)}
                    <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)', fontSize: 13 }}>{money(sum(centers, c => ccNet(c.id)))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {ccUnkN > 0 && <div className="note" data-cc-unk style={{ marginTop: 10, color: 'var(--rose)' }}>{'سطور بفرع غير معرّف: ' + ccUnkN + ' — راجعها'}</div>}
            <InfoNote t="مراكز التكلفة" className="note" style={{ marginTop: 10 }}>
              💡 عمود «المركز الرئيسي» يضم ما لا يخص فرعًا بعينه (رواتب الكشف المركزي، أوامر صرف الخزينة، فواتير المركز، الإهلاك…).
            </InfoNote>
          </div>

          {/* v8.3: التوزيع التحميلي — الأساس اختياري: بنسبة المبيعات أو نسب يدوية */}
          <div className="card" style={{ borderColor: ccCfg.enabled ? 'rgba(79,178,134,.4)' : 'var(--line-g)' }}>
            <div className="card-h">
              <div className="card-t"><Scale size={15} color="var(--brass)" />توزيع مصروفات المركز على الفروع</div>
              <div className="row" style={{ gap: 7, flexWrap: 'wrap' }}>
                {canPost && ccCfg.enabled && (
                  <select className="sel" style={{ width: 210 }} value={ccBasis}
                    onChange={e => { setMPct(null); saveCcAlloc({ basis: e.target.value }, 'غيّر أساس توزيع مصروفات المركز', e.target.value === 'manual' ? 'نسب يدوية' : 'بنسبة المبيعات'); }}>
                    <option value="sales">تلقائي — بنسبة المبيعات</option>
                    <option value="manual">نسب يدوية أحددها حسب الحاجة</option>
                  </select>
                )}
                {canPost && (ccCfg.enabled
                  ? <button className="btn sm no" onClick={() => saveCcAlloc({ enabled: false }, 'أوقف توزيع مصروفات المركز')}>إيقاف التوزيع</button>
                  : <button className="btn sm pri" onClick={() => saveCcAlloc({ enabled: true }, 'فعّل توزيع مصروفات المركز')}><Check size={13} />تفعيل التوزيع</button>)}
              </div>
            </div>
            {!ccCfg.enabled && <div className="empty">التوزيع متوقف — عمود المركز يبقى كما هو في الجدول أعلاه.</div>}
            {ccCfg.enabled && !ccReady && <div className="empty">{ccBasis === 'manual' ? 'أدخل نسب الفروع أدناه واحفظها ليبدأ التوزيع.' : 'لا مبيعات فروع في الفترة المحددة — لا أساس للتوزيع.'}</div>}
            {ccCfg.enabled && (ccReady || ccBasis === 'manual') && (
              <>
                <div className="tw">
                  <table className="tb">
                    <thead><tr><th>الفرع</th><th style={{ textAlign: 'end' }}>مبيعاته</th><th style={{ textAlign: 'end' }}>{ccBasis === 'manual' ? 'نسبته اليدوية %' : 'نسبته من المبيعات'}</th><th style={{ textAlign: 'end' }}>حصته من مصروفات المركز</th><th style={{ textAlign: 'end' }}>صافيه المباشر</th><th style={{ textAlign: 'end' }}>صافيه بعد التحميل</th></tr></thead>
                    <tbody>
                      {(org.branches || []).map(b => (
                        <tr key={b.id}>
                          <td style={{ fontWeight: 600, fontSize: 12.5 }}>{b.name}</td>
                          <td className="num" style={{ textAlign: 'end' }}>{money(branchRev[b.id] || 0)}</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>
                            {ccBasis === 'manual' && canPost
                              ? <input className="inp n cc-pct" style={{ width: 76, padding: '5px 8px', textAlign: 'end' }} inputMode="decimal"
                                  value={(mPct || ccManual)[b.id] ?? ''} placeholder="0"
                                  onChange={e => setMPct(m => ({ ...(m || ccManual), [b.id]: e.target.value.replace(/[^\d.]/g, '') }))} />
                              : (shareOf(b.id) + '%')}
                          </td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>({money(allocOf[b.id] || 0)})</td>
                          <td className="num" style={{ textAlign: 'end' }}>{money(ccNet(b.id))}</td>
                          <td className="num" style={{ textAlign: 'end', fontWeight: 800, color: netAfter(b.id) >= 0 ? 'var(--mint)' : 'var(--rose)', fontSize: 13 }}>{money(netAfter(b.id))}</td>
                        </tr>
                      ))}
                      {unalloc > 0.004 && ccBasis === 'manual' && (
                        <tr>
                          <td style={{ color: 'var(--amber)', fontWeight: 700 }}>متبقٍ غير موزع (يبقى بالمركز)</td>
                          <td /><td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{Math.round((100 - manualTot) * 10) / 10}%</td>
                          <td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{money(unalloc)}</td><td /><td />
                        </tr>
                      )}
                      <tr style={{ fontWeight: 800, background: 'rgba(200,162,74,.05)' }}>
                        <td>مصروفات المركز</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(totBranchRev)}</td>
                        <td className="num" style={{ textAlign: 'end' }}>{ccBasis === 'manual' ? manualTot + '%' : '100%'}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>({money(allocTot)})</td>
                        <td className="num" style={{ textAlign: 'end' }}>{money(sum(org.branches || [], b => ccNet(b.id)))}</td>
                        <td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)' }}>{money(sum(org.branches || [], b => netAfter(b.id)))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {ccBasis === 'manual' && canPost && (
                  <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button className="btn sm pri" onClick={() => {
                      const clean = {}; (org.branches || []).forEach(b => { const v = Number((mPct || ccManual)[b.id]) || 0; if (v > 0) clean[b.id] = v; });
                      const tot = Math.round(sum(org.branches || [], b => clean[b.id] || 0) * 10) / 10;
                      saveCcAlloc({ manual: clean, basis: 'manual' }, 'حدّد نسب توزيع مصروفات المركز يدويًا', 'المجموع ' + tot + '%');
                      setMPct(null);
                    }}><Check size={13} />حفظ النسب</button>
                    {(() => { const t = Math.round(sum(org.branches || [], b => Number((mPct || ccManual)[b.id]) || 0) * 10) / 10;
                      return <span className={'badge ' + (Math.abs(t - 100) < 0.05 ? 'b-mint' : 'b-amber')}>مجموع النسب: {t}% {Math.abs(t - 100) < 0.05 ? '✓' : '— ما دون 100% يبقى بالمركز'}</span>; })()}
                  </div>
                )}
                <div className="note" style={{ marginTop: 10 }}>
                  ⚖️ الأساس الحالي: {ccBasis === 'manual' ? 'نسب يدوية تحددها حسب الحاجة — عدّلها متى شئت' : 'حصة الفرع = مصروفات المركز × (مبيعاته ÷ إجمالي مبيعات الفروع) للفترة المعروضة'}.
                  توزيع <b>تقريري</b> يظهر هنا وفي الطباعة فقط — لا يولّد قيودًا محاسبية، فدفاترك تبقى نظيفة أمام المراجع.
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {view === 'astl' && (() => {
        const apps = org.deliveryApps || [];
        const stls = (ops.appSettlements || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        const recvOf = (appId) => { const a = A.accounts.find(x => x.appId === appId); return a ? a.balance : 0; };
        const appNm = (id) => (apps.find(a => a.id === id) || {}).n || '—';
        const stlVatCol = stls.some(s => (Number(s.vat) || 0) > 0);   // v56.222 RC-07: العمود يظهر فقط إن وُجدت تسوية بضريبة
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="card-t"><Truck size={15} color="var(--brass)" />تسوية كشوف تطبيقات التوصيل</div>
              <div className="note" style={{ margin: '8px 0 12px' }}>
                طابِق ما أودعه كل تطبيق فعليًا في بنكك مع ذمّته في دفاترك. الفرق (رسوم إضافية، طلبات ملغاة، غرامات)
                يُسجَّل خصمًا موثّقًا. <b>القيد: مدين البنك (المُودَع) + مدين الخصومات (الفرق) = إقفال ذمة التطبيق.</b>
              </div>
              {/^\d{4}-\d{2}-\d{2}$/.test(String((org.appCommVat || {}).from || '')) && <div className="note" data-acv-on style={{ margin: '0 0 12px' }}>
                {'من ' + '\u2066' + org.appCommVat.from + '\u2069' + ': ضريبة المدخلات على العمولة تُسجَّل من فاتورة التطبيق عند التسوية، فتُفصل من الخصومات إلى حساب 1501 وتدخل سجل المشتريات في الإقرار.'}
              </div>}
              {apps.length === 0 ? <div className="empty">لا تطبيقات توصيل — أضِفها من «الفروع والمستخدمون ← تطبيقات التوصيل».</div> : (
                <div className="grid g3">
                  {apps.map(a => { const recv = recvOf(a.id); return (
                    <Kpi key={a.id} label={'ذمة ' + a.n} value={money(recv)} sub={recv > 0.5 ? 'مستحق لك — بانتظار التسوية' : (recv < -0.5 ? 'رصيد دائن' : 'مسوّاة بالكامل ✓')}
                      icon={Truck} color={recv > 0.5 ? '#E0A458' : '#4FB286'} />
                  ); })}
                </div>
              )}
              {canPost && apps.length > 0 && <div className="row" style={{ marginTop: 12 }}>
                <button className="btn pri" onClick={() => setStlF({ id: '', appId: apps[0]?.id || '', date: today(), deposit: '', deductions: '', note: '' })}><Plus size={14} />تسجيل تسوية إيداع</button>
                {appCommVatOn(org, today()) && <button className="btn" data-acv-invonly onClick={() => setStlF({ id: '', appId: apps[0]?.id || '', date: today(), deposit: '', deductions: '', note: '', invOnly: true })}><Plus size={14} />تسجيل فاتورة عمولة شهرية</button>}
              </div>}
            </div>
            {stls.length > 0 && (
              <div className="card">
                <div className="card-t" style={{ marginBottom: 8 }}><Eye size={15} color="var(--brass)" />سجل التسويات</div>
                <div className="tw"><table className="tb">
                  <thead><tr><th>التاريخ</th><th>التطبيق</th><th>المُودَع (بنك)</th><th>الخصومات</th>{stlVatCol && <th>منها ضريبة مدخلات</th>}<th>المُقفَل من الذمة</th><th>ملاحظة</th></tr></thead>
                  <tbody>{stls.map(s => (
                    <tr key={s.id}>
                      <td className="num" style={{ fontSize: 11 }}>{(s.date || '').slice(0, 10)}</td>
                      <td style={{ fontWeight: 600 }}>{appNm(s.appId)}</td>
                      <td className="num">{s.invOnly ? <span style={{ fontSize: 11, color: 'var(--dim)' }}>فاتورة شهرية</span> : money(s.deposit)}</td>
                      <td className="num" style={{ color: (Number(s.deductions) || 0) > 0 ? 'var(--rose)' : 'var(--dim)' }}>{s.deductions ? money(s.deductions) : '—'}</td>
                      {stlVatCol && <td className="num">{(Number(s.vat) || 0) > 0 ? <>{money(s.vat)}<div style={{ fontSize: 10, color: 'var(--dim)' }}>{s.invNo}</div></> : '—'}</td>}
                      <td className="num" style={{ fontWeight: 700 }}>{money((Number(s.deposit) || 0) + (Number(s.deductions) || 0))}</td>
                      <td style={{ fontSize: 11, color: 'var(--dim)' }}>{s.note || '—'}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </div>
            )}
          </div>
        );
      })()}

      {view === 'ob' && (() => {
        const assets = obAccounts.filter(a => a.kind === 'asset');
        const liabs = obAccounts.filter(a => a.kind === 'liab');
        const sd = (arr) => sum(arr, a => Number(obD.map[a.code]) || 0);
        const totA = sd(assets), totL = sd(liabs);
        const capital = Math.round((totA - totL) * 100) / 100;
        const setAmt = (code, v) => setObD(s => ({ ...s, map: { ...s.map, [code]: v.replace(/[^\d.]/g, '') } }));
        const obLocked = periodLocked(org, obD.asOf);
        const Line = (a) => (
          <div key={a.code} className="row" style={{ gap: 8, marginBottom: 6, alignItems: 'center' }}>
            <span style={{ flex: 1, fontSize: 12, minWidth: 0 }}>{a.code} · {a.name}</span>
            <input className="inp n" style={{ width: 130 }} inputMode="decimal" value={obD.map[a.code] || ''}
              onChange={e => setAmt(a.code, e.target.value)} placeholder="0.00" disabled={!canPost} />
          </div>
        );
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="card-t"><Landmark size={15} color="var(--brass)" />الأرصدة الافتتاحية — رصيد ما قبل المنصة</div>
              <InfoNote t="الأرصدة الافتتاحية" className="note" style={{ margin: '8px 0 12px' }}>
                أدخِل أرصدة حساباتك كما كانت قبل بدء التشغيل على المنصة (نقدية، بنك، ذمم، موردون…).
                <b> رأس المال يُحسب تلقائيًا</b> = الموجودات − المطلوبات، وتُسجَّل جميعها بقيدٍ افتتاحي واحد متوازن بتاريخ الرصيد.
                الأصول الثابتة تُدخل من تبويب «الأصول» (بتمويل: قيد افتتاحي)، لا من هنا.
              </InfoNote>
              <div className="row" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
                <Field label="تاريخ الرصيد الافتتاحي (عادةً يوم ما قبل التشغيل)">
                  <input type="date" className="inp" style={{ width: 170 }} value={obD.asOf}
                    onChange={e => setObD(s => ({ ...s, asOf: e.target.value }))} disabled={!canPost} />
                </Field>
                <label className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={obD.enabled !== false} onChange={e => setObD(s => ({ ...s, enabled: e.target.checked }))} disabled={!canPost} />
                  تفعيل الأرصدة الافتتاحية في المحاسبة
                </label>
              </div>
              {obLocked && <div className="note" style={{ marginBottom: 10, borderColor: 'rgba(224,164,88,.4)' }}>⚠️ شهر {String(obD.asOf).slice(0, 7)} مقفل — افتح الإقفال أولًا لتعديل الأرصدة الافتتاحية.</div>}
              <div className="grid g2" style={{ alignItems: 'start' }}>
                <div className="card" style={{ background: 'rgba(91,147,196,.05)' }}>
                  <div className="lbl" style={{ marginBottom: 8 }}>الموجودات (أصول)</div>
                  {assets.map(Line)}
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                    <b style={{ fontSize: 12 }}>مجموع الموجودات</b><b className="num">{money(totA)}</b>
                  </div>
                </div>
                <div className="card" style={{ background: 'rgba(224,164,88,.05)' }}>
                  <div className="lbl" style={{ marginBottom: 8 }}>المطلوبات (خصوم)</div>
                  {liabs.map(Line)}
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                    <b style={{ fontSize: 12 }}>مجموع المطلوبات</b><b className="num">{money(totL)}</b>
                  </div>
                </div>
              </div>
              <div className="row" style={{ gap: 14, marginTop: 14, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge b-brass" style={{ fontSize: 12.5, padding: '6px 12px' }}>
                  رأس المال المحسوب (3101) = الموجودات − المطلوبات: <b className="num">{money(capital)}</b>
                </span>
                {canPost && <button className="btn pri" disabled={obLocked} onClick={saveOB}><Check size={14} />حفظ الأرصدة الافتتاحية</button>}
              </div>
            </div>
            {org.openingBalances && (org.openingBalances.lines || []).length > 0 && (
              <div className="note">✓ الأرصدة الافتتاحية مُفعّلة حاليًا بتاريخ {org.openingBalances.asOf} — تظهر كقيد «الأرصدة الافتتاحية» في اليومية وتنعكس في الميزان والمركز المالي.</div>
            )}
          </div>
        );
      })()}

      {view === 'yend' && (() => {
        const cd = (yeD.closeDate || '').slice(0, 10);
        const opAgg = {};
        A.entries.forEach(e => { if (!e.closing && (e.date || '') <= cd) e.lines.forEach(l => { const x = opAgg[l.code] || (opAgg[l.code] = { debit: 0, credit: 0 }); x.debit += l.debit; x.credit += l.credit; }); });
        const revAccts = A.accounts.filter(a => a.kind === 'rev');
        const expAccts = A.accounts.filter(a => a.kind === 'exp');
        const bOf = (a) => { const x = opAgg[a.code] || { debit: 0, credit: 0 }; return a.kind === 'rev' ? x.credit - x.debit : x.debit - x.credit; };
        const totRev = Math.round(sum(revAccts, bOf) * 100) / 100;
        const totExp = Math.round(sum(expAccts, bOf) * 100) / 100;
        const net = Math.round((totRev - totExp) * 100) / 100;
        const retainedNow = Math.round(((A.accounts.find(a => a.code === '3201') || {}).balance || 0) * 100) / 100;
        const active = !!(org.yearEnd && org.yearEnd.enabled);
        const yeLocked = periodLocked(org, cd);
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="card-t"><CalendarDays size={15} color="var(--brass)" />إقفال السنة المالية</div>
              <div className="note" style={{ margin: '8px 0 12px' }}>
                في نهاية كل سنة، يُصفَّر رصيد <b>الإيرادات والمصروفات</b> ويُحوَّل صافيها (ربح أو خسارة) إلى
                حساب <b>«الأرباح المبقاة (3201)»</b> ضمن حقوق الملكية — فتبدأ السنة الجديدة بأرباح صفرية.
                قائمة الدخل تبقى تعرض الأداء التشغيلي كما هو (قيد الإقفال لا يظهر فيها)، بينما ينعكس التدوير في
                <b> الميزان والمركز المالي</b>. <b>موقوف افتراضيًا</b>، وقابل للتراجع بإلغاء التفعيل، ومؤمّن ضد الشهور المقفلة.
              </div>
              <div className="row" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
                <Field label="تاريخ نهاية السنة المالية (يُقفَل حتى هذا التاريخ)">
                  <input type="date" className="inp" style={{ width: 170 }} value={yeD.closeDate}
                    onChange={e => setYeD(s => ({ ...s, closeDate: e.target.value }))} disabled={!canPost} />
                </Field>
                <label className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={yeD.enabled} onChange={e => setYeD(s => ({ ...s, enabled: e.target.checked }))} disabled={!canPost} />
                  تفعيل قيد إقفال السنة
                </label>
                <label className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer' }} title="كل سنة تالية تُقفل تلقائيًا بنفس الشهر واليوم متى بدأت السنة التي بعدها أو قُفلت فتراتها، ويتعدل القيد تلقائيًا ما دام شهر نهايتها مفتوحًا">
                  <input type="checkbox" checked={!!yeD.auto} onChange={e => setYeD(s => ({ ...s, auto: e.target.checked }))} disabled={!canPost || !yeD.enabled} />
                  إقفال تلقائي للسنوات التالية
                </label>
              </div>
              {yeLocked && <div className="note" style={{ marginBottom: 10, borderColor: 'rgba(224,164,88,.4)' }}>⚠️ شهر {cd.slice(0, 7)} مقفل — افتح الإقفال أولًا لتعديل إقفال السنة.</div>}
              {!yeLocked && yeD.enabled && cd && <div className="note" data-ye-lock-note style={{ marginBottom: 10 }}>🔒 الحفظ يقفل معه الفترات المحاسبية حتى نهاية شهر <b className="num">{cd.slice(0, 7)}</b> — حتى لا يغيّر قيد متأخر داخل السنة الأرباح المبقاة. يُمنع الحفظ إن وُجد ما يمنع القفل (قيد معلّق أو غير متوازن أو رصيد معلّق).</div>}   {/* v56.248 (AC-3) */}
              {yearEndDue(org).map(pd => <div key={pd} className="note row" style={{ marginBottom: 10, gap: 10, justifyContent: 'space-between', flexWrap: 'wrap', borderColor: 'rgba(200,162,74,.45)' }}>
                <span>{yearEndPending(org, A).includes(pd)
                  ? <>أُقفلت السنة المنتهية في <b className="num">{pd}</b> تلقائيًا (مؤقتًا) لأن السنة التالية بدأت. يتعدل القيد مع أي تسوية، ولا يُرحَّل إلى الدفتر المخزّن ولا يُقفل شهرها قبل الاعتماد.</>
                  : <>انتهت السنة في <b className="num">{pd}</b> ولم تُعتمد بعد{periodLocked(org, pd) ? ' — شهرها مقفل من قبل، فالاعتماد يحتاج فتحه أولًا' : ''}.</>}</span>
                {canEdit && <button className="btn sm pri" onClick={() => approveYearEnd(pd)}><Check size={13} />اعتماد إقفال {pd.slice(0, 4)}</button>}
              </div>)}
              <div className="card" style={{ background: 'rgba(200,162,74,.05)' }}>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}><span style={{ color: 'var(--dim)' }}>إجمالي الإيرادات حتى {cd || '—'}</span><b className="num" style={{ color: 'var(--mint)' }}>{money(totRev)}</b></div>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}><span style={{ color: 'var(--dim)' }}>إجمالي المصروفات حتى {cd || '—'}</span><b className="num" style={{ color: 'var(--rose)' }}>{money(totExp)}</b></div>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 14, paddingTop: 8, borderTop: '1px solid var(--line)', fontWeight: 800 }}>
                  <span>{net >= 0 ? 'صافي ربح يُدوَّر إلى الأرباح المبقاة' : 'صافي خسارة تُخصم من الأرباح المبقاة'}</span>
                  <b className="num" style={{ color: net >= 0 ? 'var(--mint)' : 'var(--rose)' }}>{money(Math.abs(net))}</b>
                </div>
              </div>
              <div className="row" style={{ gap: 14, marginTop: 14, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={'badge ' + (active ? 'b-mint' : 'b-dim')} style={{ fontSize: 12.5, padding: '6px 12px' }}>
                  {active ? <>مُفعّل — رصيد الأرباح المبقاة (3201) الآن: <b className="num">{money(retainedNow)}</b></> : 'غير مُفعّل — لن يتولّد قيد إقفال'}
                </span>
                {canEdit && <button className="btn pri" disabled={yeLocked} onClick={saveYearEnd}><Check size={14} />{yeD.enabled ? 'حفظ وتفعيل الإقفال' : 'حفظ (موقوف)'}</button>}
              </div>
            </div>
            {active && <div className="note">✓ قيد «إقفال السنة المالية حتى {(org.yearEnd || {}).closeDate}» يظهر في اليومية (مُوسَّم كإقفال) ويُحوّل الصافي إلى الأرباح المبقاة. قائمة الدخل غير متأثرة، والمركز المالي يعرض «الأرباح المبقاة» ضمن حقوق الملكية.</div>}
          </div>
        );
      })()}

      {view === 'mclose' && (() => {
        const mEnd = mcLastDay(mcMonth);
        const mClosings = (ops.closings || []).filter(c => (c.date || '').slice(0, 7) === mcMonth);
        const notApproved = mClosings.filter(c => c.status !== 'approved').length;
        const deficits = mClosings.filter(c => countedClosing(c) && (c.variance || 0) < 0).length;
        const bankMoved = A.entries.some(e => (e.date || '').slice(0, 7) <= mcMonth && e.lines.some(l => l.code === '1201'));
        const bankOk = (ops.bankRecs || []).some(r => (r.date || '') >= mEnd);
        const hasItems = (org.items || []).length > 0;
        const invOn = !!(org.invValuation && org.invValuation.enabled);
        const hasEmp = (org.employees || []).filter(e => e.isActive !== false).length > 0;
        const payAcc = (ops.ledgerEntries || []).some(x => x.kind === 'salary_accrual' && x.month === mcMonth);
        const payPay = (ops.ledgerEntries || []).some(x => x.kind === 'salary_payout' && x.month === mcMonth);
        const taxOn2 = !!(org.taxCfg && org.taxCfg.enabled);
        const locked = periodLocked(org, mEnd);
        const chk = [];
        if (mClosings.length === 0) chk.push({ st: 'info', label: 'إغلاقات الشهر', detail: 'لا إغلاقات مسجّلة لهذا الشهر بعد.', act: { l: 'الإغلاق', go: () => setTab('closing') } });
        else chk.push({ st: notApproved === 0 ? 'done' : 'pending', label: 'اعتماد كل إغلاقات الشهر', detail: notApproved === 0 ? mClosings.length + ' إغلاق — كلها معتمدة' : notApproved + ' إغلاق بانتظار الاعتماد', act: { l: 'الاعتماد', go: () => setTab('approve') } });
        chk.push({ st: deficits === 0 ? 'done' : 'pending', label: 'معالجة فروقات الصندوق', detail: deficits === 0 ? 'لا عجز في إغلاقات الشهر' : deficits + ' إغلاق فيه عجز صندوق', act: { l: 'المقارنة', go: () => setTab('compare') } });
        if (bankMoved) chk.push({ st: bankOk ? 'done' : 'pending', label: 'التسوية البنكية للشهر', detail: bankOk ? 'طُوبِقَ رصيد البنك مع الكشف' : 'لم تُوثَّق تسوية بنكية بعد نهاية الشهر', act: { l: 'التسوية', go: () => setView('bank') } });
        if (hasItems) chk.push({ st: invOn ? 'done' : 'pending', label: 'رسملة المخزون', detail: invOn ? 'مفعّلة — تكلفة البضاعة والمخزون صحيحة' : 'غير مفعّلة — قد تختلّ تكلفة البضاعة المباعة', act: { l: 'المخزون', go: () => setTab('inv') } });
        if (hasEmp) chk.push({ st: (payAcc && payPay) ? 'done' : 'pending', label: 'ترحيل رواتب الشهر', detail: (payAcc && payPay) ? 'رُحّل الاستحقاق وسُجّل الصرف' : !payAcc ? 'لم يُرحّل استحقاق الرواتب' : 'رُحّل الاستحقاق ولم يُسجّل الصرف', act: { l: 'الرواتب', go: () => setTab('payroll') } });
        if (taxOn2) chk.push({ st: 'info', label: 'مراجعة الضريبة', detail: 'راجع مسودة الإقرار للفترة قبل التقديم', act: { l: 'الضريبة', go: () => setView('vat') } });
        chk.push({ st: locked ? 'done' : 'pending', label: 'قفل فترة الشهر (آخر خطوة)', detail: locked ? 'الشهر مقفل ضد التعديل' : 'اقفله بعد اكتمال المراجعة لحماية الأرقام', act: { l: 'الإقفال', go: () => setView('lock') } });
        const applicable = chk.filter(c => c.st !== 'info');
        const doneN = applicable.filter(c => c.st === 'done').length;
        const allDone = applicable.length > 0 && doneN === applicable.length;
        const stCls = { done: 'b-mint', pending: 'b-amber', info: 'b-dim' }, stTx = { done: 'تمّت', pending: 'ناقصة', info: 'مراجعة' };
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <ClipboardCheck size={16} color="var(--brass)" />
                  <b style={{ fontSize: 13.5 }}>حزمة الإقفال الشهري</b>
                  <input type="month" className="inp" style={{ width: 150 }} value={mcMonth} onChange={e => setMcMonth(e.target.value)} />
                </div>
                <span className={'badge ' + (allDone ? 'b-mint' : 'b-amber')} style={{ fontSize: 12.5, padding: '6px 12px' }}>{allDone ? 'جاهز للإقفال ✓' : doneN + ' من ' + applicable.length + ' خطوات مكتملة'}</span>
              </div>
              <div style={{ height: 8, borderRadius: 5, background: 'var(--ink3)', marginTop: 10, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: (applicable.length ? doneN / applicable.length * 100 : 0) + '%', background: allDone ? 'var(--mint)' : 'var(--brass)', borderRadius: 5 }} />
              </div>
            </div>

            <div className="grid" style={{ gap: 8 }}>
              {chk.map((c, i) => (
                <div key={i} className="card" style={{ borderInlineStart: '3px solid ' + (c.st === 'done' ? 'var(--mint)' : c.st === 'pending' ? 'var(--amber)' : 'var(--dim)') }}>
                  <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                        <span className={'badge ' + stCls[c.st]} style={{ fontSize: 9.5 }}>{stTx[c.st]}</span>
                        <b style={{ fontSize: 13 }}>{c.label}</b>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 4 }}>{c.detail}</div>
                    </div>
                    {c.act && <button className={'btn sm' + (c.st === 'done' ? ' gh' : '')} onClick={c.act.go}>{c.act.l}<ChevronLeft size={13} /></button>}
                  </div>
                </div>
              ))}
            </div>

            <div className="card">
              <div className="card-t" style={{ marginBottom: 4 }}><FileBarChart size={15} color="var(--brass)" />حزمة تقارير الشهر — {mcMonth}</div>
              <div className="note" style={{ marginBottom: 10 }}>كل التقارير أدناه مضبوطة تلقائيًا على شهر الإقفال المختار.</div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn" onClick={printFS}><Printer size={14} />القوائم المالية</button>
                <button className="btn" onClick={printTB}><Printer size={14} />ميزان المراجعة</button>
                <button className="btn" onClick={printForecast}><Printer size={14} />التوقّع النقدي</button>
                <button className="btn pri" onClick={exportExcel}><Download size={14} />تصدير كل التقارير (Excel)</button>
              </div>
            </div>
          </div>
        );
      })()}

      {view === 'ctrl' && (() => {
        const largeAmt = audD.largeAmount !== '' ? (Number(audD.largeAmount) || 0) : 5000;
        const cc = (ops.closings || []).filter(countedClosing);
        const F = [];
        const add = (sev, cat, title, detail) => F.push({ sev, cat, title, detail });
        // 1) فصل المهام: نفس الشخص أنشأ واعتمد
        (ops.closings || []).forEach(c => { if (c.auditedBy && c.managerName && c.auditedBy === c.managerName) add('high', 'فصل المهام', 'نفس الشخص أنشأ الإغلاق واعتمده', (c.branchName || '') + ' · ' + c.date + ' · ' + c.managerName + ' — يجب فصل الإنشاء عن الاعتماد.'); });
        // 2) قيود يدوية كبيرة
        (ops.journalManual || []).forEach(j => { const t = sum(j.lines || [], l => l.debit || 0); if (t >= largeAmt) add('mid', 'قيود يدوية', 'قيد يدوي كبير', (j.title || 'قيد يدوي') + ' · ' + (j.date || '').slice(0, 10) + ' · ' + money(t) + ' — القيود اليدوية تتجاوز الأتمتة؛ راجع سندها.'); });
        // 3) مبالغ شاذة (إيراد إغلاق مرتفع إحصائيًا)
        if (cc.length >= 4) {
          const revs = cc.map(c => c.totalRevenue || 0); const mean = sum(revs, x => x) / revs.length;
          const sd = Math.sqrt(sum(revs, x => (x - mean) * (x - mean)) / revs.length);
          cc.forEach(c => { if (sd > 0 && (c.totalRevenue || 0) > mean + 3 * sd) add('mid', 'مبالغ شاذة', 'إيراد إغلاق شاذّ (مرتفع بشكل غير معتاد)', (c.branchName || '') + ' · ' + c.date + ' · ' + money(c.totalRevenue) + ' مقابل متوسط ' + money(Math.round(mean)) + ' — تحقّق من الإدخال.'); });
        }
        // 4) ازدواج محتمل: مصروف بنفس اليوم والبند والمبلغ
        const em = {};
        cc.forEach(c => (c.expenses || []).forEach(e => { if (!(e.amount > 0)) return; const k = c.date + '|' + (e.categoryName || '') + '|' + e.amount; (em[k] = em[k] || []).push(1); }));
        Object.entries(em).forEach(([k, arr]) => { if (arr.length >= 2) { const pr = k.split('|'); add('high', 'ازدواج محتمل', 'مصروف مكرّر بنفس اليوم والمبلغ', pr[1] + ' · ' + pr[0] + ' · ' + money(Number(pr[2])) + ' — تكرّر ' + arr.length + ' مرات، قد يكون مزدوجًا.'); } });
        // 5) فروقات صندوق متكررة
        const db = {};
        cc.forEach(c => { if ((c.variance || 0) < 0) db[c.branchName || '—'] = (db[c.branchName || '—'] || 0) + 1; });
        Object.entries(db).forEach(([br, n]) => { if (n >= 2) add('high', 'فروقات متكررة', 'عجز صندوق متكرّر', br + ' · ' + n + ' حالات عجز — نمط يستحق التحقيق لا حادثة منفردة.'); });
        // 6) سلف متكررة لموظف
        const ab = {};
        (ops.advances || []).filter(a => ['advance', 'salary_draw'].includes(a.type)).forEach(a => { const key = a.employeeName || a.employeeId || '—'; ab[key] = (ab[key] || 0) + 1; });
        Object.entries(ab).forEach(([e2, n]) => { if (n >= 3) add('mid', 'سلف متكررة', 'سلف متكرّرة لموظف', e2 + ' · ' + n + ' سلف — راجع سبب التكرار.'); });
        // 7) مدفوعات موردين بلا فاتورة مرتبطة
        cc.forEach(c => (c.supplierPayments || []).forEach(pm => { const t = payTotal(pm); if (t > 0 && !pm.invoiceId) add('high', 'مدفوعات غير مدعّمة', 'سداد مورد بلا فاتورة مرتبطة', (pm.supplierName || 'مورد') + ' · ' + c.date + ' · ' + money(t) + ' — لا فاتورة مرجعية؛ وثّق السند.'); }));
        // 8) مبالغ مستديرة كبيرة
        cc.forEach(c => (c.expenses || []).forEach(e => { const a = e.amount || 0; if (a >= largeAmt && a % 1000 === 0) add('low', 'مبالغ مستديرة', 'مبلغ مستدير كبير', (e.categoryName || 'مصروف') + ' · ' + c.date + ' · ' + money(a) + ' — المبالغ المستديرة الكبيرة قد تكون تقديرات؛ تحقّق.'); }));

        const rank = { high: 0, mid: 1, low: 2 }; F.sort((a, b) => rank[a.sev] - rank[b.sev]);
        const nHi = F.filter(f => f.sev === 'high').length, nMd = F.filter(f => f.sev === 'mid').length, nLo = F.filter(f => f.sev === 'low').length;
        const sevCls = { high: 'b-rose', mid: 'b-amber', low: 'b-dim' }, sevTx = { high: 'مرتفع', mid: 'متوسط', low: 'منخفض' };
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="card">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
                <div><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />الضوابط الداخلية والتدقيق</div>
                  <InfoNote t="الضوابط الداخلية والتدقيق" className="note" style={{ marginTop: 6 }}>فحص جنائيّ لبياناتك يكشف الشذوذ والازدواج وفصل المهام — <b>مؤشرات للمراجعة لا اتهامات</b>. راجع كل ملاحظة بسندها.</InfoNote></div>
                <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
                  <Field label="حد «المبلغ الكبير»" style={{ width: 150 }}><input className="inp n" inputMode="decimal" value={audD.largeAmount} onChange={e => setAudD({ largeAmount: e.target.value.replace(/[^\d.]/g, '') })} disabled={!canEdit} /></Field>
                  {canEdit && <button className="btn pri" onClick={saveAudit}><Check size={14} />حفظ</button>}
                </div>
              </div>
            </div>

            <div className="grid g3">
              <Kpi label="إجمالي الملاحظات" value={String(F.length)} sub="عبر 8 ضوابط" icon={ShieldCheck} color={F.length ? '#D9A83E' : '#4FB286'} />
              <Kpi label="مرتفعة المخاطر" value={String(nHi)} sub="تتطلب تحقيقًا" icon={AlertTriangle} color={nHi ? '#D9544D' : '#4FB286'} />
              <Kpi label="متوسطة/منخفضة" value={nMd + ' / ' + nLo} sub="مراجعة" icon={Eye} color="#5B93C4" />
            </div>

            <div className="grid" style={{ gap: 8 }}>
              {F.slice(0, 60).map((f, i) => (
                <div key={i} className="card" style={{ borderInlineStart: '3px solid ' + (f.sev === 'high' ? 'var(--rose)' : f.sev === 'mid' ? 'var(--amber)' : 'var(--dim)') }}>
                  <div className="row" style={{ gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={'badge ' + sevCls[f.sev]} style={{ fontSize: 9.5 }}>{sevTx[f.sev]}</span>
                    <span className="badge b-dim" style={{ fontSize: 9.5 }}>{f.cat}</span>
                    <b style={{ fontSize: 13 }}>{f.title}</b>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 4 }}>{f.detail}</div>
                </div>
              ))}
              {F.length === 0 && <div className="card"><div className="empty">لا ملاحظات رقابية — ضوابطك سليمة ✓</div></div>}
              {F.length > 60 && <div className="note">عُرضت أول 60 ملاحظة من {F.length}. عالِج المرتفعة أولًا.</div>}
            </div>

            <InfoNote t="الضوابط الداخلية والتدقيق" className="note">الضوابط المفحوصة: فصل المهام (منشئ الإغلاق ≠ معتمِده) · القيود اليدوية الكبيرة · المبالغ الشاذة إحصائيًا · الازدواج المحتمل · فروقات الصندوق المتكررة · السلف المتكررة · مدفوعات الموردين بلا فاتورة · المبالغ المستديرة الكبيرة. عدّل «حد المبلغ الكبير» أعلاه حسب حجم نشاطك.</InfoNote>
          </div>
        );
      })()}

      {view === 'lock' && (
        <div className="grid" style={{ gap: 12 }}>
          <div className="grid g3">
            <Kpi label={plCfg.lockedThrough ? 'مقفل حتى نهاية' : 'لا فترات مقفلة'} value={plCfg.lockedThrough || '—'}
              sub={plCfg.lockedThrough ? 'كل ما قبله وضمنه محمي من التعديل' : 'اقفل الشهور المعتمدة لحمايتها'} icon={Lock} color={plCfg.lockedThrough ? '#4FB286' : '#E0A458'} />
            <Kpi label="آخر إجراء" value={plLog[0] ? (plLog[0].action === 'lock' ? 'قفل ' + plLog[0].month : 'فتح استثنائي') : '—'}
              sub={plLog[0] ? 'بواسطة ' + plLog[0].by + ' · ' + (plLog[0].at || '').slice(0, 10) : ''} icon={Eye} color="#5B93C4" />
            <Kpi label="إجراءات السجل" value={String(plLog.length)} sub="كل قفل وفتح موثق دائمًا" icon={ShieldCheck} color="#D9A83E" />
          </div>

          {canLock ? (
            <div className="grid g2" style={{ alignItems: 'start' }}>
              <div className="card" style={{ borderColor: 'rgba(79,178,134,.4)' }}>
                <div className="card-t" style={{ marginBottom: 8 }}><Lock size={15} color="var(--mint)" />قفل الفترات حتى شهر</div>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <Field label="اقفل حتى نهاية شهر" style={{ width: 160 }}>
                    <input type="month" className="inp" value={lockTo || prevYm} onChange={e => setLockTo(e.target.value)} />
                  </Field>
                  <button className="btn pri" onClick={doLock}><Lock size={14} />قفل الفترات</button>
                </div>
                {(() => { const hb = closeHardBlock(A, ops, lockTo || prevYm, plCfg.lockedThrough, org); return hb ? <div className="note" data-hardhold style={{ marginTop: 8, fontSize: 12, borderColor: 'rgba(217,84,77,.4)' }}>⛔ يمنع القفل: {hb}</div> : null; })()}   {/* v56.248 (AC-4) */}
                {(() => { const sd = sdMonthBlock(ops, lockTo || prevYm); return sd.length ? <div className="note" data-sdhold style={{ marginTop: 8, fontSize: 12, borderColor: 'rgba(217,84,77,.4)' }}>⛔ يمنع القفل: {SD_LOCK_MSG(sd.length)}</div> : null; })()}
                {(() => { const tb = trCloseBlock(ops, lockTo || prevYm, org); return tb ? <div className="note" data-trhold style={{ marginTop: 8, fontSize: 12, borderColor: 'rgba(217,84,77,.4)' }}>⛔ يمنع القفل: {tb}</div> : null; })()}
                {(() => { const w = opsrCloseWarn(org, opsrViewStats(), lockTo || prevYm); if (!w.n && !w.stale) return null;   /* v56.77 (D3): تنبيه لا يمنع */
                  return <div className="note warn" style={{ marginTop: 8, fontSize: 12 }} data-opsr-closewarn>{w.stale ? <>⚠ {OPSR_STALE_MSG} — القفل يتطلب تأكيدًا صريحًا يُسجَّل في سجل التدقيق.</>
                    : <>⚠ سجلات المخزون: <b className="num">{w.n}</b> سجل في الأشهر التي ستُقفل فيه فرق مفتوح مع سجله المحمي — القائمة في صيانة النظام. القفل يتطلب تأكيدًا صريحًا يُسجَّل في سجل التدقيق.</>}</div>; })()}
                {(() => { const mm = lockTo || prevYm; const on = closeListOn(org); const AC = closeAutoChecks(A, { ...ops, _fiAll: fiRaw(ops), posConflictRes: pcrL || [], posConflictRecs: Array.isArray(pcfL) ? pcfL : pcfL === false ? [] : null }, mm, org); const MS = closeManualState(ops, mm, org);
                  const mark = async (k, ap) => { const cur = (ops.closeTasks || []).find(t => t.month === mm && t.key === k);
                    if (ap && cur && (cur.doneById || cur.doneBy) === (me.id || me.name)) return say('يعتمد المهمة غير من أنجزها (فصل المهام)', 'no');
                    const note = ap ? '' : (window.prompt('ملاحظة أو مرجع الدليل (اختياري):') || '');
                    const ok = await commit(d => { const L = d.closeTasks || []; const x = L.find(t => t.month === mm && t.key === k);
                      if (ap) return { ...d, closeTasks: L.map(t => t === x ? { ...t, apBy: me.name, apById: me.id || me.name, apAt: nowISO() } : t) };
                      return { ...d, closeTasks: [...L.filter(t => t !== x), { id: uid('ct'), month: mm, key: k, doneBy: me.name, doneById: me.id || me.name, doneAt: nowISO(), ...(note.trim() ? { note: note.trim() } : {}) }] }; },
                      { actionType: 'update', targetType: 'period_lock', targetId: 'closeTasks', need: 'post', title: ap ? 'اعتمد مهمة إقفال' : 'أنجز مهمة إقفال', details: mm + ' · ' + k });
                    if (ok) say(ap ? 'اعتُمدت المهمة ✓' : 'سُجّل الإنجاز — يعتمده شخص آخر ✓'); };
                  const tog = async () => { const ok = await commitOrg(o => ({ ...o, closeList: on ? { ...(o.closeList || {}), on: false } : { on: true, from: (o.closeList || {}).from || mm } }), { actionType: 'settings', targetType: 'period_lock', targetId: 'closeList', need: 'edit', title: on ? 'أوقف قائمة مهام الإقفال' : 'فعّل قائمة مهام الإقفال' }); if (ok) say(on ? 'أُوقفت القائمة' : 'فُعّلت — القفل يتطلب اكتمالها من ' + mm); };
                  return <div className="card" style={{ marginTop: 10, padding: 10 }} data-closelist>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}><b style={{ fontSize: 13 }}>قائمة مهام الإقفال — {mm}</b>
                      <span className={'badge ' + (on ? 'b-sky' : 'b-dim')}>{on ? 'شرط للقفل منذ ' + ((org.closeList || {}).from || mm) : 'غير مفعّلة'}</span></div>
                    {AC.map(c => <div key={c.k} className="row" style={{ gap: 6, fontSize: 12, marginBottom: 3 }} data-cl-auto={c.k}><span className={'badge ' + (c.ok ? 'b-mint' : c.soft ? 'b-amber' : 'b-rose')}>{c.ok ? '✓' : c.soft ? '⚠' : '✕'}</span><span>{c.ar}{!c.ok && !c.noDiff ? ' — ' + (c.k === 'susp' || c.soft ? 'الفرق ' + fmtBal(c.amt) : c.n) : ''}{!c.ok && c.soft ? ' (تنبيه — لا يمنع القفل)' : ''}</span></div>)}
                    {MS.map(x => <div key={x.k} className="row" style={{ gap: 6, fontSize: 12, marginBottom: 3, flexWrap: 'wrap' }} data-cl-task={x.k}><span className={'badge ' + (x.st === 'approved' ? 'b-mint' : x.st === 'done' ? 'b-amber' : 'b-dim')}>{x.st === 'approved' ? 'معتمدة' : x.st === 'done' ? 'منجزة' : 'لم تبدأ'}</span><span style={{ flex: 1 }}>{x.ar}{x.t ? ' · ' + x.t.doneBy + (x.t.note ? ' (' + x.t.note + ')' : '') + (x.t.apBy ? ' · اعتمدها ' + x.t.apBy : '') : ''}</span>
                      {x.st === 'todo' && <button className="btn sm gh" onClick={() => mark(x.k, false)} data-cl-done>تم</button>}{x.st === 'done' && <button className="btn sm gh" onClick={() => mark(x.k, true)} data-cl-ap>اعتماد</button>}</div>)}
                    <button className={'btn sm ' + (on ? 'gh' : 'pri')} style={{ marginTop: 6 }} onClick={tog} data-cl-toggle>{on ? 'إيقاف شرط القائمة' : 'تفعيل: لا قفل قبل اكتمال القائمة'}</button>
                  </div>; })()}
                {(() => { /* v56.21 (E3): إعادة تقييم ذمم الموردين بالعملات — سعر الإقفال للشهر المعروض */
                  const mm = lockTo || prevYm; const on = fxRevalOn(org); const curs = [...new Set((ops.invoices || []).filter(i => i.cur && i.cur !== 'SAR').map(i => i.cur))];
                  if (!curs.length && !on) return null; const R = ((org.fxReval || {}).rates || {})[mm] || {}; const locked = !!(plCfg.lockedThrough && mm <= plCfg.lockedThrough);
                  const rows = fxRevalRows({ ...org, fxReval: { on: true, rates: { [mm]: R } } }, ops, mm); const tot = Math.round(rows.reduce((t, r) => t + r.diff, 0) * 100) / 100;
                  const setRate = async (cur) => { if (locked) return say('الشهر مقفل — لا تعديل لسعره', 'no'); const v = window.prompt('سعر إقفال ' + cur + ' بالريال في نهاية ' + mm + ':', R[cur] || ''); if (v === null) return; const n = Number(v); if (v !== '' && !(n > 0)) return say('سعر غير صالح', 'no');
                    const ok = await commitOrg(o => { const fr = o.fxReval || {}; const rates = { ...(fr.rates || {}) }; const m0 = { ...(rates[mm] || {}) }; if (v === '') delete m0[cur]; else m0[cur] = n; rates[mm] = m0; return { ...o, fxReval: { ...fr, rates } }; },
                      { actionType: 'settings', targetType: 'tax_settings', targetId: 'fxReval', need: 'post', title: 'سعر إقفال عملة', details: mm + ' · ' + cur + ' = ' + (v || 'حُذف') });
                    if (ok) say('حُفظ سعر ' + cur + ' ✓'); };
                  const tog = async () => { const ok = await commitOrg(o => ({ ...o, fxReval: { ...(o.fxReval || {}), on: !on } }), { actionType: 'settings', targetType: 'tax_settings', targetId: 'fxReval', need: 'edit', title: on ? 'أوقف إعادة تقييم العملات' : 'فعّل إعادة تقييم العملات' }); if (ok) say(on ? 'أُوقفت' : 'فُعّلت ✓'); };
                  return <div className="card" style={{ marginTop: 10, padding: 10 }} data-fxreval>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}><b style={{ fontSize: 13 }}>فروق الصرف غير المحققة — {mm}</b><span className={'badge ' + (on ? 'b-sky' : 'b-dim')}>{on ? 'مفعّلة' : 'غير مفعّلة'}</span></div>
                    <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 6 }}>ذمم الموردين بالعملات بسعر الإقفال: الفرق في 5804 مقابل 2109 (لا يمس ذمة المورد)، ويُعكس أول الشهر التالي.{locked ? ' الشهر مقفل.' : ''}</div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>{curs.map(c => <button key={c} className="btn sm gh" onClick={() => setRate(c)} data-fx-rate={c}>{c}: {R[c] || '—'}</button>)}</div>
                    {rows.length > 0 && <div style={{ fontSize: 12 }} data-fx-rows>{rows.map(r => <div key={r.invId}>{r.supplierName} · متبقٍ {money(r.rem)} {r.cur} · {r.invRate} ← {r.rate} · <span className="num" style={{ color: r.diff > 0 ? 'var(--rose)' : 'var(--mint)' }}>{fmtBal(r.diff)}</span></div>)}<b>الإجمالي: {fmtBal(tot)} {tot > 0 ? '(خسارة)' : '(ربح)'}</b></div>}
                    <button className={'btn sm ' + (on ? 'gh' : 'pri')} style={{ marginTop: 6 }} onClick={tog} data-fx-toggle>{on ? 'إيقاف' : 'تفعيل القيد'}</button>
                  </div>; })()}
                {(() => { const c = lockChecks(lockTo || prevYm);
                  return (c.drafts > 0 || c.pending > 0) && (
                    <div className="note" style={{ marginTop: 10 }}>
                      ⚠️ قبل القفل: {c.drafts > 0 ? c.drafts + ' مسودة/مرفوض حتى هذا الشهر لن يمكن إتمامها بعد القفل. ' : ''}
                      {c.pending > 0 ? c.pending + ' إغلاق مرحّل بانتظار التدقيق — اعتمده الآن أو سيلزم فتح استثنائي.' : ''}
                    </div>
                  ); })()}
                <div className="note" style={{ marginTop: 8 }}>
                  القفل تراكمي: يمنع تعديل/حذف/اعتماد الإغلاقات، والقيود اليدوية، وترحيل الرواتب، والسلف،
                  واستلام التحويلات، والفواتير، والأصول بتواريخ الشهور المقفلة — وتغيير إعداد الضريبة أثناء وجود قفل.
                </div>
              </div>
              <div className="card" style={{ borderColor: 'rgba(224,164,88,.4)' }}>
                <div className="card-t" style={{ marginBottom: 8 }}><ShieldAlert size={15} color="var(--amber)" />فتح استثنائي (بسبب موثق)</div>
                <Field label="سبب الفتح — إلزامي ويُسجل باسمك">
                  <input className="inp" placeholder="مثال: تصحيح وردية 5 أغسطس بطلب المراجع…" value={unReason} onChange={e => setUnReason(e.target.value)} />
                </Field>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <Field label="الحد الجديد (اختياري — فارغ = فتح الكل)" style={{ width: 190 }}>
                    <input type="month" className="inp" value={unTo} onChange={e => setUnTo(e.target.value)} />
                  </Field>
                  <button className="btn no" disabled={!plCfg.lockedThrough} onClick={doUnlock}>فتح استثنائي</button>
                </div>
                <div className="note" style={{ marginTop: 8 }}>بعد التصحيح أعد القفل — وكل فتحٍ يبقى في السجل أدناه وفي سجل التدقيق أمام أي مراجع.</div>
              </div>
            </div>
          ) : (
            <div className="card"><div className="empty">القفل والفتح الاستثنائي صلاحية للإدارة العليا / مسؤول النظام — يمكنك الاطلاع على الحالة والسجل.</div></div>
          )}

          {(ops.ledgerSnaps || []).length > 0 && (() => { const AA = A; const rows = (ops.ledgerSnaps || []).slice().sort((a, b) => b.month.localeCompare(a.month)).map(x => ({ x, live: monthLedger(AA, x.month) }));
            const bad = rows.filter(r => r.live.sig !== r.x.sig);
            return (
            <div className="card" style={{ borderColor: bad.length ? 'rgba(217,84,77,.5)' : 'rgba(79,178,134,.4)' }}>
              <div className="card-t" style={{ marginBottom: 8 }}><ShieldCheck size={15} color={bad.length ? 'var(--rose)' : 'var(--mint)'} />الدفتر المُرحَّل المجمَّد — {bad.length ? bad.length + ' شهر تغيّر بعد تجميده' : 'كل الأشهر مطابقة لما جُمِّد ✓'}</div>
              <div className="tw"><table className="tb">
                <thead><tr><th>الشهر</th><th style={{ textAlign: 'end' }}>القيود</th><th style={{ textAlign: 'end' }}>إجمالي المدين</th><th>جُمّد</th><th>الحالة</th></tr></thead>
                <tbody>{rows.map(({ x, live }) => { const ok = live.sig === x.sig; const dd = Math.round((live.dr - x.dr) * 100) / 100; return (
                  <tr key={x.id || x.month}>
                    <td className="num">{x.month}</td><td className="num" style={{ textAlign: 'end' }}>{x.n}{live.n !== x.n ? ' → ' + live.n : ''}</td>
                    <td className="num" style={{ textAlign: 'end' }}>{money(x.dr)}{Math.abs(dd) > 0.004 ? <div style={{ fontSize: 10, color: 'var(--rose)' }}>الحي {money(live.dr)}</div> : null}</td>
                    <td style={{ fontSize: 11, color: 'var(--faint)' }}>{String(x.at || '').slice(0, 10)} · {x.by}</td>
                    <td>{ok ? <span className="badge b-mint">مطابق ✓</span> : x.reopened ? <span className="badge b-amber" title={x.reopenReason || ''}>مفتوح للتصحيح — أعد القفل</span> : <span className="badge b-rose">تغيّر بعد التجميد ⚠</span>}</td>
                  </tr>); })}</tbody>
              </table></div>
              <div className="note" style={{ marginTop: 8 }}>عند كل إقفال يُحفظ ميزان الشهر وبصمة قيوده. «تغيّر بعد التجميد» يعني أن أرقام شهر مقفل اختلفت عمّا اعتُمد — راجع سجل الفتح الاستثنائي والتعديلات. الشهر المفتوح للتصحيح يُجمَّد من جديد عند إعادة قفله.</div>
            </div>); })()}

          {plLog.length > 0 && (
            <div className="card">
              <div className="card-t" style={{ marginBottom: 8 }}><Eye size={15} color="var(--brass)" />سجل الإقفال والفتح</div>
              <div className="tw"><table className="tb">
                <thead><tr><th>التاريخ</th><th>الإجراء</th><th>الشهر/الحد</th><th>السبب</th><th>بواسطة</th></tr></thead>
                <tbody>{plLog.map(l => (
                  <tr key={l.id}>
                    <td className="num" style={{ fontSize: 11 }}>{dtLocal(l.at || '')}</td>
                    <td>{l.action === 'lock' ? <span className="badge b-mint">قفل 🔒</span> : <span className="badge b-amber">فتح استثنائي</span>}</td>
                    <td className="num">{l.month}</td>
                    <td style={{ fontSize: 11.5, color: 'var(--dim)' }}>{l.reason || '—'}</td>
                    <td style={{ fontSize: 11.5, color: 'var(--faint)' }}>{l.by}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            </div>
          )}
        </div>
      )}

      {view === 'vat' && (
        <div className="grid" style={{ gap: 12 }}>
          {/* بطاقة الإعداد — قرار التفعيل بيد الإدارة، بأثر رجعي معلن */}
          <div className="card" style={{ borderColor: taxOn ? 'rgba(79,178,134,.45)' : 'rgba(224,164,88,.45)' }}>
            <div className="card-h">
              <div className="card-t"><Receipt size={15} color="var(--brass)" />إعداد ضريبة القيمة المضافة</div>
              <span className={'badge ' + (taxOn ? 'b-mint' : 'b-amber')}>{taxOn ? 'مفعّلة — ' + taxRate + '%' : 'غير مفعّلة'}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 10 }}>
              عند التفعيل تُعامل مبالغك المسجلة (مبيعات ومصروفات موسومة «خاضعة») على أنها <b>شاملة الضريبة</b>،
              ويفصل المحرك المخرجات والمدخلات تلقائيًا في كل القيود <b>بأثر رجعي فوري</b> — لأن القيود تُشتق حسابيًا لا تُخزَّن.
              يمكن الإيقاف في أي وقت فتعود الأرقام إجمالية كما كانت.
            </div>
            {canTax ? (
              <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                {/* v56.85 (قرار المالك): التفريغ لا يحفظ 0، والصفر الصريح بتأكيد داخل التطبيق */}
                <VatRateField taxCfg={taxCfg} taxRate={taxRate} saveTax={saveTax} />
                {taxOn
                  ? <button className="btn no" onClick={() => saveTax({ ...taxCfg, enabled: false }, 'أوقف احتساب ضريبة القيمة المضافة', '')}>إيقاف الاحتساب</button>
                  : <button className="btn pri" onClick={() => saveTax({ ...taxCfg, enabled: true, rate: taxRate }, 'فعّل احتساب ضريبة القيمة المضافة', taxRate + '%')}><Check size={14} />تفعيل الاحتساب ({taxRate}%)</button>}
              </div>
            ) : <div className="note">تفعيل الضريبة وتعديل نسبتها صلاحية للإدارة العليا/مسؤول النظام فقط.</div>}
          </div>
          {(whtCanEdit(me) || rcmOn(org) || siConvOn(org) || bdvOn(org)) && <TaxAdjCard org={org} me={me} commitOrg={commitOrg} say={say} can={whtCanEdit(me)} />}
          {taxOn && tpOn && <TaxPlus org={org} ops={ops} A={A} me={me} commit={commit} say={say} canPost={canPost} R={TPR} from={from} to={to} cashAccts={A.accounts.filter(a => a.cash)} />}

          {taxOn && <>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {pbMoved ? null : periodBar}
              <button className="btn sm" onClick={setQuarter}><CalendarDays size={13} />الربع الحالي</button>
            </div>
            <div className="grid g3">
              <Kpi label="ضريبة المخرجات (على مبيعاتك)" value={money(vsum.out)} sub={'من مبيعات صافية ' + money(vsum.netSales)} icon={TrendingUp} color="#4FB286" />
              <Kpi label="ضريبة المدخلات (على مشترياتك)" value={money(vsum.inn)} sub={'من مشتريات خاضعة صافية ' + money(vsum.netPurch)} icon={TrendingDown} color="#5B93C4" />
              <Kpi label={(VR ? VR.b16 : vatDue) >= 0 ? 'صافي المستحق للهيئة' : 'صافي رصيد لصالحك'} value={money(Math.abs(VR ? VR.b16 : vatDue))} sub={VR ? 'البند 16 (بعد التصحيحات والمرحّل)' : from || to ? 'للفترة المحددة' : 'كامل المدة'} icon={Receipt} color="#E0A458" />
            </div>
            <div className="card vcl">
              <div className="card-h">
                <div className="card-t"><Lock size={15} color="var(--brass)" />إقفال الفترة الضريبية والسداد</div>
                <span className={'badge ' + (vat2302 > 0.004 ? 'b-amber' : vat2302 < -0.004 ? 'b-mint' : 'b-dim')}>رصيد 2302: {vat2302 > 0.004 ? money(vat2302) + ' مستحق للهيئة' : vat2302 < -0.004 ? money(-vat2302) + ' دائن لصالحك' : 'صفر'}</span>
              </div>
              <div className="vcl-je">
                <div className="vcl-jh">قيد الإقفال للفترة {from && to ? <b>من <span className="num">{from}</span> إلى <span className="num">{to}</span></b> : <i>— حدّد الفترة</i>}</div>
                {VR && <div data-vr style={{ fontSize: 12.5, margin: '4px 0 8px' }}>
                  {VR.C.list.length > 0 && <div className="note" data-vr-corr style={{ color: VR.C.over ? 'var(--rose)' : 'var(--amber)' }}>البند 14: قيود متأخرة بتاريخ فترات مقفلة تُدرج هنا ولا تغيّر الإقرار المقدَّم — {VR.C.list.map(x => x.from + ' ← ' + x.to + ': ' + money(x.net)).join('، ')}{VR.C.over ? ' · تتجاوز ' + money(VAT_CORR_LIMIT) + ': قد يلزم تعديل الإقرار السابق (تحقق من الهيئة)' : ''}</div>}
                  {VR.K.list.length > 0 && <div className="note" data-vr-carry style={{ color: 'var(--mint)' }}>البند 15: رصيد دائن مرحّل {money(VR.b15)} من {VR.K.list.map(x => x.from + ' ← ' + x.to).join('، ')}</div>}
                  <div>البند 13: <b className="num">{money(VR.b13)}</b> · 14: <b className="num">{money(VR.b14)}</b> · 15: <b className="num">{money(VR.b15)}</b> · 16: <b className="num" data-vr-16>{money(VR.b16)}</b></div></div>}
                {VR ? VR.lines.map(l => <div key={l.code} className={'vcl-ln' + (l.credit ? ' cr' : '')}><span>{l.credit ? 'إلى' : 'من'} ح/ {l.code}</span>{l.debit ? <b className="num">{money(l.debit)}</b> : <b />}{l.credit ? <b className="num">{money(l.credit)}</b> : <b />}</div>) : <>
                <div className="vcl-ln"><span>من ح/ 2301 ضريبة المخرجات</span><b className="num">{money(vsum.out)}</b><b /></div>
                <div className="vcl-ln cr"><span>إلى ح/ 1501 ضريبة المدخلات</span><b /><b className="num">{money(vsum.inn)}</b></div>
                <div className="vcl-ln cr"><span>إلى ح/ 2302 الضريبة المستحقة {vatDue < 0 ? '(مدين — رصيد مرحّل)' : ''}</span>{vatDue < 0 ? <b className="num">{money(-vatDue)}</b> : <b />}{vatDue >= 0 ? <b className="num">{money(vatDue)}</b> : <b />}</div></>}
              </div>
              <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <button className="btn pri" disabled={!!vcBlock} onClick={postVatClose}><Lock size={14} />إقفال الفترة وترحيل الصافي</button>
                {vcBlock ? <span className="hint" style={{ fontSize: 12, color: 'var(--faint)' }}>{vcBlock}</span> : <span style={{ fontSize: 12, color: 'var(--dim)' }}>المبالغ هي أرقام الإقرار أدناه حرفيًا</span>}
                {vcNextFrom && !from && <button className="btn sm gh" onClick={() => { setFrom(vcNextFrom); }}>ابدأ من {vcNextFrom}</button>}
              </div>
              {vatCloses.length > 0 && (
                <div className="tw" style={{ marginTop: 12 }}>
                  <table className="tb is-tb">
                    <thead><tr><th>الفترة</th><th style={{ textAlign: 'end' }}>مخرجات</th><th style={{ textAlign: 'end' }}>مدخلات</th><th style={{ textAlign: 'end' }}>الصافي</th><th style={{ textAlign: 'end' }}>المسدد</th><th>الحالة</th><th /></tr></thead>
                    <tbody>
                      {vatCloses.map((c, i) => { const v = c.vatClose; const paid = vcPaid(c.id); const rem = r2x(v.net - paid);
                        const st = v.net < 0 ? (vatV2 && vatRefunds.includes(c.id) ? ['b-sky', 'طُلب استرداده'] : vatV2 && vrUsedBy(c.id) ? ['b-dim', 'رُحّل إلى ' + vrUsedBy(c.id).vatClose.from] : ['b-mint', 'رصيد دائن مرحّل']) : rem <= 0.004 ? ['b-mint', 'مسددة ✓'] : paid > 0 ? ['b-amber', 'مسددة جزئيًا'] : ['b-amber', 'بانتظار السداد'];
                        return (<tr key={c.id} className="is-line">
                          <td>من <span className="num">{v.from}</span> إلى <span className="num">{v.to}</span><div style={{ fontSize: 11, color: 'var(--faint)' }}>{c.by}</div></td>
                          <td className="is-amt"><span className="num">{fmtBal(v.out)}</span></td>
                          <td className="is-amt"><span className="num">{fmtBal(v.inn)}</span></td>
                          <td className={'is-amt' + (v.net < 0 ? ' neg' : '')}><span className="num">{fmtBal(v.net)}</span></td>
                          <td className="is-amt"><span className="num">{money(paid)}</span></td>
                          <td><span className={'badge ' + st[0]}>{st[1]}</span></td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {canPost && v.net > 0 && rem > 0.004 && <button className="btn sm" onClick={() => setVpay({ closeId: c.id, amount: String(rem), date: today(), acc: (cashAccts.find(a => a.code === '1201') || cashAccts[0] || {}).code || '', ref: '' })}>تسجيل السداد</button>}
                            {canPost && i === 0 && paid <= 0 && <button className="btn sm gh" onClick={() => undoVatClose(c)}>إلغاء الإقفال</button>}{vatV2 && canTax && v.net < -0.004 && !vatRefunds.includes(c.id) && !vrUsedBy(c.id) && <button className="btn sm gh" data-vr-refund onClick={() => vatRefundAsk(c)}>طلبتُ استرداده</button>}
                          </td>
                        </tr>); })}
                    </tbody>
                  </table>
                </div>)}
              {vpay && (() => { const c = vatCloses.find(x => x.id === vpay.closeId) || { vatClose: {} }; return (
                <div className="vcl-pay">
                  <b>سداد فترة من <span className="num">{c.vatClose.from}</span> إلى <span className="num">{c.vatClose.to}</span></b>
                  <div className="grid g4" style={{ gap: 8 }}>
                    <Field label="المبلغ"><input className="inp n" inputMode="decimal" value={vpay.amount} onChange={e => setVpay(v => ({ ...v, amount: e.target.value }))} /></Field>
                    <Field label="التاريخ"><input className="inp" type="date" value={vpay.date} onChange={e => setVpay(v => ({ ...v, date: e.target.value }))} /></Field>
                    <Field label="من حساب"><AcctPick org={org} accounts={cashAccts} value={vpay.acc} onChange={_acc => setVpay(v => ({ ...v, acc: _acc }))}><select className="inp" value={vpay.acc} onChange={e => setVpay(v => ({ ...v, acc: e.target.value }))}>{cashAccts.map(a => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}</select></AcctPick></Field>
                    <Field label="رقم السداد/الفاتورة (اختياري)"><input className="inp" value={vpay.ref} onChange={e => setVpay(v => ({ ...v, ref: e.target.value }))} /></Field>
                  </div>
                  <div className="row" style={{ gap: 8 }}><button className="btn pri" onClick={postVatPay}><Check size={14} />ترحيل قيد السداد</button><button className="btn gh" onClick={() => setVpay(null)}>إلغاء</button></div>
                  <div style={{ fontSize: 11.5, color: 'var(--faint)' }}>القيد: من ح/ 2302 الضريبة المستحقة — إلى ح/ {vpay.acc || '…'}</div>
                </div>); })()}
              {vcResid && (Math.abs(vcResid.out) > 0.009 || Math.abs(vcResid.inn) > 0.009) && (
                VR && Math.abs(vcResid.out - VR.C.out) < 0.01 && Math.abs(vcResid.inn - VR.C.inn) < 0.01 ? <div className="vck-i" data-vr-resid style={{ marginTop: 10 }}><span>ℹ</span>بقي بعد آخر إقفال ({lastCloseTo}) في 2301 {fmtBal(vcResid.out)} وفي 1501 {fmtBal(vcResid.inn)} — وهو أثر القيود المتأخرة نفسه في البند 14، ويُصفّى بإقفال هذه الفترة.</div> : <div className="vck-i bad" style={{ marginTop: 10 }}><span>✗</span>بعد آخر إقفال ({lastCloseTo}) بقي في 2301 رصيد {fmtBal(vcResid.out)} وفي 1501 رصيد {fmtBal(vcResid.inn)} حتى ذلك التاريخ — يعني وجود قيود مباشرة على الحسابين خارج الإقرار (مثل سداد قديم قُيّد على 2301). صحّحها بقيد يدوي إلى 2302.</div>)}
              {vcResid && Math.abs(vcResid.out) <= 0.009 && Math.abs(vcResid.inn) <= 0.009 && (
                <div className="vck-i ok" style={{ marginTop: 10 }}><span>✓</span>حسابا المخرجات والمدخلات صفريان حتى آخر فترة مقفلة ({lastCloseTo}) — رصيدهما الحالي يخص الفترة الجارية فقط.</div>)}
            </div>
            <div className="card">
              <div className="card-h">
                <div className="card-t"><ShieldCheck size={15} color="var(--brass)" />فحوص المدقق قبل تقديم الإقرار</div>
                <span className={'badge ' + (vatChecks.some(c => c.s === 'bad') ? 'b-rose' : vatChecks.some(c => c.s === 'warn') ? 'b-amber' : 'b-mint')}>
                  {vatChecks.filter(c => c.s === 'bad').length ? vatChecks.filter(c => c.s === 'bad').length + ' ملاحظة جوهرية' : vatChecks.filter(c => c.s === 'warn').length ? vatChecks.filter(c => c.s === 'warn').length + ' تنبيه' : 'جاهز'}</span>
              </div>
              <div className="vck">{vatChecks.map((c, i) => <div key={i} className={'vck-i ' + c.s}><span>{c.s === 'ok' ? '✓' : c.s === 'bad' ? '✗' : '!'}</span>{c.t}</div>)}</div>
            </div>
            <div className="card">
              <div className="card-h">
                <div className="card-t"><FileText size={15} color="var(--brass)" />تفاصيل الإقرار الضريبي</div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn sm" onClick={xlVAT}><Download size={13} />Excel كامل</button>
                  <button className="btn sm" onClick={printVAT}><Printer size={13} />طباعة الإقرار</button>
                </div>
              </div>
              <div className="vtabs" role="tablist">
                {[['form', 'نموذج الهيئة'], ['src', 'حسب المصدر'], ['br', 'حسب الفرع'], ['mon', 'حسب الشهر'], ['sup', 'الموردون'], ['tx', 'الحركات (' + vatX.tx.length + ')']].map(([k, l]) =>
                  <button key={k} type="button" role="tab" aria-selected={vatTab === k} className={'vtab' + (vatTab === k ? ' on' : '')} onClick={() => setVatTab(k)}>{l}</button>)}
              </div>
              <div className="tw" style={{ marginTop: 10 }}>
                {vatTab === 'form' && (
                  <table className="tb is-tb vat-tb">
                    <thead><tr><th style={{ width: 34 }}>#</th><th>البند</th><th style={{ textAlign: 'end' }}>المبلغ (ر.س)</th><th style={{ textAlign: 'end' }}>التعديلات</th><th style={{ textAlign: 'end' }}>الضريبة {taxRate}%</th></tr></thead>
                    <tbody>
                      {vatFormRows().map((r, i) => (
                        <tr key={i} className={r.net ? 'is-net' : r.tot ? 'is-total' : r.na ? 'vat-na' : 'is-line'}>
                          <td className="vat-n"><span className="num">{r.n}</span></td>
                          <td>{r.t}{r.na && <small className="vat-nat"> — غير مسجّل في المنصة</small>}</td>
                          <td className="is-amt">{!r.only && <span className="num">{fmtBal(r.a)}</span>}</td>
                          <td className={'is-amt' + (r.adj < 0 ? ' neg' : '')}>{!r.only && <span className="num">{fmtBal(r.adj)}</span>}</td>
                          <td className={'is-amt' + (r.v < 0 ? ' neg' : '')}><span className="num">{fmtBal(r.v)}</span></td>
                        </tr>))}
                    </tbody>
                  </table>)}
                {vatTab === 'src' && (
                  <table className="tb is-tb">
                    <thead><tr><th>المصدر</th><th style={{ textAlign: 'end' }}>عدد القيود</th><th style={{ textAlign: 'end' }}>الصافي</th><th style={{ textAlign: 'end' }}>ضريبة مخرجات</th><th style={{ textAlign: 'end' }}>ضريبة مدخلات</th></tr></thead>
                    <tbody>
                      {vatX.src.map(r => <tr key={r.k} className="is-line"><td>{r.k}</td><td className="is-amt"><span className="num">{r.n}</span></td><td className="is-amt"><span className="num">{fmtBal(r.net)}</span></td><td className="is-amt"><span className="num">{fmtBal(r.out)}</span></td><td className="is-amt"><span className="num">{fmtBal(r.inn)}</span></td></tr>)}
                      <tr className="is-total"><td>الإجمالي</td><td className="is-amt"><span className="num">{sum(vatX.src, r => r.n)}</span></td><td /><td className="is-amt"><span className="num">{money(vsum.out)}</span></td><td className="is-amt"><span className="num">{money(vsum.inn)}</span></td></tr>
                    </tbody>
                  </table>)}
                {vatTab === 'br' && (
                  <table className="tb is-tb">
                    <thead><tr><th>الفرع</th><th style={{ textAlign: 'end' }}>مبيعات صافية</th><th style={{ textAlign: 'end' }}>ضريبة مخرجات</th><th style={{ textAlign: 'end' }}>مشتريات صافية</th><th style={{ textAlign: 'end' }}>ضريبة مدخلات</th><th style={{ textAlign: 'end' }}>الصافي</th></tr></thead>
                    <tbody>
                      {vatX.br.map(b => <tr key={b.name} className="is-line"><td>{b.name}</td><td className="is-amt"><span className="num">{fmtBal(b.ns)}</span></td><td className="is-amt"><span className="num">{fmtBal(b.out)}</span></td><td className="is-amt"><span className="num">{fmtBal(b.np)}</span></td><td className="is-amt"><span className="num">{fmtBal(b.inn)}</span></td><td className={'is-amt' + (b.out - b.inn < 0 ? ' neg' : '')}><span className="num">{fmtBal(r2x(b.out - b.inn))}</span></td></tr>)}
                      <tr className="is-total"><td>الإجمالي</td><td className="is-amt"><span className="num">{money(vsum.netSales)}</span></td><td className="is-amt"><span className="num">{money(vsum.out)}</span></td><td className="is-amt"><span className="num">{money(vsum.netPurch)}</span></td><td className="is-amt"><span className="num">{money(vsum.inn)}</span></td><td className={'is-amt' + (vatDue < 0 ? ' neg' : '')}><span className="num">{fmtBal(vatDue)}</span></td></tr>
                    </tbody>
                  </table>)}
                {vatTab === 'mon' && (
                  <table className="tb is-tb">
                    <thead><tr><th>الشهر</th><th style={{ textAlign: 'end' }}>مبيعات صافية</th><th style={{ textAlign: 'end' }}>ضريبة مخرجات</th><th style={{ textAlign: 'end' }}>ضريبة مدخلات</th><th style={{ textAlign: 'end' }}>الصافي</th><th style={{ textAlign: 'end' }}>النسبة الفعلية</th></tr></thead>
                    <tbody>
                      {vatX.mon.map(m => <tr key={m.k} className="is-line"><td><span className="num">{m.k}</span></td><td className="is-amt"><span className="num">{fmtBal(m.ns)}</span></td><td className="is-amt"><span className="num">{fmtBal(m.out)}</span></td><td className="is-amt"><span className="num">{fmtBal(m.inn)}</span></td><td className={'is-amt' + (m.out - m.inn < 0 ? ' neg' : '')}><span className="num">{fmtBal(r2x(m.out - m.inn))}</span></td><td className={'is-amt' + (m.ns > 0 && Math.abs(m.out / m.ns * 100 - taxRate) >= 0.15 ? ' neg' : '')}><span className="num">{m.ns > 0 ? (Math.round(m.out / m.ns * 10000) / 100) + '%' : '—'}</span></td></tr>)}
                      <tr className="is-total"><td>الإجمالي</td><td className="is-amt"><span className="num">{money(vsum.netSales)}</span></td><td className="is-amt"><span className="num">{money(vsum.out)}</span></td><td className="is-amt"><span className="num">{money(vsum.inn)}</span></td><td className={'is-amt' + (vatDue < 0 ? ' neg' : '')}><span className="num">{fmtBal(vatDue)}</span></td><td className="is-amt"><span className="num">{vatX.effRate == null ? '—' : vatX.effRate + '%'}</span></td></tr>
                    </tbody>
                  </table>)}
                {vatTab === 'sup' && (vatX.sup.length ? (
                  <table className="tb is-tb">
                    <thead><tr><th>المورد</th><th>الرقم الضريبي</th><th style={{ textAlign: 'end' }}>الفواتير</th><th style={{ textAlign: 'end' }}>مشتريات صافية</th><th style={{ textAlign: 'end' }}>ضريبة مدخلات</th></tr></thead>
                    <tbody>
                      {vatX.sup.map(u => <tr key={u.name} className={'is-line' + (u.vatNo ? '' : ' bad')}><td>{u.name}</td><td>{u.vatNo ? <span className="num">{u.vatNo}</span> : 'غير مسجّل ✗'}</td><td className="is-amt"><span className="num">{u.n}</span></td><td className="is-amt"><span className="num">{fmtBal(u.net)}</span></td><td className="is-amt"><span className="num">{fmtBal(u.vat)}</span></td></tr>)}
                    </tbody>
                  </table>) : <div className="empty">لا فواتير موردين بضريبة في الفترة.</div>)}
                {vatTab === 'tx' && (() => {
                  const qn = vatQ.trim(); const rows = vatX.tx.filter(t => !qn || (t.title + ' ' + t.party + ' ' + t.ref + ' ' + t.br + ' ' + t.src + ' ' + t.flag).includes(qn));
                  return (<>
                    <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <input className="inp" style={{ maxWidth: 280 }} placeholder="بحث: مورد، فرع، مرجع، «بلا إيصال»…" value={vatQ} onChange={e => setVatQ(e.target.value)} />
                      <span className="badge b-dim">{rows.length} حركة · مخرجات {money(sum(rows, t => t.out))} · مدخلات {money(sum(rows, t => t.inn))}</span>
                    </div>
                    <table className="tb is-tb">
                      <thead><tr><th>التاريخ</th><th>البيان</th><th>الفرع</th><th style={{ textAlign: 'end' }}>الصافي</th><th style={{ textAlign: 'end' }}>مخرجات</th><th style={{ textAlign: 'end' }}>مدخلات</th></tr></thead>
                      <tbody>
                        {rows.slice(0, 300).map((t, i) => <tr key={i} className={'is-line' + (t.flag ? ' flag' : '')}>
                          <td><span className="num">{t.date}</span></td>
                          <td><DocLink to={{ e: t.eid }}>{t.title}</DocLink>{t.flag && <small className="vat-flag"> · {t.flag}</small>}</td>
                          <td>{t.br}</td>
                          <td className={'is-amt' + (t.ns + t.np < 0 ? ' neg' : '')}><span className="num">{fmtBal(r2x(t.ns + t.np))}</span></td>
                          <td className={'is-amt' + (t.out < 0 ? ' neg' : '')}><span className="num">{t.out ? fmtBal(t.out) : '—'}</span></td>
                          <td className={'is-amt' + (t.inn < 0 ? ' neg' : '')}><span className="num">{t.inn ? fmtBal(t.inn) : '—'}</span></td>
                        </tr>)}
                      </tbody>
                    </table>
                    {rows.length > 300 && <div className="note" style={{ marginTop: 8 }}>تُعرض أول 300 حركة — كل الحركات في ملف Excel.</div>}
                  </>);
                })()}
              </div>
              <div className="note" style={{ marginTop: 10 }}>
                ⚠️ <b>بشفافية:</b> هذه مسودة تساعدك أنت ومحاسبك على تعبئة الإقرار في بوابة الهيئة — وليست تقديمًا رسميًا.
                البنود 2–5 و8–11 و14–15 لا تُسجَّل في المنصة حاليًا فتظهر صفرًا؛ أدخلها يدويًا في البوابة إن وُجدت لديك.
                مجموع كل التفاصيل (المصدر، الفرع، الشهر، الحركات) يساوي إجماليات الإقرار دائمًا لأنها من نفس القيود.
              </div>
            </div>
          </>}
          {!taxOn && <div className="card"><div className="empty">فعّل الاحتساب أعلاه لتظهر مؤشرات الضريبة ومسودة الإقرار من قيودك مباشرة.</div></div>}
        </div>
      )}

      {view === 'einv' && <EInvoiceOnboard org={org} me={me} commitOrg={commitOrg} say={say} />}
      {view === 'einv' && (
        <div className="grid" style={{ gap: 12, marginTop: 12 }}>
          <div className="card" style={{ borderColor: einvSellerVat ? 'rgba(79,178,134,.4)' : 'rgba(224,164,88,.5)' }}>
            <div className="card-h">
              <div className="card-t"><QrCode size={15} color="var(--brass)" />الفوترة الإلكترونية — رمز زاتكا (QR)</div>
              <span className={'badge ' + (einvSellerVat ? 'b-mint' : 'b-amber')}>{einvSellerVat ? 'جاهزة' : 'الرقم الضريبي ناقص'}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
              أنشئ <b>فاتورة ضريبية مبسّطة</b> (للأفراد B2C — بلا بيانات عميل) أو <b>فاتورة ضريبية</b> (للمنشآت B2B — ببيانات البائع والمشتري كاملة)،
              مع <b>رمز QR</b> متوافق مع المرحلة الأولى (اسم البائع، الرقم الضريبي، التاريخ، الإجمالي، الضريبة).
            </div>
            {!einvSellerVat && <div className="note" style={{ marginTop: 8 }}>⚠️ رمز زاتكا يتطلب <b>الرقم الضريبي للمنشأة</b>. أضِفه من <b>الإعدادات ← بيانات الشركة</b> ثم عُد هنا.</div>}
          </div>

          <div className="grid g2" style={{ gap: 12, alignItems: 'start' }}>
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><FileText size={15} color="var(--brass)" />بيانات الفاتورة</div>
              <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <button className={'btn sm' + (!einvIsStd ? ' pri' : ' gh')} onClick={() => setEinvF(f => ({ ...f, type: 'simplified' }))}>مبسّطة (للأفراد)</button>
                <button className={'btn sm' + (einvIsStd ? ' pri' : ' gh')} onClick={() => setEinvF(f => ({ ...f, type: 'standard' }))}>ضريبية (للمنشآت)</button>
              </div>
              <div className="mono-b" style={{ marginBottom: 10, flexDirection: 'column', alignItems: 'stretch', gap: 3 }}>
                <div style={{ fontSize: 10.5, color: 'var(--faint)' }}>بيانات البائع (منشأتك)</div>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>{einvSeller || '— أضِف اسم الشركة من الإعدادات —'}</div>
                <div style={{ fontSize: 11, color: 'var(--dim)' }}>الرقم الضريبي: <span className="num">{einvSellerVat || '—'}</span>{einvSellerCR ? ' · س.ت ' + einvSellerCR : ''}</div>
                {einvSellerAddr && <div style={{ fontSize: 11, color: 'var(--dim)' }}>العنوان: {einvSellerAddr}</div>}
              </div>
              {multiEntityOn(org) && (
                <div style={{ marginBottom: 10 }}>
                  <Field label="المنشأة المُصدِرة">
                    <select className="inp" value={einvF.entity} onChange={e => setEinvF(f => ({ ...f, entity: e.target.value }))}>
                      {entityList(org).map(en => <option key={en.id} value={en.id}>{en.name}{en.taxNumber ? ' — ' + en.taxNumber : ' (بلا رقم ضريبي)'}</option>)}
                    </select>
                  </Field>
                </div>
              )}
              <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <button className={'btn sm' + (einvF.mode === 'gross' ? ' pri' : ' gh')} onClick={() => setEinvF(f => ({ ...f, mode: 'gross' }))}>المبلغ شامل الضريبة</button>
                <button className={'btn sm' + (einvF.mode === 'net' ? ' pri' : ' gh')} onClick={() => setEinvF(f => ({ ...f, mode: 'net' }))}>المبلغ قبل الضريبة</button>
              </div>
              <div className="grid g2" style={{ gap: 9 }}>
                <Field label={einvF.mode === 'gross' ? 'المبلغ شامل الضريبة (ر.س)' : 'المبلغ قبل الضريبة (ر.س)'}>
                  <input className="inp n" inputMode="decimal" value={einvF.amount} placeholder="0.00" onChange={e => setEinvF(f => ({ ...f, amount: e.target.value, closingId: '' }))} />
                </Field>
                <Field label="نسبة الضريبة"><input className="inp n" value={einvRate + '%'} disabled /></Field>
                <Field label="رقم الفاتورة (اختياري)"><input className="inp" value={einvF.invNo} placeholder={einvNo} onChange={e => setEinvF(f => ({ ...f, invNo: e.target.value }))} /></Field>
                <Field label="البيان"><input className="inp" value={einvF.desc} onChange={e => setEinvF(f => ({ ...f, desc: e.target.value }))} /></Field>
                <Field label="التاريخ"><input className="inp" type="date" value={einvF.date} onChange={e => setEinvF(f => ({ ...f, date: e.target.value }))} /></Field>
                <Field label="الوقت (اختياري)"><input className="inp" type="time" value={einvF.time} onChange={e => setEinvF(f => ({ ...f, time: e.target.value }))} /></Field>
                {einvIsStd ? (
                  <Field label="اختر العميل (من دفتر الشركاء)">
                    <PartyPick org={org} parties={einvCustomers} getKey={c => c.id} value={einvF.buyerId} showVat ariaLabel="عميل الفاتورة الإلكترونية" emptyLabel="— إدخال يدوي —" dataTag="einv"
                      onChange={_k => { const c = einvCustomers.find(x => x.id === _k); setEinvF(f => ({ ...f, buyerId: _k, buyer: c ? c.name : f.buyer, buyerVat: c ? (c.vatNo || c.tax || '') : f.buyerVat, buyerAddress: c ? (c.address || '') : f.buyerAddress })); }}>
                    <select className="inp" value={einvF.buyerId} onChange={e => { const c = einvCustomers.find(x => x.id === e.target.value); setEinvF(f => ({ ...f, buyerId: e.target.value, buyer: c ? c.name : f.buyer, buyerVat: c ? (c.vatNo || c.tax || '') : f.buyerVat, buyerAddress: c ? (c.address || '') : f.buyerAddress })); }}>
                      <option value="">— إدخال يدوي —</option>
                      {einvCustomers.map(c => <option key={c.id} value={c.id}>{c.name}{(c.vatNo || c.tax) ? ' — ' + (c.vatNo || c.tax) : ''}</option>)}
                    </select></PartyPick>
                  </Field>
                ) : (
                  <Field label="العميل (اختياري)"><input className="inp" value={einvF.buyer} placeholder="المبسّطة لا تتطلب بيانات العميل" onChange={e => setEinvF(f => ({ ...f, buyer: e.target.value }))} /></Field>
                )}
                <Field label="أو عبّئ المبلغ من إغلاق يوم">
                  <select className="inp" value={einvF.closingId} onChange={e => {
                    const id = e.target.value; const c = einvClosings.find(x => x.id === id);
                    setEinvF(f => ({ ...f, closingId: id, mode: 'gross', amount: c ? String(c.totalRevenue || 0) : f.amount, date: c ? (c.date || f.date) : f.date, desc: c ? ('مبيعات ' + (c.branchName || '')) : f.desc }));
                  }}>
                    <option value="">— بدون —</option>
                    {einvClosings.map(c => <option key={c.id} value={c.id}>{c.date} · {c.branchName || 'فرع'} · {money(c.totalRevenue || 0)}</option>)}
                  </select>
                </Field>
              </div>
              {einvIsStd && (
                <div className="grid g2" style={{ gap: 9, marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--line)' }}>
                  <Field label="اسم المشتري"><input className="inp" value={einvF.buyer} onChange={e => setEinvF(f => ({ ...f, buyer: e.target.value }))} placeholder="اسم المنشأة المشترية" /></Field>
                  <Field label="الرقم الضريبي للمشتري"><input className="inp n" value={einvF.buyerVat} onChange={e => setEinvF(f => ({ ...f, buyerVat: e.target.value }))} placeholder="15 رقمًا" /></Field>
                  <Field label="عنوان المشتري" style={{ gridColumn: 'span 2' }}><input className="inp" value={einvF.buyerAddress} onChange={e => setEinvF(f => ({ ...f, buyerAddress: e.target.value }))} placeholder="المدينة، الحي، الشارع، الرمز البريدي" /></Field>
                  {(() => { const bc = einvCustomers.find(x => x.id === einvF.buyerId); const sm = naMissing(einvEnt.na || (einvEnt.primary ? (org.company || {}).na : null)); const bm = bc ? naMissing(bc.na) : [];
                    return (sm.length || bm.length) ? <div style={{ gridColumn: 'span 2', fontSize: 10.5, color: 'var(--amber)', lineHeight: 1.7 }}>
                      {sm.length ? <div>⚠ العنوان الوطني للمنشأة البائعة ناقص ({sm.join('، ')}) — يُكمَل من الإعدادات ← بيانات المنشأة.</div> : null}
                      {bm.length ? <div>⚠ العنوان الوطني للعميل ناقص ({bm.join('، ')}) — يُكمَل من جهات الاتصال.</div> : null}
                    </div> : null; })()}
                </div>
              )}
            </div>

            <div className="card" style={{ textAlign: 'center' }}>
              <div className="card-t" style={{ marginBottom: 10, justifyContent: 'center' }}><QrCode size={15} color="var(--brass)" />المعاينة الحيّة</div>
              {einvReady ? (
                <>
                  <div id="einv-qr" style={{ display: 'inline-block', background: '#fff', padding: 10, borderRadius: 12, border: '1px solid var(--frame-o)' }}
                    dangerouslySetInnerHTML={{ __html: qrSvg(einvB64, { ecl: 1, px: 240 }) }} />
                  <div className="grid g3" style={{ gap: 8, marginTop: 12 }}>
                    <div style={{ background: 'var(--acc-soft)', border: '1px solid var(--frame-o)', borderRadius: 10, padding: '8px 6px' }}>
                      <div style={{ fontSize: 10.5, color: 'var(--dim)' }}>قبل الضريبة</div>
                      <div className="num" style={{ fontSize: 14, fontWeight: 800 }}>{money(einvCalc.net)}</div>
                    </div>
                    <div style={{ background: 'var(--acc-soft)', border: '1px solid var(--frame-o)', borderRadius: 10, padding: '8px 6px' }}>
                      <div style={{ fontSize: 10.5, color: 'var(--dim)' }}>الضريبة {einvRate}%</div>
                      <div className="num" style={{ fontSize: 14, fontWeight: 800, color: 'var(--brass-t)' }}>{money(einvCalc.vat)}</div>
                    </div>
                    <div style={{ background: 'var(--acc-soft)', border: '1px solid var(--frame-o)', borderRadius: 10, padding: '8px 6px' }}>
                      <div style={{ fontSize: 10.5, color: 'var(--dim)' }}>الإجمالي</div>
                      <div className="num" style={{ fontSize: 14, fontWeight: 800, color: 'var(--mint)' }}>{money(einvCalc.gross)}</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 12, textAlign: 'start', fontSize: 11.5, background: 'var(--ink3)', border: '1px solid var(--line)', borderRadius: 10, padding: '9px 11px', lineHeight: 1.9 }}>
                    <div><span style={{ color: 'var(--faint)' }}>البائع:</span> <b>{einvSeller || '—'}</b> · <span className="num">{einvSellerVat || '—'}</span></div>
                    {einvIsStd && <div><span style={{ color: 'var(--faint)' }}>المشتري:</span> <b>{einvF.buyer || '—'}</b>{einvF.buyerVat ? ' · ' : ''}<span className="num">{einvF.buyerVat}</span>{einvF.buyerAddress ? ' · ' + einvF.buyerAddress : ''}</div>}
                    <div><span style={{ color: 'var(--faint)' }}>النوع:</span> {einvIsStd ? 'فاتورة ضريبية (للمنشآت)' : 'فاتورة ضريبية مبسّطة (للأفراد)'} · رقم <span className="num">{einvNo}</span></div>
                  </div>
                  <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 12, flexWrap: 'wrap' }}>
                    <button className="btn pri" onClick={printEInv}><Printer size={14} />طباعة {einvIsStd ? 'الفاتورة الضريبية' : 'الفاتورة المبسّطة'}</button>
                    <button className="btn sm gh" onClick={() => setEinvRaw(v => !v)}>{einvRaw ? 'إخفاء' : 'إظهار'} سلسلة الترميز</button>
                  </div>
                  {einvRaw && <div data-einv-b64="1" style={{ marginTop: 10, fontFamily: 'monospace', fontSize: 10, wordBreak: 'break-all', direction: 'ltr', textAlign: 'left', background: 'var(--acc-soft)', border: '1px solid var(--frame-o)', borderRadius: 8, padding: 10 }}>{einvB64}</div>}
                </>
              ) : (
                <div className="empty" style={{ padding: '30px 10px' }}>{einvSellerVat ? 'أدخل مبلغ الفاتورة لتظهر المعاينة ورمز QR.' : 'أضف الرقم الضريبي للمنشأة أولًا (الإعدادات ← بيانات الشركة).'}</div>
              )}
            </div>
          </div>

          <div className="note">
            💡 <b>بشفافية:</b> <b>المبسّطة</b> للبيع للأفراد (B2C) بلا بيانات عميل؛ <b>الضريبية</b> للمنشآت (B2B) وتُظهر بيانات البائع والمشتري كاملة (اختر العميل من دفتر الشركاء — بياناته الضريبية تُملأ تلقائيًا). كلاهما بـ<b>رمز QR</b> للمرحلة الأولى. لا تُخزَّن هنا كسجل رسمي ولا تُرسَل للهيئة — الربط المعتمد للمرحلة الثانية (بوابة «فاتورة») يتطلب شهادة رقمية وربطًا رسميًا منفصلًا.
          </div>
        </div>
      )}

      {view === 'vatreg' && <VatRegisters org={org} ops={ops} say={say} />}
      {view === 'suprep' && <SupplierPurchReport org={org} ops={ops} say={say} />}
      {view === 'unbilled' && <Suppliers org={org} ops={ops} me={me} myBranches={org.branches || []} commit={commit} commitOrg={commitOrg} say={say} billOnly />}
      {view === 'zakat' && org.zakatV2 && org.zakatV2.on && <Zakat1445 org={org} me={me} commitOrg={commitOrg} say={say} periodBar={pbMoved ? null : periodBar} from={from} to={to} jeCard={zkJeOn(org) ? (zk) => <ZakatJeCard org={org} ops={ops} me={me} commit={commit} say={say} canPost={canPost} suggest={zk} toDate={to} /> : null}
        fig={{ equity: bsY.eqT, profit: Math.round((sum(A.accounts.filter(a => a.kind === 'rev'), a => balOf(a, fsAgg)) - sum(A.accounts.filter(a => a.kind === 'exp'), a => balOf(a, fsAgg))) * 100) / 100, ncl: bsY.nclT, cl: bsY.clT, ca: bsY.caT, nca: bsY.ncaT }} />}
      {view === 'zakat' && !(org.zakatV2 && org.zakatV2.on) && <ZakatNotice org={org} me={me} commitOrg={commitOrg} say={say} />}
      {view === 'zakat' && !(org.zakatV2 && org.zakatV2.on) && zkJeOn(org) && <ZakatJeCard org={org} ops={ops} me={me} commit={commit} say={say} canPost={canPost} suggest={null} toDate={to} />}   {/* v56.166: مع الحاسبة القديمة يُدخل المبلغ يدويًا */}
      {view === 'zakat' && !(org.zakatV2 && org.zakatV2.on) && (() => {
        const num = (s) => Number(String(s).replace(/[^\d.-]/g, '')) || 0;
        const capital = r2(accByCode['3101'] ? accByCode['3101'].balance : 0);
        const retained = r2(accByCode['3201'] ? accByCode['3201'].balance : 0);
        const netFixed = r2((accByCode['1701'] ? accByCode['1701'].balance : 0) + (accByCode['1791'] ? accByCode['1791'].balance : 0));
        const netProfit = r2(bsProfit); // v15: الربح غير المقفل فقط — يمنع ازدواج الاحتساب مع 3201 عند الإقفال السنوي
        const provisions = num(zkD.provisions), ltLoans = num(zkD.ltLoans), ltInvest = num(zkD.ltInvest);
        const additions = r2(capital + retained + provisions + ltLoans + netProfit);
        const deductions = r2(netFixed + ltInvest);
        let base = r2(additions - deductions);
        const floored = base < netProfit && netProfit > 0;
        if (floored) base = netProfit;
        base = r2(Math.max(base, 0));
        const rate = num(zkD.rate) || 2.5;
        const zakat = r2(base * rate / 100);
        // v15.1: نوع ملكية المنشأة — الزكاة على الحصة السعودية/الخليجية، وضريبة الدخل على الحصة الأجنبية
        const saudiShare = zkD.ownerType === 'foreign' ? 0 : (zkD.ownerType === 'mixed' ? Math.max(0, Math.min(100, num(zkD.saudiPct))) : 100);
        const foreignShare = r2(100 - saudiShare);
        const ownerLabel = zkD.ownerType === 'foreign' ? 'أجنبية بالكامل' : (zkD.ownerType === 'mixed' ? 'مختلطة' : 'سعودية/خليجية');
        const zakatDue = r2(zakat * saudiShare / 100);
        const incTaxRate = num(zkD.incomeTaxRate) || 20;
        const incTaxBase = r2(Math.max(0, netProfit));
        const incomeTax = r2(incTaxBase * foreignShare / 100 * incTaxRate / 100);
        const dueTotal = r2(zakatDue + incomeTax);
        const periodSub2 = (from || to) ? ((from || 'البداية') + ' ← ' + (to || today())) : 'كامل المدة حتى ' + today();
        const zkAdd = [['رأس المال (3101)', capital], ['الأرباح المبقاة (3201)', retained], ['المخصصات والاحتياطيات', provisions], ['القروض والالتزامات طويلة الأجل', ltLoans], ['صافي ربح الفترة (غير المقفل)', netProfit]];
        const zkDed = [['صافي الأصول الثابتة (1701/1791)', netFixed], ['الاستثمارات طويلة الأجل', ltInvest]];
        const saveZakat = async () => { if (await commitOrg(d => ({ ...d, zakatCfg: { rate, provisions, ltLoans, ltInvest, ownerType: zkD.ownerType, saudiPct: num(zkD.saudiPct), incomeTaxRate: incTaxRate } }), { actionType: 'update', targetType: 'tax_settings', targetId: 'zakatCfg', need: 'edit', title: 'حفظ إعداد الزكاة والضريبة', details: ownerLabel + ' · زكاة ' + rate + '% · دخل ' + incTaxRate + '%' }) === false) return; say('حُفظ الإعداد ✓'); };
        const zkTable = () => [['البند', 'المبلغ'], ['الإضافات (مصادر التمويل)', ''], ...zkAdd, ['إجمالي الإضافات', additions], ['المخصومات', ''], ...zkDed, ['إجمالي المخصومات', deductions], ['وعاء الزكاة', base], ['نسبة الزكاة %', rate], ['الزكاة على كامل الوعاء', zakat], ['نوع الملكية', ownerLabel], ['الحصة السعودية %', saudiShare], ['الزكاة المستحقة (حصة سعودية)', zakatDue], ['الحصة الأجنبية %', foreignShare], ['نسبة ضريبة الدخل %', incTaxRate], ['ضريبة الدخل المستحقة', incomeTax], ['الإجمالي المستحق (زكاة + دخل)', dueTotal]];
        const exportZakatXlsx = () => { try { const blob = makeXlsx([{ name: 'حاسبة الزكاة', rows: zkTable() }]); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'حاسبة_الزكاة.xlsx'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1500); say('نُزّلت حاسبة الزكاة (Excel) ✓'); } catch (e) { say('تعذّر توليد Excel', 'no'); } };
        const printZakat = () => {
          const rws = (arr) => arr.map(x => `<tr><td>${_xe(x[0])}</td><td class="n">${money(x[1])}</td></tr>`).join('');
          printA4(org, 'حاسبة الزكاة — وعاء مصادر الأموال', 'الفترة: ' + periodSub2 + ' · النسبة ' + rate + '%',
            `<table><thead><tr><th>الإضافات (مصادر التمويل)</th><th class="n">المبلغ</th></tr></thead><tbody>${rws(zkAdd)}<tr class="tot"><td>إجمالي الإضافات</td><td class="n">${money(additions)}</td></tr></tbody></table>
            <table><thead><tr><th>المخصومات</th><th class="n">المبلغ</th></tr></thead><tbody>${rws(zkDed)}<tr class="tot"><td>إجمالي المخصومات</td><td class="n">${money(deductions)}</td></tr></tbody></table>
            <table><tbody><tr class="tot"><td>وعاء الزكاة${floored ? ' (رُفع لصافي الربح)' : ''}</td><td class="n">${money(base)}</td></tr>
            <tr><td>الزكاة على كامل الوعاء (${rate}%)</td><td class="n">${money(zakat)}</td></tr>
            <tr><td>نوع الملكية</td><td class="n">${_xe(ownerLabel)}${zkD.ownerType !== 'saudi' ? ` (${saudiShare}% سعودي · ${foreignShare}% أجنبي)` : ''}</td></tr>
            ${saudiShare > 0 ? `<tr class="tot"><td>الزكاة المستحقة${saudiShare < 100 ? ` — حصة سعودية (${saudiShare}%)` : ''}</td><td class="n">${money(zakatDue)}</td></tr>` : ''}
            ${foreignShare > 0 ? `<tr class="tot"><td>ضريبة الدخل — حصة أجنبية (${foreignShare}% × ${incTaxRate}%)</td><td class="n">${money(incomeTax)}</td></tr>` : ''}
            <tr class="tot"><td>الإجمالي المستحق (زكاة + ضريبة دخل)</td><td class="n">${money(dueTotal)}</td></tr></tbody></table>
            <div class="box" style="margin-top:12px;font-size:10px;color:#777">تقدير استرشادي: الزكاة (2.5% على الحصة السعودية/الخليجية) وضريبة الدخل (على الحصة الأجنبية) بطريقة «مصادر الأموال». الإقرار الرسمي للهيئة يخضع لضوابط تفصيلية. راجع محاسبك.</div>`) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
        };
        return (
          <div className="grid" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{pbMoved ? null : periodBar}<span className="badge b-dim">الفترة: {periodSub2}</span></div>
              <div className="row" style={{ gap: 8 }}><button className="btn sm" onClick={printZakat}><Printer size={13} />طباعة</button><button className="btn sm" onClick={exportZakatXlsx}><Download size={13} />Excel</button></div>
            </div>
            <div className="grid g3">
              <Kpi label="الزكاة المستحقة (تقديري)" value={saudiShare > 0 ? money(zakatDue) : 'غير مطبّقة'} sub={saudiShare === 100 ? ('ملكية سعودية/خليجية · وعاء ' + money(base)) : (saudiShare > 0 ? ('على حصة ' + saudiShare + '% · وعاء ' + money(base)) : 'منشأة أجنبية — ضريبة دخل')} icon={Landmark} color="#4FB286" />
              <Kpi label="ضريبة الدخل المستحقة (تقديري)" value={foreignShare > 0 ? money(incomeTax) : 'غير مطبّقة'} sub={foreignShare > 0 ? ('حصة ' + foreignShare + '% × ' + incTaxRate + '% من صافي الربح') : 'لا حصة أجنبية'} icon={Receipt} color="#5B93C4" />
              <Kpi label="الإجمالي المستحق" value={money(dueTotal)} sub="زكاة + ضريبة دخل" icon={CircleDollarSign} color="#D9A83E" />
            </div>
            <div className="grid g2" style={{ alignItems: 'start' }}>
              <div className="card">
                <div className="card-t" style={{ marginBottom: 8 }}><FileText size={15} color="var(--brass)" />ورقة عمل وعاء الزكاة</div>
                <div className="tw"><table className="tb"><tbody>
                  <tr style={{ fontWeight: 800, background: 'rgba(79,178,134,.06)' }}><td colSpan={2}>الإضافات (مصادر التمويل)</td></tr>
                  {zkAdd.map((x, i) => <tr key={'a' + i}><td>{x[0]}</td><td className="num" style={{ textAlign: 'end' }}>{money(x[1])}</td></tr>)}
                  <tr style={{ fontWeight: 700 }}><td>إجمالي الإضافات</td><td className="num" style={{ textAlign: 'end' }}>{money(additions)}</td></tr>
                  <tr style={{ fontWeight: 800, background: 'rgba(217,84,77,.06)' }}><td colSpan={2}>المخصومات</td></tr>
                  {zkDed.map((x, i) => <tr key={'d' + i}><td>{x[0]}</td><td className="num" style={{ textAlign: 'end' }}>({money(x[1])})</td></tr>)}
                  <tr style={{ fontWeight: 700 }}><td>إجمالي المخصومات</td><td className="num" style={{ textAlign: 'end' }}>({money(deductions)})</td></tr>
                  <tr style={{ fontWeight: 900, background: 'rgba(200,162,74,.08)' }}><td>وعاء الزكاة{floored ? ' (رُفع لصافي الربح)' : ''}</td><td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)', fontSize: 14 }}>{money(base)}</td></tr>
                  <tr style={{ fontWeight: 700 }}><td>الزكاة على كامل الوعاء ({rate}%)</td><td className="num" style={{ textAlign: 'end', color: 'var(--dim)', fontSize: 13 }}>{money(zakat)}</td></tr>
                  <tr><td>نوع الملكية</td><td className="num" style={{ textAlign: 'end' }}>{ownerLabel}{zkD.ownerType !== 'saudi' ? ' (' + saudiShare + '% سعودي · ' + foreignShare + '% أجنبي)' : ''}</td></tr>
                  {saudiShare > 0 && <tr style={{ fontWeight: 900, background: 'rgba(79,178,134,.08)' }}><td>الزكاة المستحقة{saudiShare < 100 ? ' — حصة الملكية السعودية (' + saudiShare + '%)' : ''}</td><td className="num" style={{ textAlign: 'end', color: 'var(--mint)', fontSize: 14 }}>{money(zakatDue)}</td></tr>}
                  {foreignShare > 0 && <tr style={{ fontWeight: 900, background: 'rgba(91,147,196,.08)' }}><td>ضريبة الدخل المستحقة — الحصة الأجنبية ({foreignShare}% × {incTaxRate}%)</td><td className="num" style={{ textAlign: 'end', color: 'var(--sky)', fontSize: 14 }}>{money(incomeTax)}</td></tr>}
                  {foreignShare > 0 && saudiShare > 0 && <tr style={{ fontWeight: 900, background: 'rgba(200,162,74,.08)' }}><td>الإجمالي المستحق (زكاة + ضريبة دخل)</td><td className="num" style={{ textAlign: 'end', color: 'var(--brass-t)', fontSize: 14 }}>{money(dueTotal)}</td></tr>}
                </tbody></table></div>
              </div>
              <div className="card">
                <div className="card-t" style={{ marginBottom: 10 }}><Settings size={15} color="var(--brass)" />بنود يدوية وإعداد</div>
                {canEdit ? <>
                  <div className="grid g2" style={{ gap: 9, marginBottom: 9 }}>
                    <Field label="نوع ملكية المنشأة"><select className="inp sel" value={zkD.ownerType} onChange={e => setZkD(s => ({ ...s, ownerType: e.target.value }))}>
                      <option value="saudi">سعودية/خليجية — زكاة كاملة</option>
                      <option value="mixed">مختلطة — زكاة + ضريبة دخل</option>
                      <option value="foreign">أجنبية بالكامل — ضريبة دخل فقط</option>
                    </select></Field>
                    {zkD.ownerType === 'mixed' && <Field label="نسبة الملكية السعودية/الخليجية %"><input className="inp n" inputMode="decimal" value={zkD.saudiPct} onChange={e => setZkD(s => ({ ...s, saudiPct: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>}
                    {zkD.ownerType !== 'saudi' && <Field label="نسبة ضريبة الدخل %"><input className="inp n" inputMode="decimal" value={zkD.incomeTaxRate} onChange={e => setZkD(s => ({ ...s, incomeTaxRate: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>}
                  </div>
                  <div className="grid g2" style={{ gap: 9 }}>
                    <Field label="المخصصات والاحتياطيات"><input className="inp n" inputMode="decimal" value={zkD.provisions} placeholder="0" onChange={e => setZkD(s => ({ ...s, provisions: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
                    <Field label="قروض والتزامات طويلة الأجل"><input className="inp n" inputMode="decimal" value={zkD.ltLoans} placeholder="0" onChange={e => setZkD(s => ({ ...s, ltLoans: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
                    <Field label="الاستثمارات طويلة الأجل"><input className="inp n" inputMode="decimal" value={zkD.ltInvest} placeholder="0" onChange={e => setZkD(s => ({ ...s, ltInvest: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
                    <Field label="نسبة الزكاة %"><input className="inp n" inputMode="decimal" value={zkD.rate} onChange={e => setZkD(s => ({ ...s, rate: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
                  </div>
                  <button className="btn pri" style={{ marginTop: 10 }} onClick={saveZakat}><Check size={14} />حفظ الإعداد</button>
                </> : <div className="note">تعديل بنود الزكاة صلاحية للإدارة/المالية. البنود المشتقة من الحسابات تظهر تلقائيًا.</div>}
                <InfoNote t="بنود يدوية وإعداد" className="note" style={{ marginTop: 10 }}>البنود المشتقة (رأس المال، الأرباح المبقاة، الأصول الثابتة، صافي الربح) تأتي من قيودك تلقائيًا. أضِف يدويًا ما لا يظهر في الحسابات (قروض/استثمارات/مخصصات).</InfoNote>
              </div>
            </div>
            <div className="note">⚠️ <b>بشفافية:</b> حاسبة <b>استرشادية</b> بطريقة «مصادر الأموال». تُطبَّق حسب <b>نوع الملكية</b>: الزكاة (2.5%) على الحصة السعودية/الخليجية، و<b>ضريبة الدخل</b> (20% افتراضيًا) على الحصة الأجنبية من صافي الربح. المنشأة الأجنبية بالكامل تخضع لضريبة الدخل فقط، والسعودية للزكاة فقط. ليست إقرارًا رسميًا — الوعاء الرسمي يخضع لضوابط الهيئة، والوعاء لا يقل عن صافي الربح المعدّل (طُبّق تلقائيًا). راجِع محاسبك.</div>
            {(whtOn(org) || whtCanEdit(me)) && <WhtCard org={org} ops={ops} me={me} commitOrg={commitOrg} say={say} />}
          </div>
        );
      })()}

      {view === 'ast' && (
        <div className="grid" style={{ gap: 12 }}>
          {ppOn(org) && <PrepaidCard org={org} ops={ops} A={A} me={me} commit={commit} say={say} canPost={canPost} />}
          {impOn(org) && <ImpairCard org={org} ops={ops} A={A} me={me} commit={commit} say={say} canPost={canPost} />}
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="grid g3" style={{ flex: 1, minWidth: 280 }}>
              <Kpi label="تكلفة الأصول القائمة" value={money(sum(A.assetRows.filter(a => !a.disposed), a => a.cost))} sub={A.assetRows.filter(a => !a.disposed).length + ' أصلاً قائماً' + (A.assetRows.some(a => a.disposed) ? ' · ' + A.assetRows.filter(a => a.disposed).length + ' مُستبعَد' : '')} icon={Building2} color="#D9A83E" />
              <Kpi label="مجمّع الإهلاك" value={money(sum(A.assetRows.filter(a => !a.disposed), a => a.accum))} sub="قسط ثابت شهري تلقائي" icon={TrendingDown} color="#E0A458" />
              <Kpi label="القيمة الدفترية" value={money(sum(A.assetRows.filter(a => !a.disposed), a => a.book))} sub="للأصول القائمة (التكلفة − المجمّع)" icon={Scale} color="#4FB286" />
            </div>
            <div className="row" style={{ gap: 8, alignSelf: 'flex-start' }}>
              <button className="btn sm" onClick={printAST}><Printer size={13} />طباعة السجل</button>
              {canPost && <button className="btn pri" onClick={() => setAstF({ name: '', cost: '', buyDate: today(), lifeYears: '5', fund: '1201', note: '' })}><Plus size={14} />أصل جديد</button>}
            </div>
          </div>
          {faCatOn(org) && <FaRoll org={org} ops={ops} A={A} commitOrg={commitOrg} say={say} canEdit={canEdit} />}
          {(faCwipOn(org) || (org.cwip || []).length > 0) && <CwipCard org={org} ops={ops} A={A} commitOrg={commitOrg} say={say} canEdit={canEdit && faCwipOn(org)} />}
          <div className="card">
            <div className="tw">
              <table className="tb">
                <thead><tr><th>الأصل</th><th>الشراء</th><th style={{ textAlign: 'end' }}>التكلفة</th><th style={{ textAlign: 'end' }}>القسط الشهري</th><th style={{ textAlign: 'end' }}>المجمّع</th><th style={{ textAlign: 'end' }}>الدفترية</th><th>الحالة</th><th /></tr></thead>
                <tbody>
                  {A.assetRows.map(a => (
                    <tr key={a.id} style={a.disposed ? { opacity: .62 } : null}>
                      <td style={{ fontWeight: 600, fontSize: 12.5 }}>{a.name}<div style={{ fontSize: 9.5, color: 'var(--faint)' }}>{faCatOn(org) ? <span data-fa-catlbl style={{ color: faCatOf(org, a) ? 'var(--dim)' : 'var(--amber)' }}>{(faCatOf(org, a) || { ar: 'غير مصنّف' }).ar} · </span> : null}{faCatOn(org) && faLeaseWarn(org, a) ? <span style={{ color: 'var(--amber)' }} title={faLeaseWarn(org, a)}>⚠ الإيجار · </span> : null}{a.lifeYears} سنة · {depMethod(a) !== 'sl' ? DEP_METHODS[depMethod(a)].ar + ' · ' : ''}{Number(a.salvage) > 0 ? 'متبقية ' + money(a.salvage) + ' · ' : ''}{a.fund === 'none' ? 'بلا قيد شراء (مسجل سابقاً)' : 'التمويل: ' + ((({ '1101': 'الخزينة', '1201': 'البنك', '3101': 'افتتاحي', '1790': 'مشروع تحت التنفيذ' })[a.fund]) || '')}</div></td>
                      <td className="num" style={{ fontSize: 11 }}>{a.buyDate}</td>
                      <td className="num" style={{ textAlign: 'end' }}>{money(a.cost)}</td>
                      <td className="num" style={{ textAlign: 'end' }}>{money(a.monthly)}</td>
                      <td className="num" style={{ textAlign: 'end', color: 'var(--amber)' }}>{money(a.accum)}</td>
                      <td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{a.disposed ? '—' : money(a.book)}</td>
                      <td>{a.disposed
                        ? <span className="badge b-dim" title={'بيع ' + money(a.salePrice) + ' بتاريخ ' + a.disposedDate}>مُستبعَد · {a.disposedDate}{Math.abs(a.gain) >= 0.005 ? <b style={{ marginInlineStart: 4, color: a.gain > 0 ? 'var(--mint)' : 'var(--rose)' }}>{a.gain > 0 ? 'ربح ' : 'خسارة '}{money(Math.abs(a.gain))}</b> : ''}</span>
                        : a.done ? <span className="badge b-dim">مُهلك بالكامل</span> : <span className="badge b-mint">قيد الإهلاك · {a.monthsDone}/{a.nM} شهراً</span>}</td>
                      <td><div className="row" style={{ gap: 5, justifyContent: 'flex-end' }}>{canEdit && (a.disposed
                        ? <button className="btn sm gh" onClick={() => undoDispose(a.id)}>تراجع</button>
                        : <>
                          <button className="btn sm gh" onClick={() => setAstF({ ...a, cost: String(a.cost), lifeYears: String(a.lifeYears) })}>تعديل</button>
                          {faRevOn(org) && a.fund !== 'none' && Number(a.cost) > 0 && <button className="btn sm gh" data-fa-revbtn onClick={() => setRevA(a.id)}>مراجعة التقدير{a.revs && a.revs.length ? ' (' + a.revs.length + ')' : ''}</button>}
                          {a.fund !== 'none' && <button className="btn sm" onClick={() => setDspF({ id: a.id, name: a.name, disposedDate: today(), salePrice: '', saleFund: '1201' })}>بيع/استبعاد</button>}
                        </>)}</div></td>
                    </tr>
                  ))}
                  {A.assetRows.length === 0 && <tr><td colSpan={8}><div className="empty">سجّل أصولك الثابتة (معدات المطبخ، الأثاث، السيارات…) لتتولد قيود شرائها وإهلاكها تلقائياً.</div></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="note" style={{ marginTop: 10 }}>{faRevOn(org) ? <span data-fa-note>يبدأ الإهلاك من شهر الجاهزية للاستخدام إن سُجّل، وإلا من الشهر التالي للشراء، ويتوقف باكتمال العمر — قيد مجمّع واحد شهرياً. تغيير العمر أو القيمة المتبقية أو الطريقة بعد بدء الإهلاك من «مراجعة التقدير» بأثر لاحق فلا تتغير الأشهر الماضية. </span> : 'الإهلاك قسط ثابت يبدأ من الشهر التالي للشراء ويتوقف باكتمال العمر — قيد مجمّع واحد شهرياً في اليومية. تعديل الأصل يعيد اشتقاق إهلاكه كاملاً (القيود محسوبة لا مخزنة). '}<b style={{ color: 'var(--brass-t)' }}>البيع/الاستبعاد</b>: يتوقف الإهلاك عند شهر البيع، ويتولّد قيد إقفال متوازن يُخرج الأصل ومجمّعه ويحتسب الفرق مع سعر البيع ربحًا (4201) أو خسارة (5801) تلقائيًا.</div>
          </div>
        </div>
      )}

      {view === 'docno' && viewOK('docno') && (ROLES[(me || {}).role] || {}).admin && <DocNoCard org={org} me={me} commitOrg={commitOrg} say={say} />}   {/* v56.344 اختصار ترقيم المستندات */}
      {view === 'docno' && !(ROLES[(me || {}).role] || {}).admin && <div className="card note" data-docno-noadmin>ترقيم المستندات يضبطه المدير العام أو مدير النظام.</div>}
      {view === 'mizan' && viewOK('mizan') && <MizanMerge org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} A={A} />}
      {view === 'bank' && (
        <div className="grid" style={{ gap: 12 }}>
          {stmtRulesOn(org) && canPost && <StmtRules org={org} accs={accOpts} commitOrg={commitOrg} say={say} isOwner={jeOwner(me)} journal={ops.journalManual} />}
          {brBanks.length > 0 && (
            <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="lbl" style={{ margin: 0 }}>البنك محل التسوية:</span>
              <select className="sel" style={{ width: 'auto' }} value={brAcc} onChange={e => setBrAcc(e.target.value)}>
                <option value="1201">البنك التجميعي (1201)</option>
                {brBanks.map(bb => <option key={bb.code} value={bb.code}>{bb.name} ({bb.code})</option>)}
              </select>
            </div>
          )}
          {/* ═══ v16.7: وسيط الشبكة تحت التسوية ═══ */}
          <div className="card" style={{ background: 'rgba(200,162,74,.05)', borderColor: 'var(--frame)' }}>
            <div className="card-h" style={{ marginBottom: 6 }}>
              <div className="card-t" style={{ fontSize: 14 }}><ArrowLeftRight size={15} color="var(--brass)" />وسيط الشبكة تحت التسوية{pcCfgUi.enabled ? '' : ' — غير مفعّل'}</div>
              {pcCfgUi.enabled && <span className="badge b-mint">مفعّل من {pcCfgUi.from}</span>}
            </div>
            <div className="note" style={{ marginBottom: 10 }}>
              عند التفعيل: مبيعات <b>الشبكة</b> تُقيَّد في حساب وسيط لكل بنك بدل دخول البنك مباشرة (لأن البنك يسوّيها
              بعد يوم أو أكثر وبخصم رسومه)، ثم <b>تُقفل في البنك من هنا عند المطابقة</b> مع الكشف. النقد والتحويل
              البنكي المباشر لا يتغيّران، والتاريخ الأقدم من شهر السريان يبقى كما هو تمامًا.
            </div>
            {canEditMe && (
              <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <label className="row" style={{ gap: 7, cursor: 'pointer' }}>
                  <input type="checkbox" checked={pcF.enabled} onChange={e => setPcF(f => ({ ...f, enabled: e.target.checked }))} />
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>تفعيل وسيط الشبكة</span>
                </label>
                <Field label="يسري من شهر" style={{ width: 160, marginBottom: 0 }}>
                  <input type="month" className="inp" value={pcF.from} onChange={e => setPcF(f => ({ ...f, from: e.target.value }))} />
                </Field>
                <button className="btn pri" onClick={savePc}><Check size={14} />حفظ الإعداد</button>
              </div>
            )}
            {pcCfgUi.enabled && (
              <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <span className="badge b-brass">رصيد وسيط {bankLabel(brAcc)}: <span className="num">{money(clrBal)}</span> ر.س</span>
                {clrBal > 0.009 && <span className="badge b-amber">شبكة لم يسوّها البنك بعد — طابِق ثم أقفِل أدناه</span>}
                {Math.abs(clrBal) <= 0.009 && <span className="badge b-mint">الوسيط مُقفل بالكامل ✓</span>}
              </div>
            )}
          </div>

          {/* ═══ v16.7: رفع كشف البنك والمطابقة الآلية ═══ */}
          {canPost && (
            <div className="card">
              <div className="card-t" style={{ marginBottom: 8 }}><FileBarChart size={15} color="var(--brass)" />مطابقة كشف {bankLabel(brAcc)} — ارفع الملف واعرف الفارق أين</div>
              <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <Field label="شهر المطابقة" style={{ width: 150, marginBottom: 0 }}>
                  <input type="month" className="inp" value={stMonth} onChange={e => { setStMonth(e.target.value); setStMatch(null); }} />
                </Field>
                <div>
                  <input type="file" accept=".csv,.xlsx,.sta,.mt940,.940,.txt,text/csv,text/plain" style={{ display: 'none' }} id="stfile" onChange={stPick} />
                  <button className="btn" onClick={() => document.getElementById('stfile').click()}><Download size={14} />رفع كشف البنك (Excel / CSV / MT940)</button>
                </div>
                {stF && <span className="badge b-dim" style={{ direction: 'ltr' }}>{stF.name}</span>}
                {stF && <button className="btn pri" onClick={stRun}><Scale size={14} />مطابقة الشبكة</button>}
                {stF && <button className="btn" onClick={stFull}><Scale size={14} />مطابقة شاملة لكل الحركات</button>}
              </div>
              {stScan && stDateNotes(stScan).length > 0 && <div className="cf-notes" style={{ marginTop: 8 }} data-st-notes="1">{stDateNotes(stScan).map((n, i) => <div key={i} className="cf-note warn"><span className={'badge ' + (n.kind === 'bad' ? 'b-rose' : 'b-amber')}>{n.kind === 'bad' ? 'سطور مرفوضة' : 'تنبيه'}</span><span>{n.msg}</span></div>)}</div>}
              {stF && stRng && stRng.n > 0 && stMonthOk(stMonth) && !stRng.months[stMonth] && (() => { const ks = Object.keys(stRng.months).sort(), last = ks[ks.length - 1]; return (
                <div className="note" style={{ marginTop: 8, color: 'var(--amber)' }} data-st-month-warn>⚠ لا توجد حركات في الكشف لشهر {stMonth} — الكشف يغطي من {stRng.min} إلى {stRng.max}.
                  <button className="btn sm" style={{ marginInlineStart: 8, minHeight: 36 }} onClick={() => { setStMonth(last); setStMatch(null); setFullM(null); }} data-st-month-go>انتقل إلى {last}</button></div>); })()}
              {stF && stF.map && stF.map.ambig && stF.map.ambig.length > 0 && !stF.confirmed && (
                <div className="note" style={{ marginTop: 8, border: '1px solid var(--amber)', padding: 10, borderRadius: 10 }} data-st-ambig>
                  <b>أكّد ربط الأعمدة المستنتج من الترويسة:</b>
                  {stF.map.ambig.map(k => <div key={k} style={{ marginTop: 4 }}>«{String((stF.grid[stF.map.start - 1] || [])[stF.map[k]] ?? '')}» (العمود {stF.map[k] + 1}) ← <b>{k === 'credit' ? 'إيداع (دائن: يزيد الرصيد)' : 'سحب (مدين: ينقص الرصيد)'}</b></div>)}
                  <div className="hint">قد يختلف الاتجاه بين منظور البنك ومنظورك؛ إن كان معكوسًا فلا تؤكّد وحدّد الأعمدة يدويًا. التأكيد لهذا الملف فقط.</div>
                  <button className="btn sm pri" style={{ marginTop: 6, minHeight: 36 }} onClick={() => setStF(f => ({ ...f, confirmed: true }))} data-st-ambig-ok>أؤكد الربط</button></div>)}
              {stF && (!stF.auto || stF.manual || (stF.map && stF.map.ambig && stF.map.ambig.length > 0)) && (
                <div style={{ marginTop: 10, padding: 10, borderRadius: 10, border: '1px dashed var(--line-g)' }}>
                  <div className="lbl">لم أتعرّف على أعمدة الكشف تلقائيًا — حدّدها يدويًا (رقم العمود يبدأ من 1 يمينًا في الملف):</div>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {[['date', 'عمود التاريخ'], ['credit', 'عمود الإيداع (دائن)'], ['debit', 'عمود السحب (مدين)'], ['amount', 'أو عمود المبلغ'], ['desc', 'عمود الوصف (اختياري)']].map(([k, lb]) => (
                      <Field key={k} label={lb} style={{ width: 140, marginBottom: 0 }}>
                        <select className="sel" value={stF.map[k]} onChange={e => setStF(s => { const { ambig, ...rest } = s.map; return { ...s, manual: true, confirmed: false, map: { ...rest, [k]: Number(e.target.value) } }; })}   /* تعديل يدوي ⇒ يسقط الاستنتاج الغامض وتأكيده */>
                          <option value={-1}>—</option>
                          {(stF.grid[0] || []).map((_, ci) => <option key={ci} value={ci}>عمود {ci + 1}{stF.grid[stF.map.start] ? ' · ' + String(stF.grid[stF.map.start][ci] ?? '').slice(0, 14) : ''}</option>)}
                        </select>
                      </Field>
                    ))}
                    <Field label="أول صف بيانات" style={{ width: 110, marginBottom: 0 }}>
                      <input className="inp n" inputMode="numeric" value={stF.map.start + 1} onChange={e => setStF(s => { const { ambig, ...rest } = s.map; return { ...s, manual: true, confirmed: false, map: { ...rest, start: Math.max(0, (Number(e.target.value) || 1) - 1) } }; })} />
                    </Field>
                  </div>
                </div>
              )}
              {fullM && (
                <div style={{ marginTop: 12 }}>
                  <div className="grid g4" style={{ gap: 9 }}>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>حركات الكشف — {fullM.month}</span><span className="num">{fullM.bank}</span></div>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>تطابقت{fullM.groups ? ' (منها يدويًا ' + fullM.groups.length + ')' : ' تلقائيًا'}</span><span className="num" style={{ color: 'var(--mint)' }}>{fullM.matched.length + (fullM.groups ? fullM.groups.length : 0)}</span></div>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>رصيد الدفتر آخر الشهر</span><span className="num">{money(fullM.bookEnd)}</span></div>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>رصيد الكشف المتوقع</span><span className="num" style={{ color: 'var(--brass)' }}>{money(fullM.expStmt)}</span></div>
                  </div>
                  {stF && stF.mt940 && stF.mt940.close && (() => { const d = Math.round((stF.mt940.close.amount - fullM.expStmt) * 100) / 100; const ok = Math.abs(d) < 0.01; return (
                    <div className="mono-b" style={{ marginTop: 8, borderColor: ok ? 'rgba(79,178,134,.5)' : 'rgba(217,84,77,.5)' }}>
                      <span style={{ fontSize: 11.5 }}>الرصيد الختامي من البنك ({stF.mt940.close.date}{stF.mt940.close.date.slice(0, 7) !== fullM.month ? ' — تأكد أن الكشف لشهر ' + fullM.month : ''})</span>
                      <span className="num" style={{ color: ok ? 'var(--mint)' : 'var(--rose)' }}>{money(stF.mt940.close.amount)} {ok ? '— التسوية مكتملة ✓' : '— الفرق ' + money(d)}</span>
                    </div>); })()}
                  <InfoNote t="مطابقة كشف البنك" className="note" style={{ marginTop: 6 }}>قارن «رصيد الكشف المتوقع» برصيد آخر يوم في كشفك: إن تساويا فالتسوية مكتملة. الفرق يعني سطرًا غير مقروء أو قيدًا بمبلغ مختلف.</InfoNote>
                  {(() => { const R = recStmt(fullM); const ln = (a, v, b) => <div className={'rp-box' + (b ? ' tot' : '')}><span className="rp-l">{a}</span><span className="rp-v"><b className="num" dir="ltr">{v == null ? '—' : money(v)}</b></span></div>; return (
                    <div className="card" style={{ marginTop: 10 }}>
                      <div className="card-h"><div className="card-t"><FileText size={15} color="var(--brass)" />مذكرة التسوية البنكية — {fullM.month}</div>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><button className="btn sm" onClick={printRec}><Printer size={13} />طباعة</button>{canPost && <button className="btn sm pri" onClick={saveRec}>{brV ? 'حفظ للاعتماد' : 'حفظ واعتماد'}</button>}</div></div>
                      <Field label={'رصيد كشف البنك في ' + monthEnd(fullM.month) + (R.src === 'MT940' ? ' (من MT940)' : '')}><input className="inp n" inputMode="decimal" value={stmtEnd !== '' ? stmtEnd : (R.bank != null ? String(R.bank) : '')} placeholder="من آخر سطر في الكشف" onChange={e => setStmtEnd(e.target.value)} /></Field>
                      {fullM.ctx && (() => { const op = stmtOpen !== '' ? stmtOpen : (stF && stF.mt940 && stF.mt940.open ? String(stF.mt940.open.amount) : ''); const g = brOpenGap(fullM.ctx, fullM.month, op); return (<div data-br-v2>
                        <Field label={'رصيد أول الكشف (للمقارنة بختام تسوية ' + (fullM.ctx.lastMonth || 'سابقة') + ')'}><input className="inp n" inputMode="decimal" aria-label="رصيد أول الكشف" value={op} placeholder={fullM.ctx.lastStmt != null ? 'ختام آخر تسوية ' + money(fullM.ctx.lastStmt) : 'لا تسوية سابقة'} onChange={e => setStmtOpen(e.target.value)} /></Field>
                        {g != null && <div className={'note'} data-br-open style={{ color: Math.abs(g) < 0.01 ? 'var(--mint)' : 'var(--rose)' }}>{Math.abs(g) < 0.01 ? '✓ الكشف متصل: أوله يساوي ختام تسوية ' + fullM.ctx.lastMonth : '⚠ أول الكشف يختلف عن ختام تسوية ' + fullM.ctx.lastMonth + ' بمبلغ ' + money(g) + ' — كشف ناقص أو تسوية سابقة خاطئة'}</div>}
                        {(fullM.carriedBook + fullM.carriedBank) > 0 && <div className="note" data-br-carry>حُمل من تسوية {fullM.ctx.lastMonth}: بنود مقيدة معلقة {fullM.carriedBook}، وحركات كشف غير مقيدة {fullM.carriedBank}.</div>}
                        {fullM.gone.length > 0 && <div className="note" style={{ color: 'var(--amber)' }}>{fullM.gone.length} بند معلق في التسوية السابقة لم يعد في الدفاتر (حُذف أو عُكس).</div>}
                      </div>); })()}
                      <div className="rp-boxes">{ln('الرصيد حسب كشف البنك', R.bank)}{ln('يضاف: إيداعات مقيدة لم تظهر في الكشف', R.dit)}{ln('يطرح: مدفوعات/شيكات مقيدة لم تُصرف', R.oc)}{ln('الرصيد المعدّل حسب البنك', R.adjBank, 1)}
                        {ln('الرصيد حسب الدفاتر', fullM.bookEnd)}{ln('يضاف: إيداعات في الكشف غير مقيدة', R.bin)}{ln('يطرح: سحوبات ورسوم في الكشف غير مقيدة', R.bout)}{ln('الرصيد المعدّل حسب الدفاتر', R.adjBook, 1)}
                        <div className={'rp-box tot'} style={{ color: R.diff == null ? 'inherit' : Math.abs(R.diff) < 0.01 ? 'var(--mint)' : 'var(--rose)' }}><span className="rp-l">الفرق</span><span className="rp-v"><b className="num" dir="ltr">{R.diff == null ? 'أدخل رصيد الكشف' : Math.abs(R.diff) < 0.01 ? 'صفر — التسوية مكتملة ✓' : money(R.diff)}</b></span></div></div>
                    </div>); })()}
                  {stmtRulesOn(org) && canPost && fullM.bankUn.length > 1 && (() => { const G = stmtGroups(fullM.bankUn).filter(g => g.n > 1); return G.length ? (
                    <div className="card" style={{ marginTop: 10 }} data-stmt-groups>
                      <div className="card-h"><div className="card-t">أنواع الحركات غير المقيّدة ({G.length}) — جهّز قيود النوع كاملًا بتأكيد واحد</div></div>
                      <div className="hint">يُجمَع ما له بيان متشابه (الأرقام تُتجاهل). الحساب المقترح من قواعدك أو من قيودك السابقة؛ بلا اقتراح تختاره أنت. لا يُرحَّل شيء قبل تأكيدك، وتمر القيود بالاعتماد القائم.</div>
                      <div data-stmt-groups-list>
                        {G.slice(0, 40).map(g => { const first = fullM.bankUn.find(y => y.i === g.idx[0]); const S = (first && stKinds[first.i]) || {}; const val = grpCode(g); const nDesc = new Set(fullM.bankUn.filter(y => g.idx.includes(y.i)).map(y => String(y.desc || '').replace(/\s+/g, ' ').trim())).size;
                          return (<div key={g.key} data-stmt-group={g.key} className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--line-g)' }}>
                            <span style={{ flex: '1 1 180px', minWidth: 0, fontSize: 12 }}>{g.sample}{S.kind && <span className="badge b-sky" style={{ marginInlineStart: 6 }}>{S.kind}</span>}{S.src === 'learn' && <span className="badge b-dim" style={{ marginInlineStart: 6 }} title="من قيود سابقة من الكشف نفسه">تعلّم ×{S.n}</span>}</span>
                            <span className="num" style={{ minWidth: 28, textAlign: 'center' }} title={nDesc + ' أوصاف مختلفة'}>{g.n}{nDesc > 1 && <small style={{ display: 'block', fontSize: 10, color: 'var(--dim)' }}>{nDesc} أوصاف</small>}</span>
                            <b className="num" style={{ minWidth: 80, textAlign: 'end', color: g.total < 0 ? 'var(--rose)' : 'var(--mint)' }}>{money(g.total)}</b>
                            <AcctPick org={org} accounts={accOpts} value={val} onChange={_acc => setGrpAcc(f => ({ ...f, [g.key]: _acc }))} ariaLabel="الحساب المقابل للمجموعة" emptyLabel="— الحساب المقابل —"><select className="sel" style={{ flex: '1 1 170px', minWidth: 0 }} aria-label="الحساب المقابل للمجموعة" value={val} onChange={e => setGrpAcc(f => ({ ...f, [g.key]: e.target.value }))}><option value="">— الحساب المقابل —</option>{accOpts.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick>
                            <button className="btn sm pri" style={{ minHeight: 44 }} onClick={() => postGroup(g)} data-stmt-group-post>جهّز ({Math.min(g.n, GRP_MAX)})</button></div>); })}
                      </div>
                      {G.length > 40 && <div className="note">يظهر أكبر 40 نوعًا؛ الباقي بالأسطر أدناه.</div>}
                    </div>) : null; })()}
                  {fullM.bankUn.length > 0 && <>
                    <div className="lbl" style={{ marginTop: 10 }}>في الكشف وغير مقيّد في الدفاتر ({fullM.bankUn.length}) — قيّده بضغطة</div>
                    <div className="tw"><table className="tb"><tbody>
                      {fullM.bankUn.map(x => (
                        <tr key={x.i}>{fullM.groups && <td><input type="checkbox" aria-label={'تحديد سطر الكشف ' + x.date} data-br-bank checked={brSel.bank.includes(x.key)} onChange={() => brPickT('bank', x.key)} /></td>}<td className="num" style={{ fontSize: 11.5 }}>{x.date}</td><td style={{ fontSize: 12 }}>{x.desc || '—'}{x.carried && <span className="badge b-amber" style={{ marginInlineStart: 6 }}>من شهر سابق</span>}{brChq(x)}{stKinds[x.i] && stKinds[x.i].kind && <span className="badge b-sky" style={{ marginInlineStart: 6 }}>{stKinds[x.i].kind}</span>}{stKinds[x.i] && stKinds[x.i].src === 'learn' && <span className="badge b-dim" style={{ marginInlineStart: 6 }}>تعلّم</span>}</td>
                          <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: x.amount < 0 ? 'var(--rose)' : 'var(--mint)' }}>{money(x.amount)}</td>
                          <td><AcctPick org={org} accounts={accOpts} value={fixAcc[x.i] || ''} onChange={_acc => setFixAcc(f => ({ ...f, [x.i]: _acc }))} emptyLabel="— الحساب المقابل —"><select className="sel" style={{ minWidth: 170 }} value={fixAcc[x.i] || ''} onChange={e => setFixAcc(f => ({ ...f, [x.i]: e.target.value }))}>
                            <option value="">— الحساب المقابل —</option>{accOpts.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick></td>
                          <td>{x.linked ? <span className="badge b-amber" data-stmt-linked>{x.linked}</span> : <button className="btn sm pri" onClick={() => postFix(x)}>قيّد</button>}</td></tr>))}
                    </tbody></table></div></>}
                  {fullM.bookUn.length > 0 && <>
                    <div className="lbl" style={{ marginTop: 10 }}>مقيّد في الدفاتر ولم يظهر في الكشف ({fullM.bookUn.length}) — شيكات معلّقة أو إيداعات في الطريق أو أخطاء</div>
                    <div className="tw"><table className="tb"><tbody>
                      {fullM.bookUn.map(b => <tr key={b.id}>{fullM.groups && <td><input type="checkbox" aria-label={'تحديد القيد ' + b.date} data-br-book checked={brSel.book.includes(b.id)} onChange={() => brPickT('book', b.id)} /></td>}<td className="num" style={{ fontSize: 11.5 }}>{b.date}</td><td style={{ fontSize: 12 }}>{b.title}{b.carried && <span className="badge b-amber" style={{ marginInlineStart: 6 }}>من شهر سابق</span>}{brChq(b)}</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(b.amount)}</td></tr>)}
                    </tbody></table></div></>}
                  {fullM.groups && (brSel.bank.length > 0 || brSel.book.length > 0) && (() => { const a = brSelSum('bank'), b = brSelSum('book'), ok = brSel.bank.length && brSel.book.length && Math.abs(a - b) < 0.01; return (
                    <div className="row" data-br-selbar style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10, padding: 8, border: '1px solid var(--line)', borderRadius: 8 }}>
                      <span>الكشف المحدد: <b className="num">{money(a)}</b></span><span>القيود المحددة: <b className="num">{money(b)}</b></span>
                      <span className={'badge ' + (ok ? 'b-mint' : 'b-amber')}>{ok ? 'متساويان' : 'الفرق ' + money(Math.round((a - b) * 100) / 100)}</span>
                      <button className="btn sm pri" disabled={!ok} data-br-match onClick={() => brSetMan([...brMan, { month: stMonth, acc: brAcc, bank: brSel.bank, book: brSel.book }])}>طابق المحدد</button>
                      <button className="btn sm gh" onClick={() => setBrSel({ bank: [], book: [] })}>إلغاء التحديد</button></div>); })()}
                  {fullM.groups && fullM.groups.length > 0 && <>
                    <div className="lbl" style={{ marginTop: 10 }}>مطابقات يدوية ({fullM.groups.length})</div>
                    <div className="tw"><table className="tb"><tbody>{fullM.groups.map((g, k) => <tr key={k} data-br-group><td style={{ fontSize: 12 }}>{g.bank.map(x => x.date + ' ' + (x.desc || '')).join(' + ')}</td><td style={{ fontSize: 12 }}>{g.book.map(b => b.date + ' ' + b.title).join(' + ')}</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{money(g.amount)}</td>
                      <td><button className="btn sm gh" onClick={() => brSetMan(brMan.filter(m => !(m.month === stMonth && m.acc === brAcc && m.bank.join() === g.bank.map(x => x.key).join() && m.book.join() === g.book.map(b => b.id).join())))}>فك</button></td></tr>)}</tbody></table></div></>}
                  {!fullM.bank && <div className="note" style={{ color: 'var(--amber)', marginTop: 8 }} data-st-empty>⚠ {stEmptyMsg()}</div>}
                  {!!fullM.bank && !fullM.bankUn.length && !fullM.bookUn.length && <div className="note" style={{ color: 'var(--mint)', marginTop: 8 }}>✓ كل حركات الكشف تطابقت مع الدفاتر.</div>}
                </div>
              )}
              {stMatch && (
                <div style={{ marginTop: 12 }}>
                  <div className="grid g4" style={{ gap: 9 }}>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>شبكة النظام — {stMatch.month}</span><span className="num" style={{ color: 'var(--brass)' }}>{money(stMatch.sysTotal)}</span></div>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>إيداعات الكشف</span><span className="num">{money(stMatch.bankTotal)}</span></div>
                    <div className="mono-b"><span style={{ fontSize: 11 }}>تطابق تلقائيًا</span><span className="num" style={{ color: 'var(--mint)' }}>{money(stMatch.matchedTotal)}</span></div>
                    <div className="mono-b" style={{ borderColor: Math.abs(stMatch.diff) < 0.01 ? 'rgba(79,178,134,.4)' : 'rgba(217,84,77,.4)' }}>
                      <span style={{ fontSize: 11 }}>الفارق</span>
                      <span className="num" style={{ color: Math.abs(stMatch.diff) < 0.01 ? 'var(--mint)' : 'var(--rose)' }}>{!stMatch.depCount && !stMatch.sysTotal ? '—' : Math.abs(stMatch.diff) < 0.01 ? 'مطابق ✓' : money(stMatch.diff)}</span>
                    </div>
                  </div>
                  {(stMatch.sysUn.length > 0 || stMatch.bankUn.length > 0) ? (
                    <div className="grid g2" style={{ gap: 10, marginTop: 10 }}>
                      <div>
                        <div className="lbl" style={{ color: 'var(--rose)' }}>⚠ في النظام ولم تظهر في الكشف ({stMatch.sysUn.length}) — شبكة لم يسوّها البنك بعد أو سُوّيت بخصم رسوم</div>
                        {stMatch.sysUn.length ? (
                          <div className="tw"><table className="tb" style={{ minWidth: 0 }}>
                            <thead><tr><th>يوم البيع</th><th style={{ textAlign: 'end' }}>شبكة النظام</th></tr></thead>
                            <tbody>{stMatch.sysUn.map(s => <tr key={s.date}><td className="num" style={{ fontSize: 11 }}>{s.date}</td><td className="num" style={{ textAlign: 'end' }}>{money(s.amount)}</td></tr>)}</tbody>
                          </table></div>
                        ) : <div className="empty" style={{ padding: 12 }}>لا شيء — كل أيام النظام وجدت مقابلها ✓</div>}
                      </div>
                      <div>
                        <div className="lbl" style={{ color: 'var(--amber)' }}>⚠ في الكشف بلا مقابل في النظام ({stMatch.bankUn.length}) — إيداعات أخرى أو تسويات مجمّعة/منقوصة الرسوم</div>
                        {stMatch.bankUn.length ? (
                          <div className="tw"><table className="tb" style={{ minWidth: 0 }}>
                            <thead><tr><th>تاريخ الإيداع</th><th>الوصف</th><th style={{ textAlign: 'end' }}>المبلغ</th></tr></thead>
                            <tbody>{stMatch.bankUn.map((x, i) => <tr key={i}><td className="num" style={{ fontSize: 11 }}>{x.date}</td><td style={{ fontSize: 11, color: 'var(--dim)' }}>{x.desc || '—'}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.amount)}</td></tr>)}</tbody>
                          </table></div>
                        ) : <div className="empty" style={{ padding: 12 }}>لا شيء — كل إيداعات الكشف وجدت مقابلها ✓</div>}
                      </div>
                    </div>
                  ) : !stMatch.depCount && !stMatch.sysTotal ? (
                    <div className="note" style={{ marginTop: 10, color: 'var(--amber)' }} data-st-empty>⚠ {stEmptyMsg()}</div>
                  ) : (
                    <div className="note" style={{ marginTop: 10 }}>🎉 مطابقة كاملة — كل أيام شبكة النظام وجدت إيداعاتها في الكشف والعكس.</div>
                  )}
                  {pcCfgUi.enabled && (
                    <div className="row" style={{ gap: 9, marginTop: 12, flexWrap: 'wrap', alignItems: 'flex-end', padding: '10px 12px', borderRadius: 10, background: 'var(--acc-soft)', border: '1px solid var(--frame-o)' }}>
                      <b style={{ fontSize: 12.5 }}>إقفال المطابَق في البنك:</b>
                      <Field label="المبلغ" style={{ width: 140, marginBottom: 0 }}>
                        <input className="inp n" inputMode="decimal" value={clsAmt} onChange={e => setClsAmt(e.target.value.replace(/[^\d.]/g, ''))} />
                      </Field>
                      <Field label="بتاريخ" style={{ width: 145, marginBottom: 0 }}>
                        <input type="date" className="inp" value={clsDate} onChange={e => setClsDate(e.target.value)} />
                      </Field>
                      <button className="btn pri" onClick={postClearingClose}><Check size={14} />قيد الإقفال (بنك من وسيط)</button>
                      <span style={{ fontSize: 10.5, color: 'var(--dim)' }}>رصيد الوسيط الحالي: <span className="num">{money(clrBal)}</span></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid g3">
            <Kpi label={'رصيد ' + bankLabel(brAcc) + ' بالدفاتر (' + brAcc + ')'} value={money(bankBookAt(''))} sub={brAcc === '1201' ? 'الشبكة والمدفوعات البنكية — تجميعي' : 'تحصيلات الشبكة والتحويل بالفرع'} icon={Landmark} color="#D9A83E" />
            <Kpi label={lastRec ? 'آخر تسوية موثقة' : 'لا تسويات بعد'} value={lastRec ? money(lastRec.stmtBalance) : '—'} sub={lastRec ? lastRec.date + ' · بواسطة ' + lastRec.by : 'ابدأ أول تسوية أدناه'} icon={ClipboardCheck} color="#5B93C4" />
            <Kpi label={lastRec ? 'فرق آخر تسوية' : 'الفرق'} value={lastRec ? money(Math.abs(lastRec.diff)) : '—'} sub={lastRec ? (Math.abs(lastRec.diff) < 0.01 ? 'مطابق تماماً ✓' : lastRec.diff > 0 ? 'الكشف أعلى من الدفتر' : 'الدفتر أعلى من الكشف') : ''} icon={Scale} color={lastRec && Math.abs(lastRec.diff) >= 0.01 ? '#D9544D' : '#4FB286'} />
          </div>
          {canPost && (
            <div className="card">
              <div className="card-t" style={{ marginBottom: 10 }}><Landmark size={15} color="var(--brass)" />تسوية جديدة — أدخل رصيد كشف البنك الفعلي</div>
              <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <Field label="بتاريخ" style={{ width: 150 }}><input type="date" className="inp" value={brF.date} onChange={e => setBrF(f => ({ ...f, date: e.target.value }))} /></Field>
                <Field label="رصيد كشف البنك" style={{ width: 160 }}><input className="inp n" inputMode="decimal" value={brF.stmt} onChange={e => setBrF(f => ({ ...f, stmt: e.target.value.replace(/[^\d.-]/g, '') }))} /></Field>
                <Field label="ملاحظة (اختياري)" style={{ flex: 1, minWidth: 160 }}><input className="inp" value={brF.note} placeholder="عمولات بنكية لم تُقيّد…" onChange={e => setBrF(f => ({ ...f, note: e.target.value }))} /></Field>
                <button className="btn pri" onClick={saveBankRec}><Check size={14} />توثيق التسوية</button>
              </div>
              {brF.stmt !== '' && (
                <div className="note" style={{ marginTop: 10 }}>
                  رصيد الدفتر بتاريخ {brF.date}: <b className="num">{money(bankBookAt(brF.date))}</b> · الفرق مع الكشف:
                  <b className="num" style={{ color: Math.abs((Number(brF.stmt) || 0) - bankBookAt(brF.date)) < 0.01 ? 'var(--mint)' : 'var(--rose)', marginInlineStart: 5 }}>
                    {money((Number(brF.stmt) || 0) - bankBookAt(brF.date))}</b> — عالج الفرق (عمولات بنك، فروق تحصيل الشبكة…) بزر «قيد يدوي / افتتاحي».
                </div>
              )}
            </div>
          )}
          {(ops.bankRecs || []).length > 0 && (
            <div className="card">
              <div className="card-t" style={{ marginBottom: 8 }}><ClipboardCheck size={15} color="var(--brass)" />سجل التسويات</div>
              <div className="tw"><table className="tb">
                <thead><tr><th>التاريخ</th><th>البنك</th><th style={{ textAlign: 'end' }}>كشف البنك</th><th style={{ textAlign: 'end' }}>الدفتر</th><th style={{ textAlign: 'end' }}>الفرق</th><th>ملاحظة</th><th>بواسطة</th>{brV && <th>الحالة</th>}</tr></thead>
                <tbody>{(ops.bankRecs || []).map(r => (
                  <tr key={r.id} style={r.void && brV ? { textDecoration: 'line-through', opacity: .6 } : undefined}>
                    <td className="num" style={{ fontSize: 11 }}>{r.date}</td>
                    <td style={{ fontSize: 11, color: 'var(--dim)' }}>{bankLabel(r.acc)}</td>
                    <td className="num" style={{ textAlign: 'end' }}>{money(r.stmtBalance)}</td>
                    <td className="num" style={{ textAlign: 'end' }}>{money(r.bookBalance)}</td>
                    <td className="num" style={{ textAlign: 'end', fontWeight: 700, color: Math.abs(r.diff) < 0.01 ? 'var(--mint)' : 'var(--rose)' }}>{Math.abs(r.diff) < 0.01 ? 'مطابق ✓' : money(r.diff)}</td>
                    <td style={{ fontSize: 11, color: 'var(--dim)' }}>{r.note || '—'}</td>
                    <td style={{ fontSize: 11, color: 'var(--faint)' }}>{r.by}{r.approvedBy ? ' · اعتمدها ' + r.approvedBy : ''}</td>
                    {brV && (() => { const st = brStatus(r, A.entries); return <td data-br-st={st} style={{ fontSize: 11 }}><span className={'badge ' + (st === 'approved' ? 'b-mint' : st === 'void' ? 'b-dim' : st === 'legacy' ? 'b-dim' : 'b-amber')} title={r.void ? r.void.reason : r.diffReason || ''}>{BR_ST[st]}</span>
                      {st === 'pending' && canApproveJe(me, { byId: r.byId, by: r.by }) && <button className="btn sm pri" style={{ marginInlineStart: 6 }} data-br-approve onClick={() => brDecide(r, 'approve')}>اعتماد</button>}
                      {!r.void && canPost && <button className="btn sm gh" style={{ marginInlineStart: 6 }} data-br-void onClick={() => brDecide(r, 'void')}>إلغاء</button>}</td>; })()}
                  </tr>
                ))}</tbody>
              </table></div>
            </div>
          )}
          <div className="card">
            <div className="card-t" style={{ marginBottom: 8 }}><ArrowLeftRight size={15} color="var(--brass)" />حركات {bankLabel(brAcc)} (أحدث 60)</div>
            <div className="tw"><table className="tb">
              <thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>وارد</th><th style={{ textAlign: 'end' }}>صادر</th></tr></thead>
              <tbody>{bankMoves.map(e => (
                <tr key={e.id}>
                  <td className="num" style={{ fontSize: 11 }}>{e.date}</td>
                  <td style={{ fontSize: 12 }}>{e.title}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--mint)' }}>{e.bankD ? money(e.bankD) : '—'}</td>
                  <td className="num" style={{ textAlign: 'end', color: 'var(--rose)' }}>{e.bankC ? money(e.bankC) : '—'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </div>
        </div>
      )}

      {revA && (org.assets || []).find(x => x.id === revA) && <FaRevModal org={org} ops={ops} asset={(org.assets || []).find(x => x.id === revA)} me={me} commitOrg={commitOrg} say={say} canEdit={canEdit} onClose={() => setRevA(null)} />}
      {astF && (
        <Modal title={astF.id ? 'تعديل أصل ثابت' : 'أصل ثابت جديد'} icon={Building2} onClose={() => setAstF(null)}
          foot={<><button className="btn gh" onClick={() => setAstF(null)}>إلغاء</button>
            <button className="btn pri" onClick={saveAst}><Check size={14} />حفظ الأصل</button></>}>
          <Field label="اسم الأصل"><input className="inp" value={astF.name} placeholder="فرن مطبخ · ثلاجة عرض · سيارة توصيل…" onChange={e => setAstF(f => ({ ...f, name: e.target.value }))} /></Field>
          <div className="grid g3">
            {faCatOn(org) && <Field label="الفئة"><select className="sel" data-fa-cat aria-label="فئة الأصل" value={astF.cat || ''} onChange={e => { const v = e.target.value; const c = faCats(org).find(x => x.id === v); setAstF(f => ({ ...f, cat: v, ...(!f.id && c && c.life ? { lifeYears: String(c.life) } : {}) })); }}>
              <option value="">— غير مصنّف —</option>{faCats(org).map(c => <option key={c.id} value={c.id}>{c.ar}{c.life ? ' (' + c.life + ' سنوات)' : ''}</option>)}</select></Field>}
            {faCatOn(org) && (faCatOf(org, astF) || {}).lease && <Field label="نهاية عقد الإيجار"><input type="date" className="inp" data-fa-lease aria-label="نهاية عقد الإيجار" value={astF.leaseEnd || ''} onChange={e => setAstF(f => ({ ...f, leaseEnd: e.target.value }))} />
              {(() => { const w = faLeaseWarn(org, { ...astF, cost: Number(astF.cost), lifeYears: Number(astF.lifeYears) }); return w ? <div data-fa-leasewarn style={{ fontSize: 11, color: 'var(--amber)', marginTop: 3 }}>{w}</div> : null; })()}</Field>}
            <Field label="التكلفة"><input className="inp n" inputMode="decimal" value={astF.cost} onChange={e => setAstF(f => ({ ...f, cost: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="تاريخ الشراء"><input type="date" className="inp" value={astF.buyDate} onChange={e => setAstF(f => ({ ...f, buyDate: e.target.value }))} /></Field>
            {faRevOn(org) && <Field label="جاهز للاستخدام في (اختياري)"><input type="date" className="inp" data-fa-inuse aria-label="تاريخ الجاهزية للاستخدام" value={astF.inUse || ''} min={astF.buyDate} onChange={e => setAstF(f => ({ ...f, inUse: e.target.value }))} /><div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 2 }}>يبدأ الإهلاك من شهره؛ وبدونه من الشهر التالي للشراء</div></Field>}
            {(org.branches || []).filter(b => b.isActive !== false).length > 0 && <Field label="مركز التكلفة (اختياري)"><select className="sel" aria-label="فرع الأصل" value={astF.branchId || ''} onChange={e => setAstF(f => ({ ...f, branchId: e.target.value }))}><option value="">المركز الرئيسي</option>{(org.branches || []).filter(b => b.isActive !== false).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
            <Field label="العمر الإنتاجي (سنوات)"><input className="inp n" inputMode="decimal" value={astF.lifeYears} onChange={e => setAstF(f => ({ ...f, lifeYears: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <Field label="القيمة المتبقية (خردة)"><input className="inp n" inputMode="decimal" aria-label="القيمة المتبقية" placeholder="0" value={astF.salvage ?? ''} onChange={e => setAstF(f => ({ ...f, salvage: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            <div style={{ gridColumn: '1 / -1' }} data-depm>
              <div className="lbl">طريقة الإهلاك</div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{Object.entries(DEP_METHODS).map(([k, m]) => <label key={k} className="note" style={{ margin: 0, cursor: 'pointer', flex: m.rec ? '1 1 220px' : '1 1 180px', borderStyle: 'solid', borderWidth: m.rec ? 2 : 1, borderColor: depMethod(astF) === k ? 'var(--brass)' : undefined }}>
                <div className="row" style={{ gap: 6, alignItems: 'center' }}><input type="radio" name="depm" aria-label={m.ar} checked={depMethod(astF) === k} onChange={() => setAstF(f => ({ ...f, depMethod: k }))} /><b style={{ fontSize: m.rec ? 14 : 12.5 }}>{m.ar}</b>{m.rec && <span className="badge b-mint">الافتراضي · موصى به</span>}</div>
                <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 3 }}>{m.desc}</div></label>)}</div>
              {Number(astF.cost) > 0 && Number(astF.lifeYears) > 0 && (() => { const S = deprSchedule({ ...astF, cost: Number(astF.cost), salvage: Number(astF.salvage) || 0 }); const yr = []; S.forEach((v, i) => { yr[Math.floor(i / 12)] = Math.round(((yr[Math.floor(i / 12)] || 0) + v) * 100) / 100; });
                return <div style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 6 }} data-depprev>إهلاك كل سنة: {yr.slice(0, 6).map((v, i) => <span key={i} className="num" style={{ marginInlineEnd: 10 }}>س{i + 1}: {money(v)}</span>)}{yr.length > 6 ? '…' : ''}</div>; })()}
            </div>
          </div>
          <Field label="مصدر تمويل الشراء — يحدد الطرف الدائن لقيد الشراء">
            <select className="sel" value={astF.fund} onChange={e => setAstF(f => ({ ...f, fund: e.target.value }))}>
              <option value="1201">دُفع من البنك (1201)</option>
              <option value="1101">دُفع من الخزينة الرئيسية (1101)</option>
              <option value="3101">أصل قائم قبل النظام — قيد افتتاحي (3101)</option>
              {astF.fund === '1790' && <option value="1790">من مشروع تحت التنفيذ — رسملة (1790)</option>}
              <option value="none">بلا قيد شراء (سيسوّيه المحاسب يدوياً)</option>
              {(faTradeOn(org) || astF.fund === 'inv') && <option value="inv">من فاتورة مورد — شراء آجل (الفاتورة تحمل القيد والضريبة)</option>}
            </select>
          </Field>
          {astF.fund === 'inv' && <Field label="فاتورة المورد (مقيّدة على 1701)"><select className="sel" data-fa-inv aria-label="فاتورة المورد" value={astF.invId || ''} onChange={e => { const v = e.target.value; const c = faInvChoices(org, ops, astF.id).find(x => x.id === v); setAstF(f => ({ ...f, invId: v, ...(c && !f.id ? { buyDate: c.date, ...(!Number(f.cost) ? { cost: String(c.left) } : {}) } : {}) })); }}>
            <option value="">— اختر —</option>{faInvChoices(org, ops, astF.id).map(c => <option key={c.id} value={c.id} disabled={c.left <= 0.004 && c.id !== astF.invId}>{c.no} · {c.supplier} · {c.date} · على 1701: {money(c.net)} · المتبقي {money(c.left)}</option>)}</select>
            {faInvChoices(org, ops, astF.id).length === 0 && <div style={{ fontSize: 11, color: 'var(--amber)', marginTop: 3 }}>لا فاتورة مورد مقيّدة على حساب الأصول 1701 — سجّلها أولًا في الموردين ببند على 1701.</div>}</Field>}
          <Field label="ملاحظة (اختياري)"><input className="inp" value={astF.note} onChange={e => setAstF(f => ({ ...f, note: e.target.value }))} /></Field>
          <InfoNote t="وسيط الشبكة تحت التسوية" className="note">الإهلاك يبدأ من الشهر التالي للشراء بقسط ثابت شهري حتى نهاية العمر — ويُعاد اشتقاقه تلقائياً عند أي تعديل.</InfoNote>
        </Modal>
      )}

      {dspF && (() => {
        const raw = (org.assets || []).find(x => x.id === dspF.id) || {};
        const pv = assetBookAt(raw, dspF.disposedDate);
        const ftOn = faTradeOn(org) && raw.fund !== 'none';   // v56.165 (FA-05)
        const sv = ftOn ? faSaleVat(org, Number(dspF.salePrice) || 0, dspF.incl === 'y', dspF.saleTax || 'std') : { net: Number(dspF.salePrice) || 0, vat: 0 };
        const salePrice = sv.net;
        const gain = Math.round((salePrice - pv.book) * 100) / 100;
        return (
          <Modal title={'بيع/استبعاد أصل — ' + dspF.name} icon={TrendingDown} onClose={() => setDspF(null)}
            foot={<><button className="btn gh" onClick={() => setDspF(null)}>إلغاء</button>
              <button className="btn pri" onClick={saveDispose}><Check size={14} />تأكيد الاستبعاد</button></>}>
            <div className="grid g2">
              <Field label="تاريخ البيع/الاستبعاد"><input type="date" className="inp" value={dspF.disposedDate} onChange={e => setDspF(f => ({ ...f, disposedDate: e.target.value }))} /></Field>
              <Field label="سعر البيع (اتركه صفرًا للاستبعاد/التخريد بلا مقابل)"><input className="inp n" inputMode="decimal" value={dspF.salePrice} onChange={e => setDspF(f => ({ ...f, salePrice: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
            </div>
            <Field label="أين دخل مبلغ البيع؟">
              <select className="sel" value={dspF.saleFund} onChange={e => setDspF(f => ({ ...f, saleFund: e.target.value }))}>
                <option value="1201">دخل إلى البنك (1201)</option>
                <option value="1101">دخل إلى الخزينة الرئيسية (1101)</option>
              </select>
            </Field>
            {ftOn && (Number(dspF.salePrice) || 0) > 0 && <div data-dsp-tax className="grid g2" style={{ marginBottom: 6 }}>
              <Field label="المعاملة الضريبية للبيع"><select className="sel" aria-label="المعاملة الضريبية للبيع" value={dspF.saleTax || 'std'} onChange={e => setDspF(f => ({ ...f, saleTax: e.target.value }))}>{Object.entries(FA_SALE_TAX).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              {(dspF.saleTax || 'std') === 'std' && <Field label="سعر البيع المُدخل"><div className="row" style={{ gap: 12, minHeight: 44 }}>
                <label className="row" style={{ gap: 5 }}><input type="radio" name="dspincl" aria-label="شامل الضريبة" checked={dspF.incl === 'y'} onChange={() => setDspF(f => ({ ...f, incl: 'y' }))} />شامل الضريبة</label>
                <label className="row" style={{ gap: 5 }}><input type="radio" name="dspincl" aria-label="غير شامل الضريبة" checked={dspF.incl === 'n'} onChange={() => setDspF(f => ({ ...f, incl: 'n' }))} />غير شامل</label></div></Field>}
              <Field label="المشتري"><input className="inp" aria-label="المشتري" value={dspF.buyer || ''} onChange={e => setDspF(f => ({ ...f, buyer: e.target.value }))} /></Field>
              <Field label="الرقم الضريبي للمشتري (إن كان مسجّلًا)"><input className="inp n" aria-label="الرقم الضريبي للمشتري" value={dspF.buyerVat || ''} onChange={e => setDspF(f => ({ ...f, buyerVat: e.target.value.replace(/\D/g, '') }))} /></Field>
              <Field label="رقم الفاتورة الصادرة"><input className="inp" aria-label="رقم الفاتورة الصادرة" value={dspF.saleInvNo || ''} onChange={e => setDspF(f => ({ ...f, saleInvNo: e.target.value }))} /><div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 2 }}>تُصدر من حلّك المعتمد لـ«فاتورة» (قياسية لمشترٍ مسجّل، ومبسطة لغيره)</div></Field>
            </div>}
            {ftOn && !((Number(dspF.salePrice) || 0) > 0) && <div data-dsp-nopay className="grid g2" style={{ marginBottom: 6 }}>
              <Field label="سبب الاستبعاد بلا مقابل"><select className="sel" aria-label="سبب الاستبعاد بلا مقابل" value={dspF.noPay || ''} onChange={e => setDspF(f => ({ ...f, noPay: e.target.value }))}><option value="">— اختر —</option>{Object.entries(FA_NOPAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              {dspF.noPay === 'gift' && <Field label="هل خُصمت ضريبة مدخلاته عند الشراء؟"><div className="row" style={{ gap: 12, minHeight: 44 }}>
                <label className="row" style={{ gap: 5 }}><input type="radio" name="dspded" aria-label="خُصمت" checked={dspF.inDed === 'y'} onChange={() => setDspF(f => ({ ...f, inDed: 'y' }))} />نعم — ضريبة على التكلفة</label>
                <label className="row" style={{ gap: 5 }}><input type="radio" name="dspded" aria-label="لم تُخصم" checked={dspF.inDed === 'n'} onChange={() => setDspF(f => ({ ...f, inDed: 'n' }))} />لا</label></div></Field>}
            </div>}
            <div className="card" style={{ background: 'rgba(200,162,74,.05)', marginTop: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ color: 'var(--dim)' }}>القيمة الدفترية عند {dspF.disposedDate || '—'}</span><b className="num" data-dsp-book>{money(pv.book)}</b></div>
              {pv.impBal > 0.004 && <div className="row" data-dsp-imp style={{ justifyContent: 'space-between', fontSize: 11.5, marginTop: 4 }}><span style={{ color: 'var(--faint)' }}>منها بعد طرح هبوط معتمد</span><b className="num">{money(pv.impBal)}</b></div>}
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 12.5, marginTop: 5 }}><span style={{ color: 'var(--dim)' }}>سعر البيع</span><b className="num">{money(salePrice)}</b></div>
              {sv.vat > 0 && <div className="row" data-dsp-vat style={{ justifyContent: 'space-between', fontSize: 12.5, marginTop: 5 }}><span style={{ color: 'var(--dim)' }}>ضريبة المخرجات 2301 (لا تدخل الربح/الخسارة)</span><b className="num">{money(sv.vat)}</b></div>}
              {ftOn && dspF.noPay === 'gift' && dspF.inDed === 'y' && <div className="row" data-dsp-deemed style={{ justifyContent: 'space-between', fontSize: 12.5, marginTop: 5 }}><span style={{ color: 'var(--dim)' }}>ضريبة توريد مفترض على التكلفة (مصروف 5801)</span><b className="num">{money(Math.round((Number(raw.cost) || 0) * ((Number((org.taxCfg || {}).rate) || 15) / 100) * 100) / 100)}</b></div>}
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 13.5, marginTop: 7, paddingTop: 7, borderTop: '1px solid var(--line)', fontWeight: 800 }}>
                <span>{Math.abs(gain) < 0.005 ? 'بلا ربح أو خسارة' : gain > 0 ? 'ربح البيع (4201)' : 'خسارة البيع/الاستبعاد (5801)'}</span>
                <b className="num" style={{ color: Math.abs(gain) < 0.005 ? 'var(--dim)' : gain > 0 ? 'var(--mint)' : 'var(--rose)' }}>{money(Math.abs(gain))}</b>
              </div>
            </div>
            <div className="note">سيتوقف الإهلاك عند شهر البيع، ويتولّد قيد إقفال متوازن: مدين ({dspF.saleFund === '1101' ? 'الخزينة' : 'البنك'} + مجمّع الإهلاك{gain < -0.005 ? ' + الخسارة' : ''}) = دائن (تكلفة الأصل{gain > 0.005 ? ' + الربح' : ''}). يمكنك التراجع لاحقًا من زر «تراجع».</div>
          </Modal>
        );
      })()}

      <div className="card" style={{ background: 'rgba(200,162,74,.04)', borderStyle: 'dashed' }}>
        <div style={{ fontSize: 11.5, color: 'var(--dim)', lineHeight: 1.9 }}>
          <b style={{ color: 'var(--brass-t)' }}>حدود المرحلة الحالية (بشفافية):</b> {taxOn ? 'الضريبة مفعّلة (' + taxRate + '%) — المبيعات والمصروفات والفواتير الموسومة «خاضعة» مفصولة تلقائيًا.' : 'المبالغ إجمالية كما سُجّلت — فصل الضريبة متاح من شاشة الضريبة متى فعّلته.'}
          كل تطبيق توصيل له ذمّة مستقلة وتُفصل عمولته تلقائيًا بنسبته المعرّفة في «الفروع والمستخدمون ← تطبيقات التوصيل»؛ وعند استلام مستحقات تطبيق في البنك سجّلها بقيد يدوي (مدين البنك / دائن ذمّة التطبيق).
          المدفوعات البنكية تتجمع في حساب واحد (1201) وتُطابقه شاشة «التسوية البنكية» مع كشفك الفعلي.
          بطاقات «إيجارات وفواتير الفروع» الثابتة لا تولّد قيودًا (سدادها الفعلي يدخل من مصروفات الورديات) تفاديًا للازدواج.
          القيود لا تُحذف — التصحيح بقيد عكسي، حفاظًا على سلامة السجل أمام أي مراجع.
        </div>
      </div>

      {stlF && (() => {
        const appNm = ((org.deliveryApps || []).find(a => a.id === stlF.appId) || {}).n || 'تطبيق';
        const recvA = A.accounts.find(x => x.appId === stlF.appId);
        const recv = recvA ? recvA.balance : 0;
        const cleared = (Number(stlF.deposit) || 0) + (Number(stlF.deductions) || 0);
        const set = (k, v) => setStlF(f => ({ ...f, [k]: v }));
        // v56.222 (RC-07): حقول فاتورة التطبيق — تظهر فقط حين الميزة مفعّلة لتاريخ الإيداع
        const cvOn = appCommVatOn(org, stlF.date), cvApp = (org.deliveryApps || []).find(a => a.id === stlF.appId), cvRate = appVatRate(cvApp);
        const cvSug = acvSuggest(stlF.commNet, cvRate), cvVat = Math.round((Number(stlF.vat) || 0) * 100) / 100;
        const cvDed = Math.round((Number(stlF.deductions) || 0) * 100) / 100, cvRest = Math.round((cvDed - cvVat) * 100) / 100;
        const cvM = cvOn ? acvMonth(ops.appSettlements, stlF.appId, stlF.date) : null;   // مراجعة الجولة 2: تحذيرات غير مانعة
        const setComm = (v) => setStlF(f => ({ ...f, commNet: v, ...(f.vatTouched ? {} : { vat: v === '' ? '' : String(acvSuggest(v, cvRate)) }) }));
        return (
          <Modal title={stlF.invOnly ? 'فاتورة عمولة تطبيق (شهرية)' : 'تسوية كشف تطبيق توصيل'} sub={stlF.invOnly ? 'لتطبيق يصدر فاتورته الضريبية شهريًا وتُسوّى كشوفه دون ضريبة' : 'طابِق إيداع التطبيق مع ذمّته — والفرق خصمٌ موثّق'} icon={Truck} onClose={() => setStlF(null)}
            foot={<><button className="btn gh" onClick={() => setStlF(null)}>إلغاء</button>
              <button className="btn pri" onClick={saveStl}><Check size={14} />{stlF.invOnly ? 'تسجيل الفاتورة' : 'تسجيل التسوية'}</button></>}>
            <div className="grid g2">
              <Field label="التطبيق">
                <select className="sel" value={stlF.appId} onChange={e => { const v = e.target.value; setStlF(f => ({ ...f, appId: v, vat: '', commNet: '', invNo: '', invDate: '', vatTouched: false })); }}>
                  {(org.deliveryApps || []).map(a => <option key={a.id} value={a.id}>{a.n}</option>)}
                </select>
              </Field>
              <Field label={stlF.invOnly ? 'تاريخ التسجيل (الخصم في الإقرار)' : 'تاريخ الإيداع'}><input type="date" className="inp" value={stlF.date} onChange={e => set('date', e.target.value)} /></Field>
            </div>
            {stlF.invOnly ? <div className="note" data-acv-invonly-note style={{ margin: '4px 0 10px' }}>سجّل هنا فاتورة التطبيق الضريبية الشهرية حين تكون كشوفه سُوّيت دون ضريبة (فدخلت ضريبة العمولة في الخصومات 5302). القيد: مدين ضريبة المدخلات 1501، دائن الخصومات 5302. لا أثر على البنك ولا على ذمة التطبيق.</div> : <>
            <div className="note" style={{ margin: '4px 0 10px' }}>ذمة <b>{appNm}</b> الحالية في دفاترك: <b className="num">{money(recv)}</b> — هذا ما يُفترض أن يُسوّى.</div>
            <div className="grid g2">
              <Num label="المبلغ المُودَع في البنك" value={stlF.deposit} onChange={v => set('deposit', v)} />
              <Num label="الخصومات/الرسوم الموثّقة (الفرق)" value={stlF.deductions} onChange={v => set('deductions', v)} hint="رسوم إضافية، طلبات ملغاة، غرامات" />
            </div></>}
            {cvOn && (
              <div data-acv-box style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px', margin: '4px 0 10px' }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>ضريبة المدخلات على العمولة (من فاتورة التطبيق)</div>
                {cvRate > 0 ? <>
                  <div className="grid g2">
                    <Field label="رقم فاتورة التطبيق"><input className="inp" data-acv-inv value={stlF.invNo || ''} onChange={e => set('invNo', e.target.value)} /></Field>
                    <Field label="تاريخ الفاتورة"><input type="date" className="inp" data-acv-invdate value={stlF.invDate || ''} onChange={e => set('invDate', e.target.value)} /></Field>
                  </div>
                  <div className="grid g2">
                    <Num label="العمولة قبل الضريبة" value={stlF.commNet || ''} onChange={setComm} />
                    <Num label={'ضريبة الفاتورة (' + cvRate + '%)'} value={stlF.vat || ''} onChange={v => setStlF(f => ({ ...f, vat: v, vatTouched: true }))} />
                  </div>
                  {!String((cvApp || {}).vatNo || '').trim() && <div className="note" data-acv-novat style={{ color: 'var(--amber)', fontSize: 12 }}>الرقم الضريبي لهذا التطبيق غير مسجّل في إعداد التطبيقات — خصم المدخلات يتطلب فاتورة ضريبية باسم المنشأة وفيها رقم المورد.</div>}
                  {cvVat > 0 && Math.abs(cvVat - cvSug) > 0.05 && <div className="note" data-acv-diff style={{ color: 'var(--amber)', fontSize: 12 }}>{'الضريبة المُدخلة تختلف عن ' + cvRate + '% من العمولة (' + money(cvSug) + '). المعتمد ما في الفاتورة؛ تأكد من الرقم.'}</div>}
                  {!stlF.invOnly && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>
                    {'من الخصومات ' + money(cvDed) + ': ضريبة مدخلات (1501) ' + money(cvVat) + '، والباقي خصومات (5302) ' + money(cvRest) + '.'}
                  </div>}
                  {cvM && stlF.invOnly && cvM.stlVat > 0 && <div className="note" data-acv-mix style={{ color: 'var(--amber)', fontSize: 12 }}>{'لهذا التطبيق تسويات هذا الشهر سُجّلت فيها ضريبة مدخلات ' + money(cvM.stlVat) + ' — تأكد أن الفاتورة الشهرية لا تكرر الضريبة نفسها.'}</div>}
                  {cvM && stlF.invOnly && cvVat > 0 && cvVat > cvM.dedLeft + 0.004 && <div className="note" data-acv-left style={{ color: 'var(--amber)', fontSize: 12 }}>{'ضريبة الفاتورة أكبر من خصومات التطبيق هذا الشهر غير المفصولة (' + money(cvM.dedLeft) + ') — القيد ينقل الضريبة من 5302، فإن لم تُخصم من الكشوف (حُصّلت بتحويل منفصل مثلًا) فالقيد غير مناسب.'}</div>}
                  {cvM && !stlF.invOnly && cvVat > 0 && cvM.invN > 0 && <div className="note" data-acv-mix style={{ color: 'var(--amber)', fontSize: 12 }}>{'لهذا التطبيق فاتورة شهرية مسجّلة هذا الشهر بضريبة ' + money(cvM.invVat) + ' — تأكد ألا تُخصم الضريبة مرتين.'}</div>}
                  {!stlF.invOnly && cvVat > 0 && cvRest < -0.004 && <div className="note" data-acv-over style={{ color: 'var(--amber)', fontSize: 12 }}>{'الضريبة أكبر من الخصومات بمقدار ' + money(-cvRest) + ' — يُقيَّد الفرق دائنًا في 5302 (تعويض أو مكافأة من التطبيق). تأكد من الإيداع والفاتورة.'}</div>}
                </> : <div style={{ fontSize: 12, color: 'var(--dim)' }}>هذا التطبيق مضبوط على 0% (لا يصدر فاتورة ضريبية)، فتبقى الخصومات كلها في 5302.</div>}
              </div>
            )}
            <Field label="ملاحظة"><input className="inp" value={stlF.note} placeholder="رقم كشف التطبيق أو ملاحظة" onChange={e => set('note', e.target.value)} /></Field>
            {!stlF.invOnly && <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, flexWrap: 'wrap', gap: 8 }}>
              <span className="badge b-sky">سيُقفل من الذمة: <b className="num">{money(cleared)}</b></span>
              <span className={'badge ' + (Math.abs(recv - cleared) < 0.5 ? 'b-mint' : 'b-amber')}>{Math.abs(recv - cleared) < 0.5 ? 'يطابق الذمة تمامًا ✓' : 'المتبقّي بعد التسوية: ' + money(recv - cleared)}</span>
            </div>}
          </Modal>
        );
      })()}

      {recMng && (
        <Modal title={'القيود الدورية (' + recurs.length + ')'} icon={RotateCcw} onClose={() => setRecMng(false)} wide>
          <InfoNote t="وسيط الشبكة تحت التسوية" className="note" style={{ marginBottom: 8 }}>كل قالب يُنشئ قيده في موعده عند الضغط على «إنشاء القيود الدورية المستحقة» في دفتر اليومية، ويمر بالاعتماد كأي قيد يدوي.</InfoNote>
          <table className="tb" data-rectable><thead><tr><th>القيد</th><th>الدورية</th><th>القادم</th><th>حتى</th><th style={{ textAlign: 'end' }}>المبلغ</th><th /></tr></thead>
            <tbody>{recurs.map(t => <tr key={t.id} style={{ opacity: t.active === false ? .55 : 1 }}>
              <td>{t.title}{t.active === false && <span className="badge b-dim" style={{ marginInlineStart: 6 }}>موقوف</span>}</td><td>{RECUR_AR[t.every] || t.every}</td>
              <td className="num">{t.next}{(t.missed || []).length > 0 && <div data-recmissed style={{ color: 'var(--amber)', fontSize: 12 }}>فترات مقفلة لم يُنشأ قيدها: {t.missed.join('، ')}{canPost && <button className="btn sm gh" onClick={() => { if (window.confirm('تجاهل القيود المؤجلة ' + t.missed.join('، ') + '؟ لن تُنشأ.')) setRecur(t, { missed: [] }); }}>تجاهل</button>}</div>}</td><td className="num">{t.end || '—'}</td><td className="num" style={{ textAlign: 'end' }}>{money(sum(t.lines || [], l => l.debit || 0))}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{canPost && <><button className="btn sm gh" onClick={() => setRecur(t, { active: t.active === false })}>{t.active === false ? 'استئناف' : 'إيقاف'}</button>
                <button className="btn sm gh" onClick={() => { setRecMng(false); copyJm(t); }}>⧉ نسخ</button>
                <button className="btn sm gh" style={{ color: 'var(--rose)' }} onClick={() => { if (window.confirm('حذف القالب الدوري «' + t.title + '»؟ القيود المنشأة منه تبقى.')) setRecur(t, null); }}>حذف</button></>}</td></tr>)}</tbody></table>
        </Modal>)}
      {jePend && (
        <Modal title={'قيود بانتظار الاعتماد (' + pendJe.length + ')'} icon={ClipboardCheck} onClose={() => setJePend(false)} wide>
          <InfoNote t="وسيط الشبكة تحت التسوية" className="note" style={{ marginBottom: 8 }}>يعتمد القيدَ المحاسبُ أو المالك، ولا يعتمد أحدٌ قيدًا أدخله بنفسه. القيد لا يدخل الدفاتر قبل اعتماده.</InfoNote>
          {!pendJe.length && <div className="empty">لا قيود بانتظار الاعتماد.</div>}
          {pendJe.map(j => <div key={j.id} className="card" style={{ marginBottom: 8 }} data-je-pending={j.id}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}><b>{j.title}</b><span className="num" style={{ fontSize: 12, color: 'var(--dim)' }}>{j.date} · أدخله {j.by}</span></div>
            <div className="tw"><table className="tb"><thead><tr><th>الحساب</th><th style={{ textAlign: 'end' }}>مدين</th><th style={{ textAlign: 'end' }}>دائن</th></tr></thead><tbody>
              {(j.lines || []).map((l, i) => <tr key={i}><td>{l.code} · {(A.accounts.find(a => a.code === l.code) || {}).name || ''}</td><td className="num" style={{ textAlign: 'end' }}>{l.debit ? money(l.debit) : ''}</td><td className="num" style={{ textAlign: 'end' }}>{l.credit ? money(l.credit) : ''}</td></tr>)}
            </tbody></table></div>
            <div className="row" style={{ gap: 6, marginTop: 6 }}>
              {jeWfOn && (() => { const S = wfState(org, 'je', j, jeApprovalAmount(j)); return S.req.length ? <span className="badge b-amber" style={{ alignSelf: 'center' }} data-wfstep>المستوى {S.done.length + 1}/{S.req.length}: {S.next ? S.next.label : ''}</span> : null; })()}
              {canDecideJe(j) && <button className="btn sm pri" onClick={() => decideJe(j, true)}><Check size={13} />اعتماد وترحيل</button>}
              {canDecideJe(j) && <button className="btn sm gh" style={{ color: 'var(--rose)' }} onClick={() => decideJe(j, false)}>رفض</button>}
              {jeEditable(j) && <button className="btn sm gh" data-editje onClick={() => { setJePend(false); editJm(j); }}>✎ تعديل</button>}
              {(j.byId === me?.id || j.by === me?.name) && <button className="btn sm gh" onClick={() => delPendJe(j)}><Trash2 size={13} />حذف</button>}
              {!canDecideJe(j) && <span style={{ fontSize: 12, color: 'var(--dim)', alignSelf: 'center' }}>{j.byId === me?.id || j.by === me?.name ? 'بانتظار اعتماد محاسب آخر أو المالك' : 'الاعتماد للمحاسب أو المالك'}</span>}
            </div>
          </div>)}
        </Modal>
      )}
      {riskOpen && (() => { const R = jeRisk(ops.journalManual).slice(0, 300);   // v56.145 (JE-13): مؤشرات للمراجعة لا حكم
        const xl = () => { try { const b = makeXlsx([{ name: 'قيود عالية المخاطر', rows: [['الرقم', 'التاريخ', 'البيان', 'المبلغ', 'أدخله', 'المؤشرات'], ...R.map(x => [x.j.jeNo || jeNo[x.j.id] || '', x.j.date, x.j.title || '', x.total, x.j.by || '', x.flags.map(f => JE_RISK[f]).join('، ')])] }]); const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'قيود_عالية_المخاطر.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); } catch { say('تعذّر توليد Excel', 'no'); } };
        return <Modal title={'القيود اليدوية عالية المخاطر (' + R.length + ')'} icon={ShieldCheck} onClose={() => setRiskOpen(false)} wide foot={<><button className="btn sm" onClick={xl}>Excel</button><button className="btn gh" onClick={() => setRiskOpen(false)}>إغلاق</button></>}>
          <div className="note" style={{ marginBottom: 8 }}>مؤشرات المعيار الدولي للمراجعة 240 تستدعي المراجعة، ولا تعني خطأ أو احتيالًا.</div>
          {!R.length ? <div className="empty">لا قيود يدوية عليها مؤشرات.</div> : <div className="tw"><table className="tb" data-jerisk-tb><thead><tr><th>التاريخ</th><th>البيان</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>أدخله</th><th>المؤشرات</th></tr></thead>
            <tbody>{R.map(x => <tr key={x.j.id}><td className="num">{x.j.date}</td><td>{x.j.title}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.total)}</td><td>{x.j.by}</td><td>{x.flags.map(f => <span key={f} className="badge b-amber" style={{ marginInlineEnd: 4 }}>{JE_RISK[f]}</span>)}</td></tr>)}</tbody></table></div>}
        </Modal>; })()}
      {jm && (
        <Modal title={jm.editOf ? (jm.editPosted ? 'تصحيح قيد مرحّل' : 'تعديل قيد بانتظار الاعتماد') : jm.opening ? 'قيد افتتاحي' : 'قيد محاسبي يدوي'} sub={jm.editPosted ? 'يُسجَّل قيد عكسي للقيد الأصلي وقيد جديد بالأرقام المصحّحة — السجل يبقى كاملًا' : 'مجموع المدين يجب أن يساوي مجموع الدائن — وكل سطر في جهة واحدة فقط'}
          icon={FileText} onClose={() => setJm(null)} wide
          foot={<>
            <button className="btn gh" onClick={closeJm}>إلغاء</button>
            <button className="btn pri" disabled={!jmOk || !!jmPlan?.error} onClick={saveJm}><Check size={14} />تسجيل القيد</button>
            <div className="row enterprise-je-summary" role="status" style={{ gap: 10, fontSize: 12.5 }}>
              <span>مدين: <b className="num" style={{ color: 'var(--brass-t)' }}>{money(jmD)}</b></span>
              <span>دائن: <b className="num" style={{ color: 'var(--brass-t)' }}>{money(jmC)}</b></span>
              <span className={'badge ' + (jmOk ? 'b-mint' : 'b-rose')}>{jmOk ? 'متوازن ✓' : jmErr}</span>
            </div>
          </>}>
          <style>{journalWorkspaceStyle}</style>
          <h3 className="enterprise-je-section">{isEn() ? 'Entry details' : 'بيانات القيد'}</h3>
          <div className="enterprise-je-fields">
            <Field label="التاريخ">
              <input type="date" className="inp" value={jm.date} onChange={e => setJm(m => ({ ...m, date: e.target.value }))} />
            </Field>
            <Field label="بيان القيد" style={{ gridArea: 'memo' }}>
              <input className="inp" placeholder="مثال: استلام مستحقات جاهز في البنك · رصيد افتتاحي للصندوق…" value={jm.title} onChange={e => setJm(m => ({ ...m, title: e.target.value }))} />
              {JM.on && piiHit(jm.title) && <div className="hint" data-jm-pii="title" style={{ color: 'var(--amber)' }}>سيُخفى رقم شخصي في هذا البيان عند الحفظ (يبقى آخر 4 أرقام)</div>}
            </Field>
            <Field label={JM.lineCc && !jm.opening ? 'مركز التكلفة الافتراضي للقيد' : 'مركز التكلفة (الفرع)'} style={{ gridArea: 'center' }}><select className="sel" aria-label="فرع القيد" value={jm.branchId || ''} onChange={e => setJm(m => ({ ...m, branchId: e.target.value }))}><option value="">المركز الرئيسي</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            {projList(org).length > 0 && <Field label="المشروع (للقيد كله)" style={{ gridColumn: '1 / -1' }}><select className="sel" aria-label="مشروع القيد" value={jm.projectId || ''} onChange={e => setJm(m => ({ ...m, projectId: e.target.value }))}><option value="">—</option>{projList(org).map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></Field>}
          </div>
          <div className="enterprise-je-options">
            <label className="row" style={{ gap: 6, fontSize: 12, color: 'var(--dim)', alignItems: 'center', cursor: 'pointer' }}>
              <input type="checkbox" checked={jm.opening} onChange={e => setJm(m => ({ ...m, opening: e.target.checked, distribution: null }))} />
              قيد افتتاحي (أرصدة بداية المدة)
            </label>
            {!jm.opening && <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'center' }} data-jmrecur>
              {!jm.editOf && <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}><input type="checkbox" aria-label="قيد دوري" checked={!!jm.recur} onChange={e => setJm(m => ({ ...m, recur: e.target.checked, distribution: null, recurEvery: m.recurEvery || 'm' }))} />قيد دوري — يتكرر تلقائيًا كقالب</label>}
              {jm.recur && <><select className="sel" style={{ width: 130 }} aria-label="دورية القيد" value={jm.recurEvery || 'm'} onChange={e => setJm(m => ({ ...m, recurEvery: e.target.value }))}>{Object.entries(RECUR_AR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <span style={{ fontSize: 12 }}>حتى</span><input type="date" className="inp" style={{ width: 160 }} aria-label="نهاية التكرار" value={jm.recurEnd || ''} onChange={e => setJm(m => ({ ...m, recurEnd: e.target.value }))} />
                <span className="hint">القادم: {recurNext(jm.date || today(), jm.recurEvery || 'm')} — تظهر المستحقة بزر «إنشاء القيود الدورية المستحقة»</span></>}
            </div>}
          </div>
          {jeCtl && <div className="row" data-jmdoc style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '6px 0' }}>
            <input className="inp" style={{ flex: 1, minWidth: 180 }} aria-label="مرجع المستند" placeholder="مرجع المستند المؤيد (رقم فاتورة، عقد، كشف…)" value={jm.docRef || ''} onChange={e => setJm(m => ({ ...m, docRef: e.target.value }))} />
            <label className="btn sm gh" style={{ cursor: 'pointer', minHeight: 44 }}>📎 صورة المستند<input type="file" accept="image/*" aria-label="صورة المستند" style={{ display: 'none' }} onChange={async e => { const fl = e.target.files && e.target.files[0]; e.target.value = ''; if (!fl) return; if (!fl.type.startsWith('image/')) return say('صورة فقط', 'no'); try { const url = await compressImage(fl, 1100, 0.6); setJm(m => ({ ...m, img: { url, name: fl.name } })); } catch { say('تعذّرت معالجة الصورة', 'no'); } }} /></label>
            {jm.img ? <><img src={jm.img.url} alt="" style={{ height: 40, borderRadius: 6 }} /><button className="btn sm gh" onClick={() => setJm(m => ({ ...m, img: null }))}>إزالة</button></> : jm.docId ? <span className="hint">مرفق محفوظ</span> : null}
            <label className="btn sm gh" style={{ cursor: 'pointer', minHeight: 44 }}>استيراد السطور من Excel<input type="file" accept=".xlsx,.csv" aria-label="استيراد سطور القيد" style={{ display: 'none' }} onChange={e => { const fl = e.target.files && e.target.files[0]; e.target.value = ''; if (fl) jmImport(fl); }} /></label>
            <input className="inp" style={{ width: 200 }} aria-label="بحث في الحسابات" placeholder="بحث عن حساب برمزه أو اسمه" value={jm.accQ || ''} onChange={e => setJm(m => ({ ...m, accQ: e.target.value }))} />
          </div>}
          <div className="enterprise-je-section enterprise-je-lines">
            <h3 style={{ margin: 0, font: 'inherit' }}>{isEn() ? 'Journal lines' : 'سطور القيد'}</h3>
            <div className="row enterprise-je-line-actions">
              <small>{isEn() ? 'SAR' : 'ريال سعودي'}</small>
              <button className="btn sm" onClick={() => setJm(m => ({ ...m, lines: [...m.lines, { code: '', debit: '', credit: '', projectId: '', deptId: '' }] }))}><Plus size={13} />سطر إضافي</button>
            </div>
          </div>
          {jm.lines.map((l, i) => (
            <div key={i} className="enterprise-je-line" data-rowgrp="jm" data-rowi={i}>
              <RowGrip grp="jm" i={i} n={jm.lines.length} onMove={jmMove} />
              <AcctPick org={org} accounts={A.accounts.filter(a => !a.susp && !a.off)} value={l.code} onChange={_acc => jmUp(i, 'code', _acc)} ariaLabel={isEn() ? 'Account' : 'الحساب'} emptyLabel="— اختر الحساب —"><select className="sel jm-acc" aria-label={isEn() ? 'Account' : 'الحساب'} value={l.code} onChange={e => jmUp(i, 'code', e.target.value)}>
                <option value="">— اختر الحساب —</option>
                {kinds.map(k => (
                  <optgroup key={k} label={ACC_KIND[k].ar}>
                    {A.accounts.filter(a => a.kind === k && !a.susp && !a.off && (a.code === l.code || !String(jm.accQ || '').trim() || (a.code + ' ' + a.name).includes(String(jm.accQ).trim()))).map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
                  </optgroup>
                ))}
              </select></AcctPick>
              {JM.partnerLine && !jm.opening && JE_LINE_PARTNER[l.code] && <PartyPick org={org} parties={(l.code === '2101' ? apSuppliers : arCustomers).filter(p => jeLinePartnerOk(l.code, p.key))} value={l.partnerKey || ''} onChange={_k => jmUp(i, 'partnerKey', _k)} ariaLabel={'شريك السطر ' + (i + 1)} emptyLabel={l.code === '2101' ? '— المورد (اختياري) —' : '— العميل (اختياري) —'} dataTag={'jm-' + i}><select className="sel" data-jm-partner={i} aria-label={'شريك السطر ' + (i + 1)} value={l.partnerKey || ''} onChange={e => jmUp(i, 'partnerKey', e.target.value)}><option value="">{l.code === '2101' ? '— المورد (اختياري) —' : '— العميل (اختياري) —'}</option>{(l.code === '2101' ? apSuppliers : arCustomers).filter(p => jeLinePartnerOk(l.code, p.key)).map(p => <option key={p.key} value={p.key}>{p.code ? p.code + ' · ' : ''}{p.name}</option>)}</select></PartyPick>}
              <label className="enterprise-je-amount">
                {isEn() ? 'Debit' : 'مدين'}
                <input className="inp n jm-d" inputMode="decimal" placeholder="0.00" value={l.debit}
                  onChange={e => jmUp(i, 'debit', e.target.value.replace(/[^\d.]/g, ''))} />
              </label>
              <label className="enterprise-je-amount">
                {isEn() ? 'Credit' : 'دائن'}
                <input className="inp n jm-c" inputMode="decimal" placeholder="0.00" value={l.credit}
                  onChange={e => jmUp(i, 'credit', e.target.value.replace(/[^\d.]/g, ''))} />
              </label>
              {projList(org).length > 0 && <select className="sel jm-prj" aria-label="مشروع السطر" value={l.projectId || ''} onChange={e => jmUp(i, 'projectId', e.target.value)}><option value="">{jm.projectId ? 'مشروع القيد' : 'بلا مشروع'}</option>{projList(org).map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select>}
              {deptOn(org) && <select className="sel jm-dept" aria-label="قسم السطر" data-jm-dept value={l.deptId || ''} onChange={e => jmUp(i, 'deptId', e.target.value)}><option value="">بلا قسم</option>{deptList(org, true).filter(d => d.active !== false || d.id === l.deptId).map(d => <option key={d.id} value={d.id}>{d.name}{d.active === false ? ' (موقوف)' : ''}</option>)}<option value={DEPT_SHARED}>مشترك</option></select>}
              {jm.lines.length > 2 && <button className="btn sm gh enterprise-je-remove" aria-label={isEn() ? 'Remove line' : 'حذف السطر'} onClick={() => setJm(m => ({ ...m, lines: m.lines.filter((_, x) => x !== i) }))}><X size={13} /></button>}
              {((JM.lineCc && !jm.opening) || JM.on) && <div data-jm-l2 className="enterprise-je-dimensions">
              {JM.lineCc && !jm.opening && <select className="sel jm-br" aria-label="مركز تكلفة السطر" disabled={!ccPL(l.code)} title={ccPL(l.code) ? undefined : 'سطور الأصول والالتزامات وحقوق الملكية تتبع فرع القيد'} value={ccPL(l.code) ? (l.branchId || '') : ''} onChange={e => jmUp(i, 'branchId', e.target.value)}>
                <option value="">فرع القيد (افتراضي)</option><option value={CC_HQ}>المركز الرئيسي</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                {l.branchId && l.branchId !== CC_HQ && !(org.branches || []).some(b => b.id === l.branchId) && <option value={l.branchId}>فرع غير معرّف</option>}</select>}
              {JM.on && <input className="inp jm-memo" aria-label="بيان السطر" placeholder="بيان السطر (اختياري)" maxLength={200} value={l.memo || ''} onChange={e => jmUp(i, 'memo', e.target.value)} />}
              {JM.on && piiHit(l.memo) && <div className="hint" data-jm-pii={i} style={{ gridColumn: '1 / -1', color: 'var(--amber)' }}>سيُخفى رقم شخصي في بيان هذا السطر عند الحفظ (يبقى آخر 4 أرقام)</div>}
              </div>}
            </div>
          ))}
          {!jm.opening && !jm.editOf && !jm.recur && <PeriodDistribution value={jm.distribution} plan={jmPlan} money={money}
            onChange={distribution => setJm(m => ({ ...m, distribution }))} />}
          {JM.on && <div className="hint" data-jm-piinote style={{ marginBottom: 8 }}>لا تكتب بيانات شخصية (هوية، آيبان، جوال، بطاقة) — تُخفى آليًا</div>}
          {jmCcBad(jm) > 0 && <div className="hint" data-jm-ccbad style={{ marginBottom: 8, color: 'var(--rose)' }}>{'مركز تكلفة السطر ' + jmCcBad(jm) + ' غير معرّف — اختر فرعًا أو المركز الرئيسي'}</div>}
        </Modal>
      )}
    </div>
  );
}
