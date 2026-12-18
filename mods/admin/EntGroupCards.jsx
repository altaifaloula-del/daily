/* v56.364 — مجموعة المنشآت (طلب المالك 2026-12-18، «نسخة مستقلة لكل منشأة»): بطاقتان، كلتاهما مطفأة افتراضيًا ولا تغيّر أي رقم.
   GroupCard  → org.grpCfg { on, list } — المنشآت الشقيقة في محدد المنشأة أعلى الشاشة على أي جهاز.
   AppsEntCard → org.appsOff [appId]     — إطفاء تطبيقات كاملة في هذه المنشأة لكل المستخدمين (عرض فقط). */
import React, { useState } from 'react';
import { Building2, Grid3x3 } from 'lucide-react';
import { LAUNCH_APPS } from '../../App.jsx';
import { TENANT } from '../../tenant.js';
import { grpOf, grpParse, grpText, appsOffOf, APPS_LOCKED, GRP_TITLE, APPS_TITLE, GRP_MAX } from '../../ent-group.js';

export function GroupCard({ org, commitOrg, say }) {
  const g = grpOf(org); const [txt, setTxt] = useState(grpText(g.list)); const [busy, setBusy] = useState(false);
  const P = grpParse(txt, TENANT.id); const dirty = txt.trim() !== grpText(g.list).trim();
  const save = async (on, list) => { if (busy) return; setBusy(true);
    try { const ok = await commitOrg(d => ({ ...d, grpCfg: { on: !!on, list } }), { actionType: 'update', targetType: 'system_settings', targetId: 'grpCfg', title: 'تعديل «' + GRP_TITLE + '»', details: JSON.stringify({ on: !!on, n: list.length }) });
      if (ok !== false) say(on ? 'حُفظت منشآت المجموعة — تظهر في محدد المنشأة أعلى الشاشة ✓' : 'أُطفئت منشآت المجموعة — المحدد كما كان ✓'); }
    finally { setBusy(false); } };
  return (<div className="card" data-grpcard style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Building2 size={15} color="var(--brass)" />{GRP_TITLE}</div>
      <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label={GRP_TITLE} checked={g.on} disabled={busy || (!g.on && (P.errors.length > 0 || !P.list.length))} onChange={e => save(e.target.checked, e.target.checked ? P.list : g.list)} />إظهارها في محدد المنشأة</label></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      كل منشأة (سجل تجاري ورقم ضريبي) لها نسخة مستقلة من المنصة: دفاترها ورواتبها وإعداداتها ومستخدموها. اكتب هنا المنشآت الشقيقة لتظهر في قائمة المنشأة أعلى الشاشة على أي جهاز.
      الانتقال يفتح المنشأة الأخرى بدخول مستقل، ولا تنتقل أي بيانات بين المنشآت. سطر لكل منشأة: رمزها ثم اسمها (حتى {GRP_MAX}).
      رمز هذه المنشأة: <b className="num" dir="ltr">{TENANT.id}</b></div>
    <textarea className="inp" dir="auto" rows={4} value={txt} onChange={e => setTxt(e.target.value)} placeholder={'branch-north الشركة الشقيقة الأولى\nbranch-south الشركة الشقيقة الثانية'} aria-label="منشآت المجموعة" data-grp-text style={{ width: '100%', marginTop: 8, fontFamily: 'inherit' }} />
    {P.errors.length > 0 && <div data-grp-err style={{ color: 'var(--rose)', fontSize: 12, marginTop: 4 }}>{P.errors.map((e, i) => <div key={i}>{e}</div>)}</div>}
    <div className="row" style={{ gap: 8, marginTop: 8 }}>
      <button className="btn sm pri" disabled={busy || !dirty || P.errors.length > 0} onClick={() => save(g.on && P.list.length > 0, P.list)} data-grp-save>حفظ القائمة</button>
      <span style={{ fontSize: 12, color: 'var(--dim)' }}>المنشأة لا تُفتح إلا إن كانت مسجلة في سجل المنشآت. التسجيل يتم مرة واحدة عند إنشاء نسختها.</span></div>
  </div>);
}

export function AppsEntCard({ org, commitOrg, say }) {
  const off = appsOffOf(org); const [busy, setBusy] = useState(false);
  const apps = LAUNCH_APPS.filter(a => !a.soon && !a.hideOnHome);
  const flip = async (id, show) => { if (busy || APPS_LOCKED.includes(id)) return; setBusy(true);
    const next = show ? off.filter(x => x !== id) : [...off, id]; const a = apps.find(x => x.id === id) || {};
    try { const ok = await commitOrg(d => ({ ...d, appsOff: next }), { actionType: 'update', targetType: 'system_settings', targetId: 'appsOff', title: (show ? 'تشغيل' : 'إطفاء') + ' تطبيق «' + (a.ar || id) + '» في هذه المنشأة', details: JSON.stringify({ appsOff: next }) });
      if (ok !== false) say((show ? 'شُغّل' : 'أُطفئ') + ' «' + (a.ar || id) + '» لكل المستخدمين في هذه المنشأة ✓'); }
    finally { setBusy(false); } };
  return (<div className="card" data-appsent style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Grid3x3 size={15} color="var(--brass)" />{APPS_TITLE}</div>
      <span className={'badge ' + (off.length ? 'b-amber' : 'b-dim')} data-appsent-n>{off.length ? 'مطفأ ' + off.length : 'كل التطبيقات تعمل'}</span></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 8 }}>
      التطبيق المطفأ يختفي من الرئيسية ومركز التطبيقات لكل المستخدمين في هذه المنشأة فقط، مهما كان دورهم. بياناته لا تُحذف، وتشغيله يعيده كما كان.
      «الإعدادات والمستخدمون» لا يُطفأ.</div>
    <div className="grid g3" style={{ gap: 6 }}>{apps.map(a => { const lk = APPS_LOCKED.includes(a.id); const on = lk || !off.includes(a.id);
      return <label key={a.id} className="row" style={{ gap: 6, fontSize: 12.5, opacity: lk ? .6 : 1 }}>
        <input type="checkbox" checked={on} disabled={busy || lk} onChange={e => flip(a.id, e.target.checked)} data-appsent-app={a.id} aria-label={a.ar} />{a.ar}</label>; })}</div>
  </div>);
}
