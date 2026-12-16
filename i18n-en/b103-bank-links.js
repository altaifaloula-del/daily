/* دفعة الترجمة b103 (P110) — v56.317 (حُجز أولًا v56.290) روابط الحسابات البنكية في إعدادات المنشأة (org.mizanCfg.bankLinks، فارغة افتراضيًا، يعدّلها مسؤول النظام). */
const EN_ = {
"الحساب البنكي": "Bank account",
"لا حسابات بنكية مربوطة بعد — يضيفها مسؤول النظام هنا لمتابعة أرصدتها.": "No bank accounts linked yet — the system administrator adds them here to track their balances.",
"ربط حساب بنكي": "Link bank account",
"يُحفظ في إعدادات المنشأة آخر 4 خانات فقط، ولا يُحفظ الرقم الكامل. الرمز كما في حزمة ميزان، ويُترجم بربط آخر دفعة إلى حساب الدليل.": "Only the last 4 digits are saved in the organization settings; the full number is never saved. The code is as in the Mizan package, and is mapped to the chart account through the last batch mapping.",
"ربط الحسابات البنكية لمسؤول النظام فقط": "Linking bank accounts is for the system administrator only",
"رقم الحساب البنكي غير صحيح — أرقام أو حروف لاتينية من 4 إلى 34 خانة": "Invalid bank account number — 4 to 34 digits or Latin letters",
"اكتب رمز الحساب كما في حزمة ميزان": "Enter the account code as in the Mizan package",
"حساب بنكي بنفس آخر 4 خانات مربوط مسبقًا — لا يُميَّز بينهما": "A bank account with the same last 4 digits is already linked — they cannot be told apart",
"ربط حساب بنكي بحساب في الدليل": "Link a bank account to a chart account",
"رُبط الحساب البنكي ✓": "Bank account linked ✓",
"حذف ربط حساب بنكي": "Remove bank account link",
"حُذف ربط الحساب البنكي ✓": "Bank account link removed ✓",
"آخر 4 خانات فقط": "Last 4 digits only",
"رقم الحساب البنكي": "Bank account number",
"رمز الحساب في حزمة ميزان": "Account code in the Mizan package",
"حذف ربط الحساب": "Remove the link for account",
"تأكيد حذف ربط الحساب": "Confirm removing the link for account",
"تأكيد الحذف": "Confirm removal",
};
export default EN_;
export const RX = [
  [/^تأكيد حذف ربط الحساب (•••[A-Z0-9]{1,4})$/, 'Confirm removing the link for account $1'],
  [/^حذف ربط الحساب (•••[A-Z0-9]{1,4})$/, 'Remove the link for account $1'],
];
