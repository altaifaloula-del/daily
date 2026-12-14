/* دفعة الترجمة b85 (P89) — v56.250 (HR-02/HR-03): لا ترحيل تلقائي للرواتب بلا مراجعة، والصرف يطابق الاستحقاق باستحقاق تكميلي. النصوص المركّبة بأرقام تُترجم بأجزائها الثابتة. */
const EN_ = {
"تذكير فقط (الترحيل يدوي بعد المراجعة)": "Reminder only (posting is manual after review)",
"ترحيل تلقائي بعد تسجيل «تمت مراجعة المسير»": "Auto-post after \"payroll reviewed\" is recorded",
"تمت مراجعة المسير": "Payroll reviewed",
"شرط الترحيل التلقائي للاستحقاق": "Required for automatic accrual posting",
"راجع المسير:": "Payroll reviewed by:",
"ترحيل استحقاق تكميلي": "Post supplementary accrual",
"لا فرق يحتاج استحقاقًا تكميليًا": "No difference requires a supplementary accrual",
"مراجعة المسير يسجّلها المالك أو المحاسب أو الإدارة المالية": "Payroll review is recorded by the owner, the accountant or the finance department",
"رحّل استحقاقًا تكميليًا لرواتب الشهر": "Posted a supplementary payroll accrual for the month",
"سجّل مراجعة مسير الرواتب": "Recorded payroll review",
"تغيّر المسير — أعد المراجعة": "Payroll changed — review again",
};
export default EN_;
export const RX = [
  [/^استحقاق رواتب (\S+) جاهز للمراجعة — لم يُرحَّل شيء تلقائيًا\. راجع المسير ثم رحّله من الرواتب ← «ترحيل استحقاق الشهر للدفتر»(?: \((\d+) طلب مكافأة\/جزاء للشهر بانتظار الاعتماد\))?$/, (m, a, n) => 'Payroll accrual for ' + a + ' is ready for review — nothing was posted automatically. Review the payroll, then post it from Payroll ← "Post the month\'s accrual to the ledger"' + (n ? ' (' + n + ' reward/penalty requests for the month awaiting approval)' : '')],
  [/^لم يُرحَّل استحقاق رواتب (\S+) تلقائيًا: لا توجد مراجعة معتمدة للمسير — يسجّل المحاسب أو المالك «تمت مراجعة المسير» من الرواتب، أو يُرحَّل يدويًا$/, 'Payroll accrual for $1 was not posted automatically: no approved payroll review — the accountant or owner records "Payroll reviewed" in Payroll, or it is posted manually'],
  [/^لم يُرحَّل استحقاق رواتب (\S+) تلقائيًا: تغيّر المسير بعد المراجعة \((.+) ← (.+)\) — أعد المراجعة من الرواتب$/, 'Payroll accrual for $1 was not posted automatically: the payroll changed after review ($2 ← $3) — review it again in Payroll'],
  [/^لم يُرحَّل استحقاق رواتب (\S+) تلقائيًا: (\d+) طلب مكافأة\/جزاء للشهر بانتظار الاعتماد — اعتمده أو ارفضه أولًا$/, 'Payroll accrual for $1 was not posted automatically: $2 reward/penalty requests for the month await approval — approve or reject them first'],
  [/^لا يمكن تسجيل صرف رواتب (\S+): إجمالي (\d+) موظف زاد بعد ترحيل الاستحقاق \((.+)\) — رحّل «استحقاقًا تكميليًا» للفرق أولًا$/, 'Cannot record the payout for $1: gross pay of $2 employee(s) increased after the accrual was posted ($3) — post a "supplementary accrual" for the difference first'],
  [/^رُحّل استحقاق تكميلي لـ (\S+) — (\d+) موظف · (.+) ر\.س ✓$/, 'Supplementary accrual posted for $1 — $2 employee(s) · $3 SAR ✓'],
  [/^سُجّلت مراجعة مسير (\S+) ✓$/, 'Payroll review for $1 recorded ✓'],
  [/^سجّلها (.+) · (.+)$/, 'Recorded by $1 · $2'],
  [/^(.+) — استحقاق (\S+) مُرحّل: رحّل «استحقاقًا تكميليًا» من الرواتب قبل الصرف$/, '$1 — the $2 accrual is already posted: post a "supplementary accrual" from Payroll before the payout'],
  [/^تسجيل أنك راجعت مسير رواتب (\S+) \(إجمالي (.+)\)؟ يُرحَّل الاستحقاق تلقائيًا عند أول دخول في يوم الترحيل أو بعده ما دام الإجمالي لم يتغير ولا طلبات معلّقة — أو رحّله الآن يدويًا\.$/, 'Record that you reviewed the $1 payroll (gross $2)? The accrual is posted automatically at the first sign-in on or after the posting day, as long as the gross has not changed and no requests are pending — or post it manually now.'],
];
