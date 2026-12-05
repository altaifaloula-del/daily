/* v56.102 — دورة حياة الشيك (معطّلة افتراضيًا org.chequeV.on): سجل تتبّع حالة الشيكات المقبوضة والمصدَرة.
   لا قيود ولا أرصدة (الشيك يبقى طريقة دفع كما هو) — يُظهر غير المحصَّل ليخدم التسوية البنكية. المنطق في cheque-core.js (نقي ومختبَر). */
import React, { useMemo, useState } from 'react';
import { Plus, Download, Check } from 'lucide-react';
import { money, today, nowISO, makeXlsx } from '../../App.jsx';
import { chqNew, chqMove, chqNexts, chqOpen, chqNeedsNote, chqSummary, CHQ_ST, CHQ_DIR } from '../../cheque-core.js';

const newId = () => 'chq-' + Math.random().toString(36).slice(2, 9);
const EMPTY = { dir: 'in', no: '', bank: '', amount: '', dueDate: '', party: '', branchId: '', note: '', ref: '' };

export function Cheques({ org, ops, me, commit, say, canPost }) {
  const list = ops.cheques || []; const td = today();
  const [f, setF] = useState(null); const [fd, setFd] = useState(''); const [fs, setFs] = useState('open'); const [mv, setMv] = useState(null);   // mv: { id, to, note, date }
  const brs = (org.branches || []).filter(b => b.isActive !== false); const brn = (id) => (brs.find(b => b.id === id) || {}).name || (id ? id : 'المركز');
  const S = useMemo(() => chqSummary(list, td), [list, td]);
  const shown = list.filter(c => (!fd || c.dir === fd) && (fs === 'all' ? true : fs === 'open' ? chqOpen(c) : c.status === fs)).sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  const save = (fn, log) => commit(fn, { actionType: 'update', targetType: 'cheque', targetId: 'cheques', need: 'post', ...log });
  const add = async () => {
    if (!canPost) return; const r = chqNew(f, me, newId(), nowISO(), list); if (r.err) return say(r.err, 'no');
    const ok = await save(d => { const x = chqNew(f, me, r.rec.id, r.rec.at, d.cheques || []); if (x.err) return d; return { ...d, cheques: [...(d.cheques || []), x.rec] }; },
      { title: 'تسجيل شيك ' + (f.dir === 'in' ? 'مقبوض' : 'مصدَر') + ' ' + r.rec.no, details: r.rec.bank + ' · ' + r.rec.amount + ' · استحقاق ' + r.rec.dueDate });
    if (ok) { setF(null); say('سُجّل الشيك ✓'); }
  };
  const doMove = async () => {
    if (!canPost || !mv) return; const c = list.find(x => x.id === mv.id); const ev = { by: me && me.name, byId: me && me.id, at: nowISO(), date: mv.date || td, note: mv.note };
    const r = chqMove(c, mv.to, ev); if (r.err) return say(r.err, 'no');
    const ok = await save(d => { const cur = (d.cheques || []).find(x => x.id === mv.id); const y = chqMove(cur, mv.to, ev); if (y.err) return d; return { ...d, cheques: d.cheques.map(x => x.id === mv.id ? y.rec : x) }; },
      { title: 'شيك ' + c.no + ' ← ' + (CHQ_ST[mv.to] || {}).ar, details: mv.note || '' });
    if (ok) { setMv(null); say('حُدّثت الحالة ✓'); }
  };
  const xl = () => { try { const head = ['الاتجاه', 'رقم الشيك', 'البنك', 'الطرف', 'الفرع', 'المبلغ', 'الاستحقاق', 'الحالة'];
    const blob = makeXlsx([{ name: 'الشيكات', rows: [head, ...shown.map(c => [CHQ_DIR[c.dir], c.no, c.bank, c.party, brn(c.branchId), c.amount, c.dueDate, (CHQ_ST[c.status] || {}).ar])] }]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'الشيكات_' + td + '.xlsx'; a.click(); } catch { say('تعذّر التصدير', 'no'); } };
  const Box = ({ t, o }) => (<div className="card" style={{ flex: 1, minWidth: 220 }}><div className="card-h"><div className="card-t">{t}</div></div>
    <div style={{ fontSize: 12, lineHeight: 1.9 }}>مفتوح: <b>{o.n}</b> · {money(o.amt)}<br />متأخر عن الاستحقاق: <b style={{ color: o.overdue ? 'var(--red)' : undefined }}>{o.overdue}</b> · {money(o.overdueAmt)}<br />يستحق خلال 7 أيام: <b>{o.soon}</b> · {money(o.soonAmt)}</div></div>);
  return (<div className="grid" style={{ gap: 12 }} data-chq>
    <div className="card" style={{ fontSize: 12 }}>سجل لتتبّع حالة الشيكات فقط — <b>لا ينشئ قيودًا ولا يغيّر أي رصيد</b>. الشيك يبقى طريقة دفع كما في الفواتير والسندات؛ والمعالجة المحاسبية (أوراق القبض/الدفع) قرار المحاسب.</div>
    <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}><Box t="شيكات مقبوضة (من عملاء)" o={S.in} /><Box t="شيكات مصدَرة (لموردين) — غير محصَّلة" o={S.out} /></div>
    {S.bouncedN > 0 && <div className="card" data-chq-bounced style={{ borderColor: 'var(--red)' }}>مرتجعة من البنك: <b>{S.bouncedN}</b> · {money(S.bounced)} — تحتاج قرارًا (إعادة إيداع أو إعادة للعميل).</div>}
    <div className="card"><div className="card-h"><div className="card-t">الشيكات</div>
      <span className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <select className="inp" style={{ width: "auto", minWidth: 110 }} value={fd} onChange={e => setFd(e.target.value)} aria-label="الاتجاه"><option value="">الكل</option><option value="in">مقبوض</option><option value="out">مصدَر</option></select>
        <select className="inp" style={{ width: "auto", minWidth: 120 }} value={fs} onChange={e => setFs(e.target.value)} aria-label="الحالة"><option value="open">المفتوحة</option><option value="all">الكل</option>{Object.entries(CHQ_ST).map(([k, v]) => <option key={k} value={k}>{v.ar}</option>)}</select>
        <button className="btn sm gh" onClick={xl}><Download size={13} />Excel</button>
        {canPost && <button className="btn sm pri" onClick={() => setF({ ...EMPTY, dueDate: td })} data-chq-new><Plus size={13} />شيك جديد</button>}</span></div>
      <div className="tw"><table className="tb"><thead><tr><th>الاتجاه</th><th>الرقم</th><th>البنك</th><th>الطرف</th><th>الفرع</th><th style={{ textAlign: 'end' }}>المبلغ</th><th>الاستحقاق</th><th>الحالة</th><th /></tr></thead>
        <tbody>{shown.map(c => <tr key={c.id} data-chq-row={c.no}><td>{c.dir === 'in' ? 'مقبوض' : 'مصدَر'}</td><td>{c.no}</td><td>{c.bank}</td><td>{c.party}</td><td>{brn(c.branchId)}</td>
          <td className="n" style={{ textAlign: 'end' }}>{money(c.amount)}</td><td style={{ color: chqOpen(c) && c.dueDate < td ? 'var(--red)' : undefined }}>{c.dueDate}</td><td><span className="badge b-dim">{(CHQ_ST[c.status] || {}).ar}</span></td>
          <td style={{ whiteSpace: 'nowrap' }}>{canPost && chqNexts(c).map(to => <button key={to} className="btn sm gh" onClick={() => setMv({ id: c.id, to, note: '', date: td })}>{(CHQ_ST[to] || {}).ar}</button>)}</td></tr>)}
          {!shown.length && <tr><td colSpan={9}><div className="empty">لا شيكات مطابقة.</div></td></tr>}</tbody></table></div></div>
    {f && <div className="card" data-chq-form><div className="card-h"><div className="card-t">شيك جديد</div><span className="row" style={{ gap: 4 }}><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button><button className="btn sm pri" onClick={add} data-chq-save><Check size={13} />حفظ</button></span></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <select className="inp" value={f.dir} onChange={e => setF({ ...f, dir: e.target.value })} aria-label="الاتجاه"><option value="in">مقبوض من عميل</option><option value="out">مصدَر لمورد</option></select>
        <input className="inp" placeholder="رقم الشيك" value={f.no} onChange={e => setF({ ...f, no: e.target.value })} aria-label="رقم الشيك" />
        <input className="inp" placeholder="البنك" value={f.bank} onChange={e => setF({ ...f, bank: e.target.value })} aria-label="البنك" />
        <input className="inp n" placeholder="المبلغ" inputMode="decimal" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, '') })} aria-label="المبلغ" />
        <input className="inp" type="date" value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} aria-label="الاستحقاق" />
        <input className="inp" placeholder={f.dir === 'in' ? 'اسم العميل (الساحب)' : 'اسم المورد (المستفيد)'} value={f.party} onChange={e => setF({ ...f, party: e.target.value })} aria-label="الطرف" />
        <select className="inp" value={f.branchId} onChange={e => setF({ ...f, branchId: e.target.value })} aria-label="الفرع"><option value="">المركز</option>{brs.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <input className="inp" placeholder="ملاحظة (اختياري)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} aria-label="ملاحظة" /></div></div>}
    {mv && <div className="card" data-chq-move><div className="card-h"><div className="card-t">نقل الحالة إلى «{(CHQ_ST[mv.to] || {}).ar}»</div><span className="row" style={{ gap: 4 }}><button className="btn sm gh" onClick={() => setMv(null)}>إلغاء</button><button className="btn sm pri" onClick={doMove} data-chq-move-ok><Check size={13} />تأكيد</button></span></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><input className="inp" type="date" value={mv.date} onChange={e => setMv({ ...mv, date: e.target.value })} aria-label="تاريخ الحدث" />
        <input className="inp" style={{ flex: 1, minWidth: 220 }} placeholder={chqNeedsNote(mv.to) ? 'السبب (مطلوب)' : 'ملاحظة (اختياري)'} value={mv.note} onChange={e => setMv({ ...mv, note: e.target.value })} aria-label="السبب" /></div></div>}
  </div>);
}
