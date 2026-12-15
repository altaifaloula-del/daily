/* دفعة الترجمة b92 (P96) — v56.266 «البحث بالاسم في قوائم الموردين والعملاء والشركاء» (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك). لا مفتاح موجود سابقًا يُستبدل. */
const EN_ = {
"البحث بالاسم في قوائم الموردين والعملاء والشركاء": "Search suppliers, customers and partners by name",
"قوائم اختيار المورد أو العميل أو الشريك تصبح خانة بحث: اكتب أي جزء من الاسم أو الرمز أو الجوال أو الرقم الضريبي فتظهر الجهات المطابقة. لا يغيّر أي بيانات.": "Supplier, customer and partner pickers become a search box: type any part of the name, code, mobile or VAT number to see matching parties. No data is changed.",
"الافتراضي: مُفعّل (قرار المالك) · مفتاح واحد لكل قوائم اختيار المورد والعميل والشريك": "Default: on (owner decision) · one switch for all supplier, customer and partner pickers",
"أُطفئ البحث بالاسم — القوائم كما كانت": "Name search turned off — lists are as before",
"فُعّل البحث بالاسم في قوائم الموردين والعملاء ✓": "Name search turned on for supplier and customer lists ✓",
"ابحث بالاسم أو الرمز أو الجوال": "Search by name, code or mobile",
"لا جهة مطابقة — جرّب جزءًا آخر من الاسم أو الرمز أو الجوال": "No matching party — try another part of the name, code or mobile",
"المختار:": "Selected:",
"يظهر": "Showing",
"— اكتب جزءًا من الاسم للتضييق": "— type part of the name to narrow down",
"القائمة": "List",
"ابحث عن مورد": "Search for a supplier",
"مورد مواد": "Food supplier",
"ابحث عن مورد مواد": "Search for a food supplier",
"مورد الفاتورة": "Invoice supplier",
"مورد أمر الشراء": "Purchase order supplier",
"مورد فاتورة الخدمات": "Services invoice supplier",
"مورد الأصناف بلا مورد سابق": "Supplier for items with no previous supplier",
"مورد السداد": "Payment supplier",
"عميل الفاتورة": "Invoice customer",
"عميل الفاتورة الإلكترونية": "E-invoice customer",
"شريك السطر": "Line partner",
"⇄ ربط بعميل (نفس الجهة)… ابحث بالاسم": "⇄ Link to a customer (same party)… search by name",
"⇄ ربط بمورد (نفس الجهة)… ابحث بالاسم": "⇄ Link to a supplier (same party)… search by name",
};
export default EN_;
export const RX = [
  [/^إزالة (.+) من المختار$/, 'Remove $1 from the selection'],
  [/^مورد مواد (.+)$/, 'Food supplier $1'],
  [/^شريك السطر (\d+)$/, 'Line partner $1'],
];
