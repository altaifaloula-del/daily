/**
 * مُركِّب شاشات المنصّة لاختبارات الواجهة (يُجمَّع بـ esbuild ويُفتح في Chromium).
 *   #<route>        — عرض ثابت لكل مركز/قسم/تطبيق (فحص الانهيار والتجاوز والأرقام)
 *   #live/<comp>/<who>/<view> — عرض حيّ بحالة قابلة للتغيير: window.cur (البيانات) · window.as(who) · window.lastSay
 */
import React from 'react'; import { createRoot } from 'react-dom/client';
import * as M0 from '../../App.jsx'; import { TenantBranding } from '../../mods/admin/TenantBranding.jsx';
const M = { ...M0, TenantBranding };   /* v56.0: شاشة هوية المنشأة */
import * as JC from '../../je-core.js';   // v56.338 codesStamp كما writeOps
import { CSS } from '../../styles.js'; import { domI18n, setLangGlobal } from '../../i18n.js';
import { setInfoTips, infoTipsOn } from '../../infotips.js';
import { InfoTip, InfoNote } from '../../mods/ui/InfoTip.jsx';
import { HrPiiModeCard } from '../../mods/admin/HrPiiModeCard.jsx';   // v56.263 #hrmode
import { HrPiiPermCard } from '../../mods/admin/HrPiiPermCard.jsx'; import { hrpSetLoaded } from '../../hr-pii.js'; import { authApi } from '../../storage.js';   // v56.236 #hrperm[/nomfa]
import { alSetFetcher, alFeedSet, alCacheClear } from '../../act-log.js'; window.__al = { alSetFetcher, alFeedSet, alCacheClear };   // v56.316 سجل النشاط: جالب بديل (رفض/فشل/صفحة) بلا Firestore
import { curSymOn, curSymSetOn, domCur } from '../../cur-sym.js'; import { isEn } from '../../i18n.js';
import { domAct } from '../../biz-act.js';   // v56.363 نشاط لكل فرع — مصطلحات التجزئة كما في PlatformApp   // v56.342 رمز الريال ⃁ كما في PlatformApp
import { AcctSkel } from '../../mods/ui/AcctSkel.jsx';   // v56.132 #skel/<tb|fs>[/from] — هيكل التحميل وحده (لقطات ووصولية)   // v56.86 شرح الأقسام خلف «i»: #…&itip يفعّله، وwindow.__itip(true|false) للتبديل
// تاريخ محلي (مثل today() في المنصة) — toISOString يعطي تاريخ UTC فيختلف اليوم بين منتصف الليل و3 فجرًا بتوقيت الرياض
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const dA = (k) => { const x = new Date(); x.setDate(x.getDate() - k); return iso(x); };
const m = iso(new Date()).slice(0, 7);
const B = [{ id: 'b1', name: 'المثال الشمال', isActive: true, defaultFloat: 300, shiftEndTime: '23:30' }, { id: 'b2', name: 'المثال الجنوب', isActive: true, defaultFloat: 300 }, { id: 'b3', name: 'العليا', isActive: true }];
const org = { ...M.emptyOrg({ name: 'مطاعم النموذج التجارية', taxNumber: '300000000000003' }), branches: B, taxCfg: { enabled: true, rate: 15 },
  uiCfg: { partyPick: false, setHub: false, apsNav: false },   // v56.370: القائمة الجانبية تُطفأ هنا لاختبارات «ب»، واختبارات v56.370 تفعّلها   // v56.362: تصميم الإعدادات الجديد مُفعّل في المنصة؛ يُطفأ هنا للاختبارات القائمة، واختبارات v56.362 تفعّله صراحةً
    // v56.286: البحث بالاسم مُفعّل افتراضيًا في المنصة؛ يُطفأ هنا لاختبارات القوائم القديمة (selectOption)، واختبارات v56.286 تفعّله صراحةً
  actLog: { sales: false },   // v56.322: سجل النشاط مُفعّل افتراضيًا في المنصة؛ يُطفأ هنا كي تبقى اختبارات الواجهة القديمة كما هي، واختباراته تفعّله صراحةً
  employees: [{ id: 'e1', name: 'أحمد علي', branchId: 'b1', jobTitle: 'كاشير', baseSalary: 3000, housingAllowance: 750, transportAllowance: 300, hireDate: '2024-03-01', nationality: 'سعودي', iban: 'SA0380000000608010167519', idNumber: '1010101010', status: 'active' },
    { id: 'e2', name: 'سالم محمد الحربي', branchId: 'b2', jobTitle: 'طباخ رئيسي', baseSalary: 4000, housingAllowance: 1000, transportAllowance: 400, hireDate: '2023-01-15', nationality: 'مصري', status: 'active' },
    { id: 'e3', name: 'خالد عمر', branchId: 'b3', jobTitle: 'مدير فرع', baseSalary: 6500, housingAllowance: 1500, transportAllowance: 500, hireDate: '2022-06-10', status: 'active' }],
  partners: [{ id: 's1', name: 'مؤسسة اللحوم الطازجة للتجارة', type: 'supplier', vatNo: '300111222300003', phone: '0500000000' }, { id: 's2', name: 'شركة الخضار', type: 'supplier' }, { id: 'c1', name: 'شركة التموين المتحدة', type: 'customer' }],
  suppliers: [{ id: 's1', name: 'مؤسسة اللحوم الطازجة للتجارة' }, { id: 's2', name: 'شركة الخضار' }],
  products: [{ id: 'p1', name: 'برجر لحم دبل', sellPrice: 23, cat: 'وجبات', parts: [] }, { id: 'p2', name: 'بطاطس', sellPrice: 8, cat: 'وجبات', parts: [] }, { id: 'p3', name: 'عصير برتقال طازج', sellPrice: 12, cat: 'مشروبات', parts: [] }],
  users: [{ id: 'u1', name: 'ماهر', email: 'own@x.sa', role: 'system_admin' }, { id: 'u2', name: 'أحمد علي', email: 'c@x.sa', role: 'cashier', branchId: 'b1' }] };
const cl = (id, b, k, rev, v, st) => ({ id, branchId: b, branchName: B.find(x => x.id === b).name, date: dA(k), status: st || 'approved', totalRevenue: rev, cashSales: rev * .6, cardSales: rev * .3, deliverySales: [{ appId: 'jahez', amount: rev * .1 }], expenses: [{ id: 'x' + id, categoryId: 'c1', categoryName: 'مشتريات خضار', amount: 120, isTaxable: true, paymentMethod: 'cash' }], totalExpenses: 120, variance: v, actualCashCount: 1000, expectedCashInSafe: 1000 - v, createdBy: 'أحمد علي', transferredToMainTreasury: 500, supplierPayments: [] });
const ops0 = { ...M.emptyOps(),
  closings: [cl('c1', 'b1', 1, 9420, -70, 'submitted'), cl('c2', 'b2', 1, 8115.5, 0), cl('c3', 'b3', 2, 7324.5, -12), cl('c4', 'b1', 8, 9000, 0), cl('c5', 'b2', 30, 8000, 5)],
  invoices: [{ id: 'v1', supplierId: 's1', supplierName: 'مؤسسة اللحوم الطازجة للتجارة', amount: 4830, taxable: true, date: dA(10), dueDate: dA(3), invoiceNo: 'INV-1021', branchId: 'b1' }, { id: 'v2', supplierId: 's2', supplierName: 'شركة الخضار', amount: 920, date: dA(2), dueDate: dA(-5), invoiceNo: '7781', branchId: 'b2' }],
  advances: [{ id: 'a1', employeeId: 'e1', employeeName: 'أحمد علي', branchId: 'b1', month: m, date: dA(3), type: 'advance', amount: 500, reason: 'سلفة' }],
  posShifts: [{ id: 's1', openedBy: 'أحمد علي', branchId: 'b1', date: dA(1), status: 'closed', diff: -15, total: 2400, n: 96, expected: 500, counted: 485 }],
  attendanceEvents: [{ id: 'ev1', employeeId: 'e1', type: 'in', at: dA(1) + 'T08:00:00' }, { id: 'ev2', employeeId: 'e1', type: 'out', at: dA(1) + 'T18:30:00' }],
  transfers: [{ id: 't1', closingId: 'c2', date: dA(1), branchId: 'b2', branchName: 'المثال الجنوب', amount: 500, status: 'pending', referenceNo: 'TR-1' }],
  notifications: [], purchaseOrders: [{ id: 'po1', poNo: 'PO-0001', supplierId: 's1', supplierName: 'مؤسسة اللحوم الطازجة للتجارة', status: 'pending', at: dA(1), lines: [] }] };

// بيانات المخزون والمستودعات للتدفقات الحية (هدر، جرد أعمى، أسعار)
const td = iso(new Date());
org.warehouses = [{ id: 'wh-main', name: 'المستودع الرئيسي', kind: 'main', accCode: '160101', active: true }, { id: 'wh-b1', name: 'مستودع الشمال', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102', active: true }];
org.items = [{ id: 'i1', name: 'لحم غنم', unit: 'كجم', cost: 40, isActive: true }, { id: 'i2', name: 'طماطم', unit: 'كجم', cost: 4, isActive: true }];
org.purchaseCfg = { perpetualFrom: '2020-01' };
org.products = [...org.products, { id: 'p9', name: 'مندي لحم', sellPrice: 60, parts: [{ itemId: 'i1', qty: 0.41, yield: 82 }, { itemId: 'i2', qty: 0.1 }] }];
const ops = { ...ops0,
  whMoves: [{ id: 'o1', whId: 'wh-b1', branchId: 'b1', itemId: 'i1', kind: 'in', qty: 50, unitCost: 40, date: '2026-01-01', at: '2026-01-01T00:00:00' }, { id: 'o2', whId: 'wh-b1', branchId: 'b1', itemId: 'i2', kind: 'in', qty: 100, unitCost: 4, date: '2026-01-01', at: '2026-01-01T00:00:01' }],
  closings: [...ops0.closings, { id: 'ctd', branchId: 'b1', branchName: B[0].name, date: td, status: 'submitted', totalRevenue: 1000, expenses: [] }] };
window.__spg = (td) => { const d = (k) => { const x = new Date(td + 'T12:00:00'); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
  const o = (id, ph, nm, k, tot, br) => ({ id, no: id, branchId: br, date: d(k), at: d(k) + 'T12:00:00', total: tot, vat: 0, net: tot, status: 'paid', lines: [{ productId: 'p1', name: 'برجر', qty: 1, price: tot }], loyalty: { phone: ph, name: nm } });
  return [o('g1', '511111111', 'أحمد الحربي', 3, 2000, 'b1'), o('g2', '522222222', 'احمد الحربي', 5, 50, 'b1'), o('g3', '533333333', 'منى', 2, 80, 'b2'), o('g4', '511111111', 'أحمد الحربي', 10, 120, 'b1')]; };
window.routes = [...Object.entries(M.HUBS).flatMap(([h, c]) => c.views.map(v => 'hub/' + h + '/' + v.id)), ...M.ACCT_SECTIONS.map(s => 'acct/' + s.v),
  ...['Launcher', 'PosApp', 'Inventory', 'Partners', 'SalesHub', 'QrFeedback', 'MktGrowth', 'AppsCenter', 'BranchWarehouse', 'Admin', 'AuditView', 'DataHub'].map(c => 'comp/' + c)];   // v56.312 لوحة البيانات
const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
const dark = location.hash.includes('dark');
document.body.innerHTML = '<div class="rms mode-' + (dark ? 'dark' : 'light') + ' thm-mizan' + (location.hash.includes('&rp') ? ' thm-restpro' : '') + (localStorage.getItem('rms8:lang') === 'en' ? ' lang-en" dir="ltr' : '') + '"><div class="page"><div class="page-inner" id=r></div></div></div>';
if (localStorage.getItem('rms8:lang') === 'en') domI18n(true);
window.__M = M;   // v45.6: لاختبار دوال الطباعة
const ME = { admin: { id: 'u1', name: 'ماهر', role: 'system_admin' }, ho: { id: 'u5', name: 'سارة', role: 'head_office' }, bm: { id: 'u3', name: 'خالد', role: 'branch_manager', branchId: 'b1' },
  bm2: { id: 'u4', name: 'سعد', role: 'branch_manager', branchId: 'b1' }, ctl: { id: 'u9', name: 'ريم', role: 'cost_controller' }, acc: { id: 'u7', name: 'منى', role: 'accountant' }, cs: { id: 'u8', name: 'نورة', role: 'cashier', branchId: 'b1' }, gm: { id: 'u6', name: 'فهد', role: 'general_management' },
  fin: { id: 'u10', name: 'ليلى', role: 'finance_department' }, rm: { id: 'u11', name: 'ماجد', role: 'regional_manager', branchId: 'b1' },
  dlg: { id: 'u12', name: 'هالة', email: 'dlg@x.sa', role: 'accountant' } };   // v56.72: مفوَّض إعدادات التطبيق (بريده للمطابقة)   // v56.63: المالية والإقليمي لاختبار ظهور فواتير المبيعات   // v56.50 gm: المدير العام
const [kind, a, b, c] = decodeURIComponent(location.hash.slice(1)).replace('&dark', '').replace('&rp', '').replace('&itip', '').split('/');
if (location.hash.includes('&itip')) setInfoTips(true); window.__itip = setInfoTips;
const base = { org, myBranches: B, branches: B, commitOrg: async () => true, say: (x) => { window.lastSay = x; }, setTab: (t) => { window.__nav = 'tab:' + t; }, onClose: () => {}, onStartNew: () => {}, theme: 'mizan', online: [], pulse: {}, openAcctView: (v) => { window.__nav = 'acct:' + v; }, openInvView: () => {} };
class EB extends React.Component { constructor(p) { super(p); this.state = { e: null }; } componentDidCatch(e) { window.__crash = String(e && e.message); this.setState({ e }); } render() { return this.state.e ? React.createElement('div', { id: 'crash' }, 'CRASH: ' + this.state.e.message) : this.props.children; } }
function Live() {
  const [o, setO] = React.useState(ops); window.cur = o;
  // v56.0: الحفظ يبني على أحدث حالة (كما يقرأ writeOps أحدث نسخة سحابية) — كان يبني على نسخة الرسم الأخيرة فيمحو حفظٌ تالٍ في الدورة نفسها سابقَه
  const oRef = React.useRef(o); oRef.current = o; const setO2 = (v) => { oRef.current = typeof v === 'function' ? v(oRef.current) : v; setO(oRef.current); }; const [who, setWho] = React.useState(b || 'admin'); window.as = setWho;
  const [g, setG] = React.useState(org); window.curOrg = g; window.setOps = setO2; window.setOrg = setG;   // v39.0: حقن بيانات للاختبار
  M.lypSetOn && M.lypSetOn(g); M.dhSetOn && M.dhSetOn(g); M.appsSetOn && M.appsSetOn(g);   // v56.364   // v56.312   // v56.37: كما في PlatformApp — مفتاح فصل أسماء الولاء
  M.icSetOn && M.icSetOn(g); M.pfSetOn && M.pfSetOn(g);   // v56.201/v56.206: كما في PlatformApp
  curSymSetOn(g); const csOn = curSymOn(g); React.useEffect(() => { domCur(csOn, isEn); }, [csOn]);   // v56.342 كما في PlatformApp
  const actW = M.actScopeOf(g, ME[who]) === 'retail' && !isEn(); React.useEffect(() => { domAct(actW); }, [actW]);   // v56.363 كما في PlatformApp
  const [pu, setPu] = React.useState(base.pulse); window.setPulse = setPu;   // shell-proto-87: سجل تدقيق تجريبي لسجل النشاط
  const itOn = infoTipsOn(g); React.useLayoutEffect(() => { if (itOn || !location.hash.includes('&itip')) setInfoTips(itOn); }, [itOn]);   // v56.86 كما في PlatformApp
  const [hv, setHv] = React.useState(c); window.hub = setHv;   // تنقّل بين المراكز مع بقاء البيانات
  // v56.0 (GAP-018): window.__cloudDown يحاكي تعذّر الوصول للسحابة (الحفظ يفشل بصدق كما في writeOps دون اتصال)
  const commit = async (fn) => { if (window.__cloudDown) { window.__downTries = (window.__downTries || 0) + 1; return false; } const o = oRef.current; try { const nx0 = fn(JSON.parse(JSON.stringify(o))); const nx1 = ME[who].branchId ? nx0 : M.syncHrMarks(g, o, M.syncPoInbox(g, nx0));   /* v56.83: علامة شهر الرواتب كما writeOpsRaw */ const nx2 = M.dedupeSameId(o, M.assignVouchers(g, o, M.syncSaleMoves(g, o, nx1))); const sp = M.hrsSplitApply(g, o.hrSignDocs, nx2.hrSignDocs); const nx = JC.codesStamp(o, sp.full ? { ...nx2, hrSignDocs: sp.after } : nx2, g, M.today());   /* v56.338 كما writeOps */   /* v56.262 (H3d) كما commit */
    // v49.1: الحارسان المركزيان كما في writeOps — الرصيد السالب والتكرار
    const ng = M.negStockChanges(g, o, nx); if (ng.length) { window.lastSay = 'لم يُحفظ — ' + M.negStockMsg(g, ng); return false; }
    if (M.opsrVoidBlock(ME[who].role, o, nx).length) { window.lastSay = 'لم يُحفظ — ' + M.OPSR_VOID_MSG; return false; }   // v56.76 قرار المالك (ب) كما writeOpsRaw
    { const fb = M.fiBlock(g, ME[who].role, o, nx); if (fb.length) { window.lastSay = 'لم يُحفظ — ' + M.fiBlockMsg(fb); return false; } }   // v56.79 قرار المالك O1 كما writeOpsRaw
    { const hb = M.hrDelBlock(g, o, nx, !ME[who].branchId); if (hb.length) { window.lastSay = 'لم يُحفظ — ' + M.hrDelMsg(hb); return false; } }   // v56.83 قرار المالك (4) كما writeOpsRaw
    const dp = M.findRecentDups(o, nx); if (dp.length) { window.lastSay = 'لم يُحفظ — ' + dp[0].msg; return false; }
    setO2(nx); return true; } catch (e) { window.lastErr = e.message; return false; } };
  // window.__orgLockGuard: الحارس المركزي للإقفال كما في commitOrg الحقيقي (يُفعَّل في الاختبار الذي يحتاجه فقط)
  const commitOrg = async (fn, log) => { if (window.__orgThrow) throw new Error(window.__orgThrow);   /* v56.356: استثناء أثناء الحفظ ⇒ رسالة لا صمت */ if (window.__orgDown) { window.__orgDownTries = (window.__orgDownTries || 0) + 1; return false; }   /* v56.129: فشل حفظ إعدادات المنشأة (اختبار «لا نجاح زائف») */ try { const nx = fn(JSON.parse(JSON.stringify(g)));
    if (window.__orgLockGuard) { const why = M.lockedLedgerWhy(g, oRef.current, nx, oRef.current); if (why) { window.lastSay = why === 'accounts' ? M.LOCK_ACC_MSG : 'لم يُحفظ: هذا التعديل يغيّر قيودًا في شهر مقفل محاسبيًا 🔒 — الفتح الاستثنائي من المحاسبة ← الإقفال'; return false; } }
    const cl = M.coaClashNew(g, nx); if (cl) { window.lastSay = cl; return false; }   // v56.139 كما commitOrg
    setG(nx); if (log) (window.__orgLog = window.__orgLog || []).push(log); return true; } catch (e) { window.lastErr = e.message; return false; } };
  const myB = ME[who].branchId ? B.filter(x => x.id === ME[who].branchId) : B;   // فريق الفرع يرى فرعه فقط
  const ov = window.__rawOps ? o : M.fiLive(o);   // v56.95: window.__rawOps يمرّر الملف كاملًا (بالملغى) لاختبار أن الشاشة نفسها تستبعده · v56.79: كما ops في PlatformApp — الملغى خارج الشاشات (بلا ملغى المرجع نفسه)
  const P = { ...base, pulse: pu, myBranches: myB, branches: myB, org: g, ops: ov, scoped: ov, me: ME[who], commit, commitOrg, invIntent: hv ? { v: hv, ts: 1 } : null, acctIntent: a === 'Accounting' && hv ? { v: hv, ts: 1 } : null };
  // شكاوى QR: بيانات مصطنعة، وupd بديل يسجّل ما يُكتب على الشكوى (لا Firestore في الاختبار)
  const QF = a === 'QrComplaints' ? { scopeFb: window.__qrFb || [], nb: (id) => (B.find(x => x.id === id) || {}).name || id, ro: false, loading: false,
    upd: async (it, build, ok) => { if (window.__qrUpdFail) return false; (window.__qrUpd = window.__qrUpd || []).push({ id: it.id, ...build({ arrayUnion: (v) => v, serverTimestamp: () => 0 }) }); if (ok) window.lastSay = ok; return true; } } : {};
  // v56.376: رموز QR للفروع وصفحة التقييم العامة (Firestore بديل عبر window.__qrFsTest)
  const QB = a === 'QrBranchesView' ? { brs: myB, fb: window.__qrFb || [], pub: window.__qrPub || {}, canPublish: true, canAddBranch: false } : a === 'QrRatePublic' ? { branchId: window.__qrRateBr || 'b1' } : {};
  return React.createElement(React.Fragment, null, React.createElement(M[a], { key: who, ...P, ...QF, ...QB, ...(a === 'Hub' ? { hubId: hv.split(':')[0], view: hv.split(':')[1], kpiLoad: window.__kpiLoad } : {}) }),
    React.createElement(M.DocPeekHost, { org: g, ops: o }), React.createElement(M.VoiceSearchHost, { lang: 'ar' }));   // v47.5 المضيفان العامّان كما في القشرة
}
let el;
// v51.4: بطاقة الاشتراك لمنشأة مشتركة (الخادم يُحاكى في الاختبار بالتقاط طلبات /api/billing)
const SubCard = React.lazy(() => import('../../mods/admin/SubscriptionCard.jsx').then(m => ({ default: m.SubscriptionCard })));
// v51.5: لوحة مُكتسَب وصفحة التسجيل العام (الخادم يُحاكى بالتقاط /api/provider و/api/signup)
const ProvC = React.lazy(() => import('../../mods/admin/ProviderConsole.jsx').then(m => ({ default: m.ProviderConsole })));
const SignupP = React.lazy(() => import('../../mods/signup/SignupPage.jsx').then(m => ({ default: m.SignupPage })));
// v56.341 (الجولة 2): #attkiosk — شاشة حساب «كشك الحضور» المخصص كما تعرضها القشرة للعضوية role=kiosk (kioskMem) — الخادم يُحاكى باعتراض /api/att
const AttKioskP = React.lazy(() => import('../../mods/hr/AttKioskSrv.jsx').then(m => ({ default: m.AttKioskSrv })));
// v56.5: بوابة الدخول — fbLogin بديلة تسجّل كل استدعاء ولا تنجح إلا بـ Right1234 (لا تجاوز للمصادقة)، وfbMfa بالرمز 123456 فقط
function GateHost() {
  const [, force] = React.useState(0);
  window.__gate = window.__gate || { calls: [], mfaCalls: [] };
  const fbLogin = async (email, pass) => { window.__gate.calls.push({ email, pass, t: performance.now() }); await new Promise(r => setTimeout(r, 120));
    if (a === 'mfa' && pass === 'Right1234') return { ok: false, mfa: true };
    return pass === 'Right1234' ? { ok: true } : { ok: false, err: 'كلمة السر غير صحيحة' }; };
  const fbMfa = async (code) => { window.__gate.mfaCalls.push(code); await new Promise(r => setTimeout(r, 80)); return code === '123456' ? { ok: true } : { ok: false, err: 'الرمز غير صحيح' }; };
  const onLang = () => { const en = localStorage.getItem('rms8:lang') === 'en'; setLangGlobal(en ? 'ar' : 'en'); domI18n(!en); force(x => x + 1); };
  return React.createElement(M.FbGate, { css: '', theme: 'mizan', fbLogin, fbMfa, fbFirstSetup: fbLogin, notice: b === 'expired' ? 'انتهت جلستك — سجّل الدخول من جديد' : '', onLang });
}
// v56.86: #itip/modal — شرح «i» داخل نافذة Modal المشتركة (Esc يغلق الشرح لا النافذة) + شرحان خارجها (واحد مفتوح في كل مرة)
function ItipHost() {
  const [open, setOpen] = React.useState(true); window.__modalCloses = window.__modalCloses || 0;
  const close = React.useCallback(() => { window.__modalCloses++; setOpen(false); }, []);
  return React.createElement('div', { className: 'card', style: { margin: 16 } },
    React.createElement('div', { className: 'card-t' }, 'شرحان خارج النافذة'),
    React.createElement(InfoNote, { t: 'دليل الحسابات', className: 'note', 'data-out': 'a' }, 'كل حساب برمزه واسمه ونوعه (أصول/خصوم/حقوق ملكية/إيرادات/مصروفات) — بما فيها حساباتك المخصّصة.'),
    React.createElement(InfoNote, { t: 'ميزان المراجعة', className: 'note', 'data-out': 'b' }, 'كل حساب برمزه ونوعه ومجموع مدينه ودائنه ورصيده — جاهز للمراجعة.'),
    open && React.createElement(M.Modal, { title: 'نافذة اختبار', onClose: close },
      React.createElement('p', null, 'محتوى النافذة'),
      React.createElement(InfoTip, { title: 'قائمة الدخل' }, 'الإيرادات والمصروفات وصافي الربح/الخسارة بأرقام الفترة المحددة.')));
}
// v56.236: #hrperm[/nomfa] — بطاقة صلاحيات بيانات الموظفين الحساسة بخادم بديل يسجّل ما يُحفظ (لا Firebase)
window.__hrpSet = hrpSetLoaded;   // v56.258: محاكاة ما حمّله الجهاز من بيانات محمية
function HrPermHost() {
  window.__hrp = window.__hrp || { saved: [], org: null };
  authApi.getHrPerm = async () => ({ roles: { accountant_view: ['iban'] } });
  authApi.mfaInfo = async () => ({ enrolled: a !== 'nomfa', used: a !== 'nomfa' });
  authApi.setHrPerm = async (roles) => { window.__hrp.saved.push(roles); return true; };
  const commitOrg = async (fn) => { window.__hrp.org = fn({}); return true; };
  return React.createElement('div', { style: { padding: 16, maxWidth: 1100 } }, React.createElement(HrPiiPermCard, { org: {}, me: ME.admin, commitOrg, say: (m) => { window.lastSay = m; } }));
}
// v56.263 (H4): #hrmode — بطاقة تشغيل الحجب بحالة قابلة للتغيير وخادم بديل (window.__hm)
function HrModeHost() {
  const H = window.__hm = window.__hm || {}; authApi.mfaInfo = async () => ({ enrolled: true, used: true });
  const [g, setG] = React.useState(H.org || { employees: [] }); const [o, setO] = React.useState(H.ops || {}); H.cur = { org: g, ops: o }; window.__hmSetOrg = setG; window.__hmSetOps = setO;
  const commitOrg = async (fn) => { setG(x => fn(x)); return true; }; const commit = async (fn) => { setO(x => fn(x)); return true; };
  const deps = { hrModeWrite: async (from, to) => (H.modeLog = [...(H.modeLog || []), [from, to]], H.modeFail ? { ok: false, why: 'رفضت قواعد الخادم' } : { ok: true }), loadRelease: async () => H.rel || null, hrsSlipAmounts: async () => new Map(Object.entries(H.slips || {})), tryGet: async (k) => ({ ok: true, value: (H.docs || {})[k] || { e: {} } }) };
  return React.createElement('div', { style: { padding: 16, maxWidth: 1100 } }, React.createElement(HrPiiModeCard, { org: g, ops: o, me: ME.admin, commit, commitOrg, deps, say: (m) => { window.lastSay = m; } }));
}
if (kind === 'hrmode') el = React.createElement(HrModeHost);
else if (kind === 'hrperm') el = React.createElement(HrPermHost);
else if (kind === 'itip') el = React.createElement(ItipHost);
else if (kind === 'skel') el = React.createElement('div', { className: 'mz-motion', style: { padding: 16 } }, React.createElement(AcctSkel, { kind: a || 'tb', hasFrom: b === 'from', head: React.createElement('span', { className: 'hint' }, 'من 2026-01-01 إلى 2026-11-30') }));
else if (kind === 'gate') el = React.createElement(GateHost);
else if (kind === 'live') el = React.createElement(Live);
else if (kind === 'provider') el = React.createElement(React.Suspense, { fallback: null }, React.createElement(ProvC, { say: (m) => { window.lastSay = m; } }));
else if (kind === 'attkiosk') el = React.createElement(React.Suspense, { fallback: null }, React.createElement(AttKioskP, { standalone: true, branchId: 'b1', branchName: '', onLogout: () => { window.__kioskOut = (window.__kioskOut || 0) + 1; } }));
else if (kind === 'signup') el = React.createElement(React.Suspense, { fallback: null }, React.createElement(SignupP));
else if (kind === 'subcard') el = React.createElement(React.Suspense, { fallback: null }, React.createElement(SubCard, { branches: 2, tenant: { id: 'c2', name: 'مطعم تجريبي', plan: 'pro', region: 'me-central2', status: 'active', firebase: { projectId: 'mithqal-c2' } } }));
else { const P = { ...base, ops, scoped: ops, me: ME.admin, commit: async () => true, acctIntent: kind === 'acct' ? { v: a, ts: 1 } : null, invIntent: null };
  el = kind === 'hub' ? React.createElement(M.Hub, { ...P, hubId: a, view: b }) : kind === 'acct' ? React.createElement(M.Accounting, P) : React.createElement(M[a], P); }
createRoot(document.getElementById('r')).render(React.createElement(EB, null, el));
