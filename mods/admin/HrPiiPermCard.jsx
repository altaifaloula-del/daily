/* v56.236 — صلاحيات بيانات الموظفين الحساسة (قرار المالك 2026-12-13) — المرحلة H1: تُحفظ الصلاحيات فقط.
   الحجب نفسه لا يعمل قبل تفعيله في مرحلة لاحقة (org.hrPii.on)، فلا يتغير ما يراه أي دور اليوم. */
import React, { useState, useEffect } from 'react';
import { authApi } from '../../storage';
import { Lock, Check } from 'lucide-react';
import { ROLES, nowISO } from '../../App.jsx';
import { HRP_ELS, HRP_ROLES, HRP_LABEL, hrpPermClean, hrpOn } from '../../hr-pii.js';

export function HrPiiPermCard({ org, me, commitOrg, say }) {
  const [f, setF] = useState(null); const [info, setInfo] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(false);
  const isAdmin = !!(ROLES[me.role] || {}).admin;
  useEffect(() => { if (!isAdmin) return; (async () => { const [p, i] = await Promise.all([authApi.getHrPerm(), authApi.mfaInfo()]); setErr(p === null); setF(hrpPermClean((p && p.roles) || {})); setInfo(i); })(); }, [isAdmin]);
  if (!isAdmin || !f) return null;
  const toggle = (r, e, on) => setF(x => { const l = x[r] || []; return { ...x, [r]: on ? [...l.filter(y => y !== e), e] : l.filter(y => y !== e) }; });
  const save = async () => {
    if (!(info && info.enrolled && info.used)) return say('حفظ هذه الصلاحيات يتطلب دخولك بالتحقق بخطوتين — فعّله من قائمة حسابي وادخل بالرمز', 'no');
    const roles = hrpPermClean(f);
    setBusy(true); const ok = await authApi.setHrPerm(roles); setBusy(false);
    if (!ok) return say('رفض الخادم حفظ الصلاحيات — تأكد أن دخولك الحالي تم بالرمز', 'no');
    const desc = Object.keys(roles).map(r => ((ROLES[r] || {}).ar || r).split('—')[0].trim() + ': ' + roles[r].map(e => HRP_LABEL[e].ar).join('، ')).join(' · ') || 'لا أحد غير مسؤول النظام';
    const okO = await commitOrg(d => ({ ...d, securityCfg: { ...(d.securityCfg || {}), hrPerm: { roles, at: nowISO(), by: me.name } } }), { actionType: 'update', targetType: 'system_settings', targetId: 'hr-pii-perm', need: 'edit', title: 'عدّل صلاحيات بيانات الموظفين الحساسة', details: desc });
    setF(roles);
    say('حُفظت الصلاحيات' + (okO === false ? ' — ⚠ على الخادم، لكن تعذّر تسجيلها في سجل المنشأة' : ' ✓'), okO === false ? 'no' : undefined);
  };
  return (
    <div className="card" style={{ marginTop: 12, background: 'var(--ink)' }}>
      <div className="card-t" style={{ marginBottom: 8 }}><Lock size={15} color="var(--brass)" />صلاحيات بيانات الموظفين الحساسة{hrpOn(org) ? <span className="badge b-mint" style={{ marginInlineStart: 8 }}>الحجب مُفعّل</span> : <span className="badge b-dim" style={{ marginInlineStart: 8 }}>الحجب غير مُفعّل بعد</span>}</div>
      <div className="note" style={{ marginBottom: 8 }}>حدّد لكل دور العناصر التي يراها. مسؤول النظام يراها كلها. كل من يُمنح عنصرًا يلزمه الدخول بالتحقق بخطوتين، ويُفرض ذلك على خادم Firebase. لن يتغير ما يراه أي دور قبل تفعيل الحجب في مرحلة لاحقة بموافقة المالك.</div>
      {err && <div className="note" style={{ marginBottom: 8, color: 'var(--rose)' }}>تعذّر قراءة الصلاحيات المحفوظة — تُعرض فارغة.</div>}
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ fontSize: 12, width: '100%', minWidth: 560 }}>
          <thead><tr><th style={{ minWidth: 150 }}>الدور</th>{HRP_ELS.map(e => <th key={e} style={{ textAlign: 'center', minWidth: 64, wordBreak: 'normal', overflowWrap: 'normal' }}>{HRP_LABEL[e].ar}</th>)}</tr></thead>
          <tbody>{HRP_ROLES.filter(r => ROLES[r]).map(r => <tr key={r}><td>{ROLES[r].ar || r}</td>{HRP_ELS.map(e => <td key={e} style={{ textAlign: 'center' }}><input type="checkbox" aria-label={(ROLES[r].ar || r) + ' — ' + HRP_LABEL[e].ar} checked={(f[r] || []).includes(e)} onChange={ev => toggle(r, e, ev.target.checked)} /></td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className="btn pri" disabled={busy} onClick={save}><Check size={14} />حفظ الصلاحيات</button>
      </div>
    </div>);
}
