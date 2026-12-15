/* دفعة الترجمة b97 (P101) — v56.277 الإغلاق اليومي: الفترة (يوم/شهر/سنة/من-إلى) وإحصائية المعتمد وغير المعتمد وتصدير Excel وPDF. */
const EN_ = {
"يوم محدد": "Specific day",
"شهر محدد": "Specific month",
"سنة محددة": "Specific year",
"من تاريخ إلى تاريخ": "Date range",
"الإحصائية": "Statistics",
"غير معتمد": "Not approved",
"إيراد المعتمد": "Approved revenue",
"فرق المعتمد": "Approved variance",
"إيراد غير المعتمد": "Not-approved revenue",
"فرق غير المعتمد": "Not-approved variance",
"عرض التوزيع حسب الفرع": "Show breakdown by branch",
"إخفاء التوزيع حسب الفرع": "Hide breakdown by branch",
"نُزّل تقرير الإغلاقات (Excel) ✓": "Closings report downloaded (Excel) ✓",
"تقرير الإغلاقات اليومية": "Daily closings report",
"مرحّل للمراجعة + مسودة + مرفوض": "Submitted for review + draft + rejected",
"تصدير الإغلاقات المصفّاة والإحصائية إلى Excel": "Export the filtered closings and statistics to Excel",
"طباعة أو حفظ كـ PDF للإغلاقات المصفّاة والإحصائية": "Print or save as PDF the filtered closings and statistics",
"تعذّر فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة ثم اختر «حفظ كـ PDF»": "Could not open the print window — allow pop-ups, then choose \"Save as PDF\"",
"تعارض فواتير نقطة البيع وصل بعد ترحيل هذا الإغلاق ولم يحسمه مدير الفرع — نقطة البيع ← الورديات والتقارير": "POS invoice conflict arrived after this closing was submitted and the branch manager has not resolved it — POS ← Shifts & reports",
};
export default EN_;
export const RX = [
  // التواريخ معزولة اتجاهيًا بـ U+2066…U+2069 (تبقى في الترجمة)
  [/^يوم (\u2066\d{4}-\d{2}-\d{2}\u2069)$/, 'Day $1'],
  [/^شهر (\u2066\d{4}-\d{2}\u2069)$/, 'Month $1'],
  [/^سنة (\u2066\d{4}\u2069)$/, 'Year $1'],
  [/^من (\u2066\d{4}-\d{2}-\d{2}\u2069) إلى (\u2066\d{4}-\d{2}-\d{2}\u2069)$/, 'From $1 to $2'],
  [/^من (\u2066\d{4}-\d{2}-\d{2}\u2069) فما بعد$/, 'From $1 onward'],
  [/^حتى (\u2066\d{4}-\d{2}-\d{2}\u2069)$/, 'Up to $1'],
  [/^تنبيه: (\d+) من الإغلاقات المعتمدة أرقامها لا تطابق توقيع اعتمادها، فحُسبت ضمن «غير معتمد» حتى يُعاد اعتمادها$/, 'Warning: $1 approved closing(s) do not match their approval signature, so they are counted as "Not approved" until re-approved'],
];
