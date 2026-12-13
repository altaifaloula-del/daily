/* v56.173 — الموردون الدفعة ب (SP-02، قرار المالك 2026-12-10): فواتير الموردين المباشرة بانتظار الاعتماد.
   المسودة تحمل الفاتورة وحركات مخزونها؛ الاعتماد (من غير المسجّل) ينقلها كلها إلى الفواتير والمخزون، والرفض بسبب يبقيها خارج الدفاتر. */
import React, { useState } from 'react';
import { Check, X, ClipboardCheck } from 'lucide-react';
import { apDraftApprove, apApprOn, apApprLimit, canApproveJe, money, nowISO, ROLES, sdOnReject } from '../../App.jsx';

export function ApDrafts({ org, ops, me, commit, commitOrg, say }) {
  const [lim, setLim] = useState(null); const isAdm = !!(ROLES[me.role] || {}).admin;
  const saveLim = async () => { const v = Math.max(0, Number(lim) || 0); const ok = await commitOrg(d => ({ ...d, apApprV: { ...(d.apApprV || {}), limit: v } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'apApprV', need: 'edit', title: 'حد اعتماد فاتورة المورد', details: v ? money(v) : 'كل فاتورة' }); if (ok !== false) { setLim(null); say('حُفظ الحد ✓'); } };
  const all = (ops.apDrafts || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const pend = all.filter(x => x.status === 'pending'), recent = all.filter(x => x.status === 'rejected').slice(0, 5);
  const decide = async (x, okd) => { let err = '';
    if (!canApproveJe(me, x)) return say('لا يعتمدها أو يرفضها من سجّلها', 'no');
    if (x.prepById && (me.id || '') === x.prepById) return say('لا يعتمدها أو يرفضها من أعدّ مسودتها', 'no');   // v56.232
    if (!okd) { const why = window.prompt('سبب رفض فاتورة ' + ((x.rec || {}).invoiceNo || '') + ' (إلزامي):', ''); if (!why || !why.trim()) return;
      if (await commit(d => ({ ...d, apDrafts: sdOnReject((d.apDrafts || []).map(y => y.id === x.id && y.status === 'pending' ? { ...y, status: 'rejected', rejBy: me.name, rejAt: nowISO(), rejWhy: why.trim() } : y), x.id) }), { actionType: 'reject', targetType: 'expense', targetId: x.id, title: 'رفض فاتورة مورد', details: ((x.rec || {}).invoiceNo || '') + ' · ' + why.trim() }) !== false) say('رُفضت — لم يدخل شيء للدفاتر'); return; }
    const ok = await commit(d => { const r = apDraftApprove(org, d, x.id, me); if (r.err) { err = r.err; return d; } return r.next; },
      { actionType: 'approve', targetType: 'expense', targetId: x.id, title: 'اعتماد فاتورة مورد', details: ((x.rec || {}).supplierName || '') + ' · ' + ((x.rec || {}).invoiceNo || '') + ' · ' + money(x.amount) });
    if (err) return say(err, 'no'); if (ok !== false) say('اعتُمدت — دخلت الفاتورة' + ((x.mainMoves || []).length + (x.brMoves || []).length ? ' وأصنافها المخزون' : '') + ' ✓'); };
  return (<div className="card" data-apdrafts style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><ClipboardCheck size={15} color="var(--brass)" />فواتير بانتظار الاعتماد ({pend.length})</div>{isAdm && apApprOn(org) && (lim == null ? <button className="btn sm gh" data-apd-lim onClick={() => setLim(String(apApprLimit(org) || ''))}>الحد</button> : <div className="row" style={{ gap: 6 }}><input className="inp n" inputMode="decimal" aria-label="حد الاعتماد" placeholder="0 = كل فاتورة" value={lim} onChange={e => setLim(e.target.value.replace(/[^\d.]/g, ''))} style={{ maxWidth: 140 }} /><button className="btn sm pri" data-apd-limsave onClick={saveLim}>حفظ</button></div>)}</div>
    <div className="note" style={{ marginBottom: 8 }}>{apApprOn(org) ? (apApprLimit(org) > 0 ? 'كل فاتورة مورد مباشرة جديدة تزيد على ' + money(apApprLimit(org)) : 'كل فاتورة مورد مباشرة جديدة') + ' تُحفظ هنا بفاتورتها وحركات مخزونها، ولا تدخل الدفاتر أو المخزون أو كشف المورد حتى يعتمدها غير من سجّلها.' : 'الاعتماد مُطفأ — تُعرض المسودات المعلّقة لتُحسم.'}</div>
    <div className="tw"><table className="tb"><thead><tr><th>المورد</th><th>رقم الفاتورة</th><th>التاريخ</th><th>النوع</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>سجّلها</th><th /></tr></thead>
      <tbody>{pend.map(x => { const r = x.rec || {}; return <tr key={x.id} data-apd-row>
        <td>{r.supplierName}</td><td className="num">{r.invoiceNo}</td><td className="num">{r.date}</td><td>{x.kind === 'svc' ? 'خدمات ومصروفات' : 'مشتريات' + ((x.mainMoves || []).length + (x.brMoves || []).length ? ' (' + ((x.mainMoves || []).length + (x.brMoves || []).length) + ' حركة مخزون)' : '')}</td>
        <td className="num" style={{ textAlign: 'end' }}>{money(x.amount)}</td><td style={{ fontSize: 11 }}>{x.by}</td>
        <td>{canApproveJe(me, x) ? <div className="row" style={{ gap: 4 }}><button className="btn sm" data-apd-ok aria-label="اعتماد" onClick={() => decide(x, true)}><Check size={12} /></button><button className="btn sm gh" data-apd-no aria-label="رفض" onClick={() => decide(x, false)}><X size={12} /></button></div> : <span style={{ fontSize: 10.5, color: 'var(--faint)' }}>يعتمدها غيرك</span>}</td></tr>; })}
        {pend.length === 0 && <tr><td colSpan={7}><div className="empty">لا فواتير معلّقة.</div></td></tr>}</tbody></table></div>
    {recent.length > 0 && <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 6 }}>آخر المرفوضات: {recent.map(x => ((x.rec || {}).invoiceNo || '') + ' (' + (x.rejWhy || '') + ')').join(' · ')}</div>}
  </div>);
}
