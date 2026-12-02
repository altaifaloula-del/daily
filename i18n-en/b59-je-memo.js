/* v56.98 دفعة الترجمة b59 (P63) — المرحلة 1 من «البيان ومركز التكلفة لكل سطر» (docs/design/JE_MEMO_COSTCENTER_SPEC.md §11.5، org.jeMemo معطّل افتراضيًا):
   نافذة القيد اليدوي، وسندات القبض والصرف، ودفتر اليومية، وتقرير مراكز التكلفة، والاستعراض، وبطاقة المفتاح في «صيانة النظام» و«إعدادات التطبيق».
   نص المستخدم (البيان) لا يُترجم. لا مفتاح موجود سابقًا يُستبدل إلا ما كانت ترجمته جزئية («فرع القيد (افتراضي)» وعنوان تقرير المراكز بالسطور). */
const EN_ = {
// نافذة القيد اليدوي
"مركز التكلفة الافتراضي للقيد": "Default cost center for the entry",
"مركز تكلفة السطر": "Line cost center",
"فرع القيد (افتراضي)": "Entry branch (default)",
"بيان السطر": "Line description",
"سطور الأصول والالتزامات وحقوق الملكية تتبع فرع القيد": "Asset, liability and equity lines follow the entry branch",
"بيان السطر (اختياري)": "Line description (optional)",
"سيُخفى رقم شخصي في هذا البيان عند الحفظ (يبقى آخر 4 أرقام)": "A personal number in this description will be masked on save (the last 4 digits stay)",
"سيُخفى رقم شخصي في بيان هذا السطر عند الحفظ (يبقى آخر 4 أرقام)": "A personal number in this line description will be masked on save (the last 4 digits stay)",
"لا تكتب بيانات شخصية (هوية، آيبان، جوال، بطاقة) — تُخفى آليًا": "Do not enter personal data (ID, IBAN, mobile, card) — it is masked automatically",
"فرع غير معرّف": "Undefined branch",
"قيود موزّعة على أكثر من مركز —": "Entries split across more than one center —",
"الميزان بفرع القيد، وقائمة الدخل ومراكز التكلفة بفرع السطر.": "The trial balance is by entry branch; the income statement and cost centers are by line branch.",
"قيد افتتاحي (أرصدة بداية المدة)": "Opening entry (balances at the start of the period)",   // كانت ترجمتها جزئية في النافذة نفسها
// السندات
"مركز التكلفة": "Cost center",
"مركز تكلفة السند": "Voucher cost center",
"مركز التكلفة غير معرّف — اختر فرعًا أو المركز الرئيسي": "Undefined cost center — choose a branch or Head office",
"بلا مركز (تحويل أو مقاصّة)": "No cost center (transfer or offset)",
// تقرير مراكز التكلفة
"مراكز التكلفة — أرقام مباشرة من سطور القيود الموسومة بالفرع": "Cost centers — figures directly from entry lines tagged with the branch",
// بطاقة المفتاح
"البيان ومركز التكلفة لكل سطر في القيود": "Description and cost center per entry line",
"البيان في القيود والمستندات": "Description in entries and documents",
"مركز التكلفة لكل سطر": "Cost center per line",
"بيان لكل سطر في القيد اليدوي، وبيان السند وما يكتبه المستخدم في فاتورة الخدمات ومصروف الوردية وسبب المخصص والهبوط يصل إلى القيد بعد الإخفاء الآلي للبيانات الشخصية، ويُعرض «العنوان الأصلي — البيان» في اليومية والأستاذ والاستعراض والطباعة وExcel. العنوان الأصلي لا يُستبدل.":
  "A description for each line of a manual entry; the voucher description and what users type in service bills, shift expenses and allowance/impairment reasons reach the entry after automatic masking of personal data, and «original title — description» is shown in the journal, ledger, document view, print and Excel. The original title is never replaced.",
"اختيار مركز التكلفة (فرع أو المركز الرئيسي) لكل سطر في القيد اليدوي، ولسندي القبض والصرف. تقرير المراكز وقائمة الدخل بفلتر الفرع ودفتر الأستاذ والموازنة تقرأ فرع السطر، والميزان بفرع القيد مع تنبيه بالفرق.":
  "Choose the cost center (a branch or Head office) for each line of a manual entry, and for receipt and payment vouchers. The cost-center report, the branch-filtered income statement, the general ledger and the budget read the line branch; the trial balance stays by entry branch with a warning showing the difference.",
"الإطفاء بعد الاستعمال يخفي الإدخال والنص المشتق، أما مراكز التكلفة الصريحة المحفوظة على السطور والسندات فتبقى نافذة في التقارير. البيان خارج بصمة الإقفال، فتشغيله وإطفاؤه لا يغيّران الأشهر المقفلة.":
  "Turning it off after use hides the input and the derived text, but explicit cost centers saved on lines and vouchers stay effective in reports. The description is outside the period-lock fingerprint, so turning it on or off does not change locked months.",
"أُوقف — المراكز الصريحة المحفوظة تبقى نافذة في التقارير": "Turned off — saved explicit cost centers stay effective in reports",
"بيان لكل سطر ونقل النص القائم إلى القيد بإخفاء البيانات الشخصية، ومركز تكلفة لكل سطر في القيد اليدوي والسند — الشاشة نفسها في «صيانة النظام».":
  "A description per line, carrying existing text into the entry with personal data masked, and a cost center per line in manual entries and vouchers — the same screen as in «System maintenance».",
"فعّل البيان في القيود والمستندات": "Turned on description in entries and documents",
"أوقف البيان في القيود والمستندات": "Turned off description in entries and documents",
"فعّل مركز التكلفة لكل سطر": "Turned on cost center per line",
"أوقف مركز التكلفة لكل سطر": "Turned off cost center per line",
};
export const RX = [
  [/^مركز تكلفة السطر (\d+) غير معرّف — اختر فرعًا أو المركز الرئيسي$/, 'Cost center of line $1 is undefined — choose a branch or Head office'],
  [/^سطور بفرع غير معرّف: (\d+) — راجعها$/, 'Lines with an undefined branch: $1 — review them'],
];
export default EN_;
