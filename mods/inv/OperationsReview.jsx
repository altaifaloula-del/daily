import React, { useMemo, useState } from 'react';
import { freightReview } from '../../operations-review.js';

export function OperationsReview(props) {
  const [open, setOpen] = useState(false);
  return <details className="card" onToggle={e => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }}>
    <summary style={{ cursor: 'pointer' }}>تتبّع المشتريات ومراجعة الشحن</summary>
    {open && <Review {...props} />}
  </details>;
}

function Review({ org, ops, invoices, build }) {
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState(false);
  const [limit, setLimit] = useState(30);
  const entries = useMemo(() => build(org, ops).entries, [org, ops, build]);
  const audit = useMemo(() => new Map(freightReview(invoices, entries).map(r => [r.id, r])), [invoices, entries]);
  const orders = new Map((ops.purchaseOrders || []).map(p => [p.id, p]));
  const linked = i => (i.poIds?.length ? i.poIds : [i.poId]).map(id => orders.get(id)).filter(Boolean);
  const rows = invoices.filter(i => (!only || audit.get(i.id)?.review) &&
    [i.invoiceNo, i.id, i.supplierName, i.grn, ...linked(i).map(p => p.poNo)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const money = v => Number.isFinite(v) ? (v / 100).toFixed(2) : '—';
  return <div className="grid" style={{ gap: 10 }}>
    <p>القيود محسوبة من البيانات المحمّلة. غياب القيد قد يرجع لإعدادات الجرد أو تاريخ التفعيل.</p>
    <input placeholder="بحث بالفاتورة أو الأمر أو الاستلام أو المورد" value={query} onChange={e => setQuery(e.target.value)} />
    <label><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} /> شحن يحتاج مراجعة فقط</label>
    <b>{rows.length} / {invoices.length}</b>
    {rows.slice(0, limit).map(i => {
      const a = audit.get(i.id);
      return <details key={i.id}>
        <summary style={{ cursor: 'pointer' }}>{i.date} · {i.supplierName} · {i.invoiceNo || i.id} · {i.amount} {a?.review && '⚠'}</summary>
        {linked(i).map(p => <div key={p.id}>
          <b>أمر شراء</b> {p.poNo || p.id}
          {(p.grns || []).filter(g => i.grnRefs?.includes(g.id)).map(g => <div key={g.id}>
            <b>استلام</b> {g.grn || g.id} · {g.qc?.date}
            {(g.lines || []).map((l,k) => <div key={k}>{l.desc || l.itemId} · <b>المطلوب / المستلم / المقبول</b> {p.lines?.[l.li]?.qty} / {l.qty} / {g.qc?.lines?.[k]?.acc}</div>)}
          </div>)}
        </div>)}
        <div><b>المدفوع</b> {i.paidAmount || 0}</div>
        {(i.payments || []).map((p,k) => <div key={k}>{p.date} · {p.amount} · {p.ref || p.id}</div>)}
        {(ops.closingInvPays || []).flatMap(p => (p.alloc || []).filter(([id]) => id === i.id).map(([,v],k) => <div key={p.id + ':' + k}>{p.date} · {p.id} · {v}</div>))}
        {a && <div><b>الشحن / الموزّع / المدين / الدائن</b> {money(a.amount)} / {money(a.allocated)} / {money(a.entry?.debit)} / {money(a.entry?.credit)}
          {a.invalid && <strong> · توزيع غير صالح</strong>}
          {!a.entry && <strong> · لا يوجد قيد شحن</strong>}
          {a.entry?.count > 1 && <strong> · قيد شحن مكرر</strong>}
        </div>}
        {entries.filter(e => ['inv:' + i.id, 'inv:' + i.id + ':rcm', 'lnd:' + i.id].includes(e.id)).map((e,k) =>
          <div key={k}><b>{e.no || e.id}</b> · {e.date} · {e.title}
            {e.lines.map((l,j) => <div key={j}>{l.code} · {l.debit || 0} / {l.credit || 0}</div>)}
          </div>)}
      </details>;
    })}
    {rows.length > limit && <button type="button" onClick={() => setLimit(limit + 30)}>عرض المزيد</button>}
  </div>;
}
