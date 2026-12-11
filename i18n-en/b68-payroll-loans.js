/* دفعة الترجمة b68 (P72) — v56.185/v56.186: نظام التأمينات لكل موظف، والقرض بأقساط، ومنع ترحيل الصافي السالب.
   أسماء الموظفين وأرقام السندات بيانات مستخدم لا تُترجم. */
const EN_ = {
// v56.185 نظام التأمينات لكل موظف
"نظام التأمينات (من منصة التأمينات)": "GOSI system (from the GOSI portal)",
"نظام التأمينات": "GOSI system",
"غير محدد — يُحكم بتاريخ التعيين": "Not set — decided by hire date",
"قديم — له اشتراك قبل 3-7-2024": "Old — subscribed before 3 Jul 2024",
"جديد — أول اشتراك من 3-7-2024": "New — first subscription from 3 Jul 2024",
"المشترك الجديد هو من لم يكن له اشتراك في التأمينات قبل 3-7-2024، ولو عُيّن لديك بعده.": "A new subscriber is one with no GOSI subscription before 3 Jul 2024, even if hired by you after that date.",
"المشترك الجديد من لم يكن له اشتراك قبل 3-7-2024. إن كان للموظف اشتراك سابق عند جهة أخرى فهو «قديم» ونسبته أقل. حدّد النظام من «الموظفون ← تعديل» حسب منصة التأمينات.": "A new subscriber has no subscription before 3 Jul 2024. If the employee was subscribed with another employer, they are “old” with a lower rate. Set the system from “Employees → Edit” as shown on the GOSI portal.",
// v56.186 القرض بأقساط — نموذج السلفة
"تُسترد بأقساط شهرية (قرض)": "Recovered in monthly installments (loan)",
"القسط الشهري": "Monthly installment",
"حد المادة 92: 10% من الأجر دون موافقة خطية": "Art. 92 limit: 10% of the wage without written consent",
"رقم مستند الموافقة الخطية (إن زادت الأقساط على 10%)": "Written-consent document no. (if installments exceed 10%)",
"رقم مستند الموافقة الخطية": "Written-consent document no.",
"حد المادة 92 على مجموع أقساط القروض القائمة للموظف. القسط لا يتجاوز صافي راتب الشهر ولا نصف الأجر بعد المحسومات الأخرى، وما لم يُستقطع يؤجَّل. يُغلق القرض مبكرًا بسند قبض من الموظف مرتبط به، وإن ترك العمل قبل السداد يُخصم الباقي من مخالصة نهاية الخدمة.": "The Art. 92 limit applies to the total installments of the employee’s open loans. An installment never exceeds the month’s net pay or half the wage after other deductions; any shortfall is deferred. A loan is closed early by a receipt voucher from the employee linked to it, and if the employee leaves before repaying, the balance is deducted from the end-of-service settlement.",
"القسط الشهري يجب أن يكون أكبر من صفر وأقل من مبلغ السلفة": "The monthly installment must be greater than zero and less than the advance amount",
// سند القبض
"سداد قرض *": "Loan repayment *",
"ربط السند بقرض الموظف": "Link the voucher to the employee’s loan",
"— اختر —": "— Select —",
"ليس سدادًا للقرض": "Not a loan repayment",
"للموظف قرض قائم — حدّد في «سداد قرض» إن كان السند سدادًا للقرض أم لا": "The employee has an open loan — choose in “Loan repayment” whether this voucher repays it",
// المخالصة
"يُخصم باقي قرض الموظف": "Less the employee’s remaining loan",
"— الصافي المصروف": "— net paid",
"لا تغطيه المخالصة (يُحصَّل بسند قبض مرتبط بالقرض)": "not covered by the settlement (collect with a receipt voucher linked to the loan)",
"خصم باقي القرض من مخالصة نهاية الخدمة": "Remaining loan deducted from the end-of-service settlement",
"خُصم باقي هذا القرض من مخالصة نهاية الخدمة — ألغِ المخالصة أولًا ثم ألغِ القرض": "This loan’s balance was deducted from the end-of-service settlement — void the settlement first, then the loan",
// منع ترحيل الصافي السالب
"منع ترحيل صافي راتب سالب": "Block posting negative net pay",
"عند التفعيل لا يُرحَّل استحقاق الشهر ولا صرفه (يدويًا أو بالأتمتة) ما دام في الكشف موظف صافيه سالب. قيود الصافي السالب لا تظهر في الصرف، فتسقط معها سلفته وخصمه من الدفاتر. أقساط القروض لا تسبب صافيًا سالبًا لأنها تُحدّ بالمتاح.": "When on, the month’s accrual and payout are not posted (manually or by automation) while the sheet has an employee with negative net pay. Negative-net rows are left out of the payout, dropping their advance and deduction from the books. Loan installments never cause negative net pay because they are capped by what is available.",
"لا يُرحَّل استحقاق الشهر ولا صرفه ما دام في الكشف موظف صافيه سالب — البطاقة نفسها في «الرواتب والسلف».": "The month’s accrual and payout are not posted while the sheet has an employee with negative net pay — the same card as in “Payroll & advances”.",
"أُوقف المنع — يُرحَّل كما كان": "Block turned off — posting works as before",
"فُعّل المنع — لا يُرحَّل الشهر وفيه صافٍ سالب ✓": "Block turned on — the month will not post with negative net pay ✓",
"أوقف منع ترحيل صافي راتب سالب": "Turned off the negative-net posting block",
"فعّل منع ترحيل صافي راتب سالب": "Turned on the negative-net posting block",
};
export const RX = [
  [/^نظام التأمينات غير محدّد لـ (\d+) موظف سعودي — يُحسبون «مشتركين جددًا» بتاريخ التعيين$/, 'GOSI system not set for $1 Saudi employee(s) — treated as “new subscribers” by hire date'],
  [/^نحو (\d+) قسطًا ابتداءً من شهر السلفة \(أو أول شهر لم تُرحَّل رواتبه\)$/, 'About $1 installments from the advance month (or the first month not yet posted)'],
  [/^قرض (.+) \((.*)\) — الباقي (.+)$/, 'Loan $1 ($2) — remaining $3'],
  [/^· يبقى$/, '· remaining'],
  [/^خُصم من هذا القرض قسط على رواتب (.+) — ألغِ رواتب (?:ذلك الشهر|تلك الأشهر) أولًا ثم ألغِ القرض$/, 'An installment of this loan was deducted in the payroll of $1 — void that payroll first, then the loan'],
  [/^سُدّد من هذا القرض بسند قبض (.+) — عالج السند أولًا ثم ألغِ القرض$/, 'This loan was repaid by receipt voucher $1 — handle the voucher first, then void the loan'],
  [/^المبلغ أكبر من باقي القرض(?: على أحدث نسخة)? \((.+)\)(.*)$/, 'Amount exceeds the remaining loan ($1)'],
];
export default EN_;
