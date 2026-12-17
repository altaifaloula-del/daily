/* دفعة الترجمة b171 (P171) — v56.342 رمز الريال السعودي ⃁ ورموز العملات بجانب المبالغ (org.uiCfg.curSym، مطفأ افتراضيًا) */
const EN_ = {
"رمز الريال السعودي ورموز العملات بجانب المبالغ": "Saudi riyal sign and currency symbols next to amounts",
"يظهر رمز الريال الرسمي ⃁ بدل «ر.س» في الشاشات والتقارير والمطبوعات، ورمز العملة الأجنبية ($ € £ ¥ …) بدل رمزها الحرفي (USD EUR …) بجانب المبالغ. عرض فقط: لا يغيّر أي رقم ولا قيد، والفاتورة الإلكترونية وملفات Excel تبقى كما هي.": "Shows the official riyal sign ⃁ instead of \"SAR\" on screens, reports and printouts, and the foreign currency symbol ($ € £ ¥ …) instead of its code (USD EUR …) next to amounts. Display only: no number or entry changes, and e-invoices and Excel files stay as they are.",
"أُطفئ رمز الريال — عادت «ر.س» كما كانت": "Riyal sign turned off — \"SAR\" is back as before",
"فُعّل رمز الريال ورموز العملات ✓": "Riyal sign and currency symbols turned on ✓",
"الافتراضي: مُطفأ · مثال:": "Default: off · Example:",
};
export default EN_;
export const RX = [
  [/^رمز الريال السعودي ورموز العملات بجانب المبالغ: (مُفعّل|مُطفأ) ← (مُفعّل|مُطفأ)$/, (m, a, b) => 'Saudi riyal sign and currency symbols next to amounts: ' + (a === 'مُفعّل' ? 'on' : 'off') + ' → ' + (b === 'مُفعّل' ? 'on' : 'off')],
];
