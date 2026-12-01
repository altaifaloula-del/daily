/* نموذج أولي «واجهة العمل v2» — إطار التطبيق: شريط القوائم العلوي بدل صف الأقسام، وزر العودة لشبكة التطبيقات.
   يُرسم من Hub في App.jsx فقط حين shellHub(org, hubId) (org.uiShell.v2 === true، مركز «المشتريات» وحده في التجربة).
   الأقسام المعروضة هي نفسها التي يسمح بها دور المستخدم (views المحسوبة في Hub) — لا صلاحية جديدة. */
import React, { useState } from 'react';
import { Truck, HardDrive } from 'lucide-react';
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
/** شريط «المخزون» العلوي — badges: { waste, prices } · onAct: { printStock, printCount } · end: زر إعدادات التطبيق القائم */
export function InvTopMenu({ cur, onPick, onAct, onHome, badges, mainLabel, end }) {
  const B = badges || {};
  const menus = INV_MENUS.map(m => ({ ...m, items: m.items.map(x => ({ ...x, ...(x.k === 'count' && mainLabel ? { ar: x.ar + mainLabel.ar, en: x.en + mainLabel.en } : {}), ...(B[x.k] ? { badge: B[x.k] } : {}) })) }));
  const pick = (k) => { if (k === '@printStock') return onAct.printStock(); if (k === '@printCount') return onAct.printCount(); onPick(k); };
  return <TopMenu app={{ ar: 'المخزون والمنتجات', en: 'Inventory' }} icon={HardDrive} menus={menus} cur={cur} onPick={pick} onHome={onHome} end={end} />;
}
