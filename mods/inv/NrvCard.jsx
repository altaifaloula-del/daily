/* v56.174 — المخزون الدفعة أ (CS-01، قرار المالك 2026-12-10؛ IFRS for SMEs 13.19–13.21): تخفيض المخزون إلى صافي القيمة القابلة للتحقق
   بمخصص مقابل لا يمس تكلفة الأصناف، يعتمده غير معدّه، وعكسه في حدود رصيد المخصص. */
import React, { useState } from 'react';
import { Check, X, TrendingDown } from 'lucide-react';
import { nrvCheck, nrvApprove, nrvBal, NRV_KIND, canApproveJe, Field, money, uid, nowISO, today } from '../../App.jsx';

export function NrvCard({ org, ops, me, commit, say, canPost, stockValue }) {
  const [f, setF] = useState(null);
  const docs = (ops.invWd || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const bal = nrvBal(ops);
  const save = async () => {
    const x = { id: uid('iwd'), kind: f.kind, date: f.date, amount: Math.round((Number(f.amount) || 0) * 100) / 100, reason: String(f.reason || '').trim(), status: 'pending', by: me.name, byId: me.id || '', at: nowISO() };
    const e = nrvCheck(org, ops, x); if (e) return say(e, 'no');
    const ok = await commit(d => { const n = (d.invWd || []).reduce((m, y) => Math.max(m, Number(String(y.no || '').replace(/\D/g, '')) || 0), 0) + 1; return { ...d, invWd: [...(d.invWd || []), { ...x, no: 'IWD-' + String(n).padStart(4, '0') }] }; },
      { actionType: 'create', targetType: 'journal_entry', targetId: x.id, need: 'post', title: NRV_KIND[x.kind] + ' المخزون إلى صافي القيمة القابلة للتحقق', details: money(x.amount) + ' · ' + x.reason });
    if (ok !== false) { setF(null); say('أُرسل للاعتماد — يعتمده غيرك ✓'); } };
  const decide = async (x, okd) => { let err = '';
    if (!canApproveJe(me, x)) return say('لا يعتمده أو يرفضه من أنشأه', 'no');
    if (!okd) { const why = window.prompt('سبب الرفض (إلزامي):', ''); if (!why || !why.trim()) return;
      if (await commit(d => ({ ...d, invWd: (d.invWd || []).map(y => y.id === x.id && y.status === 'pending' ? { ...y, status: 'rejected', rejBy: me.name, rejAt: nowISO(), rejWhy: why.trim() } : y) }), { actionType: 'reject', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'رفض ' + NRV_KIND[x.kind] + ' المخزون', details: why.trim() }) !== false) say('رُفض'); return; }
    const ok = await commit(d => { const r = nrvApprove(org, d, x.id, me); if (r.err) { err = r.err; return d; } return r.next; }, { actionType: 'approve', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'اعتماد ' + NRV_KIND[x.kind] + ' المخزون', details: x.no + ' · ' + money(x.amount) });
    if (err) return say(err, 'no'); if (ok !== false) say('اعتُمد — القيد في الدفاتر ✓'); };
  const ST = { pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'مرفوض' };
  return (<div className="card" data-nrv style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><TrendingDown size={15} color="var(--brass)" />هبوط المخزون إلى صافي القيمة القابلة للتحقق</div>
      {canPost && <div className="row" style={{ gap: 6 }}><button className="btn sm pri" data-nrv-new onClick={() => setF({ kind: 'wd', date: today(), amount: '', reason: '' })}>تخفيض</button>{bal > 0.004 && <button className="btn sm gh" onClick={() => setF({ kind: 'rev', date: today(), amount: '', reason: '' })}>عكس</button>}</div>}</div>
    <div className="note" style={{ marginBottom: 8 }} data-nrv-state>رصيد المخصص <b className="num">{money(bal)}</b>{stockValue != null ? <> · المخزون بالتكلفة {money(stockValue)} · بعد المخصص <b className="num">{money(Math.round((stockValue - bal) * 100) / 100)}</b></> : null}. حين يكون سعر البيع المتوقع ناقصًا تكاليف الإتمام والبيع أقل من التكلفة (تلف، انتهاء صلاحية، ركود)، يُخفَّض المخزون بمخصص: مدين «هبوط المخزون» 5508 ضمن تكلفة المبيعات / دائن 1690. تكلفة الأصناف ومتوسطها لا تتغير. يُعكس في حدود المخصص حين يزول السبب (27.4).</div>
    {f && <div className="card" data-nrv-form style={{ background: 'rgba(200,162,74,.05)', marginBottom: 8 }}><div className="grid g2">
      <Field label="التاريخ"><input type="date" className="inp" aria-label="تاريخ الهبوط" value={f.date} onChange={e => setF(v => ({ ...v, date: e.target.value }))} /></Field>
      <Field label={f.kind === 'rev' ? 'مبلغ العكس' : 'مبلغ التخفيض'}><input className="inp n" inputMode="decimal" aria-label="مبلغ الهبوط" value={f.amount} onChange={e => setF(v => ({ ...v, amount: e.target.value.replace(/[^\d.]/g, '') }))} /></Field></div>
      <Field label={f.kind === 'rev' ? 'سبب العكس' : 'السبب والأصناف والتقدير'}><input className="inp" aria-label="سبب الهبوط" value={f.reason} placeholder={f.kind === 'rev' ? 'بيع بسعر أعلى، زوال التلف…' : 'مثال: زيت 20 لترًا منتهي الصلاحية — قيمته صفر'} onChange={e => setF(v => ({ ...v, reason: e.target.value }))} /></Field>
      <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button><button className="btn sm pri" data-nrv-save onClick={save}>إرسال للاعتماد</button></div></div>}
    {docs.length > 0 && <div className="tw"><table className="tb"><thead><tr><th>الرقم</th><th>النوع</th><th>التاريخ</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>السبب</th><th>الحالة</th><th /></tr></thead>
      <tbody>{docs.map(x => <tr key={x.id} data-nrv-row={x.status}><td className="num">{x.no}</td><td>{NRV_KIND[x.kind]}</td><td className="num">{x.date}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.amount)}</td><td style={{ fontSize: 11.5 }}>{x.reason}{x.rejWhy ? ' — رُفض: ' + x.rejWhy : ''}</td>
        <td><span className={'badge ' + (x.status === 'approved' ? 'b-mint' : x.status === 'rejected' ? 'b-rose' : 'b-amber')}>{ST[x.status] || x.status}</span><div style={{ fontSize: 10, color: 'var(--faint)' }}>{x.by}{x.approvedBy ? ' ← ' + x.approvedBy : ''}</div></td>
        <td>{x.status === 'pending' && canApproveJe(me, x) && <div className="row" style={{ gap: 4 }}><button className="btn sm" data-nrv-ok aria-label="اعتماد" onClick={() => decide(x, true)}><Check size={12} /></button><button className="btn sm gh" aria-label="رفض" onClick={() => decide(x, false)}><X size={12} /></button></div>}</td></tr>)}</tbody></table></div>}
  </div>);
}
