/* v56.166 — الإقفال الدفعة أ (CL-01، قرار المالك 2026-12-10): قيد مخصص الزكاة السنوي وفرق الربط النهائي.
   المحاسب يُعدّ المستند (المبلغ تقترحه الحاسبة أعلاه، واختلافه يحتاج سببًا)، ويعتمده غيره، فيتولّد القيد: مدين 5850 / دائن 2401. */
import React, { useState } from 'react';
import { Check, X, Landmark } from 'lucide-react';
import { zkCheck, zkApprove, ZK_KIND, canApproveJe, Field, money, uid, nowISO, today } from '../../App.jsx';

export function ZakatJeCard({ org, ops, me, commit, say, canPost, suggest, toDate }) {
  const docs = (ops.zakatDocs || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const sg = suggest != null && Number(suggest) > 0 ? Math.round(Number(suggest) * 100) / 100 : null;
  const [f, setF] = useState(null);
  const open = (kind) => setF({ kind, year: String(toDate || today()).slice(0, 4), date: kind === 'prov' && toDate && toDate <= today() ? toDate : today(), amount: kind === 'prov' && sg != null ? String(sg) : '', reason: '' });
  const save = async () => {
    const x = { id: uid('zk'), kind: f.kind, year: f.year, date: f.date, amount: Math.round((Number(String(f.amount).replace(/[^\d.-]/g, '')) || 0) * 100) / 100, reason: f.reason.trim(), ...(f.kind === 'prov' && sg != null ? { suggest: sg } : {}), status: 'pending', by: me.name, byId: me.id || '', at: nowISO() };
    const e = zkCheck(org, ops, x); if (e) return say(e, 'no');
    const ok = await commit(d => { const n = (d.zakatDocs || []).reduce((m, y) => Math.max(m, Number(String(y.no || '').replace(/\D/g, '')) || 0), 0) + 1; return { ...d, zakatDocs: [...(d.zakatDocs || []), { ...x, no: 'ZK-' + String(n).padStart(4, '0') }] }; },
      { actionType: 'create', targetType: 'journal_entry', targetId: x.id, need: 'post', title: ZK_KIND[x.kind] + ' — الزكاة ' + x.year, details: money(x.amount) + (x.reason ? ' · ' + x.reason : '') });
    if (ok) { setF(null); say('أُرسل للاعتماد — يعتمده غيرك ✓'); } };
  const decide = async (x, okd) => { let err = '';
    if (!canApproveJe(me, x)) return say('لا يعتمده أو يرفضه من أنشأه', 'no');
    if (!okd) { const why = window.prompt('سبب الرفض (إلزامي):', ''); if (!why || !why.trim()) return;
      if (await commit(d => ({ ...d, zakatDocs: (d.zakatDocs || []).map(y => y.id === x.id && y.status === 'pending' ? { ...y, status: 'rejected', rejBy: me.name, rejAt: nowISO(), rejWhy: why.trim() } : y) }), { actionType: 'reject', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'رفض ' + ZK_KIND[x.kind] + ' الزكاة', details: why.trim() }) !== false) say('رُفض'); return; }
    const ok = await commit(d => { const r = zkApprove(org, d, x.id, me); if (r.err) { err = r.err; return d; } return r.next; }, { actionType: 'approve', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'اعتماد ' + ZK_KIND[x.kind] + ' الزكاة ' + x.year, details: money(x.amount) });
    if (err) return say(err, 'no'); if (ok) say('اعتُمد — قيد الزكاة في الدفاتر ✓'); };
  const ST = { pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'مرفوض' };
  return (<div className="card" data-zkje>
    <div className="card-h"><div className="card-t"><Landmark size={15} color="var(--brass)" />قيد الزكاة</div>
      {canPost && <div className="row" style={{ gap: 6 }}><button className="btn sm pri" data-zk-new onClick={() => open('prov')}>مخصص السنة</button><button className="btn sm gh" onClick={() => open('adj')}>فرق الربط النهائي</button></div>}</div>
    <div className="note" style={{ marginBottom: 8 }}>مدين «مصروف الزكاة» 5850 (مصروفات أخرى قبل صافي الربح) / دائن «زكاة مستحقة» 2401، بتاريخ نهاية السنة المالية مع الإقفال. فرق الربط النهائي من الهيئة يُقيَّد في السنة التي صدر فيها (تغيير في التقدير) مع سببه. السداد بسند صرف على 2401.{sg != null && <> المقترح من الحاسبة: <b className="num" data-zk-suggest>{money(sg)}</b>.</>}</div>
    {f && <div className="card" data-zk-form style={{ background: 'rgba(200,162,74,.05)', marginBottom: 8 }}>
      <div className="lbl">{ZK_KIND[f.kind]}</div>
      <div className="grid g2">
        <Field label="السنة المالية"><input className="inp n" aria-label="سنة الزكاة" value={f.year} onChange={e => setF(v => ({ ...v, year: e.target.value.replace(/\D/g, '').slice(0, 4) }))} /></Field>
        <Field label="تاريخ القيد"><input type="date" className="inp" aria-label="تاريخ قيد الزكاة" value={f.date} onChange={e => setF(v => ({ ...v, date: e.target.value }))} /></Field>
        <Field label={f.kind === 'adj' ? 'الفرق (موجب زيادة، سالب تخفيض)' : 'المبلغ'}><input className="inp n" inputMode="decimal" aria-label="مبلغ الزكاة" value={f.amount} onChange={e => setF(v => ({ ...v, amount: e.target.value.replace(/[^\d.-]/g, '') }))} /></Field>
        <Field label={f.kind === 'adj' ? 'السبب ورقم الربط (إلزامي)' : 'السبب إن اختلف عن الحاسبة'}><input className="inp" aria-label="سبب قيد الزكاة" value={f.reason} onChange={e => setF(v => ({ ...v, reason: e.target.value }))} /></Field>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button><button className="btn sm pri" data-zk-save onClick={save}>إرسال للاعتماد</button></div>
    </div>}
    <div className="tw"><table className="tb"><thead><tr><th>الرقم</th><th>النوع</th><th>السنة</th><th>التاريخ</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>السبب</th><th>الحالة</th><th /></tr></thead>
      <tbody>{docs.map(x => <tr key={x.id} data-zk-row={x.status}><td className="num">{x.no}</td><td>{ZK_KIND[x.kind]}</td><td className="num">{x.year}</td><td className="num">{x.date}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.amount)}</td><td style={{ fontSize: 11.5 }}>{x.reason || (x.rejWhy ? 'رُفض: ' + x.rejWhy : '')}</td>
        <td><span className={'badge ' + (x.status === 'approved' ? 'b-mint' : x.status === 'rejected' ? 'b-rose' : 'b-amber')}>{ST[x.status] || x.status}</span><div style={{ fontSize: 10, color: 'var(--faint)' }}>{x.by}{x.approvedBy ? ' ← ' + x.approvedBy : ''}</div></td>
        <td>{x.status === 'pending' && canApproveJe(me, x) && <div className="row" style={{ gap: 4 }}><button className="btn sm" data-zk-ok aria-label="اعتماد" onClick={() => decide(x, true)}><Check size={12} /></button><button className="btn sm gh" aria-label="رفض" onClick={() => decide(x, false)}><X size={12} /></button></div>}</td></tr>)}
        {docs.length === 0 && <tr><td colSpan={8}><div className="empty">لا قيود زكاة بعد.</div></td></tr>}</tbody></table></div>
  </div>);
}
