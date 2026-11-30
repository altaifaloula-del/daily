/* v56.86 دفعة الترجمة b52 (P56؛ P55 محجوز لفرع v56.85) — شرح الأقسام خلف زر «i» (org.uiCfg.infoTips، معطّل افتراضيًا):
   نصوص المفتاح في «إعدادات التطبيق» و«صيانة النظام»، وعناوين الشرح التي لم تكن في القاموس، والاسم المسموع للزر «شرح: <العنوان>». */
const EN_ = {
"هذا القسم": "This section",
"شرح الأقسام خلف زر «i»": "Section explanations behind an «i» button",
"فقرات الشرح الطويلة في كل التطبيقات تُطوى في زر «i» صغير يُظهر الشرح عند الضغط. التحذيرات وأخطاء التحقق والشارات وما يمس المال أو البيانات تبقى ظاهرة دائمًا، والمطبوعات وملفات Excel لا تتغير.": "Long explanation paragraphs in every app fold into a small «i» button that shows the explanation when pressed. Warnings, validation errors, badges and anything affecting money or data always stay visible, and printouts and Excel files do not change.",
"الافتراضي: مُطفأ · مفتاح واحد لكل التطبيقات": "Default: off · one switch for all apps",
"مثال: هذا الشرح يظهر هكذا عند التفعيل — اضغط «i» أو Enter أو Space لفتحه، وEsc أو النقر خارجه لإغلاقه.": "Example: this is how an explanation appears when enabled — press «i», Enter or Space to open it, and Esc or click outside to close it.",
"المنصة — كل التطبيقات": "Platform — all apps",
"عادت فقرات الشرح ظاهرة كما كانت": "Explanation paragraphs are visible again as before",
"فُعّل — الشرح خلف زر «i» ✓": "Enabled — explanations behind the «i» button ✓",
// عناوين الشرح (الاسم المسموع للزر ورأس النافذة)
"أوقات التحضير (من وصول التذكرة حتى «جاهز»)": "Prep times (from ticket arrival to “Ready”)",
"اكتمال البيانات": "Data completeness",
"الأرصدة الافتتاحية — رصيد ما قبل المنصة": "Opening balances — balance before the platform",
"الصالات ومتوسط الفاتورة للشخص": "Areas and average bill per person",
"الكميات المتوقعة للأصناف": "Expected item quantities",
"المؤشرات مقابل الأهداف": "KPIs vs targets",
"المستودعات — رئيسي + مستودع لكل فرع": "Warehouses — main + one per branch",
"المصروفات حسب القسم (بُعد إداري)": "Expenses by department (management dimension)",
"المقارنة الشهرية": "Monthly comparison",
"الموظفون — القسم والوظيفة والمستندات": "Employees — department, position and documents",
"الهوية التجارية للمنشأة": "Entity branding",
"برنامج الولاء المتقدم": "Advanced loyalty program",
"تنتظر إجراءك": "Awaiting your action",
"دفعات الرسائل": "Message batches",
"دفعات الصلاحية": "Expiry batches",
"دفعة رسائل جديدة": "New message batch",
"ذمم الكاشير (بيع آجل من نقطة البيع) — للاطلاع": "Cashier receivables (POS credit sales) — view only",
"رفع مرجع": "Upload a reference",
"رمز حضور الفرع (QR مدوَّر)": "Branch attendance code (rotating QR)",
"سجل حالات الرقابة المحاسبية": "Accounting control cases log",
"شرائح المكافآت التلقائية حسب درجة الأداء": "Automatic reward tiers by performance score",
"شريط التحكم في التطبيقات": "App control bar",
"طلب مكافأة أو جزاء": "Reward or penalty request",
"طلبات إضافة شركاء بانتظار اعتمادك": "Partner requests awaiting your approval",
"طلبات التسجيل": "Sign-up requests",
"فحص السداد القديم مع سندات الصرف": "Legacy payments vs payment vouchers check",
"قواعد النقاط التلقائية (على مستوى الشركة)": "Automatic points rules (company-wide)",
"مراحل الإجازة": "Leave stages",
"مسار إرسال الرسائل": "Message sending route",
"مطابقة الحضور الفعلي بالجدول المعيَّن": "Actual attendance vs assigned schedule",
"مطابقة كشف — ارفع الملف واعرف الفارق أين": "Statement matching — upload the file and find the difference",
"مقارنة الفروع — الفترة المختارة": "Branch comparison — selected period",
"نواقص المخزون — نافد · تحت الحد": "Stock shortages — out · below minimum",
"هبوط قيمة الأصول الثابتة": "Impairment of fixed assets",
};
export default EN_;
// الاسم المسموع للزر «شرح: <العنوان>» — وإن صُيِّر قبل وصول الحزمة بـ «Explanation: <عنوان عربي>» يُترجم العنوان حين تصل
const tr = (x) => EN_[x] || x;
export const RX = [
  [/^شرح: (.+)$/s, (_, x) => 'Explanation: ' + tr(x)],
  [/^Explanation: (.*[؀-ۿ].*)$/s, (_, x) => 'Explanation: ' + tr(x)],
];
