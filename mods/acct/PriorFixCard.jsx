/* v56.168 — الإقفال الدفعة ب (CL-03، قرار المالك 2026-12-10؛ IFRS for SMEs 10.21–10.23):
   تصحيح خطأ جوهري في سنة سابقة بقيد على الأرباح المبقاة أول المدة دون فتح الأشهر المقفلة. يُعدّه المحاسب ويعتمده غيره. */
import React, { useState } from 'react';
import { Check, X, History, Plus, Trash2 } from 'lucide-react';
import { ppfCheck, ppfApprove, ppfPlug, PPF_ACC, canApproveJe, Field, money, uid, nowISO, today } from '../../App.jsx';
import { AcctPick } from '../ui/AcctPick.jsx';   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)

export function PriorFixCard({ org, ops, A, me, commit, say, canPost }) {
  const docs = (ops.priorFixes || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const accs = (A.accounts || []).filter(a => ['asset', 'liab', 'equity'].includes(a.kind) && String(a.code) !== PPF_ACC && !a.off);
  const [f, setF] = useState(null);
  const newF = () => setF({ year: String(Number(today().slice(0, 4)) - 1), date: today(), material: false, reason: '', lines: [{ code: '', side: 'cr', amt: '' }] });
  const toDoc = (v) => ({ year: v.year, date: v.date, material: !!v.material, reason: String(v.reason || '').trim(), lines: v.lines.map(l => ({ code: l.code, debit: l.side === 'dr' ? Number(l.amt) || 0 : 0, credit: l.side === 'cr' ? Number(l.amt) || 0 : 0 })) });
  const plug = f ? ppfPlug(toDoc(f)) : 0;
  const save = async () => {
    const x = { id: uid('ppa'), ...toDoc(f), status: 'pending', by: me.name, byId: me.id || '', at: nowISO() };
    const e = ppfCheck(org, ops, x, A.accounts); if (e) return say(e, 'no');
    const ok = await commit(d => { const n = (d.priorFixes || []).reduce((m, y) => Math.max(m, Number(String(y.no || '').replace(/\D/g, '')) || 0), 0) + 1; return { ...d, priorFixes: [...(d.priorFixes || []), { ...x, no: 'PPA-' + String(n).padStart(4, '0') }] }; },
      { actionType: 'create', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'تصحيح خطأ سنة ' + x.year + ' على الأرباح المبقاة', details: money(Math.abs(ppfPlug(x))) + ' · ' + x.reason });
    if (ok) { setF(null); say('أُرسل للاعتماد — يعتمده غيرك ✓'); } };
  const decide = async (x, okd) => { let err = '';
    if (!canApproveJe(me, x)) return say('لا يعتمده أو يرفضه من أنشأه', 'no');
    if (!okd) { const why = window.prompt('سبب الرفض (إلزامي):', ''); if (!why || !why.trim()) return;
      if (await commit(d => ({ ...d, priorFixes: (d.priorFixes || []).map(y => y.id === x.id && y.status === 'pending' ? { ...y, status: 'rejected', rejBy: me.name, rejAt: nowISO(), rejWhy: why.trim() } : y) }), { actionType: 'reject', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'رفض تصحيح خطأ سنة سابقة', details: why.trim() }) !== false) say('رُفض'); return; }
    const ok = await commit(d => { const r = ppfApprove(org, d, x.id, me, A.accounts); if (r.err) { err = r.err; return d; } return r.next; }, { actionType: 'approve', targetType: 'journal_entry', targetId: x.id, need: 'post', title: 'اعتماد تصحيح خطأ سنة ' + x.year, details: x.no });
    if (err) return say(err, 'no'); if (ok) say('اعتُمد — القيد على الأرباح المبقاة ✓'); };
  const setL = (i, k, v) => setF(o => ({ ...o, lines: o.lines.map((l, j) => j === i ? { ...l, [k]: v } : l) }));
  const ST = { pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'مرفوض' };
  return (<div className="card" data-ppf style={{ marginTop: 12 }}>
    <div className="card-h"><div className="card-t"><History size={15} color="var(--brass)" />تصحيح أخطاء فترات سابقة</div>
      {canPost && <button className="btn sm pri" data-ppf-new onClick={newF}><Plus size={13} />تصحيح جديد</button>}</div>
    <div className="note" style={{ marginBottom: 8 }}>للخطأ <b>الجوهري</b> في سنة سابقة فقط (10.21): تُدخل جانب المركز المالي، والفرق يُقيَّد آليًا على الأرباح المبقاة 3201 بتاريخ مفتوح، فلا تُفتح الأشهر المقفلة ولا يتأثر ربح السنة الجارية. يظهر في هذه القائمة سطرًا مستقلًا، ويلزم الإفصاح عن طبيعته وأثره (10.23). الخطأ غير الجوهري يُصحَّح بقيد عادي في الفترة الجارية. حد معروف: أرقام المقارنة للسنة السابقة لا تُعاد صياغتها آليًا.</div>
    {f && <div className="card" data-ppf-form style={{ background: 'rgba(200,162,74,.05)', marginBottom: 8 }}>
      <div className="grid g2">
        <Field label="سنة الخطأ"><input className="inp n" aria-label="سنة الخطأ" value={f.year} onChange={e => setF(v => ({ ...v, year: e.target.value.replace(/\D/g, '').slice(0, 4) }))} /></Field>
        <Field label="تاريخ القيد (أول تاريخ مفتوح)"><input type="date" className="inp" aria-label="تاريخ قيد التصحيح" value={f.date} onChange={e => setF(v => ({ ...v, date: e.target.value }))} /></Field>
      </div>
      <Field label="طبيعة الخطأ وأثره (يُفصح عنه)"><input className="inp" aria-label="طبيعة الخطأ" value={f.reason} onChange={e => setF(v => ({ ...v, reason: e.target.value }))} /></Field>
      <label className="row" style={{ gap: 6, minHeight: 44 }}><input type="checkbox" aria-label="خطأ جوهري" checked={f.material} onChange={e => setF(v => ({ ...v, material: e.target.checked }))} />أؤكد أن الخطأ جوهري (يغيّر قرارات مستخدمي القوائم)</label>
      {f.lines.map((l, i) => <div key={i} className="row" style={{ gap: 6, alignItems: 'center', marginTop: 6 }}>
        <AcctPick org={org} accounts={accs} value={l.code} onChange={_acc => setL(i, 'code', _acc)} ariaLabel={'حساب السطر ' + (i + 1)} emptyLabel="— الحساب —"><select className="sel" aria-label={'حساب السطر ' + (i + 1)} value={l.code} onChange={e => setL(i, 'code', e.target.value)} style={{ flex: 2 }}><option value="">— الحساب —</option>{accs.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick>
        <select className="sel" aria-label={'جانب السطر ' + (i + 1)} value={l.side} onChange={e => setL(i, 'side', e.target.value)} style={{ flex: 1 }}><option value="dr">مدين</option><option value="cr">دائن</option></select>
        <input className="inp n" inputMode="decimal" aria-label={'مبلغ السطر ' + (i + 1)} value={l.amt} onChange={e => setL(i, 'amt', e.target.value.replace(/[^\d.]/g, ''))} style={{ flex: 1 }} />
        {f.lines.length > 1 && <button className="btn sm gh" aria-label="حذف السطر" onClick={() => setF(v => ({ ...v, lines: v.lines.filter((_, j) => j !== i) }))}><Trash2 size={12} /></button>}</div>)}
      <button className="btn sm gh" style={{ marginTop: 6 }} onClick={() => setF(v => ({ ...v, lines: [...v.lines, { code: '', side: 'dr', amt: '' }] }))}>+ سطر</button>
      <div className="note" data-ppf-plug style={{ marginTop: 8 }}>الأرباح المبقاة 3201: <b className="num">{Math.abs(plug) < 0.005 ? '—' : (plug > 0 ? 'دائن ' : 'مدين ') + money(Math.abs(plug))}</b> {Math.abs(plug) >= 0.005 && (plug > 0 ? '(زيادة أرباح السنوات السابقة)' : '(تخفيض أرباح السنوات السابقة)')}</div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button><button className="btn sm pri" data-ppf-save onClick={save}>إرسال للاعتماد</button></div>
    </div>}
    <div className="tw"><table className="tb"><thead><tr><th>الرقم</th><th>السنة</th><th>التاريخ</th><th>طبيعة الخطأ</th><th style={{ textAlign: 'end' }}>أثره على 3201</th><th>الحالة</th><th /></tr></thead>
      <tbody>{docs.map(x => { const p = ppfPlug(x); return <tr key={x.id} data-ppf-row={x.status}><td className="num">{x.no}</td><td className="num">{x.year}</td><td className="num">{x.date}</td><td style={{ fontSize: 11.5 }}>{x.reason}{x.rejWhy ? ' — رُفض: ' + x.rejWhy : ''}</td><td className="num" style={{ textAlign: 'end' }}>{p > 0 ? '' : '('}{money(Math.abs(p))}{p > 0 ? '' : ')'}</td>
        <td><span className={'badge ' + (x.status === 'approved' ? 'b-mint' : x.status === 'rejected' ? 'b-rose' : 'b-amber')}>{ST[x.status] || x.status}</span><div style={{ fontSize: 10, color: 'var(--faint)' }}>{x.by}{x.approvedBy ? ' ← ' + x.approvedBy : ''}</div></td>
        <td>{x.status === 'pending' && canApproveJe(me, x) && <div className="row" style={{ gap: 4 }}><button className="btn sm" data-ppf-ok aria-label="اعتماد" onClick={() => decide(x, true)}><Check size={12} /></button><button className="btn sm gh" aria-label="رفض" onClick={() => decide(x, false)}><X size={12} /></button></div>}</td></tr>; })}
        {docs.length === 0 && <tr><td colSpan={7}><div className="empty">لا تصحيحات.</div></td></tr>}</tbody></table></div>
  </div>);
}
