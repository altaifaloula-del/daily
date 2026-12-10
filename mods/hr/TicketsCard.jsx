/* v56.175 — الرواتب الدفعة أ (PY-01، قرار المالك 2026-12-10؛ IFRS for SMEs 28.6): مخصص تذاكر السفر الشهري.
   الأسطر من ملفات الموظفين (قيمة التذكرة ÷ أشهر الاستحقاق) وتُجمَّد عند الترحيل؛ القيد بالفرع: مدين 5205 / دائن 2205. */
import React, { useMemo, useState } from 'react';
import { Plane } from 'lucide-react';
import { tkLines, tkPosted, tkCheck, canApproveJe, periodLocked, money, uid, nowISO, today } from '../../App.jsx';

export function TicketsCard({ org, ops, me, commit, say }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const posted = tkPosted(ops, month); const L = useMemo(() => posted ? posted.lines || [] : tkLines(org, month), [posted, org, month]);
  const tot = Math.round(L.reduce((t, l) => t + (Number(l.amt) || 0), 0) * 100) / 100; const can = canApproveJe(me);
  const post = async () => { const e = tkCheck(org, ops, month); if (e) return say(e, 'no');
    const lines = tkLines(org, month); const rec = { id: uid('tk'), kind: 'tk_accrual', month, date: month + '-' + String(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()).padStart(2, '0'), lines, total: Math.round(lines.reduce((t, l) => t + l.amt, 0) * 100) / 100, by: me.name, byId: me.id || '', at: nowISO() };
    const ok = await commit(d => (tkPosted(d, month) ? d : { ...d, ledgerEntries: [...(d.ledgerEntries || []), rec] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'ترحيل مخصص تذاكر السفر — ' + month, details: lines.length + ' موظف · ' + money(rec.total) });
    if (ok !== false) say('رُحّل مخصص ' + month + ' ✓'); };
  const undo = async () => { if (!posted) return; if (periodLocked(org, month + '-01')) return say('الشهر مقفل', 'no'); if (!window.confirm('إلغاء ترحيل مخصص تذاكر ' + month + '؟')) return;
    const ok = await commit(d => ({ ...d, ledgerEntries: (d.ledgerEntries || []).filter(x => x.id !== posted.id) }), { actionType: 'delete', targetType: 'journal_entry', targetId: posted.id, need: 'post', title: 'ألغى ترحيل مخصص تذاكر السفر — ' + month, details: money(posted.total) });
    if (ok !== false) say('أُلغي الترحيل'); };
  return (<div className="card" data-tickets style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Plane size={15} color="var(--brass)" />مخصص تذاكر السفر</div>
      <div className="row" style={{ gap: 6, alignItems: 'center' }}><input type="month" className="inp" aria-label="شهر مخصص التذاكر" value={month} onChange={e => setMonth(e.target.value)} style={{ maxWidth: 160 }} />
        {can && (posted ? <button className="btn sm gh" onClick={undo}>إلغاء الترحيل</button> : <button className="btn sm pri" data-tk-post onClick={post}>ترحيل الشهر</button>)}</div></div>
    <div className="note" style={{ marginBottom: 8 }} data-tk-state>{posted ? <>مُرحَّل بواسطة {posted.by} · الإجمالي <b className="num">{money(posted.total)}</b>.</> : 'غير مُرحَّل. '} لكل موظف في ملفه «قيمة التذكرة» و«أشهر الاستحقاق»؛ المخصص الشهري = القيمة ÷ الأشهر، والقيد: مدين «مصروف تذاكر السفر» 5205 / دائن «مخصص تذاكر السفر» 2205 بفرع الموظف. صرف التذكرة بسند صرف على 2205.</div>
    <div className="tw"><table className="tb"><thead><tr><th>الموظف</th><th>الفرع</th><th style={{ textAlign: 'end' }}>المخصص الشهري</th></tr></thead>
      <tbody>{L.map(l => <tr key={l.empId}><td>{l.name}</td><td>{((org.branches || []).find(b => b.id === l.branchId) || {}).name || '—'}</td><td className="num" style={{ textAlign: 'end' }}>{money(l.amt)}</td></tr>)}
        {L.length === 0 && <tr><td colSpan={3}><div className="empty">لا موظفين مستحقين لهذا الشهر.</div></td></tr>}
        {L.length > 0 && <tr style={{ fontWeight: 800 }}><td colSpan={2}>الإجمالي</td><td className="num" style={{ textAlign: 'end' }}>{money(tot)}</td></tr>}</tbody></table></div>
  </div>);
}
