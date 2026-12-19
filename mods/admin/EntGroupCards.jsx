/* v56.364 — مجموعة المنشآت (طلب المالك 2026-12-18، «نسخة مستقلة لكل منشأة»): بطاقتان، كلتاهما مطفأة افتراضيًا ولا تغيّر أي رقم.
   GroupCard  → org.grpCfg { on, list } — المنشآت الشقيقة في محدد المنشأة أعلى الشاشة على أي جهاز.
   AppsEntCard → org.appsOff [appId]     — إطفاء تطبيقات كاملة في هذه المنشأة لكل المستخدمين (عرض فقط). */
import React, { useState, useMemo } from 'react';
import { Building2, Grid3x3, Copy, ClipboardCheck } from 'lucide-react';
import { LAUNCH_APPS, APP_VER, rptDownload, today, buildAccounting, acctRefs, vatNoOk, naMissing, gosiSysAssumed, eosState, vatCloseLive } from '../../App.jsx';
import { entReadiness, entReadyOn, READY_TITLE, READY_AREAS } from '../../ent-ready.js';   // v56.366 جاهزية المنشأة
import { einvSellerProblems } from '../acct/EInvoiceOnboard.jsx';
import { hrpCan, HRP_ELS } from '../../hr-pii.js';
import { coaClashes } from '../../coa-core.js';
import { TENANT } from '../../tenant.js';
import { grpOf, grpOn, grpParse, grpText, appsOffOf, APPS_LOCKED, GRP_TITLE, APPS_TITLE, GRP_MAX } from '../../ent-group.js';
import { TPL_PARTS, TPL_KEY_AR, TPL_MAX_BYTES, tplBuild, tplParse, tplPlan, tplHistoryIds } from '../../tpl-core.js';   // v56.365 قالب منشأة جديدة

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
export const tplCardOn = (org) => grpOn(org);   // مطفأ افتراضيًا: يظهر بعد تشغيل «منشآت المجموعة» فقط
const TPL_CTX = { accounts: (o) => { try { return buildAccounting(o, {}).accounts; } catch { return []; } }, clashes: coaClashes };
export function TplCard({ org, ops, commitOrg, say }) {
  const [sel, setSel] = useState(() => TPL_PARTS.map(p => p.id)); const [tpl, setTpl] = useState(null); const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // سجل المنشأة الهدف: معرّفات البنود/التطبيقات في الإغلاقات، والرموز غير المعرّفة في القيود، ومواضع استعمال كل رمز — تُحسب مرة لكل قالب
  const hist = useMemo(() => { if (!tpl) return null; try {
      const codes = buildAccounting(org, ops || {}).unknownCodes || []; const memo = new Map();
      return { histIds: tplHistoryIds(ops || {}), histCodes: new Set(codes.map(String)), refs: (c) => { if (!memo.has(c)) memo.set(c, acctRefs(org, ops || {}, c)); return memo.get(c); } };
    } catch { return { histErr: true }; } }, [tpl, org, ops]);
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
  const ctxOf = () => ({ ...TPL_CTX, ...(hist || {}) });   // داخل commitOrg تُعاد الخطة على أحدث مستند بالسجل نفسه
  const plan = tpl ? tplPlan(org, tpl, tIds, ctxOf()) : null;
  const partAr = Object.fromEntries(TPL_PARTS.map(p => [p.id, p.ar]));
  const doImport = async () => { if (busy || !plan || !plan.total) return; setBusy(true);
    try { const ok = await commitOrg(d => tplPlan(d, tpl, tIds, ctxOf()).apply(d), { actionType: 'update', targetType: 'system_settings', targetId: 'entityTemplate', title: 'استيراد «' + TPL_TITLE + '»', details: JSON.stringify({ from: tpl.from, ver: tpl.ver, at: tpl.at, parts: tIds, add: plan.total, codes: plan.added.slice(0, 80) }).slice(0, 1500) });
      if (ok !== false) { say('استُورد القالب: أُضيف ' + plan.total + ' بندًا، ولم يُستبدل شيء موجود ✓' + (plan.rows.some(r => r.key === 'deliveryApps' && r.add) ? ' — أدخل عمولة كل تطبيق توصيل مضاف' : '')); setTpl(null); } }
    finally { setBusy(false); } };
  return (<div className="card" data-tplcard style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Copy size={15} color="var(--brass)" />{TPL_TITLE}</div></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      لتبدأ المنشأة الجديدة بالرموز نفسها: صدّر القالب من هنا، ثم افتحه من هذه البطاقة في نسخة المنشأة الأخرى.
      ينقل التعريفات فقط: الحسابات المضافة وتصنيفها، بنود المصروف، التصنيفات، تطبيقات التوصيل (بلا عمولات)، الأقسام والوظائف.
      أوصاف الوظائف تُنقل كما كُتبت. لا ينقل السياسات ولا مفاتيح التشغيل (الدليل المتقدم، نهاية الخدمة، الإجازات، الدوام، الترقيم)، ولا بيانات المنشأة ولا فروعًا ولا موظفين ولا مستخدمين ولا موردين ولا عملاء ولا أي قيد أو رصيد.
      الاستيراد يضيف الناقص فقط، ولا يستبدل أو يحذف شيئًا، وما يتعارض مع هذه المنشأة يُعرض ولا يُستورد.</div>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', margin: '8px 0' }}>{TPL_PARTS.map(p => <label key={p.id} className="row" style={{ gap: 6, fontSize: 12.5 }}>
      <input type="checkbox" checked={sel.includes(p.id)} onChange={e => pick(p.id, e.target.checked)} data-tpl-part={p.id} aria-label={p.ar} />{p.ar}</label>)}</div>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <button className="btn sm pri" disabled={!ids.length} onClick={doExport} data-tpl-export>تصدير القالب</button>
      <label className="btn sm" style={{ cursor: 'pointer' }}>فتح قالب لاستيراده<input type="file" accept=".json,application/json" onChange={onFile} data-tpl-file style={{ display: 'none' }} /></label></div>
    {err && <div data-tpl-err style={{ color: 'var(--rose)', fontSize: 12, marginTop: 6 }}>{err}</div>}
    {plan && <div data-tpl-plan style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 6 }}>قالب من المنشأة <b className="num" dir="ltr">{tpl.from || '—'}</b> بتاريخ <span className="num">{tpl.at || '—'}</span>. هذا ما سيحدث:</div>
      <table className="tbl"><thead><tr><th>الجزء</th><th>الإعداد</th><th>يُضاف</th><th>موجود كما هو</th><th>تعارض (لا يُستورد)</th></tr></thead>
        <tbody>{plan.rows.filter(r => r.add || r.same || r.conflict).map(r => <tr key={r.part + r.key}><td>{partAr[r.part]}</td><td>{TPL_KEY_AR[r.key] || r.key}</td><td className="num">{r.add}</td><td className="num">{r.same}</td><td className="num" style={r.conflict ? { color: 'var(--rose)', fontWeight: 700 } : null}>{r.conflict}</td></tr>)}</tbody></table>
      {plan.conflicts.length > 0 && <div data-tpl-conf style={{ fontSize: 12, marginTop: 8, lineHeight: 1.9 }}><b>التعارضات (تبقى كما هي هنا، وتُعالج يدويًا إن لزم):</b>
        {plan.conflicts.slice(0, 40).map((c, i) => <div key={i}>• {TPL_KEY_AR[c.key] || c.key} — <span className="num" dir="auto">{c.id}</span>: {c.why}</div>)}
        {plan.conflicts.length > 40 && <div>… و{plan.conflicts.length - 40} غيرها</div>}</div>}
      {plan.blocked && <div data-tpl-blocked style={{ color: 'var(--rose)', fontSize: 12.5, marginTop: 8 }}>لا يمكن الاستيراد: {plan.blocked}. ثبّت رموز البنود أو التطبيقات هنا أولًا.</div>}
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn sm pri" disabled={busy || !plan.total} onClick={doImport} data-tpl-apply>{plan.total ? 'إضافة الناقص (' + plan.total + ')' : 'لا يوجد ما يُضاف'}</button>
        <button className="btn sm" onClick={() => setTpl(null)} disabled={busy}>إلغاء</button></div></div>}
  </div>);
}

/* v56.366 — جاهزية المنشأة (المرحلة 4): ما ينقص هذه النسخة قبل أن يفشل لاحقًا. قراءة فقط.
   تظهر البطاقة مع «منشآت المجموعة»، والفحص نفسه مطفأ حتى يشغّله مسؤول النظام (org.entReady.on). */
const ST_BADGE = { bad: ['b-rose', 'عاجل'], warn: ['b-amber', 'تنبيه'], hidden: ['b-dim', 'غير ظاهر لك'] };
export function EntReadyCard({ org, ops, commitOrg, say }) {
  const [busy, setBusy] = useState(false);
  const on = entReadyOn(org);
  const canKey = HRP_ELS.map(el => hrpCan(org, el) ? 1 : 0).join('');   // صلاحيات البيانات المحمّلة على هذا الجهاز (حالة الوحدة) تبعيةً صريحة
  const R = useMemo(() => { if (!on) return null; let eosOpen = false; try { eosOpen = !!eosState(ops || {}).open; } catch { eosOpen = false; }
    return entReadiness(org, ops || {}, { can: (el) => hrpCan(org, el), vatNoOk, naMissing, sellerProblems: einvSellerProblems, gosiSysAssumed, vatCloseLive, eosOpen }); }, [on, org, ops, canKey]);
  if (!grpOn(org)) return null;
  const flip = async (v) => { if (busy) return; setBusy(true);
    try { const ok = await commitOrg(d => ({ ...d, entReady: { ...((d && d.entReady) || {}), on: v } }), { actionType: 'update', targetType: 'system_settings', targetId: 'entReady', title: (v ? 'تشغيل' : 'إطفاء') + ' «' + READY_TITLE + '»', details: JSON.stringify({ on: v }) });
      if (ok !== false) say(v ? 'شُغّل فحص جاهزية المنشأة ✓' : 'أُطفئ فحص جاهزية المنشأة ✓'); }
    finally { setBusy(false); } };
  return (<div className="card" data-entready style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><ClipboardCheck size={15} color="var(--brass)" />{READY_TITLE}</div>
      <label className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" aria-label={READY_TITLE} checked={on} disabled={busy} onChange={e => flip(e.target.checked)} data-entready-on />تشغيل الفحص</label></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9 }}>
      يذكر ما ينقص هذه المنشأة قبل أن يفشل لاحقًا: هوية المنشأة، والضريبة والفوترة الإلكترونية، والتأمينات، وحماية الأجور، والرواتب.
      قراءة فقط، ولا يغيّر شيئًا. بيانات الموظفين تظهر أعدادًا بلا أسماء، وما لا تملك صلاحيته يظهر «غير ظاهر لك».</div>
    {R && <div data-entready-list style={{ marginTop: 10 }}>
      {R.items.length === 0 ? <div className="note" data-entready-ok>لا ينقص هذه المنشأة شيء مما يفحصه النظام ✓</div> : <>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <span className="badge b-rose" data-entready-bad>عاجل {R.bad}</span><span className="badge b-amber">تنبيه {R.warn}</span>{R.hidden > 0 && <span className="badge b-dim">غير ظاهر لك {R.hidden}</span>}</div>
        <table className="tbl"><thead><tr><th>المجال</th><th>البند</th><th>العدد</th><th>الأثر</th><th>أين يُصلح</th></tr></thead>
          <tbody>{R.items.map(x => <tr key={x.id} data-entready-item={x.id}><td><span className={'badge ' + ST_BADGE[x.st][0]}>{ST_BADGE[x.st][1]}</span> {READY_AREAS[x.area]}</td>
            <td>{x.title}</td><td className="num">{x.n != null ? x.n : '—'}</td><td style={{ fontSize: 12 }}>{x.detail}</td><td style={{ fontSize: 12, color: 'var(--dim)' }}>{x.fix}</td></tr>)}</tbody></table></>}
    </div>}
  </div>);
}
