/* نموذج أولي «واجهة العمل v2» — إطار التطبيق: شريط القوائم العلوي بدل صف الأقسام، وزر العودة لشبكة التطبيقات.
   يُرسم من Hub في App.jsx فقط حين shellHub(org, hubId) (org.uiShell.v2 === true، مركز «المشتريات» وحده في التجربة).
   الأقسام المعروضة هي نفسها التي يسمح بها دور المستخدم (views المحسوبة في Hub) — لا صلاحية جديدة. */
import React, { useState } from 'react';
import { Truck } from 'lucide-react';
import { AppSettingsButton, roleHasTab } from '../../App.jsx';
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
  const menus = shellMenusFor(PUR_MENUS, ids);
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
      {Cur ? (cur === 'suppliers' ? <Cur {...rest} shell={{ tab: sub, onTab: setSub }} /> : <Cur {...rest} />)
        : <div className="card"><div className="empty">{L('لا توجد أقسام متاحة لصلاحيتك.', 'No sections are available for your role.')}</div></div>}
    </div>);
}
