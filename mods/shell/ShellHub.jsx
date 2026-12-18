/* نموذج أولي «واجهة العمل v2» — إطار التطبيق: شريط القوائم العلوي بدل صف الأقسام، وزر العودة لشبكة التطبيقات.
   يُرسم من Hub في App.jsx فقط حين shellHub(org, hubId) (org.uiShell.v2 === true، مركز «المشتريات» وحده في التجربة).
   الأقسام المعروضة هي نفسها التي يسمح بها دور المستخدم (views المحسوبة في Hub) — لا صلاحية جديدة. */
import React, { useState } from 'react';
import { Truck, HardDrive, Landmark, Scale } from 'lucide-react';
import { AppSettingsButton, roleHasTab, ROLES } from '../../App.jsx';
import { apsHubApp } from '../../settings-registry.js';
import { TopMenu, L } from './ShellV2.jsx';

/** قوائم «المشتريات»: k = القسم أو القسم:التبويب (التبويب داخل شاشة الموردين القائمة) */
export const PUR_MENUS = [
  { id: 'bills', ar: 'الفواتير', en: 'Bills', items: [
    { k: 'suppliers:inv', v: 'suppliers', ar: 'فواتير الموردين', en: 'Supplier bills' },
    { k: 'suppliers:fx', v: 'suppliers', ar: 'إيجارات وفواتير الفروع', en: 'Branch rent & utilities' }] },
  { id: 'orders', ar: 'المشتريات', en: 'Purchasing', items: [
    { k: 'suppliers:po', v: 'suppliers', ar: 'أوامر الشراء', en: 'Purchase orders' },
    { k: 'rfq', v: 'rfq', ar: 'طلبات عروض الأسعار', en: 'Requests for quotation' },
    { k: 'reorder', v: 'reorder', ar: 'المشتريات الذكية', en: 'Smart purchasing' }] },
  { id: 'reports', ar: 'التقارير', en: 'Reporting', items: [
    { k: 'suprep', v: 'suprep', ar: 'تقرير مشتريات الموردين', en: 'Supplier purchases report' }] },
];
/** القوائم بعد تصفيتها بالأقسام المسموحة لدور المستخدم */
export const shellMenusFor = (menus, viewIds) => (menus || []).map(m => ({ ...m, items: m.items.filter(x => (viewIds || []).includes(x.v)) })).filter(m => m.items.length);

export function ShellHub({ hubId, cfg, views, cur, go, rest }) {
  const ids = views.map(v => v.id);
  // v56.90: شارة «أوامر الشراء» كما في الشكل القديم — طلبات شراء الفروع بانتظار المراجعة (لمن يُصدر الأوامر)
  const reqN = ROLES[(rest.me || {}).role]?.scope !== 'own' ? ((rest.ops || {}).purchaseReqs || []).filter(r => r && r.status === 'pending').length : 0;
  const menus = shellMenusFor(PUR_MENUS, ids).map(m => ({ ...m, items: m.items.map(x => (x.k === 'suppliers:po' && reqN ? { ...x, badge: reqN } : x)) }));
  if (rest.me && roleHasTab(rest.me, 'partners') && rest.setTab) menus.push({ id: 'cfg', ar: 'الإعداد', en: 'Configuration', items: [{ k: '@partners', v: '@', ar: 'بطاقات الموردين', en: 'Supplier cards' }] });
  const [sub, setSub] = useState('inv');
  const key = cur === 'suppliers' ? 'suppliers:' + sub : cur;
  const pick = (k) => { if (k === '@partners') return rest.setTab('partners'); const [v, s] = k.split(':'); if (s) setSub(s); go(v); };
  const V = views.find(v => v.id === cur) || {}; const Cur = V.comp;
  const app = apsHubApp(hubId, cur);
  return (
    <div className="shv-root" data-shv-root={hubId}>
      <TopMenu app={{ ar: cfg.ar, en: 'Purchasing' }} icon={cfg.icon || Truck} menus={menus} cur={key} onPick={pick} onHome={() => rest.setTab && rest.setTab('home')}
        end={app ? <AppSettingsButton key={app} appId={app} {...rest} /> : null} />
      {Cur ? (cur === 'suppliers' ? <Cur {...rest} shell={{ tab: sub, onTab: setSub }} /> : cur === 'rfq' ? <Cur {...rest} shell={{}} /> : <Cur {...rest} />)
        : <div className="card"><div className="empty">{L('لا توجد أقسام متاحة لصلاحيتك.', 'No sections are available for your role.')}</div></div>}
    </div>);
}

/* ============ v56.90 الدفعة 1: إطار «المخزون والمنتجات» (التبويب inv خارج Hub) ============
   نفس TopMenu: الأقسام كما في صف الأقسام القديم (Inventory.jsx) بأسمائها، والتقارير بنودًا تنفّذ دوال الطباعة القائمة.
   k = قسم الشاشة (view) أو «@…» لإجراء. الشارات (الهدر وتنبيهات الأسعار) تبقى ظاهرة كما في الشكل القديم. */
export const INV_MENUS = [
  { id: 'stock', ar: 'المخزون', en: 'Inventory', items: [
    { k: 'items', ar: 'الأصناف والأرصدة', en: 'Items & balances' }, { k: 'vouchers', ar: 'السندات المخزنية', en: 'Stock vouchers' },
    { k: 'moves', ar: 'الحركات', en: 'Movements' }, { k: 'count', ar: 'الجرد', en: 'Stocktake' }, { k: 'wh', ar: 'المستودعات', en: 'Warehouses' }] },
  { id: 'kitchen', ar: 'المطبخ والوصفات', en: 'Kitchen & recipes', items: [
    { k: 'recipes', ar: 'الوصفات والتكلفة', en: 'Recipes & costing' }, { k: 'prep', ar: 'قائمة التحضير اليومية', en: 'Daily prep list' },
    { k: 'production', ar: 'أوامر الإنتاج', en: 'Production orders' }, { k: 'menu', ar: 'هندسة القائمة', en: 'Menu engineering' }] },
  { id: 'control', ar: 'الرقابة', en: 'Control', items: [
    { k: 'usage', ar: 'الاستهلاك النظري والفعلي', en: 'Theoretical vs actual usage' }, { k: 'turnover', ar: 'الدوران وفروق أسعار الشراء', en: 'Turnover & purchase price variance' },
    { k: 'waste', ar: 'ضبط الهدر', en: 'Waste control' }, { k: 'prices', ar: 'تنبيهات الأسعار', en: 'Price alerts' }] },
  { id: 'reports', ar: 'التقارير', en: 'Reporting', items: [
    { k: '@printStock', ar: 'تقرير المخزون والأرصدة', en: 'Stock & balances report' }, { k: '@printCount', ar: 'ورقة جرد ورقية', en: 'Paper count sheet' }] },
];
/** v56.363 نشاط لكل فرع: نطاق المستخدم كله «معرض تجزئة» ⇒ قائمة «المنتجات» بدل «المطبخ والوصفات» (بلا التحضير والإنتاج وهندسة القائمة) */
export const INV_RETAIL_MENU = { id: 'kitchen', ar: 'المنتجات', en: 'Products', items: [{ k: 'recipes', ar: 'المنتجات والتكلفة', en: 'Products & costing' }] };
/** شريط «المخزون» العلوي — badges: { waste, prices } · onAct: { printStock, printCount } · end: زر إعدادات التطبيق القائم */
export function InvTopMenu({ cur, onPick, onAct, onHome, badges, mainLabel, end, brWh, retail }) {
  const B = badges || {};
  // v56.311: «مستودع الفرع» قسم في «المخزون» لمن يملك الشاشتين
  const menus = INV_MENUS.map(m => (retail && m.id === 'kitchen' ? INV_RETAIL_MENU : m)).map(m => (brWh && m.id === 'stock' ? { ...m, items: [...m.items, { k: 'brwh', ar: 'مستودع الفرع', en: 'Branch warehouse' }] } : m)).map(m => ({ ...m, items: m.items.map(x => ({ ...x, ...(x.k === 'count' && mainLabel ? { ar: x.ar + mainLabel.ar, en: x.en + mainLabel.en } : {}), ...(B[x.k] ? { badge: B[x.k] } : {}) })) }));
  const pick = (k) => { if (k === '@printStock') return onAct.printStock(); if (k === '@printCount') return onAct.printCount(); onPick(k); };
  return <TopMenu app={{ ar: 'المخزون والمنتجات', en: 'Inventory' }} icon={HardDrive} menus={menus} cur={cur} onPick={pick} onHome={onHome} end={end} />;
}

/* ============ v56.92 الدفعة 2: إطارا «الخزينة والترحيل» و«المحاسبة» (قسمان في مركز «المالية والمحاسبة» finhub) ============
   نفس TopMenu (لا نسخة ثانية): الأقسام كما في الشكل القديم بأسمائها وصلاحياتها، والتقارير بنودًا تنفّذ دوال الطباعة القائمة،
   وقائمة «المالية والمحاسبة» تنقل لبقية أقسام المركز المسموحة لدور المستخدم (views المحسوبة في Hub) — لا صلاحية جديدة. */
/** أسماء أقسام المركز بالإنجليزية (الأسماء العربية من HUBS.finhub في App.jsx) */
export const FIN_VIEW_EN = { acct: 'Accounting', treasury: 'Treasury', entities: 'Entities', cardrec: 'Card settlement reconciliation', ibanctl: 'Payment account control' };
/** قائمة «المالية والمحاسبة»: بقية أقسام المركز (عدا الحالي) — nav: { views, cur, go } من Hub */
export const finNavMenu = (nav) => { if (!nav || !nav.go) return null; const its = (nav.views || []).filter(v => v.id !== nav.cur).map(v => ({ k: '@hub:' + v.id, ar: v.ar, en: FIN_VIEW_EN[v.id] || v.ar }));
  return its.length ? { id: 'fin', ar: 'المالية والمحاسبة', en: 'Finance & accounting', items: its } : null; };
const navPick = (nav, k) => { if (nav && k.startsWith('@hub:')) { nav.go(k.slice(5)); return true; } return false; };

/** «الخزينة والترحيل»: central = نطاق المركز (أوامر الصرف والسندات والكشف كما في الشكل القديم) · onAct: { printTreasury } */
export function TrsTopMenu({ cur, onPick, onAct, onHome, central, nav, end }) {
  const menus = [
    { id: 'docs', ar: 'المستندات', en: 'Documents', items: [{ k: 'in', ar: 'سندات التوريد', en: 'Branch remittances' },
      ...(central ? [{ k: 'out', ar: 'أوامر الصرف', en: 'Disbursement orders' }, { k: 'cv', ar: 'سندات القبض والصرف', en: 'Receipt & payment vouchers' }] : [])] },
    ...(central ? [{ id: 'reports', ar: 'التقارير', en: 'Reporting', items: [{ k: 'led', ar: 'كشف حركة الخزينة', en: 'Treasury statement' }, { k: '@printTreasury', ar: 'طباعة كشف حركة الخزينة الرئيسية', en: 'Print the main treasury statement' }] }] : []),
    finNavMenu(nav)].filter(Boolean);
  const pick = (k) => { if (navPick(nav, k)) return; if (k === '@printTreasury') return onAct.printTreasury(); onPick(k); };
  return <TopMenu app={{ ar: 'الخزينة والترحيل', en: 'Treasury' }} icon={Landmark} menus={menus} cur={cur} onPick={pick} onHome={onHome} end={end} />;
}

/** أسماء أقسام المحاسبة (IT في Accounting.jsx) بالإنجليزية، ومجموعاتها (ACCT_GROUPS) */
export const ACCT_EN = { jm: 'Manual entries', jr: 'Journal entries', coa: 'Chart of accounts', tb: 'Trial balance', gl: 'General ledger', actmv: 'Account activity', ob: 'Opening balances', fs: 'Financial statements', eqs: 'Changes in equity',
  cf: 'Cash flows', fcast: 'Cash forecast', bud: 'Budget', anl: 'Analysis & ratios', cc: 'Cost centers', prj: 'Projects', food: 'Branch food cost', apage: 'Supplier aging', arage: 'Customer aging', unbilled: 'Received, not invoiced',
  vat: 'VAT', vatreg: 'Detailed VAT registers', suprep: 'Supplier purchases by payment method', einv: 'E-invoicing (ZATCA)', zakat: 'Zakat & income tax', bank: 'Bank reconciliation', ast: 'Assets & depreciation', astl: 'App settlements',
  mclose: 'Close pack', ctrl: 'Controls & audit', lock: 'Month-end close', yend: 'Year-end close', export: 'Export for accountant', mizan: 'Import historical data' };
export const ACCT_GRP_EN = { daily: 'Daily operations', books: 'Books', reports: 'Reports', close: 'Closing & tax', setup: 'Setup & tools' };
/** «المحاسبة»: groups = [{ id, ar, items: [{ k, ar }] }] بعد تصفيتها بصلاحيات المستخدم (viewOK) · prints = [{ k, ar, en, on }] */
export function AcctTopMenu({ groups, cur, onPick, prints, onHome, nav, end }) {
  const P = (prints || []).filter(Boolean);
  const menus = [...(groups || []).map(g => ({ id: g.id, ar: g.ar, en: ACCT_GRP_EN[g.id] || g.ar, items: g.items.map(x => ({ ...x, en: ACCT_EN[x.k] || x.ar })) })),
    ...(P.length ? [{ id: 'print', ar: 'الطباعة', en: 'Print', items: P.map(x => ({ k: '@print:' + x.k, ar: x.ar, en: x.en })) }] : []), finNavMenu(nav)].filter(Boolean);
  const pick = (k) => { if (navPick(nav, k)) return; if (k.startsWith('@print:')) { const x = P.find(y => y.k === k.slice(7)); return x && x.on(); } onPick(k); };
  return <TopMenu app={{ ar: 'المحاسبة', en: 'Accounting' }} icon={Scale} menus={menus} cur={cur} onPick={pick} onHome={onHome} end={end} />;
}
