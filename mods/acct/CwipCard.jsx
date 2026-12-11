/* v56.198 — الأصول الثابتة الدفعة هـ (FA-06، قرار المالك 2026-12-12؛ IFRS for SMEs 17.10-17.14 و17.6):
   مشروعات تحت التنفيذ: تكاليف تُجمع على 1790 بلا إهلاك (من البنك أو الخزينة أو بإعادة تصنيف فاتورة مورد مقيّدة على 1701)،
   ثم رسملة المشروع عند الجاهزية مقسّمًا أصولًا حسب الفئة؛ الإهلاك يبدأ من تاريخ الجاهزية. */
import React, { useMemo, useState } from 'react';
import { Hammer, Plus, Trash2 } from 'lucide-react';
import { cwipBal, cwipCostErr, cwipCapErr, cwipCapitalize, faInvChoices, faCats, periodLocked, money, uid, today } from '../../App.jsx';

const FUNDS = [['1201', 'من البنك (1201)'], ['1101', 'من الخزينة الرئيسية (1101)'], ['inv', 'من فاتورة مورد مقيّدة على 1701 (إعادة تصنيف)']];

export function CwipCard({ org, ops, A, commitOrg, say, canEdit }) {
  const list = org.cwip || [];
  const [nw, setNw] = useState(null);       // مشروع جديد
  const [cost, setCost] = useState(null);   // { pid, date, amount, fund, invId, note }
  const [cap, setCap] = useState(null);     // { pid, date, rows: [] }
  const gl1790 = useMemo(() => Math.round(((A && A.entries) || []).reduce((t, e) => t + e.lines.filter(l => l.code === '1790').reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100, [A]);
  const totLeft = list.reduce((t, p) => t + cwipBal(org, p).left, 0);
  const meta = (title, targetId) => ({ actionType: 'update', targetType: 'cwip', targetId, need: 'edit', title });

  const addProj = async () => {
    const name = String(nw.name || '').trim(); if (!name) return say('أدخل اسم المشروع', 'no');
    const p = { id: uid('cw'), name, ...(nw.branchId ? { branchId: nw.branchId } : {}), costs: [], at: new Date().toISOString() };
    if (await commitOrg(d => ({ ...d, cwip: [...(d.cwip || []), p] }), meta('مشروع تحت التنفيذ جديد: ' + name, p.id))) { setNw(null); say('أُضيف المشروع ✓'); }
  };
  const addCost = async () => {
    const p = list.find(x => x.id === cost.pid); const c = { id: uid('cc'), date: cost.date, amount: Math.round((Number(cost.amount) || 0) * 100) / 100, ...(cost.fund === 'inv' ? { invId: cost.invId } : { fund: cost.fund }), ...(String(cost.note || '').trim() ? { note: String(cost.note).trim() } : {}) };
    const err = cwipCostErr(org, ops, p, c, today()); if (err) return say(err, 'no');
    if (await commitOrg(d => ({ ...d, cwip: (d.cwip || []).map(x => x.id === p.id ? { ...x, costs: [...(x.costs || []), c] } : x) }), meta('تكلفة مشروع تحت التنفيذ: ' + p.name + ' — ' + money(c.amount), p.id))) { setCost(null); say('قُيّدت التكلفة على 1790 ✓'); }
  };
  const delCost = async (p, c) => {
    if (periodLocked(org, c.date)) return say('الفترة مقفلة', 'no');
    if (p.capDate || cwipBal(org, p).cap > 0) return say('بدأت رسملة المشروع — لا حذف للتكاليف', 'no');
    if (!window.confirm('حذف تكلفة ' + money(c.amount) + ' بتاريخ ' + c.date + '؟')) return;
    if (await commitOrg(d => ({ ...d, cwip: (d.cwip || []).map(x => x.id === p.id ? { ...x, costs: (x.costs || []).filter(y => y.id !== c.id) } : x) }), meta('حذف تكلفة مشروع تحت التنفيذ: ' + p.name, p.id))) say('حُذفت ✓');
  };
  const doCap = async () => {
    const p = list.find(x => x.id === cap.pid); const rows = cap.rows.map(r => ({ ...r, cost: Number(r.cost) || 0, lifeYears: Number(r.lifeYears) || 0 }));
    const err = cwipCapErr(org, p, rows, cap.date); if (err) return say(err, 'no');
    if (await commitOrg(d => cwipCapitalize(d, (d.cwip || []).find(x => x.id === p.id), rows, cap.date, {}), meta('رسملة مشروع تحت التنفيذ: ' + p.name + ' — ' + rows.length + ' أصل', p.id))) { setCap(null); say('رُسمل المشروع وأُضيفت الأصول ✓'); }
  };
  const openCap = (p) => { const left = cwipBal(org, p).left; const c0 = faCats(org)[0] || {}; setCap({ pid: p.id, date: today(), rows: [{ name: p.name, cat: c0.id || '', lifeYears: c0.life || '', cost: String(left) }] }); };
  const setRow = (i, k, v) => setCap(s => ({ ...s, rows: s.rows.map((r, j) => j === i ? { ...r, [k]: v, ...(k === 'cat' && !r.lifeYears ? { lifeYears: (faCats(org).find(c => c.id === v) || {}).life || '' } : {}) } : r) }));

  return (<div className="card" data-cwip style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Hammer size={15} color="var(--brass)" />مشروعات تحت التنفيذ (أصول تحت الإنشاء)</div>
      {canEdit && <button className="btn sm" data-cwip-new onClick={() => setNw({ name: '', branchId: '' })}><Plus size={13} />مشروع</button>}</div>
    <div style={{ fontSize: 11.5, color: 'var(--dim)', marginBottom: 8 }}>التكاليف تُقيَّد على حساب 1790 بلا إهلاك، وعند الجاهزية يُقسَّم المشروع أصولًا حسب الفئة ويبدأ الإهلاك من تاريخ الجاهزية.
      <span data-cwip-gl style={{ marginInlineStart: 8, color: Math.abs(gl1790 - totLeft) < 0.01 ? 'var(--green)' : 'var(--red)' }}>رصيد 1790 في الدفتر {money(gl1790)} · المتبقي في المشروعات {money(totLeft)}</span></div>
    {nw && <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
      <input className="inp" data-cwip-name aria-label="اسم المشروع" placeholder="اسم المشروع (مثل: تجهيز فرع جديد)" value={nw.name} onChange={e => setNw({ ...nw, name: e.target.value })} style={{ flex: '1 1 220px', maxWidth: 320 }} />
      <select className="sel" aria-label="الفرع" value={nw.branchId} onChange={e => setNw({ ...nw, branchId: e.target.value })} style={{ maxWidth: 180 }}><option value="">— بلا فرع —</option>{(org.branches || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      <button className="btn sm" data-cwip-save onClick={addProj}>حفظ</button><button className="btn sm gh" onClick={() => setNw(null)}>إلغاء</button></div>}
    <div className="tw"><table className="tb"><thead><tr><th>المشروع</th><th>الحالة</th><th style={{ textAlign: 'end' }}>التكاليف</th><th style={{ textAlign: 'end' }}>المرسمل</th><th style={{ textAlign: 'end' }}>المتبقي على 1790</th><th></th></tr></thead>
      <tbody>{list.map(p => { const b = cwipBal(org, p); const done = p.status === 'done' && b.left <= 0.004; return (<React.Fragment key={p.id}>
        <tr data-cwip-row={p.id}><td style={{ fontWeight: 600 }}>{p.name}<div style={{ fontSize: 10, color: 'var(--faint)' }}>{((org.branches || []).find(x => x.id === p.branchId) || {}).name || ''}</div></td>
          <td><span className={'badge ' + (done ? 'b-mint' : 'b-amber')}>{done ? 'رُسمل ' + p.capDate : 'تحت التنفيذ'}</span></td>
          <td className="num" style={{ textAlign: 'end' }}>{money(b.cost)}</td><td className="num" style={{ textAlign: 'end' }}>{money(b.cap)}</td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }} data-cwip-left>{money(b.left)}</td>
          <td>{canEdit && !done && <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
            <button className="btn sm gh" data-cwip-addcost onClick={() => setCost({ pid: p.id, date: today(), amount: '', fund: '1201', invId: '', note: '' })}>+ تكلفة</button>
            {b.left > 0.004 && <button className="btn sm" data-cwip-cap onClick={() => openCap(p)}>رسملة</button>}</div>}</td></tr>
        {(p.costs || []).map(c => { const iv = c.invId ? ((ops.invoices || []).find(x => x.id === c.invId) || {}) : null; return (<tr key={c.id} data-cwip-cost={c.id} style={{ fontSize: 11.5, color: 'var(--dim)' }}>
          <td style={{ paddingInlineStart: 22 }}>{c.date} · {iv ? 'فاتورة ' + (iv.invoiceNo || c.invId) + ' · ' + (iv.supplierName || '') : (c.fund === '1101' ? 'الخزينة' : c.fund === '1201' ? 'البنك' : c.fund)}{c.note ? ' · ' + c.note : ''}</td><td></td>
          <td className="num" style={{ textAlign: 'end' }}>{money(c.amount)}</td><td colSpan={2}></td>
          <td>{canEdit && !done && b.cap <= 0 && <button className="btn sm gh" aria-label="حذف التكلفة" onClick={() => delCost(p, c)}><Trash2 size={12} /></button>}</td></tr>); })}
        {cost && cost.pid === p.id && <tr><td colSpan={6}><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <input type="date" className="inp" aria-label="تاريخ التكلفة" value={cost.date} onChange={e => setCost({ ...cost, date: e.target.value })} style={{ maxWidth: 160 }} />
          <select className="sel" data-cwip-fund aria-label="مصدر التكلفة" value={cost.fund} onChange={e => setCost({ ...cost, fund: e.target.value })} style={{ maxWidth: 260 }}>{FUNDS.map(f => <option key={f[0]} value={f[0]}>{f[1]}</option>)}</select>
          {cost.fund === 'inv' && <select className="sel" data-cwip-inv aria-label="فاتورة المورد" value={cost.invId} onChange={e => { const v = e.target.value; const x = faInvChoices(org, ops).find(y => y.id === v); setCost({ ...cost, invId: v, ...(x ? { amount: String(x.left), date: cost.date < x.date ? x.date : cost.date } : {}) }); }} style={{ maxWidth: 320 }}>
            <option value="">— اختر —</option>{faInvChoices(org, ops).map(x => <option key={x.id} value={x.id} disabled={x.left <= 0.004}>{x.no} · {x.supplier} · {x.date} · المتبقي {money(x.left)}</option>)}</select>}
          <input className="inp" data-cwip-amt aria-label="المبلغ قبل الضريبة" placeholder="المبلغ قبل الضريبة" value={cost.amount} onChange={e => setCost({ ...cost, amount: e.target.value })} style={{ maxWidth: 140 }} />
          <input className="inp" aria-label="بيان" placeholder="بيان" value={cost.note} onChange={e => setCost({ ...cost, note: e.target.value })} style={{ maxWidth: 200 }} />
          <button className="btn sm" data-cwip-costsave onClick={addCost}>قيد</button><button className="btn sm gh" onClick={() => setCost(null)}>إلغاء</button></div>
          {cost.fund !== 'inv' && <div style={{ fontSize: 10.5, color: 'var(--faint)', marginTop: 4 }}>القيد: مدين 1790 / دائن {cost.fund}. ضريبة المدخلات تُسجَّل في فاتورة المورد لا هنا.</div>}</td></tr>}
        {cap && cap.pid === p.id && <tr><td colSpan={6} data-cwip-capform><div style={{ fontSize: 11.5, marginBottom: 6 }}>الرسملة: قسّم المتبقي ({money(b.left)}) أصولًا حسب الفئة (17.6). القيد لكل أصل: مدين 1701 / دائن 1790.</div>
          <div className="row" style={{ gap: 6, marginBottom: 6 }}><span style={{ fontSize: 11.5 }}>تاريخ الجاهزية للاستخدام</span><input type="date" className="inp" data-cwip-capdate aria-label="تاريخ الجاهزية" value={cap.date} onChange={e => setCap({ ...cap, date: e.target.value })} style={{ maxWidth: 160 }} /></div>
          {cap.rows.map((r, i) => <div key={i} className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
            <input className="inp" aria-label="اسم الأصل" placeholder="اسم الأصل" value={r.name} onChange={e => setRow(i, 'name', e.target.value)} style={{ flex: '1 1 200px', maxWidth: 300 }} />
            <select className="sel" data-cwip-capcat aria-label="الفئة" value={r.cat} onChange={e => setRow(i, 'cat', e.target.value)} style={{ maxWidth: 190 }}><option value="">— الفئة —</option>{faCats(org).map(c => <option key={c.id} value={c.id}>{c.ar}</option>)}</select>
            <input className="inp" aria-label="العمر بالسنوات" placeholder="العمر (سنة)" value={r.lifeYears} onChange={e => setRow(i, 'lifeYears', e.target.value)} style={{ maxWidth: 100 }} />
            <input className="inp" data-cwip-capcost aria-label="التكلفة" placeholder="التكلفة" value={r.cost} onChange={e => setRow(i, 'cost', e.target.value)} style={{ maxWidth: 130 }} />
            {cap.rows.length > 1 && <button className="btn sm gh" aria-label="حذف السطر" onClick={() => setCap({ ...cap, rows: cap.rows.filter((_, j) => j !== i) })}><Trash2 size={12} /></button>}</div>)}
          <div className="row" style={{ gap: 6, marginTop: 6 }}><button className="btn sm gh" data-cwip-caprow onClick={() => setCap({ ...cap, rows: [...cap.rows, { name: '', cat: '', lifeYears: '', cost: '' }] })}>+ أصل</button>
            <span style={{ fontSize: 11.5, color: 'var(--dim)' }}>المجموع {money(cap.rows.reduce((t, r) => t + (Number(r.cost) || 0), 0))} من {money(b.left)}</span>
            <button className="btn sm" data-cwip-capsave onClick={doCap}>رسملة</button><button className="btn sm gh" onClick={() => setCap(null)}>إلغاء</button></div></td></tr>}
      </React.Fragment>); })}
        {list.length === 0 && <tr><td colSpan={6}><div className="empty">لا مشروعات تحت التنفيذ.</div></td></tr>}</tbody></table></div>
  </div>);
}
