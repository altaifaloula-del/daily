import React, { useMemo, useState } from 'react';
import { isEn } from '../../i18n';
import { deferredRevenueRegister } from './deferred-revenue-preview.mjs';

export function DeferredRevenueRegister({ invoices, journal, branches, today, isLocked, money, onOpen }) {
  const [status, setStatus] = useState('');
  const [branch, setBranch] = useState('');
  const [query, setQuery] = useState('');
  const lang = (ar, en) => isEn() ? en : ar;
  const statuses = {
    due: [lang('مستحقة للإرسال', 'Ready to submit'), 'b-sky'],
    pending: [lang('بانتظار الاعتماد', 'Awaiting approval'), 'b-amber'],
    locked: [lang('فترة مقفلة', 'Locked period'), 'b-amber'],
    future: [lang('لم تستحق بعد', 'Not due yet'), 'b-dim'],
    review: [lang('تحتاج مراجعة', 'Review needed'), 'b-rose'],
    complete: [lang('مكتملة', 'Completed'), 'b-mint'],
  };
  const rows = useMemo(() => deferredRevenueRegister(invoices, journal, today, isLocked), [invoices, journal, today, isLocked]);
  const branchNames = new Map(branches.map(item => [String(item.id), item.name]));
  const branchIds = [...new Set(rows.map(row => String(row.invoice.branchId || '')))];
  const name = id => id ? branchNames.get(id) || id : lang('المركز الرئيسي', 'Head office');
  const term = query.trim().toLowerCase();
  const shown = rows.filter(({invoice, status: current}) => (!status || current === status) &&
    (!branch || ('b:' + String(invoice.branchId || '')) === branch) &&
    (!term || [invoice.no, invoice.buyer?.name].some(value => String(value || '').toLowerCase().includes(term))));
  const total = shown.reduce((amount, row) => amount + row.net, 0);
  return <section data-deferred-register>
    <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
      <label className="fld"><span className="lbl">{lang('بحث الفاتورة أو العميل', 'Search invoice or customer')}</span>
        <input type="search" className="inp" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <label className="fld"><span className="lbl">{lang('الفرع', 'Branch')}</span>
        <select className="sel" aria-label={lang('الفرع', 'Branch')} value={branch} onChange={e => setBranch(e.target.value)}>
          <option value="">{lang('جميع الفروع', 'All branches')}</option>
          {branchIds.map(id => <option key={'b:' + id} value={'b:' + id}>{name(id)}</option>)}
        </select>
      </label>
      <label className="fld"><span className="lbl">{lang('حالة الجدول', 'Schedule status')}</span>
        <select className="sel" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{lang('جميع الحالات', 'All statuses')}</option>
          {Object.entries(statuses).map(([key,[label]]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </div>
    <p className="note" role="status"><bdi>{shown.length}</bdi> {lang('فاتورة مطابقة', 'matching invoices')} · {lang('صافي التأجيل المرحّل للسجلات المعروضة', 'Net posted deferrals for matching records')} <bdi className="num">{money(total / 100)}</bdi></p>
    {shown.length ? <div className="tw"><table className="tb"><thead><tr>
      <th>{lang('الفاتورة', 'Invoice')}</th><th>{lang('العميل', 'Customer')}</th><th>{lang('الفرع', 'Branch')}</th>
      <th>{lang('الفترة التالية', 'Next period')}</th><th>{lang('الحالة', 'Status')}</th><th>{lang('المؤجل المرحّل (ر.س)', 'Net posted deferral (SAR)')}</th>
    </tr></thead><tbody>{shown.map(({ invoice, status: current, date, net }) => {
      const [label, tone] = statuses[current];
      return <tr key={invoice.id} data-deferred-register-row={invoice.id}>
        <td><button type="button" className="btn sm" onClick={() => onOpen(invoice.id)}><bdi>{invoice.no}</bdi></button></td>
        <td><bdi>{invoice.buyer?.name || '—'}</bdi></td><td>{name(String(invoice.branchId || ''))}</td>
        <td><bdi>{date || '—'}</bdi></td><td><span className={'badge ' + tone}>{label}</span></td>
        <td className="num">{money(net / 100)}</td>
      </tr>;
    })}</tbody></table></div> : <p className="empty">{lang('لا فواتير مطابقة.', 'No matching invoices.')}</p>}
  </section>;
}
