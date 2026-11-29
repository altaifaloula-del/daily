/* v56.78.1 — عدّاد قراءات قاعدة البيانات لهذه الجلسة (مسؤول النظام فقط): أعداد لكل مصدر، بلا أي بيانات.
   المصدر النهائي للأرقام لوحة Firebase (Usage)؛ هذا العدّاد يبيّن أي جزء من هذا الجهاز يقرأ أكثر. */
import React, { useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { meterSnap, meterReset } from '../../read-guard.js';

const OP_AR = { get: 'قراءة', listen: 'استماع لحظي', chunks: 'أجزاء مستند', tx: 'قراءة ذرّية', write: 'تحقق قبل الكتابة' };
const DOC_AR = { org: 'المنشأة', dir: 'الدليل', core: 'المركز', br: 'الفروع', pos: 'نقطة البيع الشهرية', pulse: 'النبض (الحضور)', bf: 'أرشيف الصور', lyb: 'أسماء الولاء', loy: 'الولاء', lyc: 'ولاء المركز', hist: 'السجل التاريخي', files: 'الأرشيف القديم', ops: 'الهيكل القديم' };
const SRC_AR = { audit: 'سجل التدقيق', release: 'فحص الإصدار', signoffs: 'التوقيعات', members: 'العضوية' };
export const meterLabel = (src) => { if (SRC_AR[src]) return SRC_AR[src]; const [op, doc] = String(src).split(':'); return (OP_AR[op] || op) + (doc ? ' — ' + (DOC_AR[doc] || doc) : ''); };

export function ReadMeterCard({ me }) {
  const [, setT] = useState(0);
  if (!me || me.role !== 'system_admin') return null;
  const S = meterSnap();
  return (<div className="card" data-read-meter>
    <div className="card-h"><div className="card-t"><Activity size={15} color="var(--brass)" />قراءات قاعدة البيانات من هذا الجهاز (هذه الجلسة)</div>
      <span className="badge b-sky">{S.total} قراءة · نحو {S.perHour} / ساعة</span></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 8 }}>
      أعداد فقط منذ {S.mins} دقيقة. الحصة اليومية في الخطة المجانية 50 ألف قراءة لكل الأجهزة معًا؛ المرجع النهائي لوحة Firebase.</div>
    {S.rows.length ? <div className="tbl-wrap"><table className="tb tb-fp"><thead><tr><th>المصدر</th><th>القراءات</th><th>المرات</th><th>النسبة</th></tr></thead>
      <tbody>{S.rows.map(r => <tr key={r.src}><td>{meterLabel(r.src)}</td><td className="num">{r.n}</td><td className="num">{r.calls}</td><td className="num">{S.total ? Math.round(r.n * 100 / S.total) : 0}%</td></tr>)}</tbody></table></div>
      : <div className="note">لا قراءات مسجّلة بعد في هذه الجلسة.</div>}
    <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
      <button className="btn sm" onClick={() => setT(t => t + 1)} data-read-meter-refresh><RefreshCw size={13} />تحديث العرض</button>
      <button className="btn sm gh" onClick={() => { meterReset(); setT(t => t + 1); }}>تصفير العدّاد</button>
    </div>
  </div>);
}
