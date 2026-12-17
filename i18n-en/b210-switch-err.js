/* دفعة الترجمة b210 (P210) — v56.356 رسالة واضحة عند تعذّر حفظ مفاتيح «المنصة — كل التطبيقات» (لا فشل صامت) */
const EN_ = {
"خطأ غير معروف": "Unknown error",
"لم يُحفظ:": "Not saved:",
"— أعد تحميل الصفحة وحاول مرة أخرى": "— reload the page and try again",
"انتهت مهلة الحفظ (الاتصال بطيء) — قد يكتمل الحفظ خلال لحظات": "Saving timed out (slow connection) — it may still finish in a moment",
};
export default EN_;
export const RX = [
  [/^لم يُحفظ: ([\s\S]+) — أعد تحميل الصفحة وحاول مرة أخرى$/, (m, a) => 'Not saved: ' + a + ' — reload the page and try again'],
];
