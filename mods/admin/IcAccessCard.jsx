/* v56.201 — الصلاحيات والرقابة الداخلية (IC-02/IC-03، قرار المالك 2026-12-12) تحت org.icCtl:
   مراجعة الوصول الربع سنوية (المستخدمون، الأدوار المميّزة، النطاق، آخر دخول والتحقق بخطوتين عند الطلب، وتسجيل المراجعة)،
   ومنح الأدوار المميّزة بانتظار اطلاع المالك. */
import React, { useState } from 'react';
import { ShieldCheck, Download, RefreshCw, Check } from 'lucide-react';
import { ROLES, icAccessRows, icPendingGrants, icReviewState, makeXlsx, usersApi, dtLocal, nowISO, today, uid } from '../../App.jsx';

export function IcAccessCard({ org, me, commitOrg, say }) {
  const rows = icAccessRows(org); const [st, setSt] = useState({}); const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const rv = icReviewState(org, today()); const grants = icPendingGrants(org, me); const isAdm = !!(ROLES[me && me.role] || {}).admin;
  const fetchSt = async () => { setBusy(true); const out = {};
    for (const r of rows) { if (!r.email || r.role === 'system_admin') continue; try { const j = await usersApi('status', { email: r.email }); out[r.id] = j.account || {}; } catch (e) { out[r.id] = { err: e.message }; } }
    setSt(out); setBusy(false); };
  const ack = async (g) => { if (await commitOrg(d => ({ ...d, icGrants: (d.icGrants || []).map(x => x.id === g.id ? { ...x, ackAt: nowISO(), ackBy: me.name } : x) }), { actionType: 'update', targetType: 'user_account', targetId: g.userId, title: 'اطلاع على منح دور مميّز', details: g.userName + ' — ' + ((ROLES[g.role] || {}).ar || g.role) })) say('سُجّل الاطلاع ✓'); };
  const review = async () => { const rec = { id: uid('ir'), at: nowISO(), by: me.name, byId: me.id || '', users: rows.length, priv: rows.filter(r => r.priv && r.active).length, note: note.trim() };
    if (await commitOrg(d => ({ ...d, icReviews: [...(d.icReviews || []), rec] }), { actionType: 'update', targetType: 'system_settings', targetId: 'icReview', title: 'مراجعة الوصول', details: rec.users + ' مستخدم · ' + rec.priv + ' مميّز' + (rec.note ? ' · ' + rec.note : '') })) { setNote(''); say('سُجّلت المراجعة ✓'); } };
  const xl = () => { try { const head = ['الاسم', 'البريد', 'الدور', 'مميّز', 'نشط', 'النطاق', 'آخر دخول', 'التحقق بخطوتين'];
    const body = rows.map(r => { const x = st[r.id] || {}; return [r.name, r.email, r.roleAr, r.priv ? 'نعم' : 'لا', r.active ? 'نعم' : 'لا', r.scope, x.lastLoginAt || '', x.mfa == null ? '' : x.mfa ? 'مفعّل' : 'غير مفعّل']; });
    const u = URL.createObjectURL(makeXlsx([{ name: 'مراجعة الوصول', rows: [head, ...body] }])), a = document.createElement('a'); a.href = u; a.download = 'مراجعة_الوصول_' + today() + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); } catch (e) { say('تعذّر توليد Excel', 'no'); } };
  return (<div className="card" data-ic-access>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />مراجعة الوصول (ربع سنوية)</div>
      <div className="row" style={{ gap: 6 }}>{me && me.role === 'system_admin' && <button className="btn sm gh" data-ic-fetch disabled={busy} onClick={fetchSt}><RefreshCw size={13} />{busy ? 'جارٍ الجلب…' : 'آخر دخول والتحقق'}</button>}
        <button className="btn sm" onClick={xl}><Download size={13} />Excel</button></div></div>
    <div data-ic-review style={{ fontSize: 12, marginBottom: 8, color: rv.due ? 'var(--amber)' : 'var(--dim)' }}>{rv.due ? <>المراجعة مستحقة لهذا الربع (<bdi dir="ltr">{rv.q}</bdi>)</> : 'روجِعت في هذا الربع'}{rv.last ? ' · آخر مراجعة ' + rv.last : ' · لم تُسجَّل مراجعة بعد'}</div>
    {grants.length > 0 && <div data-ic-grants style={{ marginBottom: 10 }}>{grants.map(g => <div key={g.id} className="row" style={{ gap: 8, padding: '6px 10px', borderInlineStart: '3px solid var(--amber)', marginBottom: 4, fontSize: 12.5 }}>
      <span style={{ flex: 1 }}>منح دور مميّز: <b>{g.userName}</b> ← {(ROLES[g.role] || {}).ar || g.role}{g.prevRole ? ' (كان ' + ((ROLES[g.prevRole] || {}).ar || g.prevRole) + ')' : ' (مستخدم جديد)'} · بواسطة {g.by} · {String(g.at).slice(0, 10)}</span>
      {isAdm && <button className="btn sm gh" data-ic-ack onClick={() => ack(g)}><Check size={13} />اطلعت</button>}</div>)}</div>}
    <div className="tw"><table className="tb" style={{ fontSize: 12 }}><thead><tr><th>المستخدم</th><th>الدور</th><th>النطاق</th><th>الحالة</th><th>آخر دخول</th><th>التحقق بخطوتين</th></tr></thead>
      <tbody>{rows.map(r => { const x = st[r.id]; return (<tr key={r.id} data-ic-row={r.priv ? 'priv' : 'std'}>
        <td style={{ fontWeight: 600 }}>{r.name}<div style={{ fontSize: 10, color: 'var(--faint)' }}>{r.email}</div></td>
        <td>{r.roleAr}{r.priv && <span className={'badge ' + (r.admin ? 'b-rose' : 'b-amber')} style={{ marginInlineStart: 6 }}>{r.admin ? 'مسؤول' : 'معتمد'}</span>}</td>
        <td>{r.scope}</td><td>{r.active ? 'نشط' : <span style={{ color: 'var(--faint)' }}>موقوف</span>}</td>
        <td className="num">{x ? (x.err ? '—' : x.lastLoginAt ? dtLocal(x.lastLoginAt) : 'لم يدخل') : '—'}</td>
        <td>{x && !x.err && x.mfa != null ? (x.mfa ? 'مفعّل' : <span style={{ color: 'var(--amber)' }}>غير مفعّل</span>) : '—'}</td></tr>); })}</tbody></table></div>
    {isAdm && <div className="row" style={{ gap: 8, marginTop: 10 }}><input className="inp" aria-label="ملاحظة المراجعة" placeholder="ملاحظة (مثل: أُوقف حساب موظف مغادر)" value={note} onChange={e => setNote(e.target.value)} style={{ flex: 1 }} />
      <button className="btn sm pri" data-ic-done onClick={review}>تسجيل المراجعة</button></div>}
    <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 6 }}>آخر الدخول والتحقق بخطوتين من خدمة الدخول عند الطلب، ولا تُعرض لحسابات مسؤولي النظام الآخرين.</div>
  </div>);
}
