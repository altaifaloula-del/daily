# تحليل Foodics الوظيفي — القسمان 1 و2 وقائمة الفجوات (مسودة للاعتماد)

**التاريخ:** 2026-12-08
**الهدف:** تطوير مكتسب.
**المستخدمون:** محاسبون ومديرو فروع مطاعم في السعودية.
**التقنية:** React وFirebase.
**المواد:** التوثيق الرسمي العام فقط (مركز مساعدة Foodics). لا صور شاشات، ولا حساب، ولا نسخة تجريبية.
**طريقة الاطلاع:** الشبكة هنا تحجب help.foodics.com، فالمعلومات من **مقتطفات محرّك البحث** لصفحات المساعدة الرسمية، لا من قراءة الصفحات كاملة. بعض الصفحات عمرها 2–4 سنوات، فقد تكون أسماء القوائم تغيّرت.
**قاعدة الغرفة النظيفة:** نحلّل الوظائف والمنطق فقط. لا يُنقل كود ولا شعار ولا نصوص ولا تصميم.

**التصنيف المستعمل:**
- **[مؤكد]:** في صفحة رسمية، ويُذكر رقم المصدر.
- **[استنتاج]:** مبني على دليل مذكور.
- **[افتراض]:** بلا دليل.
- **«غير معروف»:** لم يظهر في المواد.

---

## 1. الملخص

### ماذا يفعل
Foodics منصة سحابية لتشغيل المطاعم، مكوّنة من عدة أجزاء:
- **تطبيق الكاشير** على أجهزة الفروع. [مؤكد S6]
- **لوحة إدارة على الويب «Console»** لإعداد:
  - القائمة. [مؤكد S9]
  - المخزون والمشتريات. [مؤكد S1, S3]
  - المستخدمين والأدوار. [مؤكد S15–S17]
  - التقارير. [مؤكد S18–S21]
- **تطبيق النادل.** [مؤكد S8]
- **شاشة المطبخ (KDS).** [مؤكد S24]
- **منتجات ملحقة** بأسماء مستقلة:
  - Foodics Accounting. [مؤكد S12, S13]
  - Foodics Online للطلب. [مؤكد S16]
  - Foodics AI/BI للتحليلات. [مؤكد S10, S24]
  - Foodics Pay. [مؤكد S8]

### لمن
- مطاعم ومقاهٍ متعددة الفروع: مالك، ومستخدمون لهم أدوار وفروع، وكاشير يدخل برمز PIN. [مؤكد S15]

### المشكلة التي يحلّها
- تشغيل البيع اليومي، والوردية، والصندوق. [مؤكد S6, S7]
- ضبط القائمة لكل الفروع. [مؤكد S9, S11]
- استهلاك المخزون حسب الوصفات. [مؤكد S13]
- المشتريات والتحويلات. [مؤكد S1, S3]
- إظهار المبيعات والتكلفة والربح. [مؤكد S18]
- الربط مع برامج محاسبة خارجية (Xero وQuickBooks): قيد مبيعات لكل فرع لكل يوم. [مؤكد S14]

### موقعه مقابل مكتسب [استنتاج]
- **قوته:** نقطة البيع والقائمة والتكاملات مع تطبيقات التوصيل والولاء عبر سوق تطبيقات (Marketplace). [مؤكد S22, S23]
- **ضعفه الظاهر:** المحاسبة منتج منفصل وحديث نسبيًا. الحقول التي تحتاج دليلًا أوضح:
  - إقفال الفترة: لا دليل. [مؤكد: «لا دليل» في المصفوفة السابقة]
  - فصل المهام في القيود.
  - الجرد الأعمى للصندوق: الكاشير يرى الفرق بعد الإدخال، ولا دليل على إخفاء المتوقع. [مؤكد S6]
  - تسوية مستحقات تطبيقات التوصيل.
- **ميدان التفوّق المقترح لمكتسب:** وهو المجال الذي يتقدم فيه مكتسب أصلًا:
  - المحاسبة المتكاملة.
  - الرقابة.
  - الإغلاق اليومي الموثّق.
  - تسوية التوصيل.

---

## 2. الشاشات

**ملاحظة:** «الحقول» هي فقط ما ذكرته المقتطفات. القائمة الكاملة لكل شاشة **غير معروفة** دون صور أو قراءة الصفحات كاملة.

| # | الشاشة | الغرض | الحقول | الأزرار | تنتقل إلى | التصنيف |
|---|---|---|---|---|---|---|
| 1 | Console ← المخزون ← أوامر الشراء ← جديد | إنشاء أمر شراء | المورد (إلزامي)، الوجهة فرع/مستودع (إلزامي)، ملاحظات (اختياري)، ثم الأصناف | New Purchase Order، إضافة/استيراد أصناف | معاملة شراء (استلام) بعد الاعتماد | [مؤكد S1, S2, S4] |
| 2 | أوامر الشراء — المراجعة | اعتماد الأمر | غير معروف | Submit for review، اعتماد (مستخدم مخوّل) | معاملة الشراء | [مؤكد S2]؛ مستويات الاعتماد: غير معروفة |
| 3 | المخزون ← معاملات الشراء (Purchasing) | استلام بضاعة من أمر معتمد أو مباشرة | الأصناف والكميات؛ تكلفة إضافية (شحن…) ضمن إجمالي الأمر | إضافة/استيراد أصناف | غير معروف | [مؤكد S3, S4]؛ توزيع التكلفة الإضافية: لا دليل |
| 4 | المخزون ← أوامر التحويل ← جديد | طلب نقل من مستودع إلى فرع/مستودع | المصدر (إلزامي)، الوجهة، الأصناف | New Transfer Order | التحويلات | [مؤكد S5] |
| 5 | المخزون ← التحويلات | تنفيذ الإرسال | الحالة: مسودة ← مغلق | Send Items | غير معروف | [مؤكد S5] |
| 6 | المخزون ← تعديل التكلفة | تغيير تكلفة أصناف | الصنف، التكلفة الجديدة؛ استيراد ملف (اسم، SKU، تكلفة الوحدة) | إضافة/استيراد/بالوسم | التقارير | [مؤكد S11] |
| 7 | المخزون ← الإنتاج | تحويل مواد خام إلى صنف مُنتَج مع الهدر | نسبة الهدر (Yield)، الكمية الصافية والإجمالية | غير معروف | تقرير مراقبة المخزون | [مؤكد S10] |
| 8 | المخزون ← الجرد | عدّ فعلي وإظهار الفرق | غير معروف | غير معروف | قيد فرق الجرد | [مؤكد S10, S13]؛ الحقول: غير معروفة |
| 9 | القائمة ← منشئ القائمة | التصنيفات والمنتجات والإضافات والوجبات المجمّعة ثم المزامنة للكاشير | الإضافة: حد أدنى/أعلى، مجاني، افتراضي، مستثنى؛ «غير نشط في فروع» | إنشاء، مزامنة | تطبيق الكاشير | [مؤكد S9, S11] |
| 10 | الإدارة ← الأدوار | تعريف صلاحيات مجمّعة | مجموعات صلاحيات (التقارير، اللوحة، تطبيق الكاشير…) | إنشاء دور | المستخدمون | [مؤكد S17] |
| 11 | الإدارة ← المستخدمون | إنشاء مستخدم | بريد/كلمة مرور (اختياري للوحة)، PIN للأجهزة، أدوار، فروع | إنشاء | — | [مؤكد S15] |
| 12 | الإدارة ← الإعدادات ← تطبيق الكاشير | سلوك الجهاز | طباعة تلقائية لتقارير نهاية اليوم، فرض الجرد قبل نهاية اليوم، وضع الصندوق الواحد، «اطلب سبب الإلغاء دائمًا» | حفظ (للمسؤول) | — | [مؤكد S7, S25] |
| 13 | الكاشير ← فتح الصندوق | بدء الوردية بعهدة نقدية | النقد الموجود في الدرج، PIN | Access Register، فتح | البيع | [مؤكد S6] |
| 14 | الكاشير ← إغلاق الصندوق | إنهاء الوردية | النقد المعدود؛ إيصال بالملخص والعجز/الزيادة | Close Till | الخروج | [مؤكد S6] |
| 15 | الكاشير ← نهاية اليوم | إقفال اليوم | — (يُمنع مع طلبات مفتوحة أو صندوق مفتوح) | End of Day | تقارير اليوم | [مؤكد S6, S7] |
| 16 | الكاشير ← الطلب | البيع | نوع الطلب (محلي، توصيل، سيارة، استلام)، عميل، خصم، كوبون، بطاقة هدية، استبدال نقاط | إلغاء بسبب، استرجاع بعد الدفع | الدفع | [مؤكد S23, S25, S26]؛ تفاصيل الحقول: غير معروفة |
| 17 | التسويق ← بطاقات الهدايا | إنشاء بطاقة بسعر ثابت أو مفتوح | السعر | إنشاء، بيع في الكاشير | الدفع بالبطاقة | [مؤكد S22] |
| 18 | التسويق ← العروض والكوبونات | اشترِ واحدًا واحصل على آخر، نسبة، مبلغ؛ كوبون منتج أو طلب | الحد الأقصى للخصم بالنسبة | إنشاء | الكاشير | [مؤكد S26] |
| 19 | التقارير ← المبيعات | تحليل حسب المنتج أو الفرع والفترة | صافي المبيعات، عدد الطلبات، الخصومات، الضريبة، التكلفة، الربح | عرض رسم بياني | — | [مؤكد S18] |
| 20 | التقارير ← مستويات المخزون | الرصيد لكل فرع/مستودع | SKU، الباركود، الوحدة، الكمية، تكلفة الوحدة، الإجمالي | — | — | [مؤكد S19] |
| 21 | التقارير ← مراقبة المخزون | حركة الصنف | افتتاحي، مشتريات، تحويلات، إنتاج، هدر، تعديلات، ختامي، تكلفة فرق الجرد | — | — | [مؤكد S20] |
| 22 | التقارير ← المشتريات | غير معروف | غير معروف | — | — | [مؤكد وجودها S21]؛ المحتوى: غير معروف |
| 23 | Foodics Accounting ← دليل الحسابات / قيد يدوي / اللوحة | المحاسبة | 5 أنواع رئيسية، حسابات نظامية لا تُحذف (600، 610، 700)؛ قيد يدوي متوازن، ودوري | إضافة قيد | التقارير | [مؤكد S12, S27] |
| 24 | Foodics AI/BI | لوحات تحليل: الإضافات، الوجبات، المخزون، الإلغاءات، زمن تحضير المطبخ | فلاتر: الفرع، نوع الطلب، المصدر، الوسم | — | — | [مؤكد S10, S24] |

---

## 11. الفجوات — مرتبة حسب أثرها

| # | السؤال أو المادة الناقصة | لماذا يهم | ما يلزم لمعرفته |
|---|---|---|---|
| 1 | **قيد المبيعات اليومي في Foodics Accounting** (مدين النقد/البنك، دائن المبيعات، الضريبة، الخصم، الإكرامية، بطاقات الهدايا) | أساس المقارنة المحاسبية؛ ظهر فقط لتكامل Xero/QuickBooks («فاتورة لكل فرع لكل يوم») | قراءة صفحة الربط كاملة، أو صورة لقيد فعلي من حساب Foodics لديك |
| 2 | **توزيع التكاليف الإضافية للمشتريات** على الأصناف | ميزتنا التالية؛ الوثيقة تذكر «تكلفة شحن ضمن إجمالي الأمر» دون أساس توزيع | صفحة الاستلام كاملة أو صورة شاشة |
| 3 | **طريقة حساب التكلفة** (متوسط مرجّح أم غيره) ولماذا تختلف بين تقرير المخزون وصفحة الصنف | تؤثر في تكلفة المبيعات والربح | صفحة «Cost Guide» كاملة |
| 4 | **مستويات اعتماد أوامر الشراء** وحدودها | الضبط الداخلي | صفحة «How Does Purchase Order Work» كاملة |
| 5 | **إقفال الفترة وفصل المهام وسجل التدقيق** في Foodics Accounting | الرقابة | فهرس قسم Foodics Accounting كاملًا |
| 6 | **الحقول الكاملة لكل شاشة** (الجرد، الإنتاج، الطلب) | القسم 2 ناقص الحقول | صور شاشات من حساب تملكه، أو قراءة الصفحات كاملة (الشبكة هنا تحجب الموقع) |
| 7 | **تسوية مستحقات تطبيقات التوصيل** (العمولة والضريبة والتحويل) | أهم ميزة تفوّق لمكتسب | صفحات تكاملات التوصيل |
| 8 | **الصلاحيات التفصيلية لكل دور** | القسم 6 | قائمة مجموعات الصلاحيات كاملة |
| 9 | **ZATCA المرحلة الثانية من الكاشير** | الامتثال | صفحة التفعيل (S28) كاملة |
| 10 | **عمر الصفحات** (2–4 سنوات) | قد تكون الشاشات تغيّرت | تأكيد من حساب حالي أو من وثائق أحدث |

---

## المصادر (الصفحات الرسمية — اطُّلع عليها عبر مقتطفات البحث)
- S1 Creating Purchase Orders — https://help.foodics.com/hc/en-us/articles/4407117748882-Creating-Purchase-Orders
- S2 How Does Purchase Order Work — https://help.foodics.com/hc/en-us/articles/7055793561372-How-Does-Purchase-Order-Work
- S3 Creating Purchasing Transactions — https://help.foodics.com/hc/en-us/articles/4407125622674-Creating-Purchasing-Transactions
- S4 Adding or Importing Items to Purchase Orders — https://help.foodics.com/hc/en-us/articles/4407125425298-Adding-or-Importing-Items-to-Purchase-Orders-PO
- S5 Creating Transfer Orders / Send Transfer Transactions — https://help.foodics.com/hc/en-us/articles/4407053356050-Creating-Transfer-Orders ، https://help.foodics.com/hc/en-us/articles/4407072823314-Send-Transfer-Transactions
- S6 How to Open and Close the Till / How to End the Day — https://help.foodics.com/hc/en-us/articles/5874667787676-How-to-Open-and-Close-the-Till ، https://help.foodics.com/hc/en-us/articles/7277302720156-How-to-End-the-Day
- S7 Cashier App Settings — https://help.foodics.com/hc/en-us/articles/4406613681554-Cashier-App-Settings
- S8 Waiter App / Foodics Pay — https://help.foodics.com/hc/en-us/articles/9221233608732-Comprehensive-Guide-to-Use-the-Waiter-App
- S9 Getting Started with Menu / Creating Modifiers / Creating Combos — https://help.foodics.com/hc/en-us/articles/5760241465884-Getting-Started-with-Menu
- S10 How Does Production Work / Yield / Inventory Control Deep Dive — https://help.foodics.com/hc/en-us/articles/7056590306076-How-Does-Production-Work
- S11 Cost Adjustment / Modifiers in some branches — https://help.foodics.com/hc/en-us/articles/4408264667026-Adding-or-Importing-Items-to-Cost-Adjustment
- S12 Chart of Accounts — Foodics Accounting — https://help.foodics.com/hc/en-us/articles/17229760824988-Chart-of-Accounts-Explanation-and-user-guide-for-Foodics-Accounting
- S13 Inventory Journal Entries Overview — https://help.foodics.com/hc/en-us/articles/17318229605660-Inventory-Journal-Entries-Overview-in-Foodics-Accounting
- S14 Xero V2 / QuickBooks V2 — https://help.foodics.com/hc/en-us/articles/7523122592156-Xero-V2
- S15 Creating Users — https://help.foodics.com/hc/en-us/articles/4406606129298-Creating-Users
- S16 User Roles in Foodics Online — https://help.foodics.com/hc/en-us/articles/8161947279644-Permissions-of-Each-User-Role-in-Online
- S17 Creating Roles / Adding Roles to Users — https://help.foodics.com/hc/en-us/articles/4406747372178-Creating-Roles
- S18 Understanding the Sales Report — https://help.foodics.com/hc/en-us/articles/4408274398226-Understanding-the-Sales-Report
- S19 Inventory Levels Report — https://help.foodics.com/hc/en-us/articles/4408265047058-Understanding-the-Inventory-Levels-Report
- S20 Inventory Control Report — https://help.foodics.com/hc/en-us/articles/4408265084434-Understanding-the-Inventory-Control-Report
- S21 Purchasing Report — https://help.foodics.com/hc/en-us/articles/4408266487442-Purchasing-Report
- S22 Gift Cards — https://help.foodics.com/hc/en-us/articles/4405933576850-Creating-Gift-Cards
- S23 Loyalty Program / Order integration — https://help.foodics.com/hc/en-us/articles/8173396038044-Setting-Up-the-Loyalty-Program
- S24 KDS Deep Dive in Foodics BI — https://help.foodics.com/hc/en-us/articles/22205219034396-KDS-Deep-Dive-in-Foodics-BI
- S25 How to Void a Product or Order — https://help.foodics.com/hc/en-us/articles/6707557754780-How-to-Void-a-Product-or-Order
- S26 Creating Promotions / Product Coupon — https://help.foodics.com/hc/en-us/articles/4406607063186-Creating-Promotions-Basic-Level
- S27 Manual / Recurring Journal Entry — https://help.foodics.com/hc/en-us/articles/17317615978396-Create-a-Daily-or-Recurring-Journal-Entry-in-Foodics-Accounting
- S28 ZATCA Phase 2 activation — https://help.foodics.com/hc/en-us/articles/15246431287964-Guide-for-Activating-ZATCA-Phase-2-E-Invoice
