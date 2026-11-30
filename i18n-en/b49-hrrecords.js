/* v56.83 دفعة الترجمة b49 — المرحلة 3 الأولوية 5: «سجلات الموارد البشرية المحمية» (ops_rec — نسخ موازٍ) في صيانة النظام،
   ورقابة حذف أحداث الحضور وحركات النقاط بعد ترحيل رواتب الشهر أو تجميده (قرار المالك 2026-11-30) */
export default {
"سجلات الموارد البشرية المحمية": "Protected HR records",
"كل حدث حضور وانصراف وتعيين وردية وإنجاز مهمة وحركة نقاط يُنسخ بعد الحفظ إلى سجل مستقل يحرسه الخادم:": "Every clock-in/out, shift assignment, task completion and points entry is copied after saving to a separate record guarded by the server:",
"حدث الحضور وحركة النقاط لا يُعدَّلان بعد إنشائهما — يُلغيان بالحالة فقط": "a punch and a points entry are never edited after creation — only cancelled by status",
"ويقرأ السجل من يقرأ ملف الفرع اليوم. غير مالية: لا قفل فترة على الخادم. الملف يبقى مصدر الشاشات والتقارير والرواتب؛ والمطابقة تكشف أي فرق.": "and the record is readable by whoever can read the branch document today. Not financial: no server-side period lock. The document stays the source for screens, reports and payroll; reconciliation reveals any difference.",
"، ويقرأ السجل من يقرأ ملف الفرع اليوم. الموقع في السجل تقريبي (داخل نطاق الفرع أو خارجه والمسافة لأقرب 50 م) والدقيق يبقى في ملف الفرع. غير مالية: لا قفل فترة على الخادم. الملف يبقى مصدر الشاشات والتقارير والرواتب؛ والمطابقة تكشف أي فرق.": ", and the record is readable by whoever can read the branch document today. The location in the record is approximate (inside or outside the branch zone, distance to the nearest 50 m); the precise location stays in the branch document only. Not financial: no server-side period lock. The document stays the source for screens, reports and payroll; reconciliation reveals any difference.",
"، والتوريد المستلم وأمر الصرف المرحّل والوردية المغلقة لا تُعدَّل — تُلغى بالحالة فقط، ولا كتابة في فترة مقفلة للأنواع المالية. الملف يبقى مصدر الشاشات والتقارير والقيود؛ والمطابقة تكشف أي فرق.": ", and a received transfer, a posted disbursement order and a closed shift are never edited — only cancelled by status, and nothing is written in a locked period for financial types. The document stays the source for screens, reports and entries; reconciliation reveals any difference.",
"قراءة": "reads",
"جُمّد أداء الشهر": "the month's performance is frozen",
"علامة شهر الرواتب يكتبها المركز وحده": "The payroll-month marker is written by head office only",
"✓ كل سجلات الموارد البشرية متطابقة": "✓ All HR records match",
"ثابت بعد الإنشاء": "Fixed after creation",
"أحداث الحضور والانصراف": "Clock-in / clock-out events",
"تعيينات الورديات الأسبوعية": "Weekly shift assignments",
"إنجاز المهام": "Task completions",
"حركات النقاط اليدوية": "Manual points entries",
"السبب إلزامي لحذف حركة نقاط": "A reason is required to delete a points entry",
"حُذفت الحركة وسُجِّل السبب في التدقيق": "Entry deleted and the reason recorded in the audit log",
"حذف الحركة": "Delete entry",
"حدث حضور": "Attendance event",
"رُحّل استحقاق رواتبه": "its payroll accrual is posted",
"صُرفت رواتبه": "its payroll is paid",
"صحّح بحركة جديدة بسبب مكتوب (الإضافي المرحّل يُسوّى في مسير الشهر التالي)": "correct it with a new entry and a written reason (posted overtime is adjusted in the next month's payroll)",
"سجّل حركة نقاط معاكسة بسبب مكتوب": "record an offsetting points entry with a written reason",
"نسخ سجلات الموارد البشرية": "Copying HR records",
};
const W = { 'الشهر مقفل محاسبيًا': 'the month is locked for accounting', 'رُحّل استحقاق رواتبه': 'its payroll accrual is posted', 'صُرفت رواتبه': 'its payroll is paid', 'جُمّد أداء الشهر': "the month's performance is frozen" };
const K = { 'حدث حضور': 'An attendance event', 'حركة نقاط': 'A points entry' };
const F = { 'حدث حضور': "correct it with a new entry and a written reason (posted overtime is adjusted in the next month's payroll)", 'حركة نقاط': 'record an offsetting points entry with a written reason' };
export const RX = [
  // hrdMsg / hrDelMsg: «حدث حضور في شهر 2026-10 (صُرفت رواتبه) لا يُحذف — …» (مع «لم يُحفظ — » و«(+n أخرى)» اختياريًا)
  [/^(لم يُحفظ — )?(حدث حضور|حركة نقاط) في شهر (\d{4}-\d{2}) \((.+?)\) (?:لا يُحذف|لا تُحذف) — .+?(?: \(\+(\d+) أخرى\))?$/s,
    (_, pre, k, m, w, more) => (pre ? 'Not saved — ' : '') + K[k] + ' in ' + m + ' cannot be deleted (' + (W[w] || w) + ') — ' + F[k] + (more ? ' (+' + more + ' more)' : '')],
  [/^الفترة المفتوحة = بعد تاريخ الإقفال (\S+)\. «نسخ القائم» للفترة المفتوحة وحدها \(قرار المالك\) — ما قبلها يبقى في الملف كما هو\.$/, 'Open period = after the lock date $1. “Copy existing” covers the open period only (owner decision) — anything earlier stays in the document as it is.'],
  [/^سبب حذف حركة النقاط «(.*)» \((.*)\) لـ(.*)؟$/s, 'Reason for deleting the points entry “$1” ($2) for $3?'],
];
