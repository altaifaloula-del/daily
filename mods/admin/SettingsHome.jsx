/* v56.362 — «الإعدادات»: الصفحة الرئيسية للإعدادات بالنموذج «ب» (اختيار المالك 2026-12-18)
   • بطاقة لكل مجال: المنشأة والأشخاص (تبويبات «الإدارة» القائمة نفسها)، والتطبيقات (لوحة إعدادات التطبيق نفسها)، والنظام.
   • بحث واحد في كل بنود إعدادات التطبيقات؛ النتيجة تفتح لوحة تطبيقها على البند نفسه.
   • عرض وتنقل فقط: لا كتابة من هذه الصفحة، والصلاحيات كما هي في كل شاشة ولوحة. org.uiCfg.setHub=false يعيد «الإدارة» كما كانت. */
import React, { useState, useMemo } from 'react';
import { Building2, Users, Receipt, Truck, ShieldCheck, Grid3x3, Settings, Activity, Link2, Search, Monitor, ClipboardCheck, Scale, ShoppingCart, Package, Wallet, UserRound, Megaphone, ChevronLeft } from 'lucide-react';
import { TX, isEn } from '../../i18n';
import { ROLES } from '../../App.jsx';
import { APS_APPS, appSettingsOf } from '../../settings-registry.js';
import { AppSettingsPanel } from './AppSettings.jsx';
import { apsSummary, apsMatch } from '../../settings-hub.js';

const T = (ar, en) => (isEn() ? en : ar);
const APP_IC = { pos: Monitor, closing: ClipboardCheck, acct: Scale, purchases: ShoppingCart, inventory: Package, treasury: Wallet, hr: UserRound, mkt: Megaphone };
const APP_DESC = {
  pos: 'الفروع المفعّلة وطرق الدفع والمرتجع وقيد الإيراد.',
  closing: 'ملخصات الإغلاق للإدارة وحماية سجلات الإغلاق.',
  acct: 'الضريبة والإقفال والموردون والموازنات والأصول والاعتمادات.',
  purchases: 'حد اعتماد أمر الشراء وتنبيه السعر ومسار الفحص.',
  inventory: 'سياسة التكلفة والجرد الدوري والمستودعات والهدر.',
  treasury: 'ضوابط أوامر الصرف واعتماد السندات.',
  hr: 'السياسات والتأمينات وضوابط ترحيل الرواتب.',
  mkt: 'الشرائح وحد الخصم وحماية بيانات العملاء.',
};

export function SettingsHome({ tabs, setAdminTab, ...ctx }) {
  const { org, me } = ctx;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);   // { appId, q0 }
  const R = ROLES[me && me.role] || {};
  const apps = useMemo(() => Object.keys(APS_APPS).map(id => ({ id, items: appSettingsOf(id) })).filter(a => a.items.length), []);
  const sum = (a) => apsSummary(a.items, org);
  const has = (id) => (tabs || []).some(t => t && t.id === id);
  const ORG = [
    { id: 'system', ic: Building2, ar: 'بيانات المنشأة والنسخ الاحتياطي', d: 'الاسم والرقم الضريبي والعنوان الوطني والشعار، والنسخ الاحتياطي.' },
    { id: 'branches', ic: Building2, ar: 'الفروع ومجالات النشاط', d: (org.branches || []).length + ' ' + TX('فروع') + ' · ' + TX('المجالات تحدد ما يظهر لكل فرع.') },
    { id: 'users', ic: Users, ar: 'المستخدمون والصلاحيات', d: (org.users || []).length + ' ' + TX('مستخدمين') + ' · ' + TX('الحسابات والأدوار والفروع.') },
    { id: 'perms', ic: ShieldCheck, ar: 'مصفوفة الصلاحيات', d: 'ما يراه كل دور وما يعدّله.' },
    { id: 'appperms', ic: Grid3x3, ar: 'ظهور التطبيقات للمستخدمين', d: 'أي تطبيق يظهر لأي مستخدم.' },
    { id: 'cats', ic: Receipt, ar: 'بنود المصروف والميزانيات', d: 'بنود المصروف في الإغلاق وحدودها.' },
    { id: 'delivery', ic: Truck, ar: 'تطبيقات التوصيل', d: 'التطبيقات ونسب عمولاتها.' },
  ].filter(t => has(t.id));
  const SYS = [
    { id: 'maint', ic: Activity, ar: 'صيانة النظام', d: 'حالة الخدمات وفحوص سلامة البيانات والضوابط وحماية السجلات.' },
    { id: 'claude', ic: Link2, ar: 'ربط Claude', d: 'ربط المساعد بقراءة بيانات المنشأة.' },
    { id: 'provider', ic: Settings, ar: 'لوحة مُكتسَب', d: 'لمزوّد المنصة.' },
  ].filter(t => has(t.id));
  const hits = useMemo(() => {
    if (!q.trim()) return [];
    const L = [];
    apps.forEach(a => a.items.forEach(it => { if ((!it.viewFor || it.viewFor(R, me) || it.type !== 'card') && apsMatch(it, q)) L.push({ appId: a.id, it }); }));
    [...ORG, ...SYS].forEach(t => { if (apsMatch({ ar: TX(t.ar), help: TX(t.d) }, q)) L.push({ tab: t.id, t }); });
    return L.slice(0, 30);
  }, [q, apps, org]);   // eslint-disable-line react-hooks/exhaustive-deps
  const Tile = ({ ic: I, title, desc, meta, onClick, attr }) => (
    <button type="button" className="shb-tile" onClick={onClick} {...attr}>
      <span className="shb-th"><span className="shb-ic"><I size={19} aria-hidden="true" /></span><b>{title}</b><ChevronLeft size={16} className="shb-go" aria-hidden="true" /></span>
      <span className="shb-d">{desc}</span>
      {meta && <span className="shb-m">{meta}</span>}
    </button>);
  return (<div className="shb" data-settings-home>
    <div className="shb-hd">
      <div className="shb-ttl"><h2>{TX('الإعدادات')}</h2><p>{TX('كل إعدادات المنشأة والتطبيقات في مكان واحد. اختر مجالًا أو ابحث باسم الإعداد.')}</p></div>
      <label className="shb-q"><Search size={18} aria-hidden="true" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={TX('ابحث: الضريبة، الموازنة، الصرف…')} aria-label={TX('ابحث في كل الإعدادات')} data-sh-q /></label>
    </div>
    {q.trim() ? <section className="shb-res" aria-live="polite" data-sh-results>
      <h3>{hits.length ? TX('نتائج البحث') + ' (' + hits.length + ')' : TX('لا نتائج — جرّب كلمة أخرى')}</h3>
      {hits.map((h, i) => h.it
        ? <button key={i} type="button" className="shb-hit" onClick={() => setOpen({ appId: h.appId, q0: T(h.it.ar, h.it.en) })} data-sh-hit={h.appId + ':' + h.it.key}>
            <b>{T(h.it.ar, h.it.en)}</b><span>{T(APS_APPS[h.appId].ar, APS_APPS[h.appId].en)}</span></button>
        : <button key={i} type="button" className="shb-hit" onClick={() => setAdminTab(h.tab)} data-sh-hit={'tab:' + h.tab}><b>{TX(h.t.ar)}</b><span>{TX('المنشأة والنظام')}</span></button>)}
    </section> : <>
      {!!ORG.length && <section><h3 className="shb-sec">{TX('المنشأة والأشخاص')}</h3><div className="shb-grid">
        {ORG.map(t => <Tile key={t.id} ic={t.ic} title={TX(t.ar)} desc={t.d.includes('·') ? t.d : TX(t.d)} onClick={() => setAdminTab(t.id)} attr={{ 'data-sh-tab': t.id }} />)}
      </div></section>}
      <section><h3 className="shb-sec">{TX('التطبيقات')}</h3><div className="shb-grid">
        {apps.map(a => { const s = sum(a); const I = APP_IC[a.id] || Settings; return <Tile key={a.id} ic={I} title={T(APS_APPS[a.id].ar, APS_APPS[a.id].en)} desc={TX(APP_DESC[a.id] || '')}
          meta={<><span className="num">{s.total}</span> {TX('إعدادات')} · <span className="num">{s.on}</span> {TX('مُفعّل')}{s.changed ? <> · <span className="num">{s.changed}</span> {TX('متغيّر عن الافتراضي')}</> : null}</>}
          onClick={() => setOpen({ appId: a.id })} attr={{ 'data-sh-app': a.id }} />; })}
      </div></section>
      {!!SYS.length && <section><h3 className="shb-sec">{TX('النظام')}</h3><div className="shb-grid">
        {SYS.map(t => <Tile key={t.id} ic={t.ic} title={TX(t.ar)} desc={TX(t.d)} onClick={() => setAdminTab(t.id)} attr={{ 'data-sh-tab': t.id }} />)}
      </div></section>}
    </>}
    {open && <AppSettingsPanel key={open.appId + (open.q0 || '')} appId={open.appId} q0={open.q0} {...ctx} onClose={() => setOpen(null)} />}
  </div>);
}
