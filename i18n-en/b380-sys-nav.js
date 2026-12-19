/* دفعة الترجمة b380 (P380) — v56.380 تبويب «بيانات المنشأة والنسخ الاحتياطي» بأقسام */
const EN_ = {
"أقسام بيانات المنشأة والنسخ الاحتياطي": "Company data & backup sections",
"المنشأة": "Company",
"البيانات النظامية والتواصل والعنوان والشعار، والهوية التجارية، والاشتراك.": "Registration details, contact, address and logo, brand identity, and subscription.",
"الأمان والجلسة": "Security & session",
"التحقق بخطوتين، وبيانات الموظفين الحساسة، وفصل المهام، ومهلة الجلسة.": "Two-step verification, sensitive employee data, segregation of duties, and session timeout.",
"المستندات والتنبيهات": "Documents & alerts",
"ترقيم المستندات، وملخصات الإغلاق للإدارة، والأتمتة.": "Document numbering, closing summaries for management, and automation.",
"النسخ الاحتياطي": "Backup",
"فحص البيانات السحابية، والنسخ الاحتياطي والاستعادة، واللقطات اليومية.": "Cloud data check, backup and restore, and daily snapshots.",
"البيانات والحجم": "Data & size",
"تخفيف البيانات وحجم قاعدة البيانات.": "Data lightening and database size.",
"منطقة الخطر": "Danger zone",
"حذف بيانات الإغلاق أو البيانات المحاسبية نهائيًا.": "Permanently delete closing data or accounting data.",
"هذه الإجراءات تحذف بيانات نهائيًا. نزّل نسخة احتياطية كاملة قبل أي منها، وكل إجراء يطلب كلمة تأكيد.": "These actions delete data permanently. Download a full backup before any of them; each one asks for a confirmation word.",
"تغييرات غير محفوظة": "Unsaved changes",
"غير محفوظ": "Unsaved",
"كل التغييرات محفوظة": "All changes saved",
"البيانات النظامية": "Registration details",
"التواصل": "Contact",
"العنوان الوطني": "National address",
"الشعار": "Logo",
"حفظ بيانات المنشأة": "Save company data",
"الأقسام": "Sections",
"بيانات المنشأة والنسخ الاحتياطي بأقسام": "Company data & backup in sections",
"تبويب بيانات المنشأة في أقسام بقائمة جانبية، ومنطقة الحذف في قسم منفصل آخرها. إطفاؤه يعيد الصفحة الواحدة، والبيانات نفسها لا تتغير.": "The company data tab in sections with a side list, with the delete area in a separate last section. Turning it off brings back the single page; the data itself doesn't change.",
"عادت الصفحة الواحدة": "Single page is back",
"فُعّلت الأقسام ✓": "Sections turned on ✓",
};
export default EN_;
export const RX = [
  [/^بيانات المنشأة والنسخ الاحتياطي بأقسام: (مُفعّل|مُطفأ) ← (مُفعّل|مُطفأ)$/, (m, a, b) => 'Company data in sections: ' + (a === 'مُفعّل' ? 'on' : 'off') + ' → ' + (b === 'مُفعّل' ? 'on' : 'off')],
];
