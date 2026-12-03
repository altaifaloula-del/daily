import React, { useState } from 'react';
import { isEn } from '../../i18n';

export function DeferredRevenuePreview({ preview, money }) {
  const [open, setOpen] = useState(false);
  const lang = (ar, en) => isEn() ? en : ar;
  const reason = {
    invoice: lang('المعاينة لفاتورة مبيعات مستقلة فقط.', 'The preview is for standalone sales invoices.'),
    adjusted: lang('توجد مستندات تعديل مرتبطة. راجع صافي الإيراد قبل إعداد القيود.', 'Related adjustments exist. Review net revenue before drafting entries.'),
    invalid: lang('تحقق من تاريخ الفاتورة والمبلغ ونطاق التغطية.', 'Review the invoice date, amount and coverage range.'),
    pastStart: lang('بدأت التغطية قبل تاريخ إصدار الفاتورة. تحتاج الحالة إلى مراجعة مستقلة.', 'Coverage began before invoice issuance. Review this case separately.'),
    onePeriod: lang('المعاينة تتطلب توزيع المبلغ على فترتين على الأقل.', 'Allocate the amount across at least two periods.'),
  }[preview.reason];
  return <section data-deferred-preview style={{ marginBlock: 12 }}>
    <button className="btn sm" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {lang('معاينة قيود الإيراد المؤجل', 'Preview deferred revenue entries')}
    </button>
    {open && <>
      <p className="hint">{lang(
        'مسودة للمراجعة لخدمة يُعترف بإيرادها على مدى الزمن ويعبّر عدد الأيام عن التقدم فيها. تعتمد على صافي الفاتورة قبل الضريبة. لا تُرحّل هذه المسودة إلى الدفتر.',
        'Review draft for a time-based service whose progress is represented by elapsed days. Uses the invoice net of VAT. This draft does not post to the ledger.'
      )}</p>
      {reason ? <p className="note" role="status">{reason}</p> :
        <div className="tw" style={{ maxHeight: 260, overflow: 'auto' }}><table className="tb">
          <thead><tr>
            <th>{lang('التاريخ', 'Date')}</th><th>{lang('المدين', 'Debit')}</th><th>{lang('الدائن', 'Credit')}</th>
            <th>{lang('المبلغ (ر.س)', 'Amount (SAR)')}</th><th>{lang('المؤجل بعد القيد', 'Deferred after entry')}</th>
          </tr></thead>
          <tbody>{preview.entries.map(entry => <tr key={entry.kind + entry.date} data-deferred-entry>
            <td><bdi>{entry.date}</bdi>{entry.locked && <div><span className="badge b-amber">{lang('فترة مقفلة', 'Locked period')}</span></div>}</td>
            <td>{entry.kind === 'defer' ? lang('إيراد الخدمة', 'Service revenue') : lang('إيراد مؤجل', 'Deferred revenue')}</td>
            <td>{entry.kind === 'defer' ? lang('إيراد مؤجل', 'Deferred revenue') : lang('إيراد الخدمة', 'Service revenue')}</td>
            <td className="num">{money(entry.amount / 100)}</td><td className="num">{money(entry.remaining / 100)}</td>
          </tr>)}</tbody>
        </table></div>}
    </>}
  </section>;
}
