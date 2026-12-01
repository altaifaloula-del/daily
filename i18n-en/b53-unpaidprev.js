/* v56.88 دفعة الترجمة b53 (P57) — بطاقة «غياب بلا أجر» في الإجازات: الشهر السابق باسمه مع الحالي حتى يُسجَّل صرف رواتبه (قرار المالك 2026-12-01)،
   ونصوص البطاقة القائمة منذ v56.44 (H1) التي لم تكن في القاموس. أسماء الموظفين والفروع بيانات مستخدم لا تُترجم. */
const EN_ = {
"غياب بلا أجر — لمراجعة مُعدّ الرواتب (لا خصم آلي)": "Unpaid absence — for the payroll preparer to review (no automatic deduction)",
"الشهر الحالي": "Current month",
"الشهر السابق — لم يُسجَّل صرف رواتبه بعد": "Previous month — its payroll payout is not recorded yet",
"المادة 80": "Art. 80",
"تجاوز حد المادة 80 (أكثر من 15 يومًا متصلة أو 30 متفرقة في السنة) — يجيز الفصل إن سبقه إنذار كتابي؛ لا إجراء آلي": "Exceeds the Art. 80 limit (more than 15 consecutive days or 30 separate days in the year) — permits dismissal if preceded by a written warning; no automatic action",
"بلغ حد الإنذار الكتابي في المادة 80 (10 أيام متصلة أو 20 متفرقة في السنة)": "Reached the Art. 80 written-warning threshold (10 consecutive days or 20 separate days in the year)",
};
export default EN_;
const MO = { 'يناير': 'Jan', 'فبراير': 'Feb', 'مارس': 'Mar', 'أبريل': 'Apr', 'مايو': 'May', 'يونيو': 'Jun', 'يوليو': 'Jul', 'أغسطس': 'Aug', 'سبتمبر': 'Sep', 'أكتوبر': 'Oct', 'نوفمبر': 'Nov', 'ديسمبر': 'Dec' };
const MRE = '(يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)';
export const RX = [
  // اسم الشهر وحده: «نوفمبر 2026» ⇒ «Nov 2026»
  [new RegExp('^' + MRE + ' (\\d{4})$'), (_, m, y) => MO[m] + ' ' + y],
  // صف الموظف: «<الاسم> · هذا الشهر 3 يوم (الإجمالي 18)» و«<الاسم> · نوفمبر 2026: 18 يوم (الإجمالي 18)»
  [/^(.+) · هذا الشهر (\d+) يوم \(الإجمالي (\d+)\)$/s, '$1 · this month $2 day(s) (total $3)'],
  [new RegExp('^(.+) · ' + MRE + ' (\\d{4}): (\\d+) يوم \\(الإجمالي (\\d+)\\)$', 's'), (_, n, m, y, d, t) => n + ' · ' + MO[m] + ' ' + y + ': ' + d + ' day(s) (total ' + t + ')'],
];
