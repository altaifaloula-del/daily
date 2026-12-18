/* v56.364 — مجموعة المنشآت (طلب المالك 2026-12-18، «نسخة مستقلة لكل منشأة»): بطاقتان، كلتاهما مطفأة افتراضيًا ولا تغيّر أي رقم.
   GroupCard  → org.grpCfg { on, list } — المنشآت الشقيقة في محدد المنشأة أعلى الشاشة على أي جهاز.
   AppsEntCard → org.appsOff [appId]     — إطفاء تطبيقات كاملة في هذه المنشأة لكل المستخدمين (عرض فقط). */
import React, { useState } from 'react';
import { Building2, Grid3x3, Copy } from 'lucide-react';
import { LAUNCH_APPS, APP_VER, rptDownload, today } from '../../App.jsx';
import { TENANT } from '../../tenant.js';
import { grpOf, grpOn, grpParse, grpText, appsOffOf, APPS_LOCKED, GRP_TITLE, APPS_TITLE, GRP_MAX } from '../../ent-group.js';
import { TPL_PARTS, TPL_KEY_AR, TPL_MAX_BYTES, tplBuild, tplParse, tplPlan } from '../../tpl-core.js';   // v56.365 قالب منشأة جديدة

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

/* v56.365 — قالب منشأة جديدة (المرحلة 2): تصدير دليل الحسابات والتصنيفات وسياسات الموارد البشرية إلى ملف، واستيراده في نسخة منشأة أخرى.
   يظهر فقط عند تشغيل «منشآت المجموعة» أو في نسخة منشأة غير الرئيسية. الاستيراد إضافة فقط، بعد معاينة وتأكيد. */
export const TPL_TITLE = 'قالب منشأة جديدة';
export const tplCardOn = (org) => grpOn(org) || TENANT.id !== 'default';
export function TplCard({ org, commitOrg, say }) {
  const [sel, setSel] = useState(() => TPL_PARTS.map(p => p.id)); const [tpl, setTpl] = useState(null); const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!tplCardOn(org)) return null;
  const pick = (id, on) => setSel(s => on ? [...new Set([...s, id])] : s.filter(x => x !== id));
  const ids = TPL_PARTS.map(p => p.id).filter(id => sel.includes(id));
  const doExport = () => { if (!ids.length) return;
    const t = tplBuild(org, ids, { ver: APP_VER, from: TENANT.id, at: today() });
    rptDownload(new Blob([JSON.stringify(t, null, 1)], { type: 'application/json' }), 'mq-template-' + today() + '.json');
    say('صُدّر القالب ✓ — افتحه من هذه البطاقة في نسخة المنشأة الأخرى'); };
  const onFile = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; setErr(''); setTpl(null); if (!f) return;
    if (f.size > TPL_MAX_BYTES) { setErr('الملف أكبر من الحد المسموح (2 ميغابايت)'); return; }
    f.text().then(txt => { const r = tplParse(txt); if (r.error) setErr(r.error); else setTpl(r.tpl); }).catch(() => setErr('تعذّرت قراءة الملف')); };
  const tIds = tpl ? ids.filter(id => tpl.parts[id]) : [];
  const plan = tpl ? tplPlan(org, tpl, tIds) : null;
  const partAr = Object.fromEntries(TPL_PARTS.map(p => [p.id, p.ar]));
  const doImport = async () => { if (busy || !plan || !plan.total) return; setBusy(true);
    try { const ok = await commitOrg(d => tplPlan(d, tpl, tIds).apply(d), { actionType: 'update', targetType: 'system_settings', targetId: 'entityTemplate', title: 'استيراد «' + TPL_TITLE + '»', details: JSON.stringify({ from: tpl.from, ver: tpl.ver, at: tpl.at, parts: tIds, add: plan.total }) });
      if (ok !== false) { say('استُورد القالب: أُضيف ' + plan.total + ' بندًا، ولم يُستبدل شيء موجود ✓'); setTpl(null); } }
    finally { setBusy(false); } };
  return (<div className="card" data-tplcard style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Copy size={15} color="var(--brass)" />{TPL_TITLE}</div></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      لتبدأ المنشأة الجديدة بدليل الحسابات نفسه وبنود المصروف والتصنيفات وسياسات الموارد البشرية: صدّر القالب من هنا، ثم افتح الملف من هذه البطاقة في نسخة المنشأة الأخرى.
      القالب لا يحمل اسم المنشأة ولا سجلها ولا رقمها الضريبي، ولا فروعًا ولا موظفين ولا مستخدمين ولا موردين ولا عملاء ولا أي قيد أو رصيد.
      الاستيراد يضيف الناقص فقط، ولا يستبدل أو يحذف أي إعداد موجود.</div>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', margin: '8px 0' }}>{TPL_PARTS.map(p => <label key={p.id} className="row" style={{ gap: 6, fontSize: 12.5 }}>
      <input type="checkbox" checked={sel.includes(p.id)} onChange={e => pick(p.id, e.target.checked)} data-tpl-part={p.id} aria-label={p.ar} />{p.ar}</label>)}</div>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <button className="btn sm pri" disabled={!ids.length} onClick={doExport} data-tpl-export>تصدير القالب</button>
      <label className="btn sm" style={{ cursor: 'pointer' }}>فتح قالب لاستيراده<input type="file" accept=".json,application/json" onChange={onFile} data-tpl-file style={{ display: 'none' }} /></label></div>
    {err && <div data-tpl-err style={{ color: 'var(--rose)', fontSize: 12, marginTop: 6 }}>{err}</div>}
    {plan && <div data-tpl-plan style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 6 }}>قالب من المنشأة <b className="num" dir="ltr">{tpl.from || '—'}</b> بتاريخ <span className="num">{tpl.at || '—'}</span>. هذا ما سيحدث:</div>
      <table className="tbl"><thead><tr><th>الجزء</th><th>الإعداد</th><th>يُضاف</th><th>موجود ويبقى كما هو</th></tr></thead>
        <tbody>{plan.rows.filter(r => r.add || r.skip).map(r => <tr key={r.part + r.key}><td>{partAr[r.part]}</td><td>{TPL_KEY_AR[r.key] || r.key}</td><td className="num">{r.add}</td><td className="num">{r.skip}</td></tr>)}</tbody></table>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn sm pri" disabled={busy || !plan.total} onClick={doImport} data-tpl-apply>{plan.total ? 'إضافة الناقص (' + plan.total + ')' : 'لا يوجد ما يُضاف'}</button>
        <button className="btn sm" onClick={() => setTpl(null)} disabled={busy}>إلغاء</button></div></div>}
  </div>);
}
