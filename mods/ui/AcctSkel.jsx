/* v56.125 — هيكل تحميل (Skeleton) لميزان المراجعة والقوائم المالية أثناء تحميل الدفتر المخزّن، و«حركات الواجهة» مفعّلة.
   بشكل الجدول الفعلي (رؤوس الأعمدة نفسها) وبلا أي رقم: أشرطة رمادية فقط — لا أصفار ولا أرقام مؤقتة قد تُقرأ أرصدة.
   aria-busy ونص لقارئ الشاشة؛ النبض يتوقف مع «تقليل الحركة» ولا يُطبع (CSS: .mz-skel). الفكرة مستلهمة من معرض UI Moments (MIT) — لا كود منقول. */
import React from 'react';

const Bar = ({ w }) => <span className="mz-skel-bar" style={{ width: w }} />;
const W = ['62%', '48%', '71%', '55%', '66%', '44%', '58%', '69%'];

export function AcctSkel({ kind, head, hasFrom }) {
  const tbCols = ['الرمز', 'الحساب', ...(hasFrom ? ['رصيد أول المدة'] : []), 'مدين الفترة', 'دائن الفترة', hasFrom ? 'رصيد آخر المدة' : 'الرصيد'];
  const msg = <span className="sr-only" role="status">جارٍ تحميل الدفتر المخزّن — ستظهر الأرقام بعد اكتمال التحميل</span>;
  const table = (cols, rows) => (
    <div className="tw"><table className="tb mz-skel" aria-hidden="true">
      <thead><tr>{cols.map((c, i) => <th key={i} style={i > 1 || (cols.length === 2 && i === 1) ? { textAlign: 'end' } : undefined}>{c}</th>)}</tr></thead>
      <tbody>{Array.from({ length: rows }, (_, r) => <tr key={r}>{cols.map((c, i) => <td key={i} style={i > 1 ? { textAlign: 'end' } : undefined}><Bar w={i === 1 || (cols.length === 2 && i === 0) ? W[r % W.length] : '70%'} /></td>)}</tr>)}</tbody>
    </table></div>);
  if (kind === 'fs') return (
    <div className="grid g2 mz-skel-wrap" style={{ alignItems: 'start' }} aria-busy="true" data-acct-skel="fs">
      {msg}
      {[['قائمة الدخل', ['البند', 'المبلغ']], ['قائمة المركز المالي', ['البند', 'المبلغ']]].map(([t, cols], k) => (
        <div className="card" key={t}>
          <div className="card-h"><div className="card-t">{t}</div><span className="mz-skel-tag">جارٍ التحميل…</span></div>
          {k === 0 ? head : null}
          {table(cols, 8)}
        </div>))}
    </div>);
  return (
    <div className="card mz-skel-wrap" aria-busy="true" data-acct-skel="tb">
      {msg}
      <div className="card-h"><div className="card-t">ميزان المراجعة</div><div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{head}<span className="mz-skel-tag">جارٍ تحميل الدفتر المخزّن…</span></div></div>
      {table(tbCols, 10)}
    </div>);
}
