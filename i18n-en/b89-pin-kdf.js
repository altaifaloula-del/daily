/* دفعة الترجمة b89 (P93) — v56.255 (HR-07): رقم PIN بملح لكل رقم وقفل بعد 5 محاولات خاطئة. */
const EN_ = {};
export default EN_;
export const RX = [
  [/^محاولات خاطئة كثيرة — أُوقف الإدخال بالرقم على هذا الجهاز (\d+) دقيقة$/, 'Too many wrong attempts — PIN entry is paused on this device for $1 minute(s)'],
];
