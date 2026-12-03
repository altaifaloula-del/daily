import React, { useState } from 'react';
import { durationEnd } from './period-distribution.mjs';
import { isEn } from '../../i18n';

export function PeriodDistribution({ value, onChange, plan, money, invoice = false }) {
  const [mode, setMode] = useState('dates');
  const [count, setCount] = useState('');
  const [unit, setUnit] = useState('months');
  const updateDuration = (from, quantity, selectedUnit) =>
    onChange({ from, to: durationEnd(from, quantity, selectedUnit) });
  const toggle = enabled => {
    setMode('dates');
    setCount('');
    setUnit('months');
    onChange(enabled ? { from: '', to: '' } : null);
  };
  const label = (ar, en) => isEn() ? en : ar;
  const error = {
    dates: label('اختر تاريخ بداية ونهاية صالحين ومرتّبين.', 'Enter a valid start and end date.'),
    amount: label('أكمل المبلغ والأطراف بمبالغ صحيحة حتى منزلتين عشريتين.', 'Enter valid amounts with up to two decimal places.'),
    range: label('الحد الأقصى 120 شهرًا.', 'The maximum span is 120 months.'),
  }[plan?.error];
  return <fieldset data-period-distribution style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12, marginBlock: 12, minInlineSize: 0 }}>
    <legend>{label('التوزيع على الفترات', 'Period allocation')}</legend>
    <label className="row" style={{ gap: 8 }}>
      <input type="checkbox" checked={!!value} onChange={e => toggle(e.target.checked)} />
      {label('توزيع المبلغ حسب النطاق الزمني', 'Allocate amount over a date range')}
    </label>
    {value && <>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginBlock: 8 }}>
        <label>{label('طريقة تحديد الفترة', 'Define period by')} <select className="sel" value={mode} onChange={e => {
          const next = e.target.value;
          setMode(next);
          if (next === 'duration') updateDuration(value.from, count, unit);
        }}>
          <option value="dates">{label('تاريخ البداية والنهاية', 'Start and end dates')}</option>
          <option value="duration">{label('المدة', 'Duration')}</option>
        </select></label>
        <label>{label('من تاريخ', 'From date')} <input className="inp" type="date" value={value.from}
          onChange={e => mode === 'duration' ? updateDuration(e.target.value, count, unit) : onChange({ ...value, from: e.target.value })} /></label>
        {mode === 'duration' && <>
          <label>{label('عدد الوحدات', 'Number of units')} <input className="inp" style={{ width: 100 }} type="number" min="1" step="1"
            value={count} onChange={e => { setCount(e.target.value); updateDuration(value.from, e.target.value, unit); }} /></label>
          <label>{label('وحدة المدة', 'Duration unit')} <select className="sel" value={unit}
            onChange={e => { setUnit(e.target.value); updateDuration(value.from, count, e.target.value); }}>
            <option value="days">{label('أيام', 'Days')}</option>
            <option value="months">{label('أشهر', 'Months')}</option>
            <option value="years">{label('سنوات', 'Years')}</option>
          </select></label>
        </>}
        <label>{label('إلى تاريخ', 'To date')} <input className="inp" type="date" value={value.to} readOnly={mode === 'duration'}
          onChange={e => onChange({ ...value, to: e.target.value })} /></label>
      </div>
      <p className="hint">{invoice
        ? label('جدول داخلي لصافي الفاتورة قبل الضريبة. إصدار الفاتورة وترحيلها يتبعان المسار المعتاد.', 'Internal schedule for the net amount. Invoice issuance and posting follow the usual workflow.')
        : label('يُوزّع المبلغ بنسبة أيام التغطية، ويؤرّخ كل قيد بآخر يوم من التغطية في شهره.', 'Allocation is based on covered days. Each entry uses its last covered date in that month.')}</p>
      {error && <p className="hint" role="status">{error}</p>}
      {plan?.periods && <div className="tw" style={{ maxHeight: 240, overflow: 'auto' }}><table className="tb">
        <thead><tr><th>{label('تاريخ الفترة', 'Period date')}</th><th>{label('الأيام', 'Days')}</th><th>{label('المبلغ (ر.س)', 'Amount (SAR)')}</th></tr></thead>
        <tbody>{plan.periods.map(period => <tr key={period.date}><td><bdi>{period.date}</bdi></td><td>{period.days}</td><td className="num">{money(period.cents / 100)}</td></tr>)}</tbody>
      </table></div>}
    </>}
  </fieldset>;
}
