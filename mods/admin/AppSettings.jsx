/* v56.70 — «إعدادات التطبيق»: اللوحة الجانبية الموحّدة لكل تطبيق + بنود الدفعة الأولى (نقطة البيع، الإغلاق اليومي، المالية والمحاسبة)
   • لا نقل بيانات ولا منطق جديد: البطاقة تعرض المكوّن القائم نفسه بحراسه (التأكيدات والشروط)، والمفتاح يستدعي دالة الشاشة القائمة نفسها،
     والرابط يفتح الشاشة القائمة داخل التطبيق. كل حفظ يمر بـ commitOrg نفسه ويُوسم في التدقيق بـ app_settings:<التطبيق>.
   • التعديل لمسؤول النظام وحده؛ غيره يرى اللوحة للاطلاع فقط (الحقول معطّلة) — والبطاقة لا تُعرض إلا لمن يراها في شاشتها اليوم. */
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Settings, X, ExternalLink } from 'lucide-react';
import { isEn, TX } from '../../i18n';
import { ROLES, PosSettings, budVOn, ppOn, finStrictOn, flOn, eclOn, impOn, posrOn, clrOn, fjOn, posGlOpen, closeAlertsCfg, cvApprRanges, dsRouteOpen, depBrFrom } from '../../App.jsx';
import { APS_APPS, apsCanEdit, appSettingsOf, apsGroup, apsDefaultAr, apsAudit, apsToggleTitle, registerAppSettings } from '../../settings-registry.js';
import { batch6Flip, PosRecordsCard, PosGlCard, ClosingRecordsCard, FinStrictCard, LedgerCard, JournalRecordsCard, EclCfgCard, ImpairCfgCard, CvApprCard, DsRouteCard, DepBrCard } from './SystemMaintenance.jsx';
import { CloseAlertsCard } from './CloseAlertsCard.jsx';

const openNow = (rs) => (rs || []).some(r => r && !r.to);
const isAdmR = (R) => !!R.admin;

/* ===== الدفعة الأولى — كل بند يشير إلى مفتاح المنشأة نفسه وشاشته القائمة ===== */
registerAppSettings('pos', [
  { key: 'posCfg', type: 'card', section: 'general', ar: 'إعدادات نقطة البيع', en: 'Point of Sale settings',
    help: 'الفروع المفعّلة وطرق الدفع والطاولات والمرتجع وحد الخصم والبيع الآجل والعمل دون اتصال — الشاشة نفسها في «نقطة البيع ← المزيد ← الإعدادات».',
    defAr: 'كل الخيارات مُطفأة حتى تُفعّل', viewFor: (R) => !!(R.admin || R.scope === 'all'),
    render: (c) => <PosSettings org={c.org} commitOrg={c.commitOrg} say={c.say} me={c.me} /> },
  { key: 'posGl', type: 'card', section: 'accounts', ar: 'قيد الإيراد من فواتير نقطة البيع', en: 'Revenue entry from POS invoices',
    help: 'من تاريخ تختاره تُبنى ضريبة الإغلاق ومبيعاته والخصومات والتزام نقاط الولاء من الفواتير نفسها — الشاشة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: (o) => posGlOpen(o), viewFor: isAdmR,
    render: (c) => <PosGlCard org={c.org} ops={c.ops} me={c.me} commit={c.commit} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'posRecords', type: 'card', section: 'advanced', ar: 'فواتير نقطة البيع سجلات مستقلة محمية', en: 'POS invoices as protected records',
    help: 'نسخة من كل فاتورة في سجل مستقل يحرسه الخادم، ومستندات الفروع تبقى المصدر — الشاشة نفسها في «صيانة النظام».',
    defAr: 'مُطفأ', get: (o) => posrOn(o), viewFor: isAdmR,
    render: (c) => <PosRecordsCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

registerAppSettings('closing', [
  { key: 'closeAlerts', type: 'card', section: 'alerts', ar: 'ملخصات الإغلاق للإدارة', en: 'Closing summaries for management',
    help: 'لمن تصل ملخصات الوردية وتنبيه الفرق النقدي والتقرير اليومي — البطاقة نفسها في «الإعدادات ← بيانات الشركة».',
    defAr: 'مُطفأ', get: (o) => !!closeAlertsCfg(o).on, viewFor: isAdmR,
    render: (c) => <CloseAlertsCard org={c.org} me={c.me} commitOrg={c.commitOrg} say={c.say} /> },
  { key: 'closingRecords', type: 'card', section: 'advanced', ar: 'الإغلاقات سجلات مستقلة محمية', en: 'Closings as protected records',
    help: 'نسخة من كل إغلاق في سجل مستقل تحرسه القواعد، وخيار قراءة الإغلاقات منه — الشاشة نفسها في «صيانة النظام».',
    defAr: 'النسخ مُفعّل · القراءة من السجل مُطفأة', get: (o) => clrOn(o), viewFor: isAdmR,
    render: (c) => <ClosingRecordsCard org={c.org} ops={c.ops} me={c.me} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

const acctLink = (key, view, ar, en, help, section) => ({ key, type: 'link', section, ar, en, help, defAr: 'حسب إعداد المنشأة', go: (c) => { c.setTab && c.setTab('acct'); c.openAcctView && c.openAcctView(view); } });
const b6 = (key, ar, en, help, get) => ({ key, type: 'toggle', section: 'general', ar, en, help, def: false, get,
  flip: (c, on) => batch6Flip({ commitOrg: c.commitOrg, say: c.say, isAdm: c.canEdit }, key, on, ar, { title: apsToggleTitle(ar, on) }) });
registerAppSettings('acct', [
  acctLink('taxCfg', 'vat', 'ضريبة القيمة المضافة', 'VAT', 'نسبة الضريبة وتفعيلها والإقرار — تُفتح شاشة المحاسبة نفسها (قائمة «إعدادات» في المحاسبة).', 'general'),
  acctLink('ccAlloc', 'cc', 'توزيع مراكز التكلفة', 'Cost-center allocation', 'طريقة توزيع مصروفات المركز على الفروع — تُفتح شاشة المحاسبة نفسها.', 'general'),
  acctLink('periodLock', 'lock', 'الإقفال الشهري', 'Monthly close', 'إقفال الأشهر ومنع التعديل فيها — تُفتح شاشة المحاسبة نفسها.', 'general'),
  acctLink('openingBalances', 'ob', 'الأرصدة الافتتاحية', 'Opening balances', 'أرصدة بداية التشغيل لكل حساب — تُفتح شاشة المحاسبة نفسها.', 'general'),
  b6('budgetV', 'الموازنات بالإصدارات', 'Versioned budgets', 'موازنة لكل سنة بإصدارات يعدّها المحاسب ويعتمدها غيره، والتعديل إصدار جديد.', budVOn),
  b6('prepaid', 'المصروفات المدفوعة مقدمًا', 'Prepaid expenses', 'الإيجار وما شابهه لعدة أشهر: أصل متداول يُطفأ شهريًا بعد اعتماد غير المنشئ.', ppOn),
  { key: 'ecl', type: 'card', section: 'accounts', ar: 'مخصص الخسائر الائتمانية للذمم المدينة', en: 'Expected credit loss allowance',
    help: 'حسابا المصروف والمخصص من دليل الحسابات، والتفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: eclOn, viewFor: isAdmR,
    render: (c) => <EclCfgCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'impair', type: 'card', section: 'accounts', ar: 'هبوط قيمة الأصول', en: 'Asset impairment',
    help: 'حسابا خسارة الهبوط ومجمّعه من الدليل، والتفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: impOn, viewFor: isAdmR,
    render: (c) => <ImpairCfgCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'cvAppr', type: 'card', section: 'approvals', ar: 'اعتماد سندات الصرف', en: 'Cash voucher approval',
    help: 'سند الصرف الجديد بانتظار الاعتماد حتى يعتمده غير منشئه — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: (o) => openNow(cvApprRanges(o)), viewFor: isAdmR,
    render: (c) => <CvApprCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'dsRoute', type: 'card', section: 'approvals', ar: 'ضوابط أوامر الصرف', en: 'Disbursement order controls',
    help: 'منع سداد الموردين والضريبة والرواتب من أوامر الصرف، واعتماد الأمر بغير منشئه — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: dsRouteOpen, viewFor: isAdmR,
    render: (c) => <DsRouteCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'finStrict', type: 'card', section: 'advanced', ar: 'التطابق التام بالهللات في القيود', en: 'Exact halala balance in entries',
    help: 'يجب أن يتساوى المدين والدائن بالهللة تمامًا بدل سماح أقل من هللة — الشاشة نفسها بفحصها وتأكيدها في «صيانة النظام».', defAr: 'مُطفأ', get: finStrictOn, viewFor: isAdmR,
    render: (c) => <FinStrictCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'ledger', type: 'card', section: 'advanced', ar: 'دفتر القيود المخزّن وقراءة القوائم منه', en: 'Stored journal and reading statements from it',
    help: 'قيود بأرقام ثابتة لا تُعدَّل، وخيار قراءة الميزان والقوائم منها — الشاشة نفسها بشروطها وتأكيدها في «صيانة النظام».', defAr: 'مُطفأ', get: flOn, viewFor: isAdmR,
    render: (c) => <LedgerCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'finRecords', type: 'card', section: 'advanced', ar: 'القيود والفواتير والسندات سجلات مستقلة', en: 'Entries, invoices and vouchers as protected records',
    help: 'نسخة محمية من القيود اليدوية وفواتير الموردين والسندات وقفل الفترات على الخادم — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: fjOn, viewFor: isAdmR,
    render: (c) => <JournalRecordsCard org={c.org} ops={c.ops} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
  { key: 'depBranch', type: 'card', section: 'advanced', ar: 'توزيع الإهلاك على الفروع', en: 'Depreciation by branch',
    help: 'إهلاك الأصل الذي له مركز تكلفة فرع يُقيَّد في قيد لفرعه من شهر التفعيل — الشاشة نفسها في «صيانة النظام».', defAr: 'مُطفأ', get: (o) => !!depBrFrom(o), viewFor: isAdmR,
    render: (c) => <DepBrCard org={c.org} commitOrg={c.commitOrg} say={c.say} isAdm={c.canEdit} /> },
]);

const T = (ar, en) => (isEn() ? en : ar);

function ApsItem({ it, ctx, R }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const see = it.viewFor ? !!it.viewFor(R, ctx.me) : true;
  const cur = typeof it.get === 'function' ? !!it.get(ctx.org) : null;
  const title = T(it.ar, it.en);
  // كل حفظ من البند: commitOrg نفسه (بوسم التدقيق) — ولا كتابة لغير مسؤول النظام
  const c = useMemo(() => ({ ...ctx,
    commitOrg: async (fn, log) => { if (!ctx.canEdit) { ctx.say(TX('لا تملك صلاحية التعديل'), 'no'); return false; } return ctx.commitOrg(fn, apsAudit(ctx.appId, it.key, log)); },
    commit: async (fn) => { if (!ctx.canEdit) { ctx.say(TX('لا تملك صلاحية التعديل'), 'no'); return false; } return ctx.commit(fn); } }), [ctx, it.key]);
  const flip = async () => { if (!ctx.canEdit || busy) return; setBusy(true); try { await it.flip(c, cur); } finally { setBusy(false); } };
  return (<div className="aps-it" data-aps-item={it.key}>
    <div className="aps-row">
      <div className="aps-tx"><b id={'aps-t-' + it.key}>{title}</b><small>{it.help}</small>
        <span className="aps-def">{TX('الافتراضي:')} {apsDefaultAr(it)}</span></div>
      {it.type === 'toggle' ? <label className="aps-sw" title={title}><input type="checkbox" role="switch" aria-labelledby={'aps-t-' + it.key} checked={!!cur} disabled={!ctx.canEdit || busy} onChange={flip} data-aps-toggle={it.key} /></label>
        : cur !== null ? <span className={'badge ' + (cur ? 'b-sky' : 'b-dim')} data-aps-state={it.key}>{cur ? 'مُفعّل' : 'مُطفأ'}</span> : null}
    </div>
    {it.type === 'link' && <div className="aps-act"><button type="button" className="btn sm" onClick={() => { it.go(ctx); ctx.onClose(); }} data-aps-link={it.key}><ExternalLink size={13} />فتح الشاشة</button></div>}
    {it.type === 'card' && (see ? <>
      <div className="aps-act"><button type="button" className="btn sm gh" aria-expanded={open} onClick={() => setOpen(v => !v)} data-aps-open={it.key}>{open ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}</button></div>
      {open && <fieldset className="aps-fs" disabled={!ctx.canEdit} data-aps-card={it.key}>{it.render(c)}</fieldset>}
    </> : <div className="aps-def" data-aps-hidden={it.key}>التفاصيل لمسؤول النظام.</div>)}
  </div>);
}

export function AppSettingsPanel({ appId, onClose, org, ops, me, commit, commitOrg, say, setTab, openAcctView }) {
  const app = APS_APPS[appId] || { ar: appId, en: appId };
  const R = ROLES[me && me.role] || {};
  const canEdit = apsCanEdit(me, ROLES);
  const groups = apsGroup(appSettingsOf(appId));
  const closeRef = useRef(null);
  useEffect(() => { const prev = document.activeElement; try { closeRef.current && closeRef.current.focus(); } catch { }
    const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); try { prev && prev.focus && prev.focus(); } catch { } }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useMemo(() => ({ appId, org, ops, me, commit, commitOrg, say, setTab, openAcctView, canEdit, onClose }), [appId, org, ops, me, commit, commitOrg, say, setTab, openAcctView, canEdit, onClose]);
  // تُصيَّر داخل جذر المنصة (.rms) لا داخل رأس التطبيق — فلا يحصرها عنصر أب فيه transform، وتبقى رموز الوضع (فاتح/داكن) سارية
  const host = (typeof document !== 'undefined' && (document.querySelector('.rms') || document.body)) || null;
  const ui = (<>
    <div className="aps-bg" onClick={onClose} />
    <div className="aps-dr" role="dialog" aria-modal="true" aria-labelledby="aps-title" data-aps-panel={appId}>
      <div className="aps-hd">
        <Settings size={17} color="var(--brass)" />
        <h2 id="aps-title">{T(app.ar, app.en)}</h2>
        {!canEdit && <span className="badge b-amber" data-aps-ro>لا تملك صلاحية التعديل</span>}
        <button ref={closeRef} type="button" className="btn sm gh aps-btn" aria-label={TX('إغلاق')} onClick={onClose} data-aps-close><X size={16} /></button>
      </div>
      <div className="aps-bd">
        <div className="aps-def" style={{ marginTop: 0, marginBottom: 12 }}>إعدادات التطبيق — الإعدادات نفسها في شاشاتها المعتادة، والتعديل لمسؤول النظام ويُسجَّل في سجل التدقيق.</div>
        {!groups.length ? <div className="aps-empty" data-aps-empty>لا إعدادات لهذا التطبيق بعد</div>
          : groups.map(g => <section key={g.id} className="aps-sec" data-aps-sec={g.id}><h3>{T(g.ar, g.en)}</h3>
            {g.items.map(it => <ApsItem key={it.key} it={it} ctx={ctx} R={R} />)}</section>)}
      </div>
    </div>
  </>);
  return host ? createPortal(ui, host) : ui;
}
