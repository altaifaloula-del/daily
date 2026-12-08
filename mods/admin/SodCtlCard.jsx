/* v56.128 — فصل المهام والضوابط (قرارات المالك 2026-12-08): مفاتيح معطّلة افتراضيًا (حد المبلغ: كل المبالغ).
   • سداد فواتير الموردين: من أنشأ الفاتورة لا يسددها، ولا تُسدَّد عند إنشائها (تُسجَّل آجلة ويسددها مستخدم آخر).
   • صرف الرواتب: من رحّل استحقاق الشهر لا يسجّل صرفه.
   • تعديل الراتب: طلب معلّق يعتمده مسؤول آخر.  • القيد اليدوي: لا تاريخ بعد نهاية الشهر الجاري.
   قرار المالك: يسري على كل المبالغ بلا حد. مطفأً ⇒ السلوك السابق حرفيًا. */
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ROLES, nowISO } from '../../App.jsx';

export const sodOn = (org, k) => !!(org && org.sodCtl && org.sodCtl[k] === true);
export const SOD_KEYS = [
  ['supPay', 'سداد فواتير الموردين يتطلب شخصًا آخر', 'من أنشأ فاتورة المورد لا يسددها، ولا تُسدَّد لحظة إنشائها — تُسجَّل آجلة ويسددها مستخدم آخر.'],
  ['payroll', 'صرف الرواتب يتطلب شخصًا آخر', 'من رحّل استحقاق رواتب الشهر لا يسجّل صرفها. (الاستحقاقات المرحّلة قبل التفعيل لا يُعرف مرحّلها فلا تُقيَّد.)'],
  ['salary', 'تعديل الراتب يتطلب شخصًا آخر', 'تعديل الأساسي أو البدلات يُحفظ طلبًا معلّقًا يعتمده مسؤول آخر في شاشة الرواتب، ولا يطبَّق قبل اعتماده.'],
  ['jeFuture', 'منع القيود اليدوية بعد نهاية الشهر الحالي', 'لا يُحفظ قيد يدوي بتاريخ بعد آخر يوم في الشهر الجاري.'],
];

export function SodCtlCard({ org, me, commitOrg, say }) {
  const isAdmin = !!(ROLES[(me || {}).role] || {}).admin;
  if (!isAdmin) return null;
  const flip = async (k, title) => {
    const next = !sodOn(org, k);
    if (await commitOrg(d => ({ ...d, sodCtl: { ...(d.sodCtl || {}), [k]: next, at: nowISO(), by: (me && me.name) || '' } }),
      { actionType: 'update', targetType: 'system_settings', targetId: 'sodCtl.' + k, title: 'فصل المهام: ' + title, details: (next ? 'مُطفأ ← مُفعّل' : 'مُفعّل ← مُطفأ') }) === false) return;
    say((next ? 'فُعّل: ' : 'أُوقف: ') + title + ' ✓');
  };
  return (
    <div className="card" data-sod-card style={{ marginTop: 12, background: 'var(--ink)' }}>
      <div className="card-t" style={{ marginBottom: 8 }}><ShieldCheck size={15} color="var(--brass)" />فصل المهام (اعتماد شخص آخر)</div>
      <div className="note" style={{ marginBottom: 8 }}>ضوابط اختيارية، معطّلة افتراضيًا. التفعيل والإيقاف يُسجَّلان في سجل التدقيق.</div>
      {SOD_KEYS.map(([k, t, h]) => <label key={k} className="row" style={{ gap: 7, fontSize: 12.5, cursor: 'pointer', marginBottom: 6, alignItems: 'flex-start' }}>
        <input type="checkbox" data-sod={k} checked={sodOn(org, k)} onChange={() => flip(k, t)} />
        <span><b>{t}</b><br /><span className="hint">{h}</span></span></label>)}
    </div>);
}
