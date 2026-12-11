/* v56.134 — مستند تعديل التكلفة (قرار المالك 2026-12-08)، معطّل افتراضيًا (org.costAdjCfg.on)، في الجرد المستمر فقط.
   يغيّر تكلفة وحدة صنف للرصيد الموجود بتاريخ المستند دون تغيير الكمية؛ ما صُرف قبله لا يتغير. الفرق في 5506 «فروق إعادة تقييم المخزون».
   المنشئ يرفعه بسبب مكتوب، ويعتمده أو يرفضه شخص غيره، ويُرفض الإنشاء والاعتماد في فترة مقفلة. السجل ops.costAdjs (مركزي). */
import React, { useMemo, useState } from 'react';
import { Check, X, SlidersHorizontal } from 'lucide-react';
import { Field, ItemPick, LOCK_MSG, arDate, isStocked, money, nowISO, periodLocked, today, uid } from '../../App.jsx';
import { costAdjPreview, COST_ADJ_ACC } from '../../App.jsx';

const ST_AR = { pending: 'بانتظار الاعتماد', posted: 'معتمد', rejected: 'مرفوض' };

export function CostAdjust({ org, ops, me, commit, say }) {
  const items = useMemo(() => (org.items || []).filter(it => isStocked(it) && it.isActive !== false), [org.items]);
  const [f, setF] = useState({ itemId: '', date: today(), newCost: '', reason: '' });
  const docs = (ops.costAdjs || []);
  const itN = (id) => ((org.items || []).find(x => x.id === id) || {}).name || 'صنف';
  const pv = useMemo(() => (f.itemId && f.date && f.newCost !== '' && Number(f.newCost) >= 0) ? costAdjPreview(org, ops, { itemId: f.itemId, date: f.date, newCost: Number(f.newCost) }) : null, [org, ops, f.itemId, f.date, f.newCost]);
  const nextNo = () => { const pre = 'CA-' + today().replace(/-/g, '').slice(2) + '-'; let n = 1; while (docs.some(x => x.no === pre + String(n).padStart(3, '0'))) n++; return pre + String(n).padStart(3, '0'); };
  const create = async () => {
    if (!f.itemId) return say('اختر الصنف', 'no');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '')) return say('اختر تاريخ المستند', 'no');
    if (periodLocked(org, f.date)) return say(LOCK_MSG(f.date), 'no');
    const nc = Math.round(Number(f.newCost) * 10000) / 10000;
    if (f.newCost === '' || !Number.isFinite(nc) || nc < 0) return say('أدخل تكلفة الوحدة الجديدة (صفر أو أكثر)', 'no');
    if (f.reason.trim().length < 5) return say('اكتب سبب التعديل (5 أحرف على الأقل)', 'no');
    if (!pv || !(pv.qty > 0)) return say('لا رصيد لهذا الصنف بتاريخ المستند — لا شيء يُعاد تقييمه', 'no');
    if (Math.abs(pv.delta) < 0.005) return say('التكلفة الجديدة تساوي القائمة — لا فرق', 'no');
    const rec = { id: uid('ca'), no: nextNo(), date: f.date, itemId: f.itemId, newCost: nc, reason: f.reason.trim(), status: 'pending', by: me.name, byId: me.id || '', at: nowISO(),
      pv: { qty: pv.qty, oldCost: pv.oldCost, delta: pv.delta } };
    const ok = await commit(d => ({ ...d, costAdjs: [rec, ...(d.costAdjs || [])] }), { actionType: 'create', targetType: 'cost_adjust', targetId: rec.id, title: 'أنشأ مستند تعديل تكلفة (بانتظار الاعتماد)',
      details: rec.no + ' · ' + itN(rec.itemId) + ' · ' + pv.oldCost + ' ← ' + nc + ' · الرصيد ' + pv.qty + ' · الفرق ' + money(pv.delta) + ' · ' + rec.reason });
    if (ok === false) return;
    setF({ itemId: '', date: today(), newCost: '', reason: '' }); say('أُنشئ المستند ' + rec.no + ' — يعتمده شخص غيرك ✓');
  };
  const decide = async (x, approve) => {
    if (x.byId === me.id || x.by === me.name) return say('لا تعتمد ولا ترفض مستندًا أنشأته — يعتمده شخص غيرك', 'no');
    if (periodLocked(org, x.date)) return say(LOCK_MSG(x.date), 'no');
    let note = '';
    if (!approve) { note = (window.prompt('سبب الرفض:') || '').trim(); if (note.length < 3) return say('اكتب سبب الرفض', 'no'); }
    const p = approve ? costAdjPreview(org, ops, x) : null;
    if (approve && !window.confirm('اعتماد ' + x.no + '؟\n' + itN(x.itemId) + ': ' + p.oldCost + ' ← ' + p.newCost + ' على رصيد ' + p.qty + '\nالفرق ' + money(p.delta) + ' على حساب ' + COST_ADJ_ACC + ' بتاريخ ' + x.date)) return;
    const ok = await commit(d => ({ ...d, costAdjs: (d.costAdjs || []).map(y => y.id === x.id && y.status === 'pending'
      ? { ...y, status: approve ? 'posted' : 'rejected', apBy: me.name, apById: me.id || '', apAt: nowISO(), ...(approve ? { pvAp: { qty: p.qty, oldCost: p.oldCost, delta: p.delta } } : { rejNote: note }) } : y) }),
      { actionType: approve ? 'approve' : 'reject', targetType: 'cost_adjust', targetId: x.id, title: approve ? 'اعتمد مستند تعديل تكلفة' : 'رفض مستند تعديل تكلفة',
        details: x.no + ' · ' + itN(x.itemId) + (approve ? ' · الفرق ' + money(p.delta) : ' · ' + note) });
    if (ok === false) return;
    say(approve ? 'اعتُمد ' + x.no + ' وقُيّد الفرق ✓' : 'رُفض ' + x.no);
  };
  return (
    <div className="card" data-costadj>
      <div className="card-h"><div className="card-t"><SlidersHorizontal size={15} color="var(--brass)" />مستندات تعديل التكلفة</div></div>
      <div className="note" style={{ fontSize: 11.5, marginBottom: 8 }}>يغيّر تكلفة وحدة الصنف للرصيد الموجود بتاريخ المستند دون تغيير الكمية. ما صُرف قبله لا يتغير، والفرق على «فروق إعادة تقييم المخزون» ({COST_ADJ_ACC}). يعتمده شخص غير المنشئ.</div>
      <div className="grid g2">
        <Field label="الصنف"><ItemPick items={items} value={f.itemId} onChange={v => setF(x => ({ ...x, itemId: v }))} label="صنف تعديل التكلفة" /></Field>
        <Field label="تاريخ المستند"><input type="date" className="inp" aria-label="تاريخ مستند تعديل التكلفة" data-costadj-date value={f.date} onChange={e => setF(x => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="تكلفة الوحدة الجديدة"><input className="inp num" dir="ltr" aria-label="تكلفة الوحدة الجديدة" data-costadj-cost value={f.newCost} onChange={e => setF(x => ({ ...x, newCost: e.target.value }))} /></Field>
        <Field label="السبب (إلزامي)"><input className="inp" aria-label="سبب تعديل التكلفة" data-costadj-reason value={f.reason} onChange={e => setF(x => ({ ...x, reason: e.target.value }))} /></Field>
      </div>
      {pv && <div className="hint" data-costadj-pv style={{ margin: '6px 0' }}>الرصيد بتاريخ المستند: <b className="num">{pv.qty}</b> · التكلفة القائمة <b className="num">{pv.oldCost}</b> ← الجديدة <b className="num">{pv.newCost}</b> · الفرق <b className="num" style={{ color: pv.delta < 0 ? 'var(--rose)' : 'var(--mint)' }}>{money(pv.delta)}</b></div>}
      <button className="btn sm pri" data-costadj-create onClick={create}><Check size={14} />إنشاء المستند (بانتظار الاعتماد)</button>
      {docs.length > 0 && <div className="tw" style={{ marginTop: 10 }}><table className="tb" data-costadj-list>
        <thead><tr><th>المستند</th><th>التاريخ</th><th>الصنف</th><th>التكلفة</th><th>الفرق</th><th>الحالة</th><th></th></tr></thead>
        <tbody>{docs.slice(0, 50).map(x => { const d = (x.pvAp || x.pv || {}); return (
          <tr key={x.id} data-costadj-row={x.id}><td className="num">{x.no}<div className="hint" style={{ fontSize: 10 }}>{x.by}{x.apBy ? ' · ' + x.apBy : ''}</div></td><td className="dt">{arDate(x.date)}</td><td>{itN(x.itemId)}<div className="hint" style={{ fontSize: 10 }}>{x.reason}</div></td>
            <td dir="rtl" data-costadj-cost-cell><span className="num">{d.oldCost != null ? d.oldCost : ''}</span>{d.oldCost != null ? ' ← ' : ''}<span className="num">{x.newCost}</span></td><td className="num">{d.delta != null ? money(d.delta) : '—'}</td>
            <td><span className={'badge ' + (x.status === 'posted' ? 'b-mint' : x.status === 'rejected' ? 'b-rose' : 'b-amber')}>{ST_AR[x.status] || x.status}</span>{x.rejNote && <div className="hint" style={{ fontSize: 10 }}>{x.rejNote}</div>}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{x.status === 'pending' && <><button className="btn sm" data-costadj-ok={x.id} onClick={() => decide(x, true)}><Check size={12} />اعتماد</button>
              <button className="btn sm gh" data-costadj-no={x.id} style={{ marginInlineStart: 4 }} onClick={() => decide(x, false)}><X size={12} />رفض</button></>}</td></tr>); })}</tbody></table></div>}
    </div>);
}
