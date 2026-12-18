# ملخص المسارات الثمانية في الدراسة الأولى

لقطة تاريخية من v56.345. راجع [السجل التفصيلي](MECHANISMS.md) للتغييرات اللاحقة.

## حدود الدليل

المراجعة تخص فرع main عند [a61b58b](https://github.com/altaifaloula-del/daily/commit/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4). يذكر [الدليل](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/README.md) v47.2 وفرع تطوير آخر، ويسجّل [ملف الحزمة](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/package.json#L3) 56.345.0. يوصى باستخراج رقم الإصدار ومعرّف البناء آلياً وعرضهما في شاشة الدعم. إصدار الإنتاج غير معلوم.

راجعت ملفات محددة في كود Odoo العام على فرع 18.0 دون تشغيله. مرجع SAP هو [دورة SAP الرسمية للعمليات المتكاملة](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap-business-suite). تثبت عناوين دروسها نطاق العمليات عبر SAP Business Suite فقط. لا تثبت توافر كل وظيفة في ترخيص S/4HANA بعينه أو تطابق قواعدها. لم تُختبر بيئة SAP. لا تصح مقارنة سرعة الأنظمة أو تكلفتها أو منحها درجات من هذه الأدلة.

## بنية مُكتسَب

تتضمن App.jsx منطقاً مشتركاً للمبيعات والإنتاج. تستخدم شاشات mods وحدات متخصصة مثل je-core.js وbank-core.js. يبني ملف [اختبار المحرك](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/build-engine.mjs#L104) حزمة من النواة بواسطة esbuild. يصف الدليل تخزين Firestore ومسار تخزين محلي للتجربة وخادم Express. لا تحدد هذه البنية وحدها مسار البيانات المستخدم في الإنتاج.

## ١. من عرض السعر إلى الفاتورة

**مُكتسَب** — يشترط تشغيل المسار تفعيل soFlow وربط البنود بالأصناف ومسار العروض. فصل مسجّل الموافقة عن المسلّم خيار مستقل. في عينة الاختبار يسلّم المستخدم ٦ من ١٠، فيسمح النظام بفوترة الست مع وحدة خدمة ويرفض تسليم ٥ إضافية لأن المتبقي ٤.
[App.jsx#L17214](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17214) • [tests/so-flow-300.test.mjs#L113](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L113)

**Odoo 18** — [يحسب sale_stock الكمية المسلّمة من حركات المخزون.](https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order_line.py#L194)

**SAP** — تغطي دورة Lead-to-Cash ما قبل البيع وإدارة أوامر البيع.

**اختبار القرار المقترح** — أعد السيناريو من جهازين للفرع نفسه. طابق رقم التسليم مع حركة واحدة وتأكد من بقاء ٤ بعد إعادة إرسال الطلب ذاته.

## ٢. التقييم والتكلفة

**مُكتسَب** — تختبر عينة FIFO صرف ١٢ وحدة من طبقتين، ١٠ × ٥٠ + ٢ × ٧٠ = ٦٤٠، وتتحقق من مدين الحساب 5505. تختبر الطريقة الدورية حركة كمية بلا قيد عند التسليم.
[tests/so-flow-300.test.mjs#L96](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L96)

**Odoo 18** — [توجد دالة مستقلة لاستهلاك طبقات FIFO.](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/product.py#L376)

**SAP** — تشمل الدورة تكامل الأستاذ العام مع العمليات، ولم أتحقق من طريقة تقييم سعودية بعينها.

**اختبار القرار المقترح** — نفّذ مرتجعاً جزئياً بعد تغيّر سعر الشراء وطابق تكلفة المرتجع مع تكلفة التسليم الأصلية وسياسة المنشأة.

## ٣. من الشراء إلى السداد

**مُكتسَب** — دمج الأوامر يحتاج mergeInv=true. يفحص pmCheck وحدة المورد والفرع والاعتماد ووجود استلام غير مفوتر وعدم وجود فرق سعر معلّق. لا يفحص العملة صراحةً داخل هذه الدالة. لا يثبت ذلك إمكان خلط العملات على مستوى التطبيق.
[po-merge-core.js#L64](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/po-merge-core.js#L64) • [mods/inv/Suppliers.jsx#L901](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/Suppliers.jsx#L901) • [tests/po-merge-328.test.mjs#L68](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/po-merge-328.test.mjs#L68)

**Odoo 18** — [مفتاح تجميع الفواتير يشمل الشركة والشريك والعملة.](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py#L701)

**SAP** — تفصل Source-to-Pay بين إدارة أوامر الشراء والفواتير والمدفوعات.

**اختبار القرار المقترح** — تحقق أولاً من العملات المسموحة للمورد. إذا تعددت، جرّب دمج أمرين مختلفي العملة، واشترط الفصل أو التحويل الموثّق. احتفظ بقيد الفرع.

## ٤. القيد والتسوية البنكية

**مُكتسَب** — يفحص jeLinesErr وجود حساب وصحة المبلغ ومنزلتين عشريتين وعدم جمع المدين والدائن في سطر، ثم يوازن بالهللة. يشترط brSaveErr سبباً من ثلاثة أحرف عند فرق يتجاوز 0.009، ويخضع استدعاؤه عند الحفظ لإعداد brOn.
[je-core.js#L7](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/je-core.js#L7) • [bank-core.js#L67](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L67) • [mods/acct/Accounting.jsx#L826](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/acct/Accounting.jsx#L826)

**Odoo 18** — [يتحقق محرك account.move من توازن القيود.](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py#L2512)

**SAP** — تغطي Record-to-Report الأستاذ العام والذمم والأصول والدفاتر المتوازية.

**اختبار القرار المقترح** — تتبّع فرق هللة من شاشة البنك حتى اعتماد التسوية. اختبر استيراد القيد نفسه ومقارنة ضوابطه بالإدخال اليدوي. لا يكفي اتزان القيد لإثبات صحة تصنيفه.

## ٥. نقطة البيع وإقفال الفرع

**مُكتسَب** — يعرض تقرير الإقفال حالات المسودة والإرسال والاعتماد والرفض، ويختبر الفرز حسب الفرع والفترة والصلاحية. حالة التقرير وحدها لا تثبت إقفال الفترة المالية.
[closing-report-core.js#L6](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/closing-report-core.js#L6) • [tests/closing-report-277.test.mjs#L36](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/closing-report-277.test.mjs#L36)

**Odoo 18** — [يفصل بين بدء رقابة الإقفال والتحقق من جلسة نقطة البيع.](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_session.py#L390)

**SAP** — المقابل الموثق على مستوى المبيعات والتسجيل المالي. لم يتحقق تكافؤ جلسات المطاعم.

**اختبار القرار المقترح** — طابق إجمالي كل وسيلة دفع مع الجلسات والمرتجعات والإيداع البنكي، ثم اختبر وصول عملية دون اتصال بعد اعتماد اليوم.

## ٦. الإنتاج في المطبخ

**مُكتسَب** — تحسب prodCheck العجز والتكلفة. ترفض prodMoves النقص وتنتج حركات صرف للخامات وإضافة للتحضير وتختار سجل الفرع أو المركزي.
[App.jsx#L16108](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16108) • [mods/inv/Production.jsx](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/Production.jsx)

**Odoo 18** — [توجد عملية إتمام أمر التصنيع في mrp.](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_production.py#L2122)

**SAP** — تشمل Design-to-Operate معالجة أوامر الإنتاج.

**اختبار القرار المقترح** — قارن كمية الوصفة بالعائد الفعلي وسجّل الهدر منفصلاً. طابق تكلفة الخامات مع تكلفة الناتج والهدر قبل طلب تخطيط إنتاج أوسع.

## ٧. الموارد البشرية

**مُكتسَب** — يتناول اختبار الإجازة المباشرة المبكرة والمتأخرة وأثر التأخر على الرصيد وتتبع منفّذ الإجراء.
[tests/hr-leave-flow.test.mjs#L14](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/hr-leave-flow.test.mjs#L14)

**Odoo 18** — [توجد عملية اعتماد للإجازة.](https://github.com/odoo/odoo/blob/18.0/addons/hr_holidays/models/hr_leave.py#L1027)

**SAP** — تتناول Recruit-to-Retire معالجة الرواتب وترحيل النتائج إلى المالية.

**اختبار القرار المقترح** — تحقق من عدم خصم التأخر مرتين عند إعادة احتساب المسير، وطابق مجموع صافي الرواتب مع قيد الالتزام دون عرض تفاصيل الأفراد.

## ٨. الفوترة السعودية

**مُكتسَب** — توجد اختبارات لتقريب الضريبة وتجزئة الفاتورة والتحقق من التوقيع. الاختبارات المحلية لا تثبت قبول هيئة الزكاة والضريبة والجمارك لفواتير الإنتاج.
[zatca/invoice.js](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/zatca/invoice.js) • [tests/zatca.test.mjs](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/zatca.test.mjs)

**Odoo 18** — [تعلن وحدة التوطين السعودية التكامل مع ZATCA.](https://github.com/odoo/odoo/blob/18.0/addons/l10n_sa_edi/__manifest__.py#L20)

**SAP** — لم يثبت من المرجع العام نطاق التوطين السعودي أو ترخيصه.

**اختبار القرار المقترح** — في بيئة الهيئة التجريبية احتفظ بمعرّف الفاتورة ونتيجة الإرسال بعد إخفاء البيانات الحساسة. أعد المحاولة بعد انقطاع الاتصال وتحقق من عدم تكرار المستند.

## ترتيب التنفيذ المقترح

<div class="section">

١. ثبّت نسخة التشغيل وسجّل إعدادات كل فرع، خصوصاً الجرد وفصل المهام والبيع دون اتصال. يختبر [ملف البيع دون اتصال](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/pos-offline.test.mjs#L56) أن الميزة تحتاج تفعيلاً صريحاً.
٢. اجمع مراجع الطلب والتسليم والفاتورة والتحصيل والقيد في عرض واحد على غرار تتبّع العمليات. افحص الواجهات الحالية أولاً لتفادي تكرار الموجود. معيار القبول أن يستطيع المراجع تفسير الفرق حتى مستوى البند والفرع.
٣. اختبر دورة كاملة في فرع تجريبي ثم فرعين متزامنين. أنشئ تقرير استثناءات للتسليم غير المفوتر وفروق الدفع وحركات المخزون دون مرجع. لا تنتقل للتعميم حتى تُفسّر الفروق وتُعتمد الاستثناءات.

</div>
