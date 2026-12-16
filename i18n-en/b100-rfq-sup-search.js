/* دفعة الترجمة b100 (P104) — v56.284 «منتقي موردي طلب عروض الأسعار بالبحث بدل مربعات الاختيار» (طلب المالك). لا مفتاح موجود سابقًا يُستبدل. */
const EN_ = {
  "ابحث بالاسم أو الرقم أو الجوال أو الرقم الضريبي": "Search by name, number, mobile or VAT number",
  "ابحث عن مورد بالاسم أو رقم المورد أو الجوال أو الرقم الضريبي": "Search suppliers by name, supplier number, mobile or VAT number",
  "لا جهة مطابقة — جرّب جزءًا آخر من الاسم أو الرقم أو الجوال": "No matching party — try another part of the name, number or mobile",
};
export default EN_;
export const RX = [
  [/^المطلوب (\d+) على الأقل$/, 'At least $1 required'],
];
