# سجل آليات مُكتسَب ومقارنتها مع Odoo وSAP

[متابعة الحفظ المتزامن وتوقيع القسائم والمطابقة المالية وحدود الاختبارات](ATOMIC_RECHECK.md)

[المراجعة اللاحقة للعمليات الـ25 ونتائج 552 حالة على النسخة 7d7affff](FINANCIAL_RECHECK.md)

يشمل السجل العمليات الخمس والعشرين الواردة في الدراسة. يصف كل بند ما شوهد في مُكتسَب عند [v56.345](https://github.com/altaifaloula-del/daily/tree/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4)، ثم آلية Odoo 18 وما تشرحه مواد SAP، ثم قرارًا أو تجربة قبول. روابط Odoo تشير إلى فرع متحرك. لم يُشغّل النظامان الخارجيان ولم يُنشأ ربط حي بينهما.

- [ملخص المسارات الثمانية](PROCESS_OVERVIEW.md) · [فهرس 265 ملف اختبار في الدراسة الأصلية](TEST_INDEX_345.csv)
- [الأدلة التفصيلية وتحليل الفجوات وخطة التحقق الأصلية](MECHANISM_EVIDENCE.md)
- [نتائج إعادة الاختبار حسب الملف](MECHANISM_TESTS.md)
- [تغييرات الإصدارين وحدودها](#changes)

الأولويات مقترحة للمراجعة. P0 لتقديم مخاطر سلامة الغذاء أو التكرار أو الترحيل والالتزامات النظامية، وP1 لضبط التشغيل والتكلفة والتقارير، وP2 لتحسين القرار التجاري. رمز A يربط العملية بتعديل ذي صلة، ولا يعني اكتمال العملية. الأرقام بجوار الاختبارات تخص الملف كله. لا تُجمع بين البنود.

| المعرف | العملية | الأولوية | التعديل المرتبط |
|---|---|---|---|
| [M01](#m01) | المنشأة والفرع والمستودع | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M02](#m02) | الاتزان والإقفال والقيود المتأخرة | P0 | A04 |
| [M03](#m03) | عروض الأسعار ووعد التسليم | P2 | لم يُربط بتعديل مستقل في الدفعتين |
| [M04](#m04) | التسليم والفاتورة والمرتجع | P0 | A02 |
| [M05](#m05) | الموردون وطلب العروض | P2 | لم يُربط بتعديل مستقل في الدفعتين |
| [M06](#m06) | استلام البضاعة قبل الفاتورة | P0 | A05 وA06 |
| [M07](#m07) | دمج الفواتير ومنع جمع مستندات غير متجانسة | P0 | A05 |
| [M08](#m08) | التسوية البنكية وحسابات العملاء | P0 | A03 |
| [M09](#m09) | دفعات الموردين والاعتماد | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M10](#m10) | تحويل المخزون وعهدة الفرع | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M11](#m11) | FIFO وتوقيت تكلفة المبيعات | P1 | A02 |
| [M12](#m12) | الصلاحية والدفعات وسلامة الغذاء | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M13](#m13) | تحضير المطبخ والإنتاج | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M14](#m14) | جلسة المطعم والطاولة والفاتورة المقسمة | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M15](#m15) | الاسترجاع الجزئي وضريبة آخر جزء | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M16](#m16) | تأخر المزامنة وإقفال يوم الفرع | P0 | A08 |
| [M17](#m17) | الولاء وأثر النقاط على الإيراد | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M18](#m18) | الضريبة وإقفال الإقرار | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M19](#m19) | الفاتورة الإلكترونية السعودية | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M20](#m20) | الأصول والإهلاك ومطابقة السجل | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M21](#m21) | العملات والربحية عبر الفروع | P1 | A07 |
| [M22](#m22) | الرواتب والإجازات وتسجيل المصروف | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M23](#m23) | الاعتماد السابق للترحيل والدفعات المقدمة | P0 | لم يُربط بتعديل مستقل في الدفعتين |
| [M24](#m24) | تخفيض المخزون وصافي القيمة القابلة للتحقق | P1 | لم يُربط بتعديل مستقل في الدفعتين |
| [M25](#m25) | التقارير والاحتياطيات ومطابقة القوائم | P1 | A07 |

<a id="changes"></a>

## سجل الإصلاحات وأدلة التحقق

### v56.357 · [طلب 527](https://github.com/altaifaloula-del/daily/pull/527) مدموج في [الفرع الرئيسي](https://github.com/altaifaloula-del/daily/commit/d05ccec3962fd3bf0f4e94a358d4a81165d8c6d9)

سُجّل نجاح النشر في المتابعة السابقة. لم تُفحص هنا النسخة التي يعمل عليها كل فرع ميدانيًا.

| المرجع | الخطر والقرار | الشيفرة | الاختبار وما بقي |
|---|---|---|---|
| A01 · P0 | زيادة تكلفة الشحن بفعل التقريب. التوزيع بالهللات وفحص مجموع الحصص | [التوزيع](../../freight-allocation.js) و[شاشة التحميل](../../mods/inv/LandedCost.jsx) | [اختبار الشحن](../../tests/landed-cost-131.test.mjs). افحص المستندات السابقة وفق A06 |
| A02 · P0 | تكرار التسليم والمرتجع واختلاف دقة الكميات. هوية للنموذج ودقة أربع منازل | [أوامر البيع](../../mods/pos/SalesOrders.jsx) | [دورة البيع](../../tests/so-flow-300.test.mjs). أعد التجربة من جهازين مع انقطاع الاتصال وراجع الكمية والقيد |
| A03 · P0 | حركات متعاكسة تغيّر التسوية دون تغيير الرصيد. إعادة فحص بصمة الحركات عند الاعتماد | [البنك](../../bank-core.js) و[المحاسبة](../../mods/acct/Accounting.jsx) | [البنك](../../tests/bank-149.test.mjs). التسويات القديمة تعتمد فحص الرصيد وتحتاج مراجعة منفصلة |
| A04 · P0 | قبول سطر له مدين ودائن معًا. رفضه في مدقق الخادم | [دفتر الخادم](../../server-ledger.js) | [اختبار الدفتر](../../tests/server-ledger.test.mjs). اختبر أيضًا مسارات الاستيراد قبل تعميم النتيجة |

### v56.360 · [طلب 529](https://github.com/altaifaloula-del/daily/pull/529)

هذه حالة النسخة 043c3cf0 قبل المتابعة. عند إعداد السجل كان الطلب مفتوحًا. نجح [الفحص الأمني](https://github.com/altaifaloula-del/daily/actions/runs/50204828139) و[بناء المعاينة](https://github.com/altaifaloula-del/daily/actions/runs/50204828359)، وكانت [بقية الفحوص](https://github.com/altaifaloula-del/daily/actions/runs/50204828352) جارية. لا يُفترض وصوله للإنتاج.

[منطق المطابقة والمراجعة والقفل](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/operations-review.js) · [اختبارات الآليات](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/operations-review-360.test.mjs) · [الحفظ ودفتر الأستاذ](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/App.jsx)

| المرجع | النطاق والقرار | دليل القبول وحدود التحقق |
|---|---|---|
| A05 · P0 | [الموردون](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/mods/inv/Suppliers.jsx). فحص الأمر والاستلام المقبول والفاتورة الجديدة المرتبطة بالاستلام. فحص فرق كل سعر حتى إن تعادلت الفروق | نجحت حالات الوحدة والكمية والفرع وتعاكس السعر. اختبر الفاتورة اليدوية بلا استلام مستقلة عن المسار المحمي، وتحقق من صلاحية المعتمد الثاني |
| A06 · P0 | [تتبّع المشتريات](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/mods/inv/OperationsReview.jsx) من الفاتورة إلى الطلب والاستلام والسداد والقيد، و[تقرير شحن للقراءة](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/scripts/review-freight.mjs) | كشف الاختبار قيدًا متوازنًا بثلاث هللات مقابل مستند بهللتين. طابق عينة فعلية مع دفتر المنشأة وإعدادات الجرد. لا تُعدّل القيود تلقائيًا. الشاشة تبدأ بالفاتورة فلا تغطي كل أمر غير مفوتر |
| A07 · P1 | تصفية قيود الأستاذ قبل الفرز وإعادة استخدام المقارن الرقمي | تطابق 1428 صفًا لاستعلام واحد على 20 ألف قيد. الوسيط المحلي 709 ثم 14 مللي ثانية في ثلاث جولات. أعد القياس على فترات وفروع وأحجام أخرى قبل تعميم النتيجة |
| A08 · P0 | قفل بين التبويبات عند توفر Web Locks وإيقاف الكتابة بعد التعارض وتحذير عند نجاح بعض المستندات | نجحت المحاكاة المحلية. عند فشل الفرع الثاني بعد حفظ الأول، راجع ما حُفظ قبل التكرار. لا توجد معاملة ذرية شاملة للفروع. يلزم اختبار أجهزة مستقلة تحت حمل ممثل للواقع |

### طريقة تحديث السجل

احتفظ بمعرّف العملية ومصدر المقارنة الأصلي. عند التغيير سجّل نسخة الشيفرة واسم الاختبار والمدخل والمتوقع والفعلي مع رابط دليل منزوع البيانات الحساسة. افصل حالة الاختبار عن الاعتماد والدمج والنشر. أضف رابط تشغيل النشر ونتيجة التحقق الميداني قبل اعتماد جاهزية الإنتاج. عند تغير كود أحد النظامين الخارجيين أضف مرجعًا مؤرخًا دون استبدال الدليل السابق.

<a id="m01"></a>

## M01 · المنشأة والفرع والمستودع

**مُكتسَب** — تتوزع البيانات بين المركز والفروع. عند الإنتاج يختار prodMoves سجل حركة المستودع الفرعي أو الحركة المركزية حسب نوع المستودع. الفرع في القيد بُعد مستقل عن الكمية.

[App.jsx · 946](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L946) [App.jsx · 16122](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16122) [server-ledger.js · 18](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/server-ledger.js#L18) [ledger-branch.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/ledger-branch.test.mjs)

**Odoo 18** — يعتمد FIFO على الشركة والمنتج وقد يحدد الدفعة. يُستخدم معرّف الشركة في تجميع فواتير الشراء. لا يطابق مفهوم الشركة فرع المطعم آلياً.

[product.py · 376](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/product.py#L376) [purchase_order.py · 701](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py#L701)

**SAP** — يُسجل القيد على مستوى Company Code، ويشترط درس الشراء ارتباط مصانع الأمر بمنظمة الشراء في رأسه.

[Managing General Ledger Accounting: Basic Functions](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting_d320f1f2-a708-4f7c-9c4d-872ceea3b6a2) [Managing Purchase Orders](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-purchase-orders_dda0b0d0-7da6-43ec-b162-4faa1a6f339b)

**قرار أو اختبار قبول** — أنشئ خريطة للكيان القانوني والفروع ومواقع المخزون. اختبر حركة من المطبخ المركزي إلى مطعم في الكيان ذاته ثم سيناريو كيان مستقل إن وجد. لا تنشئ ذمة بين شركتين لمجرد تغير الفرع.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/ledger-branch.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/ledger-branch.test.mjs) (7)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m02"></a>

## M02 · الاتزان والإقفال والقيود المتأخرة

**مُكتسَب** — تفحص بصمة الفترة القيود والحسابات المستخدمة وتصنيفها. تمنع مسارات الإقفال قيوداً غير متوازنة وقيوداً يدوية وسندات معلّقة وأرصدة حسابات غير معرّفة. يوجد فرق بين قائمة فحوص اختيارية والموانع الدائمة.

[App.jsx · 827](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L827) [App.jsx · 5635](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5635) [App.jsx · 5672](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5672) [close-guard-248.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/close-guard-248.test.mjs)

**Odoo 18** — يفحص account.move توازن القيد. تُعرّف الشركة تواريخ مستقلة للإقفال المالي والضريبة والمبيعات والمشتريات والقفل الصارم.

[account_move.py · 2512](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py#L2512) [company.py · 74](https://github.com/odoo/odoo/blob/18.0/addons/account/models/company.py#L74)

**SAP** — يوضح درس الأستاذ إدخال القيود حسب الشركة. يوضح درس الدفاتر المتوازية تسجيل قيَم مختلفة لمخصص واحد وفق معيارين. لا يثبت ذلك وجود السياسة نفسها في مُكتسَب.

[Managing General Ledger Accounting: Basic Functions](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting_d320f1f2-a708-4f7c-9c4d-872ceea3b6a2) [Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)

**قرار أو اختبار قبول** — اختبر تاريخاً قبل القفل وآخر بعده وتصحيحاً رجعياً يمس تصنيف حساب مستخدم. افصل طلب إعادة فتح الفترة عن تسجيل العكس في الفترة الحالية. لا تضف دفتراً ثانياً إلا عند وجود متطلب تقارير مستقل.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/close-guard-248.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/close-guard-248.test.mjs) (9)

**المتابعة** — A04. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m03"></a>

## M03 · عروض الأسعار ووعد التسليم

**مُكتسَب** — يشترط مسار الأمر تشغيل مفاتيح مترابطة، ويسجل اعتماد العميل. قرار فصل مسجل الاعتماد عن المسلّم يعمل عند تفعيله. نجح اختبار الشخص نفسه عند إطفائه ومُنع عند تشغيله.

[App.jsx · 17214](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17214) [App.jsx · 17298](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17298) [so-flow-300.test.mjs · 38](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L38)

**Odoo 18** — يُفصل تأكيد الطلب عن إعداد البنود القابلة للفوترة. يحسب sale_stock الكمية من الحركات المرسلة والراجعة.

[sale_order.py · 1145](https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order.py#L1145) [sale_order.py · 1485](https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order.py#L1485) [sale_order_line.py · 194](https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order_line.py#L194)

**SAP** — تشرح إدارة أوامر البيع أن فحص التوافر ينتج مواعيد وكميات مؤكدة على أسطر الجدولة.

[Describing Sales Order Management](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-sales-order-management_ca7b816e-af6f-4a03-bd88-1a5bb42cef84)

**قرار أو اختبار قبول** — اطلب ١٠ والمتاح اليوم ٦ وسيصل ٤ غداً. اعرض الكمية المتاحة والمحجوزة وموعد الوعد لكل دفعة. اختبر أمرين يتنافسان على الست نفسها. لم أُثبت توفر حجز مستقبلي مماثل في مُكتسَب.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/so-flow-300.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/so-flow-300.test.mjs) (29)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m04"></a>

## M04 · التسليم والفاتورة والمرتجع

**مُكتسَب** — صافي التسليم يراعي المرتجع والإشعارات المرتبطة بإعادة البضاعة. يفرق بين تسليم الصنف وفوترة الخدمة. تُخصّص الفواتير لشرائح تسليم. تتضمن الاختبارات حالة فاتورة مرتبطة بالأمر لا تولّد صرفاً إضافياً.

[App.jsx · 17272](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17272) [App.jsx · 17344](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17344) [App.jsx · 17388](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17388) [so-flow-300.test.mjs · 148](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L148)

**Odoo 18** — يفرّق احتساب المستحق للفوترة بين سياسة الكمية المطلوبة وسياسة المسلّمة على مستوى المنتج، ويطرح المفوتر.

[sale_order_line.py · 1001](https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order_line.py#L1001) [sale_order_line.py · 194](https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order_line.py#L194)

**SAP** — خروج البضاعة يحدّث الكميات، ويتولى مستند الفوترة تحديث حسابات الأستاذ في المسار المعتاد. الحدثان منفصلان.

[Describing the Delivery and Shipping Process](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-the-delivery-and-shipping-process-step_b8c0ea01-ccac-4ff6-8ee7-8aeaddac72ac) [Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)

**قرار أو اختبار قبول** — سلّم ٦ وفوتر ٤ ثم أرجع وحدة غير مفوترة. يجب بقاء ٥ مسلّمة صافياً ووحدة قابلة للفوترة و٥ للتسليم. اختبر مرتجعاً مفوتراً بإشعار دائن منفصل، وامنع الجمع بين الطريقتين للوحدة نفسها.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/so-flow-300.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/so-flow-300.test.mjs) (29)

**المتابعة** — A02. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m05"></a>

## M05 · الموردون وطلب العروض

**مُكتسَب** — تجمع rfqCompare عروض الموردين للبند وتقارن الأفضل بآخر سعر متوفر من أوامر مستلمة. تتولى rfqToPOs إنشاء الأوامر. مقارنة السعر الخام قد تعطي ترتيباً مختلفاً عن صافي تكلفة الوصول.

[App.jsx · 15831](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15831) [App.jsx · 15851](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15851) [App.jsx · 15869](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15869) [rfq-sup-search-284.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/rfq-sup-search-284.test.mjs)

**Odoo 18** — يتولى purchase.order إعداد الفواتير والربط بمعلومات المورد والعملة. لا يثبت هذا الملف وحده طريقة المفاضلة بين العروض.

[purchase_order.py · 662](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py#L662) [stock_move.py · 42](https://github.com/odoo/odoo/blob/18.0/addons/purchase_stock/models/stock_move.py#L42)

**SAP** — يتكون أمر الشراء من رأس وبنود، مع قيود تنظيمية على مواقع الاستلام.

[Managing Purchase Orders](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-purchase-orders_dda0b0d0-7da6-43ec-b162-4faa1a6f339b)

**قرار أو اختبار قبول** — قارن عرض كرتون من ١٢ وحدة بعرض للوحدة وأضف الشحن والحد الأدنى والضريبة غير القابلة للاسترداد. أظهر سعر الوحدة وقرار الترسية وسببه، ولا تغيّر الفائز آلياً دون موافقة.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/rfq-sup-search-284.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/rfq-sup-search-284.test.mjs) (6)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m06"></a>

## M06 · استلام البضاعة قبل الفاتورة

**مُكتسَب** — يخصّص المحرك 2105 لبضاعة مستلمة لم تفوتر في مسار الفحص. يستعمل القيمة عند القبول ثم يتعامل مع الفاتورة المرتبطة. لا تُعمم هذه المعالجة على كل طلب قبل معرفة مسار الاستلام والجرد.

[App.jsx · 4174](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L4174) [App.jsx · 4419](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L4419) [App.jsx · 4857](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L4857) [grni-unify-93.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/grni-unify-93.test.mjs)

**Odoo 18** — يحدّث أمر الشراء حالة الفوترة بحسب الكميات المطلوبة أو المستلمة، ويتناول purchase_stock فروق التقييم.

[purchase_order_line.py · 139](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order_line.py#L139) [stock_move.py · 148](https://github.com/odoo/odoo/blob/18.0/addons/purchase_stock/models/stock_move.py#L148)

**SAP** — يربط GR/IR الاستلام المقيم بالفاتورة. يقترح إدخال الفاتورة بيانات الأمر والاستلام، وقد تمنع إعدادات الفروقات الدفع.

[Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f) [Managing Invoices](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-invoices_fe0e5798-20aa-4b6e-aa82-fe7279f48265)

**قرار أو اختبار قبول** — اشتر ١٠ بسعر ٥٠ واقبل ٨. في المسار المقيم دون ضريبة يكون مرجع الاستلام ٤٠٠. قدّم فاتورة ٥٠٠. افحص تسوية ٤٠٠ وسبب معالجة ١٠٠ ومَن أجاز الدفع. وجود 2105 وحده لا يثبت مطابقة ثلاثية كاملة.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/grni-unify-93.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/grni-unify-93.test.mjs) (6)، [tests/operations-review-360.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/operations-review-360.test.mjs) (4)

**المتابعة** — A05 وA06. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m07"></a>

## M07 · دمج الفواتير ومنع جمع مستندات غير متجانسة

**مُكتسَب** — يشترط pmCheck تطابق المورد والفرع ووجود استلام غير مفوتر وعدم وجود فرق معلّق. لم يظهر فحص عملة في هذه الدالة. لا يثبت ذلك أن شاشة المورد تسمح بعملتين.

[po-merge-core.js · 64](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/po-merge-core.js#L64) [Suppliers.jsx · 901](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/Suppliers.jsx#L901) [po-merge-328.test.mjs · 68](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/po-merge-328.test.mjs#L68)

**Odoo 18** — يجمع Odoo على مفتاح الشركة والشريك والعملة. فرع مُكتسَب حقل مهم لقرار المنشأة حتى لو لم يكن جزءاً من ذلك المفتاح.

[purchase_order.py · 701](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py#L701)

**SAP** — تستمد فاتورة المورد الكمية والقيمة المتوقعة وشروط الدفع من المستندات السابقة ويمكن معالجة الفروقات.

[Managing Invoices](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-invoices_fe0e5798-20aa-4b6e-aa82-fe7279f48265)

**قرار أو اختبار قبول** — افحص أولاً وجود العملة على مستوى الطلب. عند تعددها افصل عملتين للمورد والفرع نفسيهما. افحص طلبين من فرعين بمورد واحد ثم مرتجعاً على أحدهما، وتأكد من الاحتفاظ بالمراجع الأصلية.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/po-merge-328.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/po-merge-328.test.mjs) (18)، [tests/operations-review-360.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/operations-review-360.test.mjs) (4)

**المتابعة** — A05. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m08"></a>

## M08 · التسوية البنكية وحسابات العملاء

**مُكتسَب** — يحمل مسار التسوية البنود العالقة ويستخدم حالة cleared. مراجعة الرصيد وحدها لا تكتشف الحركتين المتعاكستين في التجربة أعلاه. تجمع buildPartners بيانات الأطراف في كشف حساب.

[bank-core.js · 17](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L17) [bank-core.js · 60](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L60) [App.jsx · 2739](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L2739) [bank-149.test.mjs · 21](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/bank-149.test.mjs#L21)

**Odoo 18** — تحتسب سطور كشف البنك حالة المطابقة والمتبقي. تجري التسوية بين سطور قيود في account.move.line.

[account_bank_statement_line.py · 304](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_bank_statement_line.py#L304) [account_move_line.py · 3249](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move_line.py#L3249)

**SAP** — يتصل العميل بحساب تسوية في الأستاذ. يوضح درس المقبوضات مدين النقد ودائن الذمم عند تسجيل التحصيل.

[Managing Accounts Receivable](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-accounts-receivable_af769af4-e265-4bd5-8a46-7bda1ba03b38) [Managing Customer Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-customer-payments_a450820a-8266-40ea-b571-247b89ce003d)

**قرار أو اختبار قبول** — حصّل ٢٥٠ لفاتورتين ١٥٠ و٢٠٠. خصص الأولى بالكامل و١٠٠ للثانية. تحقق من بقاء ١٠٠ في كشف العميل والأستاذ، ثم ألغِ التحصيل وتأكد من إعادة فتح البندين دون مضاعفة النقد.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/bank-149.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/bank-149.test.mjs) (6)

**المتابعة** — A03. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m09"></a>

## M09 · دفعات الموردين والاعتماد

**مُكتسَب** — يُنشئ payRunPropose مقترحات وسجلاً للمستبعدين. تعيد payRunMake سندات معلقة. يراجع payRunStale المتبقي على الفواتير عند التغير.

[App.jsx · 16772](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16772) [App.jsx · 16786](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16786) [App.jsx · 16807](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16807) [pay-run.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pay-run.test.mjs)

**Odoo 18** — يفصل نموذج الدفع إجراء الترحيل وتوجد قواعد لاحتساب آجال الاستحقاق.

[account_payment.py · 1164](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_payment.py#L1164) [account_payment_term.py · 171](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_payment_term.py#L171)

**SAP** — تشرح SAP اقتراح دفعات قابل للمراجعة قبل التنفيذ، وربط حساب المورد بحساب الأستاذ المقابل.

[Managing Accounts Payable](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-accounts-payable_dcb7da7b-c24c-48d9-8b12-73c44bb6e988) [Managing Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-payments_a9f1072a-4f45-46db-a927-cf7f7048b97b)

**قرار أو اختبار قبول** — اقترح سداد ١٠٠٠، ثم سجّل سداد ٣٠٠ قبل الاعتماد. يجب وقف الاقتراح القديم أو طلب اعتماد جديد لـ٧٠٠. افحص مرجع البنك ومبلغ السند وتاريخ الخصم.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/pay-run.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pay-run.test.mjs) (10)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m10"></a>

## M10 · تحويل المخزون وعهدة الفرع

**مُكتسَب** — تتحقق اختبارات التحويل من احتساب الباقي حتى للبند الذي لم يصرف منه شيء، وتراجع التحويل المتبقي. يوجد فحص خاص للتحويل السالب عند الإقفال.

[App.jsx · 5666](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5666) [wh-transfer-265.test.mjs · 20](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/wh-transfer-265.test.mjs#L20) [neg-transfer-272.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/neg-transfer-272.test.mjs)

**Odoo 18** — يفصل stock.picking تأكيد النقل عن إنجازه. طبقة المخزون المحاسبي مرتبطة بإتمام الحركة، وليست كل حركة داخلية مصدراً لأثر مالي متطابق.

[stock_picking.py · 1180](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_picking.py#L1180) [stock_picking.py · 1251](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_picking.py#L1251) [stock_move.py · 345](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/stock_move.py#L345)

**SAP** — تشرح إدارة الحركات أثر مستند المادة. وفي الشحن ترتبط حركة الخروج بالكمية المؤكدة. هذا لا يحدد معالجة كل تحويل داخلي.

[Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f) [Describing the Delivery and Shipping Process](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-the-delivery-and-shipping-process-step_b8c0ea01-ccac-4ff6-8ee7-8aeaddac72ac)

**قرار أو اختبار قبول** — أرسل ٢٠، استلم ١٨، وارفض واحدة واترك واحدة بالطريق. عرّف قبل الاختبار من يتحمل المرفوض. يجب أن تفسر أرصدة المصدر والوجهة والطريق والمرتجع جميع الوحدات العشرين في كل تاريخ.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/wh-transfer-265.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/wh-transfer-265.test.mjs) (10)، [tests/neg-transfer-272.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/neg-transfer-272.test.mjs) (7)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m11"></a>

## M11 · FIFO وتوقيت تكلفة المبيعات

**مُكتسَب** — في عينة الاختبار يشتري النظام ١٠ بسعر ٥٠ وعشراً بسعر ٧٠. صرف ١٢ ينتج ٦٤٠ مديناً في 5505 ضمن الجرد المستمر. في الطريقة الدورية يثبت التسليم حركة كمية بلا قيد فوري. تكلفة المبيعات النظرية بالمتوسط في المثال نفسه ٧٢٠، والفرق ٨٠ ناتج سياسة التقييم.

[App.jsx · 4864](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L4864) [App.jsx · 15625](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15625) [App.jsx · 15675](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15675) [so-flow-300.test.mjs · 96](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L96)

**Odoo 18** — يستخرج FIFO طبقات وارد مرشحة بحسب المنتج والشركة والدفعة عند تحديدها. ينشئ stock_account سطور القيد وفق بيانات الحركة المحاسبية.

[product.py · 376](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/product.py#L376) [stock_move.py · 554](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/stock_move.py#L554)

**SAP** — يفرق درس استلام المخزون بين الاستلام المقيم ومسار المصروف، ويشرح درس الشحن تحديث المخزون عند خروج البضاعة. لم يُستنتج منه أن FIFO هو الإعداد الافتراضي.

[Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f) [Describing the Delivery and Shipping Process](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-the-delivery-and-shipping-process-step_b8c0ea01-ccac-4ff6-8ee7-8aeaddac72ac)

**قرار أو اختبار قبول** — احتفظ بمرجع تكاليف الطبقات مع البيع. أعد آخر وحدتين بعد وصول دفعة بسعر ٩٠. وثّق أي طبقة يعكسها المرتجع قبل الحكم على قيمته. لا تستعمل آخر سعر شراء وحده معياراً.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/so-flow-300.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/so-flow-300.test.mjs) (29)

**المتابعة** — A02. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m12"></a>

## M12 · الصلاحية والدفعات وسلامة الغذاء

**مُكتسَب** — رتّبت fefoPick في اختبار محلي بتاريخ ١ فبراير ٢٠٢٦ دفعة منتهية في ١ يناير بكمية ٢ قبل أخرى تنتهي في أبريل. لطلب ٣ اقترحت ٢ من المنتهية و١ من الجديدة ووسمت المنتهية بوضوح. تظهر إشارة تحذير في الواجهة. لم يُنفّذ صرف فعلي، ولا يثبت الاختبار أن المسار النهائي يسمح به.

[App.jsx · 15886](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15886) [App.jsx · 15972](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15972) [App.jsx · 17653](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17653)

**Odoo 18** — ترتيب FEFO يستعمل تاريخ الإزالة ثم تاريخ الإدخال ثم المعرّف. هذه حقول تختلف عن تاريخ الانتهاء، والترتيب لا يضمن الحظر وحده.

[stock_quant.py · 24](https://github.com/odoo/odoo/blob/18.0/addons/product_expiry/models/stock_quant.py#L24) [stock_lot.py · 99](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_lot.py#L99)

**SAP** — درس حركات البضائع مرجع لتتبع الحركة. لم تُختبر سياسة حظر دفعة منتهية أو احتجاز جودة في SAP.

[Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f)

**قرار أو اختبار قبول** — اختبر بصورة مستقلة الصرف للبيع والتحضير والهدر. ينبغي استبعاد المنتهي من المقترح القابل للاستهلاك وإبقاؤه في مسار إتلاف موثق. اختبر انتقال تاريخ الرياض عند منتصف الليل ووحدة مجهولة الصلاحية.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — كشف الفحص اللاحق اختبارًا ضمن [المحاسبة](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/accounting.test.mjs) كان يتوقع اقتراح المنتهي. عُدّل هذا التوقع وأضيفت [حالات مستقلة](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/operations-audit.test.mjs). راجع M12 في المتابعة.

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m13"></a>

## M13 · تحضير المطبخ والإنتاج

**مُكتسَب** — تُحسب الاحتياجات والعجز وتكلفة الناتج. يرفض prodMoves العجز في المسار المقروء ويُصدر prod_out للخامات وprod_in للتحضير. يحدد السجل حسب نوع المستودع. لا تثبت هذه الدوال وحدها وجود جدولة آلات أو تحميل تكلفة عمالة.

[App.jsx · 16108](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16108) [App.jsx · 16122](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16122) [Production.jsx · 1](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/Production.jsx#L1)

**Odoo 18** — يختار mrp قائمة المواد مع مراعاة المنتج والشركة ونوع العملية. مراحل تأكيد الأمر وإنجازه منفصلة.

[mrp_bom.py · 362](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_bom.py#L362) [mrp_production.py · 1531](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_production.py#L1531) [mrp_production.py · 2122](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_production.py#L2122)

**SAP** — يعرض درس أوامر الإنتاج دورة الإنشاء والإطلاق وصرف المواد والتأكيد والاستلام وعلاقة التكلفة المخططة بالفعلية وقواعد التسوية.

[Processing Production Orders](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/production-order-processing_b61dc067-bab8-461e-aa8a-2331d7d04bf4)

**قرار أو اختبار قبول** — أدخل تكلفة خامات ٢٠٠ ريال لإنتاج مخطط ١٠ كغ وفعلي ٨. إذا حُمّلت كل التكلفة على الناتج تصبح الوحدة ٢٥. إن صُنّف فاقد مستقل بقيمة ٤٠ تصبح ٢٠. اختر المعالجة وفق سياسة الهدر ثم اختبرها. لا تجمع الطريقتين.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/accounting.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/accounting.test.mjs) (137)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m14"></a>

## M14 · جلسة المطعم والطاولة والفاتورة المقسمة

**مُكتسَب** — توجد اختبارات لعدد الأشخاص والنادل وتذاكر المطعم، ولتقسيم الفاتورة بالتساوي مع إبقاء التفصيل الداخلي. افحص تسوية كل جزء وحالة الطاولة بعد آخر دفع.

[pos-restaurant.test.mjs · 49](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-restaurant.test.mjs#L49) [pos-decisions-56.test.mjs · 37](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-decisions-56.test.mjs#L37) [possplit.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/possplit.test.mjs)

**Odoo 18** — يربط pos_restaurant الطلب بالطاولة ويفحص الطلبات المسودة أثناء المزامنة. إقفال الجلسة والتحقق منها وتوليد قيدها مسارات مستقلة.

[pos_order.py · 18](https://github.com/odoo/odoo/blob/18.0/addons/pos_restaurant/models/pos_order.py#L18) [pos_order.py · 32](https://github.com/odoo/odoo/blob/18.0/addons/pos_restaurant/models/pos_order.py#L32) [pos_session.py · 426](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_session.py#L426) [pos_session.py · 858](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_session.py#L858)

**SAP** — مسار الفوترة والتحصيل في المراجع يخص المبيعات العامة. لا تتوفر في العينة تجربة مقابلة لنقل الطاولة وتقسيم الحساب في منتج مطاعم من SAP.

[Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768) [Managing Customer Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-customer-payments_a450820a-8266-40ea-b571-247b89ce003d)

**قرار أو اختبار قبول** — قسّم ١٠٠ على ٣. تفحص ٣٣٫٣٣ + ٣٣٫٣٣ + ٣٣٫٣٤ أو توزيعاً مكافئاً. طابق أصل المبلغ والضريبة والخصم لكل جزء، ثم اعكس الجزء الأوسط واختبر بقاء الكميات الأصلية في تقارير المطبخ.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/pos-restaurant.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-restaurant.test.mjs) (10)، [tests/pos-decisions-56.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-decisions-56.test.mjs) (23)، [tests/possplit.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/possplit.test.mjs) (3)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m15"></a>

## M15 · الاسترجاع الجزئي وضريبة آخر جزء

**مُكتسَب** — تعيد posReturnRecheck قراءة فاتورة الأصل وفحص الإلغاء والكمية المتبقية وحالة إقفال الفرع. يغطي اختبار الباقي الضريبي توزيع ٣٫٩١ بين ١٫٩٦ و١٫٩٥. يُختبر آخر مرتجع أيضاً مع البنود المجانية والخصم.

[App.jsx · 13321](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13321) [App.jsx · 13331](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13331) [pos-return-exact-254.test.mjs · 16](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-return-exact-254.test.mjs#L16) [pos-return-recheck-253.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-return-recheck-253.test.mjs)

**Odoo 18** — يستقبل نموذج نقطة البيع بيانات الطلب لتحديث قائم أو إنشاء جديد. تجمع وحدة الضرائب تفاصيل التقريب. لا تثبت الدالتان تطابق قاعدة آخر جزء مع مُكتسَب.

[pos_order.py · 67](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_order.py#L67) [account_tax.py · 1986](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_tax.py#L1986)

**SAP** — يربط الدرس مستند الفوترة بالتحديث المالي. لم يثبت من هذه المادة من يتحمل بقية هللة في آخر مرتجع.

[Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)

**قرار أو اختبار قبول** — أرجع الصنف على مرحلتين من جهازين، ثم ألغِ مرتجعاً وأعده. طابق مجموع رد النقد والبطاقة وضريبة المرتجعات مع أصل الفاتورة بالهللة. افحص تكلفة الصنف والنقاط منفصلتين.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/pos-return-exact-254.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-return-exact-254.test.mjs) (7)، [tests/pos-return-recheck-253.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-return-recheck-253.test.mjs) (6)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m16"></a>

## M16 · تأخر المزامنة وإقفال يوم الفرع

**مُكتسَب** — توجد اختبارات تخزين محلي وصندوق إرسال، وحالات مراجعة مرتجع غير متصل. الإقفال اليومي يميّز مسودة ومرسلاً ومعتمداً ومرفوضاً. لا تعني حالة اليوم وحدها قفل دفتر الشهر.

[App.jsx · 13080](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13080) [App.jsx · 13099](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13099) [closing-report-core.js · 6](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/closing-report-core.js#L6) [pos-offline.test.mjs · 56](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-offline.test.mjs#L56) [closing-report-277.test.mjs · 36](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/closing-report-277.test.mjs#L36)

**Odoo 18** — توجد معالجة للطلبات القادمة من الواجهة والتحقق من الجلسة وتوليد القيود. لم يُختبر الاسترداد بعد انقطاع الشبكة في Odoo.

[pos_order.py · 67](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_order.py#L67) [pos_session.py · 426](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_session.py#L426)

**SAP** — يشرح درس الدفع أثر التحصيل على النقد والعميل، وهو معيار لمطابقة الإجمالي فقط. مدة العمل دون اتصال غير متحققة في SAP.

[Managing Customer Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-customer-payments_a450820a-8266-40ea-b571-247b89ce003d)

**قرار أو اختبار قبول** — بع ببطاقة خلال الانقطاع ثم أغلق اليوم من جهاز آخر وأعد الاتصال. المطلوب مستند واحد، وربط العملية بيومها أو بتسوية لاحقة مفسرة، وحالة استثناء يراها المدير. افصل فروق توقيت التحصيل عن عجز الصندوق.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/pos-offline.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-offline.test.mjs) (18)، [tests/closing-report-277.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/closing-report-277.test.mjs) (8)، [tests/concurrency.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/concurrency.test.mjs) (6)

**المتابعة** — A08. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m17"></a>

## M17 · الولاء وأثر النقاط على الإيراد

**مُكتسَب** — تغطي اختبارات الولاء القيمة الاسمية والقيمة الدفترية والاستبدال، ويراجع posReturnLoyDed النقاط المتعلقة برد المبلغ. لا يقاس التزام النقاط بعددها فقط.

[App.jsx · 13274](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13274) [App.jsx · 13363](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L13363) [loy-157.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/loy-157.test.mjs) [pos-return-exact-254.test.mjs · 41](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-return-exact-254.test.mjs#L41)

**Odoo 18** — تتضمن برامج الولاء قواعد ومكافآت افتراضية حسب نوع البرنامج. لم أتحقق من مطابقة القيد المالي للنقاط.

[loyalty_program.py · 229](https://github.com/odoo/odoo/blob/18.0/addons/loyalty/models/loyalty_program.py#L229)

**SAP** — تناول المرجع المبيعات والفوترة، ولم يثبت منه قيد التزام مكافآت العملاء أو تكافؤ برامج الولاء.

[Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)

**قرار أو اختبار قبول** — اكتسب نقاطاً ثم استبدل نصفها وأرجع جزءاً من الفاتورة الأصلية. طابق حركة عدد النقاط وحركة قيمتها الدفترية كلّاً على حدة، وأظهر تسوية أي رصيد سالب وفق السياسة.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/loy-157.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/loy-157.test.mjs) (4)، [tests/pos-return-exact-254.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/pos-return-exact-254.test.mjs) (7)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m18"></a>

## M18 · الضريبة وإقفال الإقرار

**مُكتسَب** — يختبر vat-151 إقفال رصيد ١٥٠ ثم ظهور فاتورة متأخرة بقيمة ضريبة ٣٠٠. في الربع اللاحق يتوقع الاختبار ١٠٠٠ − ٣٠٠ − ١٥٠ = ٥٥٠. هذا فحص حساب السيناريو في البرنامج ولا يمثل رأياً ضريبياً في جواز التصحيح.

[App.jsx · 20924](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L20924) [vat-151.test.mjs · 7](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/vat-151.test.mjs#L7) [taxplus-152.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/taxplus-152.test.mjs)

**Odoo 18** — توجد آلية لتقريب تفاصيل الضرائب وتاريخ قفل ضريبي مستقل للشركة.

[account_tax.py · 1986](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_tax.py#L1986) [company.py · 79](https://github.com/odoo/odoo/blob/18.0/addons/account/models/company.py#L79)

**SAP** — تشرح الفوترة تحديث الحسابات عند الحفظ. لم يُفحص إقرار سعودي حقيقي في SAP أو Odoo.

[Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)

**قرار أو اختبار قبول** — طابق أصل الإقرار وسجل الفواتير والتعديلات السابقة وحركة حسابات الضريبة. عند إضافة فاتورة متأخرة تحقق من إدراج أثرها مرة واحدة ومراجعة طريقة التصحيح حسب القواعد السارية.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/vat-151.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/vat-151.test.mjs) (2)، [tests/taxplus-152.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/taxplus-152.test.mjs) (4)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m19"></a>

## M19 · الفاتورة الإلكترونية السعودية

**مُكتسَب** — توجد مراحل حجز المعرّف وختم الوثيقة وتطبيق نتيجة الإرسال. NETWORK ينقل الحالة إلى الانتظار في applyResult. يميز عميل الاتصال انتهاء المهلة مع نتيجة غير محسومة في الإبلاغ والاعتماد. نجاح التوقيع لا يثبت قبول الهيئة.

[chain.js · 36](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/zatca/chain.js#L36) [chain.js · 57](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/zatca/chain.js#L57) [api.js · 37](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/zatca/api.js#L37) [api.js · 56](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/zatca/api.js#L56) [zatca-timeout-289.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/zatca-timeout-289.test.mjs)

**Odoo 18** — تفرّق وحدة l10n_sa_edi بين الإبلاغ للمبسطة والاعتماد في المسار الآخر وتفحص رد الاعتماد.

[account_edi_format.py · 110](https://github.com/odoo/odoo/blob/18.0/addons/l10n_sa_edi/models/account_edi_format.py#L110) [account_edi_format.py · 154](https://github.com/odoo/odoo/blob/18.0/addons/l10n_sa_edi/models/account_edi_format.py#L154)

**SAP** — المرجع العام يغطي المستند المالي فقط. لم يتحقق منتج التوطين أو إصدار الموصل أو ترخيصه أو نجاحه في اختبار الهيئة.

[Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)

**قرار أو اختبار قبول** — حاكِ وصول الطلب وانقطاع الرد ثم عودة الاتصال. افحص ثبات المعرّف والتجزئة وتاريخ المحاولة والرد النهائي وأهلية تسليم الفاتورة. لا تعِد إصدار مستند جديد لمجرد غياب الرد.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/zatca-timeout-289.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/zatca-timeout-289.test.mjs) (11)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m20"></a>

## M20 · الأصول والإهلاك ومطابقة السجل

**مُكتسَب** — يبدأ حساب الإهلاك من شهر الجاهزية عند توفيره. تحسب faStateAt المجمع والهبوط قبل سريان المراجعة. يغطي اختبار الفئات حالة قيد يدوي على 1701 خارج سجل الأصل.

[App.jsx · 18283](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18283) [App.jsx · 18290](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18290) [fa-162.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/fa-162.test.mjs) [fa-164.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/fa-164.test.mjs)

**Odoo 18** — فُحص الترحيل العام للأستاذ. لم أفحص حزمة إدارة الأصول في Odoo Enterprise، فلا يمكن الحكم على خصائصها التفصيلية من هذا الملف.

[account_move.py · 5121](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py#L5121)

**SAP** — تؤكد SAP أن لكل أصل فئة ترتبط بتحديد حساباته وضوابطه. ويبيّن درس الدفاتر لماذا قد تتباين القيمة باختلاف قاعدة القياس.

[Managing Asset Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-asset-accounting_cc7a08b6-0689-452e-892b-4b74e4566194) [Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)

**قرار أو اختبار قبول** — اشترِ فرناً في يناير وجهّزه في مارس. غيّر العمر في يوليو واختبر ثبات الماضي ومجموع القيم المستقبلية. سجّل مبلغاً اختبارياً خارج سجل الأصول وتحقق من ظهور فرق قابل للتتبع برقم القيد.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/fa-162.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/fa-162.test.mjs) (9)، [tests/fa-164.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/fa-164.test.mjs) (4)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m21"></a>

## M21 · العملات والربحية عبر الفروع

**مُكتسَب** — تعالج fxRevalRows تقييم الأرصدة وتختبر الحالات أثر دفعة جزئية وعكس فرق في بداية الشهر التالي. توجد اختبارات لأبعاد القسم والفرع. وجود العملة هنا لا يثبت أن كل مسار دمج يراجع العملة.

[App.jsx · 3770](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L3770) [fx-reval.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/fx-reval.test.mjs) [dept-dim.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/dept-dim.test.mjs) [ledger-branch.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/ledger-branch.test.mjs)

**Odoo 18** — تعالج شروط الدفع عملة المستند والشركة. تعيد نماذج التوزيع التحليلي توزيعاً من القواعد المطابقة.

[account_payment_term.py · 171](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_payment_term.py#L171) [analytic_distribution_model.py · 61](https://github.com/odoo/odoo/blob/18.0/addons/analytic/models/analytic_distribution_model.py#L61)

**SAP** — توضح المحاسبة الإدارية ربط التكلفة بمراكزها. يخص مفهوم الدفاتر المتوازية اختلاف أسس القياس، وهو مغاير لعرض العملة أو الفرع.

[Managing General Ledger Accounting: Integration Aspects](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting-integration-aspects_d594a794-f06f-419c-b943-a483e3523536) [Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)

**قرار أو اختبار قبول** — على فاتورة ١٠٠٠ وحدة أجنبية مسدد منها ٤٠٠ وعند تغير السعر بمقدار ٠٫١٠ يكون فرق الرصيد المفتوح ٦٠ بالعملة المحلية، قبل أي فروق أخرى. اختبر العكس في الشهر التالي ثم السداد النهائي وتوزيع المسؤولية على الفروع.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/fx-reval.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/fx-reval.test.mjs) (3)، [tests/dept-dim.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/dept-dim.test.mjs) (9)، [tests/ledger-branch.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/ledger-branch.test.mjs) (7)

**المتابعة** — A07. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m22"></a>

## M22 · الرواتب والإجازات وتسجيل المصروف

**مُكتسَب** — يحتوي المحرك مسار استحقاق وخطة آلية ومعالجة تكميلية. يغطي اختبار فجوة الرواتب أن السلوك الافتراضي في السيناريو تذكير لا ترحيل. اختبارات الإجازات تفحص العودة المبكرة والمتأخرة وتوثيق المنفذ.

[App.jsx · 9522](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L9522) [App.jsx · 9541](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L9541) [App.jsx · 9608](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L9608) [payroll-gap-250.test.mjs · 34](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/payroll-gap-250.test.mjs#L34) [hr-leave-flow.test.mjs · 14](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/hr-leave-flow.test.mjs#L14)

**Odoo 18** — فُحص اعتماد الإجازة وإرسال واعتماد كشوف المصروف. لم يُفحص محرك مسير رواتب سعودي مقابل.

[hr_leave.py · 1027](https://github.com/odoo/odoo/blob/18.0/addons/hr_holidays/models/hr_leave.py#L1027) [hr_expense_sheet.py · 586](https://github.com/odoo/odoo/blob/18.0/addons/hr_expense/models/hr_expense_sheet.py#L586)

**SAP** — تصف دورة الرواتب مراحل الإصدار والحساب ومراجعة أخطاء الموظفين والتصحيح ثم إنهاء التشغيل. لا يشكل ذلك توثيقاً لنسب التأمينات في بلد معين.

[Processing Payroll and Posting Payroll Results to Finance](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/processing-payroll-and-posting-payroll-results-to-finance_ba921e50-9775-43d5-9032-70498c0f33a0)

**قرار أو اختبار قبول** — اختبر غياباً مصححاً بعد اعتماد المسير. احتفظ بالأصل ومرحلة التصحيح والمبلغ التكميلي. طابق إجمالي الالتزام مع مبالغ الموظفين مع إخفاء التفاصيل عن مدير الفرع غير المخوّل. اختبر إعادة التشغيل وتأكد من عدم مضاعفة الاستحقاق.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/payroll-gap-250.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/payroll-gap-250.test.mjs) (21)، [tests/hr-leave-flow.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/hr-leave-flow.test.mjs) (4)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m23"></a>

## M23 · الاعتماد السابق للترحيل والدفعات المقدمة

**مُكتسَب** — تغطي اختبارات فواتير المورد فصل المسودة عن المخزون وكشف المورد، واعتماد شخص آخر وحد المبلغ. وتختبر الدفعات المقدمة تحديد الموردين أصحاب الأرصدة المدينة وإعادة عرضها في المركز المالي.

[App.jsx · 5900](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5900) [App.jsx · 5979](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5979) [apappr-173.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/apappr-173.test.mjs) [apadv-172.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/apadv-172.test.mjs)

**Odoo 18** — للمشتريات مستند أمر وفاتورة. يبين نموذج المصروفات فصل الإرسال والاعتماد في ذلك المسار، ولا يُستنتج منه حد اعتماد فواتير مورد تلقائي.

[purchase_order.py · 662](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py#L662) [hr_expense_sheet.py · 586](https://github.com/odoo/odoo/blob/18.0/addons/hr_expense/models/hr_expense_sheet.py#L586)

**SAP** — يفرق التحقق من الفاتورة بين إظهار الفرق وحظر الدفع بحسب الضبط. يتحرك حساب تسوية المورد مع الأستاذ.

[Managing Invoices](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-invoices_fe0e5798-20aa-4b6e-aa82-fe7279f48265) [Managing Accounts Payable](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-accounts-payable_dcb7da7b-c24c-48d9-8b12-73c44bb6e988)

**قرار أو اختبار قبول** — إذا كان الحد ١٠٠٠ فاختبر ٩٩٩٫٩٩ و١٠٠٠ و١٠٠٠٫٠١، ثم افحص تغيير المبلغ بعد الاعتماد. لا تخصم دفعة مقدمة لمورد من رصيد مورد آخر عند عرض المطلوبات.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/apappr-173.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/apappr-173.test.mjs) (3)، [tests/apadv-172.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/apadv-172.test.mjs) (2)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m24"></a>

## M24 · تخفيض المخزون وصافي القيمة القابلة للتحقق

**مُكتسَب** — تغطي اختبارات nrv الأثر بعد الاعتماد في 5508 و1690، ومنع تجاوز رصيد المخصص عند العكس. يفحص nrvApprove الحالة وهوية المعتمد قبل تحديث السجل.

[App.jsx · 5882](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5882) [App.jsx · 5893](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5893) [nrv-174.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/nrv-174.test.mjs)

**Odoo 18** — مرجع طبقات التكلفة يخص تكلفة الوارد، ولا يكفي وحده لإثبات وجود مسار اعتماد مخصص انخفاض مطابق.

[product.py · 376](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/product.py#L376)

**SAP** — يميز الدرس بين القيد على دفاتر متعددة وقيد دفتر بعينه. لم يُختبر نموذج مقابل لانخفاض مخزون المطاعم.

[Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)

**قرار أو اختبار قبول** — تكلفة ٩٠٠ وصافي قابل للتحقق ٧٥٠ ينتجان فرق ١٥٠ بافتراض سياسة المقارنة على الصنف. راجع مستند التسعير، ثم اختبر محاولة عكس ١٦٠. افصل أثر الهدر المادي عن المخصص لتجنب احتساب الخسارة مرتين.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/nrv-174.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/nrv-174.test.mjs) (3)

**المتابعة** — لم يُربط بتعديل مستقل في الدفعتين. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.

<a id="m25"></a>

## M25 · التقارير والاحتياطيات ومطابقة القوائم

**مُكتسَب** — تفصل الدوال بين حساب الربح واقتراح الاحتياطي والتحقق والاعتماد. يختبر rsv-169 غياب التفعيل دون نسبة وسند، واحتساب الحد وقائمة التغيرات. لا يمثل محتوى الاختبار تحديداً لنسبة قانونية واجبة.

[App.jsx · 18462](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18462) [App.jsx · 18469](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18469) [App.jsx · 18475](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18475) [App.jsx · 18487](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L18487) [rsv-169.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/rsv-169.test.mjs) [equity-statement.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/equity-statement.test.mjs)

**Odoo 18** — يتوفر توزيع تحليلي من النماذج المطابقة وترحيل للقيود. لم يُفحص تقرير تغيّر حقوق ملكية سعودي أو احتياطي نظامي في Odoo.

[analytic_distribution_model.py · 61](https://github.com/odoo/odoo/blob/18.0/addons/analytic/models/analytic_distribution_model.py#L61) [account_move.py · 5121](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py#L5121)

**SAP** — يميز المرجع بين الأستاذ العام والمحاسبة الإدارية وتسجيل قيم مختلفة حسب الدفتر.

[Managing General Ledger Accounting: Basic Functions](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting_d320f1f2-a708-4f7c-9c4d-872ceea3b6a2) [Managing General Ledger Accounting: Integration Aspects](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting-integration-aspects_d594a794-f06f-419c-b943-a483e3523536) [Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)

**قرار أو اختبار قبول** — صالح رصيد أول الفترة مع الربح وحركات الملاك والتوزيعات والاحتياطيات. إذا كان التحويل داخلياً بين حسابين ضمن حقوق الملكية، يجب تفسير أي تغير في مجموعها. اختبر أن إعادة عرض التقرير لا تنشئ قيداً.

**اختبارات مرتبطة وعدد الحالات الناجحة في كل ملف** — [tests/rsv-169.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/rsv-169.test.mjs) (3)، [tests/equity-statement.test.mjs](https://github.com/altaifaloula-del/daily/blob/043c3cf00abc255780580a3caf7349f8f25ad471/tests/equity-statement.test.mjs) (4)

**المتابعة** — A07. يلزم توثيق نتيجة سيناريو القبول أعلاه قبل إغلاقه.
