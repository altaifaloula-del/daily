/* v56.169 — الإقفال الدفعة ج (CL-04، قرار المالك 2026-12-10): الاحتياطي اختياري بنسبة يحددها المالك ومرجع السند،
   وتجنيب سنوي بمستند يعتمده غير معدّه: مدين الأرباح المبقاة 3201 / دائن الاحتياطي 3202. */
import React, { useMemo, useState } from 'react';
import { Check, X, PiggyBank } from 'lucide-react';
import { rsvOn, rsvSuggest, rsvCheck, rsvApprove, canApproveJe, Field, money, uid, nowISO, today } from '../../App.jsx';

export function ReserveCard({ org, ops, A, me, commit, commitOrg, say, canPost, canEdit }) {
  const c = org.reserveV || {}; const live = rsvOn(org);
  const [cfg, setCfg] = useState(null); const [f, setF] = useState(null);
  const docs = (ops.reserveDocs || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const sg = useMemo(() => f && live ? rsvSuggest(org, A, f.from, f.to) : null, [f && f.from, f && f.to, org, A, live]);
  const saveCfg = async () => { const pct = Number(cfg.pct) || 0, capPct = Number(cfg.capPct) || 0;
    if (!(pct > 0 && pct <= 100)) return say('أدخل نسبة بين 0 و100', 'no'); if (!String(cfg.ref).trim()) return say('أدخل مرجع السند (قرار الشركاء أو مادة النظام الأساسي)', 'no');
    const ok = await commitOrg(d => ({ ...d, reserveV: { ...(d.reserveV || {}), pct, ...(capPct > 0 ? { capPct } : { capPct: 0 }), ref: String(cfg.ref).trim(), name: String(cfg.name || '').trim() || 'الاحتياطي الاتفاقي' } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'reserveV', need: 'edit', title: 'نسبة الاحتياطي ومرجعه', details: pct + '% · ' + String(cfg.ref).trim() });
    if (ok) { setCfg(null); say('حُفظ ✓'); } };
  const save = async () => {
    const x = { id: uid('rsv'), from: f.from, to: f.to, date: f.date, amount: Math.round((Number(f.amount) || 0) * 100) / 100, reason: String(f.reason || '').trim(), pct: Number(c.pct), status: 'pending', by: me.name, byId: me.id || '', at: nowISO() };
    const e = rsvCheck(org, ops, x, A); if (e) return say(e, 'no');
    const ok = await commit(d => { const n = (d.reserveDocs || []).reduce((m, y) => Math.max(m, Number(String(y.no || '').replace(/\D/g, '')) || 0), 0) + 1; return { ...d, reserveDocs: [...(d.reserveDocs || []), { ...x, no: 'RSV-' + String(n).padStart(4, '0') }] }; },
      { actionType: 'create', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'تجنيب الاحتياطي ' + x.from + ' ← ' + x.to, details: money(x.amount) });
    if (ok) { setF(null); say('أُرسل للاعتماد — يعتمده غيرك ✓'); } };
  const decide = async (x, okd) => { let err = '';
    if (!canApproveJe(me, x)) return say('لا يعتمده أو يرفضه من أنشأه', 'no');
    if (!okd) { const why = window.prompt('سبب الرفض (إلزامي):', ''); if (!why || !why.trim()) return;
      if (await commit(d => ({ ...d, reserveDocs: (d.reserveDocs || []).map(y => y.id === x.id && y.status === 'pending' ? { ...y, status: 'rejected', rejBy: me.name, rejAt: nowISO(), rejWhy: why.trim() } : y) }), { actionType: 'reject', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'رفض تجنيب الاحتياطي', details: why.trim() }) !== false) say('رُفض'); return; }
    const ok = await commit(d => { const r = rsvApprove(org, d, x.id, me, A); if (r.err) { err = r.err; return d; } return r.next; }, { actionType: 'approve', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'اعتماد تجنيب الاحتياطي', details: x.no + ' · ' + money(x.amount) });
    if (err) return say(err, 'no'); if (ok) say('اعتُمد — القيد في الدفاتر ✓'); };
  const ST = { pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'مرفوض' };
  return (<div className="card" data-rsv style={{ marginTop: 12 }}>
    <div className="card-h"><div className="card-t"><PiggyBank size={15} color="var(--brass)" />{c.name || 'الاحتياطي الاتفاقي'}</div>
      <div className="row" style={{ gap: 6 }}>{canEdit && <button className="btn sm gh" data-rsv-cfg onClick={() => setCfg({ pct: c.pct || '', capPct: c.capPct || '', ref: c.ref || '', name: c.name || '' })}>النسبة والسند</button>}
        {canPost && live && <button className="btn sm pri" data-rsv-new onClick={() => setF({ from: today().slice(0, 4) + '-01-01', to: today(), date: today(), amount: '', reason: '' })}>تجنيب</button>}</div></div>
    <div className="note" style={{ marginBottom: 8 }} data-rsv-state>{live ? <>النسبة <b>{c.pct}%</b> من صافي ربح الفترة{Number(c.capPct) > 0 ? <> حتى يبلغ <b>{c.capPct}%</b> من رأس المال</> : null} · السند: {c.ref}. القيد: مدين الأرباح المبقاة 3201 / دائن الاحتياطي 3202، ويظهر سطرًا في هذه القائمة.</> : 'غير مُفعَّل حتى تُدخل النسبة ومرجع السند (قرار الشركاء أو مادة النظام الأساسي). النظام لا يفترض نسبة.'}</div>
    {cfg && <div className="card" data-rsv-form style={{ background: 'rgba(200,162,74,.05)', marginBottom: 8 }}><div className="grid g2">
      <Field label="اسم الاحتياطي"><input className="inp" aria-label="اسم الاحتياطي" value={cfg.name} placeholder="الاحتياطي الاتفاقي" onChange={e => setCfg(v => ({ ...v, name: e.target.value }))} /></Field>
      <Field label="النسبة من صافي الربح %"><input className="inp n" inputMode="decimal" aria-label="نسبة الاحتياطي" value={cfg.pct} onChange={e => setCfg(v => ({ ...v, pct: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
      <Field label="الحد الأعلى % من رأس المال (اختياري)"><input className="inp n" inputMode="decimal" aria-label="حد الاحتياطي" value={cfg.capPct} onChange={e => setCfg(v => ({ ...v, capPct: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
      <Field label="مرجع السند"><input className="inp" aria-label="مرجع السند" value={cfg.ref} placeholder="قرار الشركاء رقم… / المادة … من النظام الأساسي" onChange={e => setCfg(v => ({ ...v, ref: e.target.value }))} /></Field></div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm gh" onClick={() => setCfg(null)}>إلغاء</button><button className="btn sm pri" data-rsv-cfgsave onClick={saveCfg}>حفظ</button></div></div>}
    {f && <div className="card" data-rsv-doc style={{ background: 'rgba(200,162,74,.05)', marginBottom: 8 }}><div className="grid g2">
      <Field label="فترة الربح من"><input type="date" className="inp" aria-label="بداية فترة الربح" value={f.from} onChange={e => setF(v => ({ ...v, from: e.target.value }))} /></Field>
      <Field label="إلى"><input type="date" className="inp" aria-label="نهاية فترة الربح" value={f.to} onChange={e => setF(v => ({ ...v, to: e.target.value }))} /></Field>
      <Field label="تاريخ القيد"><input type="date" className="inp" aria-label="تاريخ قيد الاحتياطي" value={f.date} onChange={e => setF(v => ({ ...v, date: e.target.value }))} /></Field>
      <Field label="المبلغ"><input className="inp n" inputMode="decimal" aria-label="مبلغ الاحتياطي" value={f.amount} placeholder={sg ? String(sg.amount) : ''} onChange={e => setF(v => ({ ...v, amount: e.target.value.replace(/[^\d.]/g, '') }))} /></Field></div>
      {sg && <div className="note" data-rsv-sg style={{ marginTop: 6 }}>صافي ربح الفترة <b>{money(sg.profit)}</b> × {c.pct}% = المقترح <b>{money(sg.amount)}</b>{sg.cap != null ? ' (المتبقي حتى الحد ' + money(sg.cap) + ')' : ''} <button className="btn sm gh" onClick={() => setF(v => ({ ...v, amount: String(sg.amount) }))}>استخدم المقترح</button></div>}
      <Field label="السبب إن اختلف عن المقترح"><input className="inp" aria-label="سبب الاحتياطي" value={f.reason} onChange={e => setF(v => ({ ...v, reason: e.target.value }))} /></Field>
      <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button><button className="btn sm pri" data-rsv-save onClick={save}>إرسال للاعتماد</button></div></div>}
    {docs.length > 0 && <div className="tw"><table className="tb"><thead><tr><th>الرقم</th><th>الفترة</th><th>التاريخ</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>الحالة</th><th /></tr></thead>
      <tbody>{docs.map(x => <tr key={x.id} data-rsv-row={x.status}><td className="num">{x.no}</td><td className="num" style={{ fontSize: 11 }}>{x.from} ← {x.to}</td><td className="num">{x.date}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.amount)}</td>
        <td><span className={'badge ' + (x.status === 'approved' ? 'b-mint' : x.status === 'rejected' ? 'b-rose' : 'b-amber')}>{ST[x.status] || x.status}</span><div style={{ fontSize: 10, color: 'var(--faint)' }}>{x.by}{x.approvedBy ? ' ← ' + x.approvedBy : ''}</div></td>
        <td>{x.status === 'pending' && canApproveJe(me, x) && <div className="row" style={{ gap: 4 }}><button className="btn sm" data-rsv-ok aria-label="اعتماد" onClick={() => decide(x, true)}><Check size={12} /></button><button className="btn sm gh" aria-label="رفض" onClick={() => decide(x, false)}><X size={12} /></button></div>}</td></tr>)}</tbody></table></div>}
  </div>);
}
