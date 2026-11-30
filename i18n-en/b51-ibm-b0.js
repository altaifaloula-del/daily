/* v56.85 دفعة الترجمة b51 — تحسينات الإدارة المتكاملة (IBM) الدفعة 0: الجنسية غير المحدّدة في الرواتب ومفتاح منع الترحيل، وتأكيد استيراد الأصناف فوق رصيد قائم.
   أسماء الموظفين والأصناف بيانات مستخدم لا تُترجم. */
export default {
"الجنسية غير المحدّدة تُحسب لها التأمينات اليوم بنِسَب السعودي وبلا سقف للأجر الخاضع. حدّد الجنسية (سعودي أو غير سعودي) لكل موظف من «تعديل الراتب».": "GOSI for an unset nationality is currently calculated at Saudi rates with no wage ceiling. Set each employee’s nationality (Saudi or non-Saudi) from “Edit salary”.",
"مشمول بالتأمينات": "GOSI-subject",
"منع الترحيل مفعّل: لا يُرحَّل استحقاق الشهر حتى تُحدَّد الجنسية.": "Posting block is on: the month’s accrual will not be posted until nationality is set.",
"منع الترحيل غير مفعّل — يفعّله مسؤول النظام من «منع ترحيل الرواتب بلا جنسية».": "Posting block is off — the system admin can turn it on from “Block payroll posting without nationality”.",
"منع ترحيل الرواتب بلا جنسية": "Block payroll posting without nationality",
"عند التفعيل لا يُرحَّل استحقاق رواتب الشهر (يدويًا أو بالأتمتة) ما دام في الكشف موظف له استحقاق بلا جنسية محدّدة. لا يغيّر حساب التأمينات.": "When on, the month’s payroll accrual is not posted (manually or by automation) while any employee with pay in the run has no nationality set. GOSI calculation is unchanged.",
"لا يُرحَّل استحقاق رواتب الشهر ما دام في الكشف موظف له استحقاق بلا جنسية محدّدة — البطاقة نفسها في «الرواتب والسلف». لا يغيّر حساب التأمينات.": "The month’s payroll accrual is not posted while any employee with pay in the run has no nationality set — the same card as in “Payroll & Advances”. GOSI calculation is unchanged.",
"أُوقف المنع — يُرحَّل الاستحقاق كما كان مع بقاء التنبيه": "Block turned off — accrual posts as before; the warning stays",
"فُعّل المنع — لا يُرحَّل الاستحقاق حتى تُحدَّد الجنسية ✓": "Block turned on — accrual will not post until nationality is set ✓",
"أوقف منع ترحيل الرواتب بلا جنسية": "Turned off the payroll posting block for unset nationality",
"فعّل منع ترحيل الرواتب بلا جنسية": "Turned on the payroll posting block for unset nationality",
"مُطفأ ← مُفعّل": "Off → On",
"مُفعّل ← مُطفأ": "On → Off",
"تأكيد إضافة رصيد لأصناف موجودة": "Confirm adding stock to existing items",
"تأكيد الإضافة فوق الرصيد": "Confirm adding on top of balance",
"راجع الأرقام، وإن كانت الكمية في الملف هي العدّ الفعلي فألغِ واستخدم الجرد بدل الاستيراد.": "Review the numbers. If the file quantity is the actual count, cancel and use a stock count instead of the import.",
"الرصيد الحالي (المستودع الرئيسي)": "Current balance (main warehouse)",
"الكمية المستوردة": "Imported quantity",
"الرصيد بعد الاستيراد": "Balance after import",
};
export const RX = [
  [/^موظفون بلا جنسية محدّدة في كشف (\d{4}-\d{2}): (\d+)$/, 'Employees without a set nationality in the $1 payroll: $2'],
  [/^«(.+)» غير معروفة للتأمينات$/s, '“$1” not recognised for GOSI'],
  [/^لم يُرحَّل الاستحقاق — (\d+) موظف بلا جنسية محدّدة: (.+)\. حدّد الجنسية من «تعديل الراتب» ثم أعد الترحيل\.$/s, 'Accrual not posted — $1 employee(s) without a set nationality: $2. Set the nationality from “Edit salary”, then post again.'],
  [/^(\d+) صنف في الملف موجود مسبقًا\. الاستيراد يُضيف الكمية المستوردة فوق الرصيد الحالي ولا يستبدله\.$/, '$1 item(s) in the file already exist. The import ADDS the imported quantity on top of the current balance; it does not replace it.'],
];
