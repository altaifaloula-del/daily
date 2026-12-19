/* دفعة الترجمة b370 (P370) — v56.370 إعدادات التطبيق بالنموذج «1»: قائمة أقسام جانبية وصفحة القسم */
const EN_ = {
"إعدادات التطبيق بقائمة أقسام جانبية": "App settings with a side section list",
"أقسام كل تطبيق في قائمة ثابتة بجانب الإعدادات، وعلى الجوال قائمة الأقسام ثم صفحة القسم. إطفاؤه يعيد التبويبات الأفقية، والإعدادات نفسها لا تتغير.": "Each app's sections in a fixed list beside the settings; on mobile, the section list then the section page. Turning it off brings back the horizontal tabs; the settings themselves don't change.",
"عادت التبويبات الأفقية": "Horizontal tabs are back",
"فُعّلت القائمة الجانبية ✓": "Side list turned on ✓",
"المنصة — كل التطبيقات": "Platform — all apps",
"من يعدّل الإعدادات": "Who can edit",
"متغيّر": "changed",
"الأقسام": "Sections",
"مسجّلة هنا ومقترح نقلها": "Registered here, proposed to move",
"عام": "General",
"المنصة والصلاحيات": "Platform & permissions",
"الرواتب والتأمينات": "Payroll & GOSI",
"الامتثال والحضور": "Compliance & attendance",
"بند": "items",
"هذه البنود تخص الموظفين ومكانها الطبيعي إعدادات الموارد البشرية. تعمل هنا كما هي حتى يُقرَّر نقلها، ونقلها لا يغيّر قيمها.": "These items concern employees and belong in HR settings. They keep working here until a move is decided, and moving them won't change their values.",
};
export default EN_;
export const RX = [
  [/^إعدادات التطبيق بقائمة أقسام جانبية: (مُفعّل|مُطفأ) ← (مُفعّل|مُطفأ)$/, (m, a, b) => 'App settings side list: ' + (a === 'مُفعّل' ? 'on' : 'off') + ' → ' + (b === 'مُفعّل' ? 'on' : 'off')],
];
