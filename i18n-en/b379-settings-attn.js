/* دفعة الترجمة b379 (P379) — v56.379 شريط «يحتاج انتباهك» أعلى صفحة الإعدادات */
const EN_ = {
"يحتاج انتباهك": "Needs your attention",
"جارٍ فحص البيانات…": "Checking your data…",
"لا شيء يحتاج انتباهك الآن": "Nothing needs your attention right now",
"تعذّر تشغيل الفحوص هنا — افتح «صيانة النظام»": "Couldn't run the checks here — open System maintenance",
"فحصًا سليمًا": "checks passed",
"صيانة النظام": "System maintenance",
"افتح صيانة النظام": "Open System maintenance",
"خلل": "problem",
"تنبيه": "warning",
"عرض الكل": "Show all",
"عرض أقل": "Show less",
"شريط «يحتاج انتباهك» في صفحة الإعدادات": "«Needs your attention» bar on the settings page",
"ملخص فحوص «صيانة النظام» أعلى صفحة الإعدادات: ما فيه خلل أو تنبيه، وطريقة علاجه. عرض فقط، ولا يغيّر أي بيانات.": "A summary of the System maintenance checks at the top of the settings page: what has a problem or a warning, and how to fix it. Display only; it changes no data.",
"أُخفي الشريط": "Bar hidden",
"فُعّل الشريط ✓": "Bar turned on ✓",
};
export default EN_;
export const RX = [
  [/^شريط «يحتاج انتباهك» في صفحة الإعدادات: (مُفعّل|مُطفأ) ← (مُفعّل|مُطفأ)$/, (m, a, b) => '«Needs your attention» bar: ' + (a === 'مُفعّل' ? 'on' : 'off') + ' → ' + (b === 'مُفعّل' ? 'on' : 'off')],
];
