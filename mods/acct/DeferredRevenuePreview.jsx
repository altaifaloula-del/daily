import React, { useState } from 'react';
import { DocLink } from '../../App.jsx';
import { isEn } from '../../i18n';

export function DeferredRevenuePreview({ preview, money, getAccounts, onSubmit, progress }) {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState(null);
  const [selected, setSelected] = useState('');
  const selectedCode = progress?.liability || selected;
  const liability = accounts?.liabilities.find(account => String(account.code) === selectedCode);
  const toggle = () => {
    if (!open && !preview.reason) {
      setAccounts(getAccounts?.() || null);
      setSelected('');
    }
    setOpen(!open);
  };
  const accountText = (account, fallback) => account ? <><bdi className="num">{account.code}</bdi> · {account.name}</> : fallback;
  const lang = (ar, en) => isEn() ? en : ar;
  const statuses = {
    mismatch: [lang('فرق مع القيد المحفوظ', 'Saved entry differs'), 'b-rose'],
    posted: [lang('مرحّل', 'Posted'), 'b-mint'],
    pending: [lang('بانتظار الاعتماد', 'Awaiting approval'), 'b-amber'],
    rejected: [lang('مرفوض', 'Rejected'), 'b-rose'],
    reversed: [lang('معكوس', 'Reversed'), 'b-rose'],
    due: [lang('مستحق للإرسال', 'Ready to submit'), 'b-sky'],
    locked: [lang('فترة مقفلة', 'Locked period'), 'b-amber'],
    future: [lang('لم يستحق بعد', 'Not due yet'), 'b-dim'],
    waiting: [lang('بانتظار الفترة السابقة', 'Awaiting prior period'), 'b-dim'],
  };
  const status = row => {
    const [label, tone] = statuses[row.status] || [lang('تحتاج مراجعة', 'Review needed'), 'b-amber'];
    return <span className={'badge ' + tone} data-deferred-status={row.status}>{label}</span>;
  };
  const journalLink = row => row.posted && row.id && <DocLink to={{ e: 'man:' + row.id }}
    title={lang('استعراض القيد المرحّل', 'View posted journal entry')} style={{ minHeight: 44 }}>
    {lang('عرض القيد', 'View entry')}
  </DocLink>;
  const reason = {
    invoice: lang('المعاينة لفاتورة مبيعات مستقلة فقط.', 'The preview is for standalone sales invoices.'),
    adjusted: lang('توجد مستندات تعديل مرتبطة. راجع صافي الإيراد قبل إعداد القيود.', 'Related adjustments exist. Review net revenue before drafting entries.'),
    invalid: lang('تحقق من تاريخ الفاتورة والمبلغ ونطاق التغطية.', 'Review the invoice date, amount and coverage range.'),
    pastStart: lang('بدأت التغطية قبل تاريخ إصدار الفاتورة. تحتاج الحالة إلى مراجعة مستقلة.', 'Coverage began before invoice issuance. Review this case separately.'),
    onePeriod: lang('المعاينة تتطلب توزيع المبلغ على فترتين على الأقل.', 'Allocate the amount across at least two periods.'),
  }[preview.reason];
  return <section data-deferred-preview style={{ marginBlock: 12 }}>
    <button className="btn sm" type="button" aria-expanded={open} onClick={toggle}>
      {lang('معاينة قيود الإيراد المؤجل', 'Preview deferred revenue entries')}
    </button>
    {open && <>
      <p className="hint">{lang(
        'مسودة للمراجعة لخدمة يُعترف بإيرادها على مدى الزمن ويعبّر عدد الأيام عن التقدم فيها. تعتمد على صافي الفاتورة قبل الضريبة. لا تُرحّل هذه المسودة إلى الدفتر.',
        'Review draft for a time-based service whose progress is represented by elapsed days. Uses the invoice net of VAT. This draft does not post to the ledger.'
      )}</p>
      {progress && progress.rows.some(row => row.id) && <div className="grid g3" data-deferred-summary style={{ marginBlock: 10 }}>
        <div className="mono-b"><span>{lang('التأجيل المرحّل', 'Posted deferral')}</span><b className="num">{money(progress.deferred / 100)}</b></div>
        <div className="mono-b"><span>{lang('الاعتراف المرحّل', 'Posted recognition')}</span><b className="num">{money(progress.recognized / 100)}</b></div>
        <div className="mono-b"><span>{lang('صافي المرحّل من هذه القيود', 'Net of these posted entries')}</span><b className="num">{money((progress.deferred - progress.recognized) / 100)}</b></div>
      </div>}
      {!reason && accounts && <div className="grid g2" style={{ marginBlock: 10 }}>
        <div className="mono-b"><span>{lang('حساب الإيراد من قيد الفاتورة', 'Revenue account from invoice entry')}</span>
          <b>{accountText(accounts.revenue, lang('تعذّرت مطابقة حساب إيراد واحد بصافي الفاتورة', 'No single revenue account matches the net amount'))}</b>
        </div>
        <label className="fld"><span className="lbl">{lang('حساب التزام الإيراد المؤجل', 'Deferred revenue liability account')}</span>
          <select className="sel" value={selectedCode} onChange={e => setSelected(e.target.value)} disabled={!!progress?.liability || !accounts.revenue || !accounts.liabilities.length}>
            <option value="">{lang('اختر حسابًا مخصّصًا من دليل الحسابات', 'Choose a custom liability account')}</option>
            {accounts.liabilities.map(account => <option key={account.code} value={String(account.code)}>{account.code} · {account.name}</option>)}
          </select>
        </label>
      </div>}
      {!reason && onSubmit && <div className="row" style={{ gap: 8, marginBlock: 10, flexWrap: 'wrap' }}>
        <button className="btn sm" type="button" disabled={progress?.next?.status !== 'due' || !liability || !accounts?.revenue} onClick={() => onSubmit(selectedCode)}>
          {lang('إرسال القيد المستحق للاعتماد', 'Submit next due entry for approval')}
        </button>
        {progress?.next ? status(progress.next) : <span className="hint">{lang('اكتمل ترحيل الجدول.', 'The schedule has been posted.')}</span>}
      </div>}
      {reason && <p className="note" role="status">{reason}</p>}
      {reason && progress?.rows.length > 0 && <ul>{progress.rows.map(row => <li key={row.id}>
        <bdi>{row.date}</bdi> · <bdi>{money(row.amount / 100)}</bdi> · {status(row)} {journalLink(row)}
      </li>)}</ul>}
      {!reason &&
        <div className="tw" style={{ maxHeight: 260, overflow: 'auto' }}><table className="tb">
          <thead><tr>
            <th>{lang('التاريخ', 'Date')}</th><th>{lang('المدين', 'Debit')}</th><th>{lang('الدائن', 'Credit')}</th>
            <th>{lang('المبلغ (ر.س)', 'Amount (SAR)')}</th><th>{lang('المؤجل المتوقع بعد القيد', 'Projected deferred after entry')}</th>{progress && <th>{lang('الحالة', 'Status')}</th>}
          </tr></thead>
          <tbody>{(progress?.rows || preview.entries).map(entry => <tr key={entry.kind + entry.date} data-deferred-entry>
            <td><bdi>{entry.date}</bdi>{entry.locked && <div><span className="badge b-amber">{lang('فترة مقفلة', 'Locked period')}</span></div>}</td>
            <td>{entry.kind === 'defer' ? accountText(accounts?.revenue, lang('إيراد الخدمة', 'Service revenue')) : accountText(liability, lang('إيراد مؤجل', 'Deferred revenue'))}</td>
            <td>{entry.kind === 'defer' ? accountText(liability, lang('إيراد مؤجل', 'Deferred revenue')) : accountText(accounts?.revenue, lang('إيراد الخدمة', 'Service revenue'))}</td>
            <td className="num">{money(entry.amount / 100)}</td><td className="num">{money(entry.remaining / 100)}</td>{progress && <td>{status(entry)} {entry.status === 'mismatch' && <div className="hint">
              {lang('المحفوظ', 'Saved')} <bdi>{entry.actualDate}</bdi> · <bdi>{money(entry.actualAmount / 100)}</bdi>
            </div>} {journalLink(entry)}</td>}
          </tr>)}</tbody>
        </table></div>}
    </>}
  </section>;
}
