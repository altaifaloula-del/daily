# أدلة الدراسة الأصلية

[سجل المقارنات والتحديثات اللاحقة](MECHANISMS.md)

هذه لقطة تاريخية قبل الإصلاحات. أرقام الأسطر وحالات الفشل والخطة تخص v56.345. الإشارات إلى المرفقات تخص حزمة الدراسة الأصلية المنفصلة. للاختبارات المعادة راجع [النتائج المحددة بالإصدار](MECHANISM_TESTS.md).

## ما الذي شمله الفحص؟

النسخة المرجعية هي `a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4`. يتطابق رقم التطبيق v56.345 مع 56.345.0 في الحزمة، ويشير ملف التعريف إلى v47.2 وفرع تطوير مختلف. لا يمكن استنتاج نسخة الإنتاج من هذه البيانات. لم أعدّل فرعاً أو أكتب في قاعدة بيانات منشأة.

[App.jsx · 6114](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L6114) [package.json · 3](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/package.json#L3) [README.md · 3](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/README.md#L3)

**التنفيذ المباشر** شمل اختبارات المستودع محلياً، وسيناريوهات مستقلة تستدعي دوال المحرك الفعلية. العينة مصطنعة، ولا تتضمن حسابات عملاء. معاملات الواجهة التي استُبدل فيها الحفظ موضحة صراحة. لم تُختبر شبكة فروع حقيقية أو صلاحيات نشر أو ربط الهيئة الفعلي.

**المقارنة** تستند إلى ملفات مصدر من فرع Odoo 18.0 و١٦ درساً رسمياً من SAP. لكل جانب رابط مستقل. قُرئت المراجع دون تشغيل Odoo أو SAP. بعض دروس SAP تشمل تطبيقات متكاملة مثل حلول الموارد البشرية وإدارة المستودعات. كل بند يتناول السلوك الموصوف فقط، ولا يضمن توفره برخصة معينة أو في نسخة سعودية محددة.

تؤكد الاختبارات سلوك المسارات المختبرة. اختبار واجهة يستند إلى البحث عن نص في الملف يثبت وجود ذلك النص فقط. لم تُستخدم أعداد الملفات لترتيب المنتجات أو قياس التغطية البرمجية. تُعرَض المسائل غير المحسومة في صورة اختبارات قبول، ولا يُستنتج غياب خاصية من عدم العثور عليها.

## ١. مبلغ الشحن المرحّل قد يتجاوز مبلغ المستند

**الحالة مؤكدة محلياً في محرك القيود.** تقتضي إعادة الإنتاج تشغيل التحميل في الجرد المستمر، واختيار فاتورة شحن موجبة وربطها بحركات استلام. أنشأت لكل سطر صنفاً وحركة شراء بكمية واحدة وتكلفة ١٠ ريالات ثم فاتورة خدمة في تاريخ لاحق، واستخرجت الاستلامات عبر `landedReceipts` وشغلت `landedAlloc` ثم `landedEvents` و`buildAccounting`. قرأت الطرف الدائن من القيد `lnd:f1` مباشرة.

<div class="wrap">

| أسطر متساوية | مبلغ المصدر بالريال | عدد أحداث التكلفة الحالية | الدائن الحالي | الفرق | الدائن مع البديل |
|--------------|---------------------|---------------------------|---------------|-------|------------------|
| 4            | 0.02                | 3                         | 0.03          | 0.01  | 0.02             |
| 6            | 0.03                | 5                         | 0.05          | 0.02  | 0.03             |
| 10           | 0.05                | 9                         | 0.09          | 0.04  | 0.05             |
| 100          | 0.50                | 99                        | 0.99          | 0.49  | 0.50             |
| 4            | 100.02              | 4                         | 100.02        | 0.00  | 100.02           |
| 3            | 1.00                | 3                         | 1.00          | 0.00  | 1.00             |

في مثال ٤ أسطر وهللتين، نصف هللة لكل سطر. التقريب يعطي أربع هللات. تُحمّل الدالة فرق التقريب البالغ سالب هللتين على سطر واحد، فيصير توزيعه سالب هللة وتبقى ثلاثة أسطر بهللة. مجموع التوزيع صحيح جبرياً. يتجاهل محرك التكلفة والقيد السطر السالب ويجمع الموجب وحده، فتنتقل ثلاث هللات من المصروف عوضاً عن هللتين. ظل الطرفان متساويين في كل الأمثلة الستة. في حالة ١٠٠ سطر بلغت الزيادة ٤٩ هللة.

في شبكة ٤٩ حجماً من سطرين إلى ٥٠ سطراً و٢٠٠ مبلغ من هللة إلى ريالين، تطابق مجموع التوزيع الأولي مع الأصل في ٩٨٠٠ حالة. ظهرت حصة سالبة في ٢٥٠٧ حالات. هذا عدد حالات حدّية متساوية الأوزان، ولا يمثل نسبة خطأ الفواتير الفعلية. اختبرت الترحيل النهائي لست حالات فقط. ضبط المقارنة عند ١٠٠٫٠٢ ريال على أربعة أسطر يوضح أن الفرق لا يظهر في كل توزيع.

[App.jsx · 15749](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15749) [App.jsx · 15756](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15756) [App.jsx · 15780](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15780) [App.jsx · 15823](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15823) [App.jsx · 4890](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L4890) [LandedCost.jsx · 27](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/LandedCost.jsx#L27) [landed-cost-131.test.mjs · 36](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/landed-cost-131.test.mjs#L36)

### المقارنة والأثر

في [stock_landed_cost.py · 280](https://github.com/odoo/odoo/blob/18.0/addons/stock_landed_costs/models/stock_landed_cost.py#L280) يوفّر Odoo توزيعاً بالكمية والوزن والحجم والتساوي والتكلفة السابقة. يجمع فرق التقريب في آخر معرّف تعديل عند السطر ٣٠٨. لا يكفي استنساخ هذه الآلية لضمان عدم ظهور سطر سالب. في SAP يشرح [Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f) دور استلام المخزون المقيم والحساب الوسيط، ويشرح [Managing Invoices](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-invoices_fe0e5798-20aa-4b6e-aa82-fe7279f48265) كيف تقارن الفاتورة بالطلب والاستلام. لم أتحقق من خوارزمية توزيع كسور تكلفة الشحن في SAP.

**التوصية المحاسبية** — طابق قيمة التحميل المعتمدة مع مجموع الحصص، ثم مجموع الحصص المنقولة للأحداث، ثم دائن القيد. افصل المدين المتبقي بالمخزون عن حصة الاستهلاك 5501. قد يختلف ما بقي في المخزون باختلاف الصرف قبل تاريخ التحميل. لا تُنسب الزيادة كلها إلى المخزون قبل فحص هذه القسمة.

**البديل المختبَر** — احسب بالهللة الصحيحة. خذ الجزء الصحيح من كل حصة ثم وزع الهللات الباقية على أكبر البواقي الكسرية، مع كسر التعادل بمعرّف ثابت. في ١٩٦٠٠ حالة متساوية ومتفاوتة الأوزان تحققت من حفظ الإجمالي وعدم السالب وثبات حصة المعرّف عند عكس الترتيب. أعيد تمرير نتائج البديل للمحرك في الأمثلة الستة. ملف allocation.mjs مرجع مستقل يحتاج تحويل الأوزان العشرية إلى مقياس صحيح مشترك ومراجعة مستقلة قبل دمجه.

<div class="check">

**قبل معالجة أرصدة سابقة** استخرج فقط الفواتير الفعالة ذات التحميل. أظهر رقم الفاتورة وتاريخها وحصصها السالبة ومبلغها وقيمة القيد والفرق والمستودع والفترة. استبعد المستندات الملغاة والتكرارات. راجع التصحيح مع المحاسب عبر مستند معتمد في فترة مسموحة واحفظ رابط الأصل. لم تُعدّل قيود تاريخية.

## ٢. التسليم الجزئي وإعادة الإرسال

استعملت أمر بيع لكمية ١٠ مع بند خدمة منفصل. لكل كمية مسلّمة من ١ إلى ١٠، غيّرت المفوتر من صفر إلى المسلّم، ثم المرتجع من صفر إلى المسلّم غير المفوتر. في ٢٨٥ حالة كان المتبقي للتسليم = ١٠ − المسلّم + المرتجع، والمتاح للفوترة = المسلّم − المفوتر − المرتجع. رفض المحرك ٦٥ محاولة إرجاع فوق المتاح و٦٥ محاولة تسليم تتجاوز الطلب بوحدة. هذه المجموعة تخص مرتجع إذن قبل الفوترة، ولا تحل محل اختبار الإشعار الدائن بعد الفوترة.

عند تسليم ٦ من نسخة أولية ثم محاولة تسليم ٦ أخرى من النسخة المحدثة رُفضت الثانية. عند تخطيط الطلبين من النسخة الأصلية نجح كل تخطيط منفرداً. إعادة الحساب بعد القراءة الحديثة مهمة، لكنها لا تحسم التكرار إذا اتسعت الكمية للطلبين.

**ثلاث وحدات مرتين** — رفض المحرك معرّف إذن مستخدماً من قبل. تفحص الشاشة الطلب قبل الحفظ وتستدعيه ثانية داخل الحفظ، ولا تضيف إلى خياراتها معرّف الإذن. عند استدعاء المحرك مرتين بخيارات الشاشة نفسها، من أحدث نسخة في كل مرة، ظهرت نتيجتان بمعرّفين مستقلين ومجموع ٦ وباقٍ ٤. قد يكون تسليمان متتابعان مقصودين، ومن هنا ضرورة معرّف المحاولة الذي يفرّق بين إعادة الإرسال وبين طلب جديد.

[App.jsx · 17272](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17272) [App.jsx · 17298](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17298) [App.jsx · 17334](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17334) [SalesOrders.jsx · 33](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/pos/SalesOrders.jsx#L33) [SalesOrders.jsx · 112](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/pos/SalesOrders.jsx#L112) [so-flow-300.test.mjs · 113](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/so-flow-300.test.mjs#L113)

**فحص واجهة معزول في Chromium** — شغّلت مكوّن SalesOrders الفعلي داخل صفحة اختبار مع أمر من بيانات الاختبار وحددت الكمية ٣. استُبدلت دالة الحفظ بطابور في الذاكرة ينتظر ٣٥٠ مللي ثانية ثم يطبق التعديل على الحالة الأحدث. في محاولات النقر بالمؤشر لم يكتمل قياس موثوق. في التجربة القابلة للإعادة فُعّل زر الحفظ برمجياً عبر DOM مرة ثم مرتين متتاليتين في جلستين مستقلتين. نتج عن الأولى استدعاء حفظ واحد وإذن واحد وثلاث وحدات، وعن الثانية استدعاءان وإذنان وست وحدات. حُجبت الطلبات الخارجية. لا تشمل التجربة طبقة commit الحقيقية أو قواعد Firestore أو الطباعة. لم يثبت وقوع ذلك بنقرة بشرية عادية في الإنتاج.

**شرط القبول** — أنشئ المعرّف عند بداية عملية الإصدار واحتفظ به أثناء المحاولة وإعادة الاتصال. عطّل زر الإرسال أثناء الحفظ. عند تكرار المعرّف ونفس المحتوى أعد رقم الإذن المحفوظ دون صرف جديد. إذا اختلف المحتوى اطلب المراجعة. جرّب طلبي ٣ متطابقين بمعرّف واحد ثم طلباً جديداً لـ٣ بمعرّف ثانٍ. يجب أن تكون الكمية التراكمية ٣ ثم ٦.

### متى تكون الشحنة مكتملة؟

<div class="wrap">

| الكمية المرسلة لأمر ١٠ | صافي التسليم                                          | باقي التسليم | الحالة    | مسودة فوترة الصنف |
|------------------------|-------------------------------------------------------|--------------|-----------|-------------------|
| 0.0001                 | 0.0001                                                | 9.9999       | open      | لا سطر            |
| 0.0004                 | 0.0004                                                | 9.9996       | open      | لا سطر            |
| 0.0005                 | 0.0005                                                | 9.9995       | open      | لا سطر            |
| 0.0006                 | 0.0006                                                | 9.9994       | partial   | 0.0006            |
| 9.9995                 | 9.9995                                                | 0.0005       | delivered | 9.9995            |
| 9.9996                 | 9.9996                                                | 0.0004       | delivered | 9.9996            |
| 10.0004                | 10.0004                                               | 0            | delivered | 10.0004           |
| 10.0005                | 10.0005                                               | 0            | delivered | 10.0005           |
| 10.0006                | الكمية للبند «سجادة 2×3» أكبر من المتبقي للتسليم (10) |              |           |                   |

الدالة SO_R3 تقرّب إلى أربع منازل، بينما تستعمل الحالة وكمية الفوترة سماحية ٠٫٠٠٠٥ وتقرّب الشاشة بعض القيم إلى ثلاث منازل. في ٠٫٠٠٠٥ ثبت وجود إذن مع بقاء الحالة مفتوحة وغياب سطر الصنف من المسودة. في ٩٫٩٩٩٥ ظهرت الحالة مسلّمة مع بقاء ٠٫٠٠٠٥. في ١٠٫٠٠٠٥ قبل المحرك الزيادة. هذه نتائج دوال، وقبولها تشغيلياً يتوقف على وحدة القياس. لا دليل على أنها أثرت في أرصدة حقيقية.

[App.jsx · 17218](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17218) [App.jsx · 17286](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17286) [App.jsx · 17388](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17388) [SalesOrders.jsx · 10](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/pos/SalesOrders.jsx#L10) [SalesOrders.jsx · 124](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/pos/SalesOrders.jsx#L124)

حدّد أصغر جزء لكل وحدة وطبّق التحويل نفسه قبل التحقق والحفظ والعرض والفوترة. ارفض كسر القطعة غير القابلة للتجزئة. للكيلوغرام حدّد دقة الميزان. إذا كان الحد غراماً فلا تُنشئ حركة مخزون موجبة يُخفيها عرض الكمية أو الفاتورة. وثّق أي سماحية تسليم متفق عليها تجارياً بصورة مستقلة.

## ٣. البنك والإقفال وصحة القيود

### كيف تفلت تغييرات متعادلة من فحص الرصيد؟

أنشأت تسوية معتمدة للحساب 1201 برصيد دفتري ١٠٠ في نهاية يناير. استدعيت brBook وbrStale وbrStatus على دفتر بأربع حالات. كل صف محاكاة منفصلة لنفس التسوية.

| القيود الداخلة       | رصيد الدفتر | نتيجة الحالة |
|----------------------|-------------|--------------|
| إيداع ١٠٠            | ١٠٠         | معتمدة       |
| إضافة إيداع ٥        | ١٠٥         | تحتاج إعادة  |
| إضافة إيداع ٥ وصرف ٥ | ١٠٠         | معتمدة       |
| إضافة هللة واحدة     | ١٠٠٫٠١      | تحتاج إعادة  |

تؤدي الدالة وظيفتها المعلنة في رصد تغير الرصيد. المشكلة التشغيلية تنشأ إذا فُسّرت كلمة «معتمدة» على أنها دليل على ثبات الحركات أيضاً. لم أختبر إمكان تعديل الفترة المقفلة من مستخدم عادي. قد تمنع ضوابط أخرى تغييرات محددة أو تظهرها في شاشة المطابقة.

عند وجود فرق هللة رفض brSaveErr السبب الفارغ والحرفين، وقبل ثلاثة أحرف وثلاث نقاط. هذا تحقق طول فقط. يُستحسن جمع نوع الفرق ومرجع القائمة المعلقة واسم المراجع، وحفظ بصمة مرتبة للحركات المشمولة تتضمن المعرّف والتاريخ والمبلغ والحساب والفرع وحالة الإلغاء. أعد تقييم البنود المعدلة قبل طلب اعتماد كامل. يجب ألا يعيد تغيير ترتيب العرض وحده فتح التسوية.

[bank-core.js · 15](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L15) [bank-core.js · 60](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L60) [bank-core.js · 67](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/bank-core.js#L67) [Accounting.jsx · 826](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/acct/Accounting.jsx#L826) [bank-149.test.mjs · 11](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/bank-149.test.mjs#L11)

### اتساق مُدخل القيد مع مدقق سجل الخادم

اختبرت الدالتين بنفس المبالغ مع تحويل الريالات إلى هللات صحيحة للخادم. قبلتا قيداً مديناً بريال يقابله ريال، ورفضتا فرق هللة. عندما كان السطر الأول مديناً بـ١٫٢٠ ودائناً بـ٠٫٢٠ والثاني دائناً بريال، رفض jeLinesErr الجمع في السطر بينما أعاد ledgerValidate سجلاً صالحاً حسابياً. الفرق مثبت على مستوى الدالتين. لم أرسل قيداً لخادم فعلي. تحقق ما إذا كانت أسطر التجميع الآلي تحتاج الجانبين قبل تعميم المنع. إن كانت مطلوبة، فميّز قيود التجميع عن الإدخال اليدوي وسجّل السطور الأصلية.

قبل مدقق القيد اليدوي ناتج 0.1 + 0.2 مقابل 0.3 رغم أثر الفاصلة العائمة، ورفض 1.001 على الجانبين ورفض صفري القيمة. في تجربة الإقفال عبر buildAccounting وcloseHardBlock مرّ ١٠٠ مقابل ١٠٠، ومُنع ١٠٠ مقابل ٩٩٫٩٩ و١٠٠ مقابل ٩٠. هذا يفسّر الحاجة لمطابقة مصدر القيمة في واقعة الشحن رغم نجاح فحص التوازن.

[je-core.js · 7](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/je-core.js#L7) [server-ledger.js · 22](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/server-ledger.js#L22) [server-ledger.js · 63](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/server-ledger.js#L63) [App.jsx · 5635](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5635) [close-guard-248.test.mjs · 42](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/close-guard-248.test.mjs#L42)

## ٤. البنية ومسار الحفظ

**قراءة النموذج** — تقسم splitOps العمليات إلى مستندات مرتبطة بالفروع وبيانات مركزية. توجد آلية أخرى لفصل أشهر المبيعات. عند بدء الحفظ يصفّ writeOps العمل عبر سلسلة وعود في العميل. يقرأ writeOpsRaw أحدث بيانات المركز عند توافر النطاق المركزي وبيانات الفروع المتاحة، ثم يطبّق دالة التعديل على نسخة ويختبر الفترات المقفلة والرصد السالب والتكرار ونطاق السجلات قبل الكتابة.

[App.jsx · 946](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L946) [App.jsx · 973](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L973) [App.jsx · 7113](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L7113) [App.jsx · 7229](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L7229)

**حدود المعاملة** — تتم كتابة المركز بشرط عدم التغيير ثم تُكتب الفروع المتغيرة في حلقة. يقارن fsWriteIf ختم رأس المستند داخل معاملة Firestore. إذا تعددت الأجزاء تُكتب نسخة الأجزاء قبل اعتماد الرأس. عند التصادم يعيد المسار المحاولة. هذه حماية من تعارض مستند مفرد. لا يثبت ذلك أن المركز وفرعين يتراجعون معاً عند انقطاع الحفظ بين كتابتين. هذا خطر يحتاج تجربة فشل موجّهة في محاكي، ولم يُثبت فقد سجل في الإنتاج.

[App.jsx · 7180](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L7180) [App.jsx · 7190](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L7190) [App.jsx · 7200](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L7200) [storage.js · 543](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/storage.js#L543) [storage.js · 554](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/storage.js#L554)

**منع التكرار داخل المنصة** — في مسار دفتر الخادم تُقرأ هوية القيد والتسلسل داخل معاملة. يميّز التحقق من البصمة بين وجود المفتاح نفسه بمحتوى مختلف وتكرار الطلب. هذا مثال داخلي صالح للاستفادة منه عند بناء هوية إذن التسليم، مع إبقاء التحقق من الكمية المتاحة. لا يفترض الفحص أن كل عمليات الفروع تمر عبر دفتر الخادم.

[server-ledger.js · 105](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/server-ledger.js#L105) [server-ledger.js · 145](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/server-ledger.js#L145) [App.jsx · 827](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L827) [App.jsx · 847](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L847)

### نموذج العلاقات المستخلص من المسارات المقروءة

<div class="wrap">

| الأصل           | الارتباط                                      | المعنى عند المراجعة                                                             |
|-----------------|-----------------------------------------------|---------------------------------------------------------------------------------|
| أمر البيع وبنده | `so.id → soId · line.i → soLine`              | يمكن توزيع بند على أذونات متعددة. لا تجمع بالاسم لأن الصنف قد يتكرر في سطرين.   |
| الإذن           | `dnMoveId(id,k) → stockMoves`                 | يخص السطر حركة صرف أو إرجاع. للإرجاع مرجع تكلفة للحركة الأصلية.                 |
| الفاتورة        | `dnMv / alloc / refId`                        | تتبّع تخصيص الكمية بين الأذونات والإشعار الدائن، مع مراعاة الصيغ القديمة.        |
| مشتريات وفحص    | `invoiceId / grnRefs → stockMoves, whMoves`   | يمكن أن يأتي الاستلام من فاتورة مباشرة أو من فحص. امنع جمع الاستلام نفسه مرتين. |
| الشحن           | `invoice.landed.rows → lnd:id:index → lnd:id` | طابق قبل حذف أي سطر صفري أو سالب. لا تعتمد على دائن القيد وحده.                 |
| سند الدفع       | `alloc[].id → invoices[].id`                  | أعد حساب الباقي قبل تنفيذ الدفعة عند السداد المتزامن.                           |

[App.jsx · 17334](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17334) [App.jsx · 17344](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17344) [App.jsx · 17272](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L17272) [App.jsx · 15756](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15756) [App.jsx · 15823](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L15823) [App.jsx · 16807](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L16807)

هذا نموذج علاقات وظيفية مستخلص من كائنات JavaScript. لم أستخرج مخطط قاعدة بيانات إنتاج. للاختبار الشامل، افصل الاتصال بعد كل مرحلة من عملية تحويل بين فرعين في محاكي، ثم أعد الطلب بالمعرّف ذاته. افحص عدد الحركات وصافي كمية الفرعين والمخزون بالطريق وأي مستند مصروف دون مقابل. معيار النجاح أن تنتهي العملية مرة واحدة أو تبقى في حالة معلّقة ظاهرة مع وسيلة استكمال آمنة.

## ٦. خطة دمج مبنية على ما أمكن التحقق منه

المقترح أدناه تصميم تطوير لمُكتسَب. لم يُنشأ تكامل حي مع الأنظمة الأخرى. اعتماد مسار مشابه لما لدى مورد آخر لا يتطلب نسخ بياناته أو افتراض توافر رخصته. الأولوية تعكس الأثر المالي وقابلية إعادة الحالة في هذه المراجعة.

<div class="wrap">

| الأولوية والمسؤول المقترح                                     | الإجراء                                                                                                                                                                 | دليل الاكتمال                                                                                                                        |
|---------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| قبل أي ترحيل تحميل جديد في المسار المتأثر · المحاسبة والمخزون | أضف رفضاً للحصة السالبة ولمجموع لا يطابق المبلغ قبل الحفظ وعند توليد الأثر. اختبر توزيع أكبر البواقي ثم راجع السجلات التاريخية المقصودة فقط.                             | ربط الفاتورة والأحداث والقيد بالهللة. مراجعة الحالة الباقية والمستهلكة والمرتجع والتكلفة اللاحقة. اعتماد كشف الاستثناءات من المحاسب. |
| قبل تعميم التسليم الجزئي · المبيعات والمستودع                 | ثبّت مفتاح المحاولة وطبّق منع النقر المتزامن وإعادة إرسال المعرّف مع بيانات العملية. وحّد دقة الكمية حسب الوحدة.                                                            | إذن واحد للحفظ المكرر، وإذنان عند طلبين مستقلين. تطابق المخزون وما يظهر للمستخدم وما يُفوتر عند حدود الكسور.                          |
| قبل الاعتماد على التسوية النهائية · الخزينة                   | احتفظ ببصمة الحركات مع الرصيد، وميّز تغيّر التفاصيل عن تغيّر الإجمالي، وألزم سبباً مصنفاً عند الفرق.                                                                         | يظهر التغيير المتعادل +٥ و−٥ للمراجع. لا تفتح التسوية لمجرد تعديل ترتيب السطور.                                                      |
| قبل توسيع الفروع · الهندسة والعمليات                          | اختبر انقطاع الكتابة بين المركز والفرع ومزامنة الإقفال المتأخر. حدّد لكل عملية متعددة المستندات هوية وحالة متوقعة وآلية استكمال.                                         | كشف بكل عملية جزئية. لا صرف مزدوج ولا مستند يتيم بعد استرجاع الاتصال. تساوي إجمالي الفروع والمركز بعد استبعاد التحويلات الداخلية.    |
| بعد تثبيت الضوابط · التقارير                                  | اعرض سلسلة المستندات عبر روابط السطور بأسلوب قريب من عمليات البيع والشراء في Odoo، مع فصل حدث الاستلام عن الفاتورة والدفع كما توضحه SAP. استفد من معرفات مُكتسَب الحالية. | ينتقل المراجع من فرق ظاهر في تقرير الفرع إلى المستند والحركة والقيد والاعتماد والمبلغ الباقي دون البحث بالاسم أو المبلغ فقط.         |

### تجربة قبول متكاملة مقترحة لفرع تجريبي

هذا تمرين محسوب مسبقاً للمراجعة المستقبلية، وليس نتيجة تشغيل متكامل. افترض أول المدة صفراً، صنفاً واحداً، جرداً مستمراً وتكلفة ثابتة، دون ضرائب أو شحن أو هدر أو دفعات سابقة. أعد الاختبار لاحقاً بتهيئة المنشأة الفعلية.

| الحدث                         | حركة المدين                      | حركة الدائن            | نقطة التحقق            |
|-------------------------------|----------------------------------|------------------------|------------------------|
| استلام مفحوص لـ١٠ بسعر ٦٠     | المخزون ٦٠٠                      | مستلم غير مفوتر ٦٠٠    | ١٠ وحدات قبل الفاتورة  |
| فاتورة المورد المطابقة        | مستلم غير مفوتر ٦٠٠              | المورد ٦٠٠             | الرصيد الوسيط صفر      |
| تسليم ٦ من طلب ١٠             | تكلفة المبيعات ٣٦٠               | المخزون ٣٦٠            | ٤ باقية قيمتها ٢٤٠     |
| فاتورة العميل بسعر ١٠٠        | العميل ٦٠٠                       | الإيراد ٦٠٠            | لا صرف ثانٍ             |
| تحصيل ٢٥٠                     | البنك ٢٥٠                        | العميل ٢٥٠             | المتبقي ٣٥٠            |
| إرجاع وحدة مفوترة بمستند دائن | مردودات المبيعات ١٠٠ والمخزون ٦٠ | العميل ١٠٠ والتكلفة ٦٠ | المتبقي ٢٥٠ والمخزون ٥ |

المصالحة النهائية المتوقعة وفق فرضيات التمرين وحدها — نقد ٢٥٠ + عميل ٢٥٠ + مخزون ٣٠٠ = ٨٠٠. يقابلها مورد ٦٠٠ ومجمل ربح ٢٠٠. إذا تغيرت قيمة المخزون راجع تكلفة المرتجع. إذا تضاعف الصرف افحص ارتباط الفاتورة بإذن التسليم. إذا بقي رصيد وسيط افحص ربط الفحص بالفاتورة.

### ما يتطلب بيانات تشغيل قبل اعتماد التوصيات

- رقم النسخة المنشورة وتهيئة كل منشأة للتحميل والجرد والفصل بين الأدوار والتسليم والبيع غير المتصل. يغيّر كل منها مدى انطباق النتيجة.
- عينة مجهولة الهوية من يوم بيع مُقفل وآخر غير مُقفل وحركات مخزون وقيود فعلية. لا توجد في الدراسة نسبة خسارة أو عدد فروع متأثرة.
- سجلات أزمنة استجابة وشبكة وحمل متزامن. زمن تشغيل الاختبار محلياً يشمل البناء وقد يتأثر بقيود البيئة ولا يقيس زمن فاتورة لدى الكاشير.
- نسخ وتراخيص SAP وOdoo ونطاق التوطين وتكاليف الدعم ومستخدمي الفروع. غيابها يمنع حساب تكلفة ملكية أو توصية استبدال مالية موثوقة.
- حدود النطاق تشمل أيضاً عدم تشغيل محاكيات قواعد Firestore أو تمرين استعادة من نسخة تشغيل حقيقية أو فحص التزام قانوني أو مقارنة وحدات CRM والمشاريع على أنظمة محمّلة ببيانات متكافئة.

## ٧. نتائج الأداء وحالات الاختبار التي تحتاج تفسيراً

### تفاوت قياس الأداء بين جولة المجموعة والتشغيل المنفرد

مثّلت عينة المشروع الكبيرة ٧٣٠٠ إقفال و٢٠٠ ألف طلب نقطة بيع و٥٠ ألف فاتورة و٥٠٠٠ أصل. في الجولة مع عاملَي اختبار تجاوز دفتر الأستاذ حدّه بمقدار ٧٧ مللي ثانية، ودفتر الشهر بمقدار ٢٧ مللي ثانية. بعد انتهاء المجموعة شغّلت الملف وحده ثلاث مرات متتابعة. نجحت الحالات الخمس في كل تشغيل منفرد. لا تثبت المقارنة سبب التفاوت. لا تُحذف نتيجة التجاوز الأولى من حصيلة الجولة.

الجدول يعرض أزمنة دوال منفردة بالمللي ثانية. العمود الأخير حد المشروع في [اختبار الأداء](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/perf.test.mjs#L41). لا تشمل الأرقام زمن بدء المتصفح أو جلب الشبكة، ولا تقيس الحد الأقصى للمستخدمين.

<div class="wrap">

| الدالة                 | أثناء الجولة | فردي ١ | فردي ٢ | فردي ٣ | وسيط الفردي | الحد  |
|------------------------|--------------|--------|--------|--------|-------------|-------|
| `buildAccounting`      | 2593         | 1507   | 1418   | 1068   | 1418        | 4000  |
| `buildAccountingPosGl` | 2725         | 3519   | 1734   | 1458   | 1734        | 5000  |
| `posGlCheck`           | 318          | 249    | 161    | 149    | 161         | 1500  |
| `trialBalance`         | 344          | 377    | 106    | 120    | 120         | 600   |
| `incomeStatement`      | 20           | 11     | 10     | 10     | 10          | 200   |
| `equityStatement`      | 520          | 406    | 134    | 142    | 142         | 800   |
| `glLedger`             | 3077         | 1788   | 1224   | 1236   | 1236        | 3000  |
| `monthLedger`          | 427          | 200    | 152    | 154    | 154         | 400   |
| `buildPartners`        | 374          | 134    | 125    | 194    | 134         | 5000  |
| `aging`                | 34           | 66     | 44     | 58     | 58          | 300   |
| `posDaySummary`        | 15           | 14     | 15     | 17     | 15          | 150   |
| `posOrdersStatsMonth`  | 28           | 28     | 18     | 18     | 18          | 200   |
| `payrollRowsOf`        | 10           | 9      | 10     | 13     | 10          | 150   |
| `salesDays`            | 4            | 3      | 3      | 3      | 3           | 100   |
| `vatRegister`          | 590          | 271    | 239    | 267    | 267         | 1200  |
| `supplierPurchReport`  | 664          | 340    | 268    | 282    | 282         | 1200  |
| `brReport`             | 158          | 46     | 43     | 45     | 45          | 400   |
| `finPicture`           | 10061        | 5315   | 4862   | 5575   | 5315        | 12000 |
| `cfoDash`              | 14100        | 6038   | 5918   | 7146   | 6038        | 16000 |

بلغ وسيط حساب لوحة المدير المالي cfoDash في التشغيل المنفرد ٦٠٣٨ مللي ثانية ووسيط finPicture نحو ٥٣١٥ مللي ثانية. كلاهما ضمن ميزانية الاختبار. افحص إن كانا يُنفّذان على المسار التفاعلي نفسه قبل جمع الزمنين أو افتراض أنهما يبطئان المستخدم. أوصي بقياس بداية الإجراء حتى ظهور القيم، مع فصل الحساب عن النقل والرسم، وفي أجهزة الفرع المعتادة.

### اختبار الموردين خارج القائمة الأساسية

أخفق [اختبار مطابقة المصدر](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/tests/sup-gaps-234.test.mjs#L37) لأنه ينتظر عبارة `!svcCt.has(String(a.code))`. الكود الحالي يُمرّر الحساب إلى `svcBan` التي تفحص مجموعة الرقابة ويستخدمها مرشح القائمة وحارس الحفظ. كما يتوقع السطر ٤١ اثني عشر موضعاً لتعبير تخطي التسجيل ووجدت أربعة عشر. هذا الفحص الثاني قراءة مستقلة لأن الاختبار توقف عند أول عدم مطابقة.

استخرج الاختبار المرفق supplier-check.mjs تعريفات الدوال من النسخة نفسها ومرّر عشرة حسابات وأعدت قراءة النتيجة. مُنعت 2101 و2301 و2302 و1380 و1601 و1609 و2105 وحساب مستودع تجريبي 1677، وسُمح بـ5199 و5201. النتيجة تخص الدالة وحدها. لم يثبت أن الشاشة فقدت منع الحسابات الرقابية. العلاج هو اختبار اختيار كل فئة وحفظها والتحقق من أثر الرفض على سجل التدقيق، مع مراجعة المواضع الإضافية قبل تحديث التوقع النصي.

[Suppliers.jsx · 956–971](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/mods/inv/Suppliers.jsx#L956)[App.jsx · 5820](https://github.com/altaifaloula-del/daily/blob/a61b58b66c3d6b96e97cd8cfb7385bf2ffad91d4/App.jsx#L5820)

### ترتيب تحميل حزم الواجهة

تخطّى ملف chunk-order-159 الاختبار في الجولة لأن مسار Chromium الذي يتوقعه Playwright غير مثبت. نجحت تجربة منفصلة بعد تغيير مسار المتصفح فقط إلى Chromium المثبت على الجهاز في نسخة اختبار مؤقتة. تبني التجربة ملفات الإنتاج ثم تستورد كل حزمة تطبيق أولاً في صفحة جديدة. لا يشمل ذلك جميع وظائف التطبيق.

## ٩. سجل المصادر وإعادة الفحص

لإعادة الفحص استخدم نسخة المستودع المطابقة للمعرّف أعلى التقرير. شغّل تعليمات الحزمة المرفقة من جذر تلك النسخة. تعتمد ملفات التجارب على أسماء الدوال ونطاقات أسطر بيانات اختبار هذه النسخة بالذات. لم تُرفق بيانات تشغيل أو مستودع مُكتسَب.

### مراجع SAP المقروءة

1.  [Managing General Ledger Accounting: Basic Functions](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting_d320f1f2-a708-4f7c-9c4d-872ceea3b6a2)
2.  [Managing General Ledger Accounting: Integration Aspects](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-general-ledger-accounting-integration-aspects_d594a794-f06f-419c-b943-a483e3523536)
3.  [Managing Accounts Payable](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-accounts-payable_dcb7da7b-c24c-48d9-8b12-73c44bb6e988)
4.  [Managing Accounts Receivable](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-accounts-receivable_af769af4-e265-4bd5-8a46-7bda1ba03b38)
5.  [Managing Asset Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-asset-accounting_cc7a08b6-0689-452e-892b-4b74e4566194)
6.  [Introducing Ledgers for Parallel Accounting](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/introducing-ledgers-for-parallel-accounting_b6ef6835-2b3f-4beb-be56-2e4442c8027c)
7.  [Processing Payroll and Posting Payroll Results to Finance](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/processing-payroll-and-posting-payroll-results-to-finance_ba921e50-9775-43d5-9032-70498c0f33a0)
8.  [Managing Purchase Orders](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-purchase-orders_dda0b0d0-7da6-43ec-b162-4faa1a6f339b)
9.  [Managing Goods Movements](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-goods-movements_d7cf8543-eb45-490b-810a-237bbd17485f)
10. [Managing Invoices](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-invoices_fe0e5798-20aa-4b6e-aa82-fe7279f48265)
11. [Managing Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-payments_a9f1072a-4f45-46db-a927-cf7f7048b97b)
12. [Processing Production Orders](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/production-order-processing_b61dc067-bab8-461e-aa8a-2331d7d04bf4)
13. [Describing Sales Order Management](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-sales-order-management_ca7b816e-af6f-4a03-bd88-1a5bb42cef84)
14. [Describing the Delivery and Shipping Process](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-the-delivery-and-shipping-process-step_b8c0ea01-ccac-4ff6-8ee7-8aeaddac72ac)
15. [Describing Customer Billing](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/describing-customer-billing_babef18b-01ed-4b71-b54b-c2e9b0588768)
16. [Managing Customer Payments](https://learning.sap.com/courses/exploring-end-to-end-business-processes-in-sap/managing-customer-payments_a450820a-8266-40ea-b571-247b89ce003d)

### مراجع Odoo العامة

فُحصت أجزاء محددة من الملفات وبُني فهرس للدوال. روابط الفرع قد تتحرك. المعرّف بجانب الملف يطابق بصمة محتواه كما أعادها موصل GitHub وقت القراءة، ولا يمثل إصداراً مثبتاً لكل الخادم. بعض الملفات للاستدلال على نطاق الوحدة فحسب.

<div class="wrap">

| Odoo 18.0 · addons                                                                                                                             | Git blob SHA                               |
|------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| [account/models/account_move.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py)                                 | `717c9b1707cc9740f980bdf7b0acd7f979d73df3` |
| [account/models/account_move_line.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move_line.py)                       | `be34cdb85945e029fed6090ffa671a6006835b71` |
| [account/models/account_bank_statement_line.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_bank_statement_line.py)   | `82c0fe8388f7b7f948ca33c5ba79b5e223138369` |
| [purchase/models/purchase_order.py](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order.py)                           | `97ecda79e4d0be2e8b55dd3fbde86efa0062ab97` |
| [purchase_stock/models/stock_move.py](https://github.com/odoo/odoo/blob/18.0/addons/purchase_stock/models/stock_move.py)                       | `6db7e2a8ecb4f8effc5d4a7d37b6b8c72f4a3033` |
| [sale_stock/models/sale_order_line.py](https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order_line.py)                     | `caa1d067d54164bb25bbe886dec691d253127c7a` |
| [sale/models/sale_order.py](https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order.py)                                           | `ca5e4f69597b219ba189c5654c81539b48333261` |
| [stock_account/models/product.py](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/product.py)                               | `f6f35bc664b537f804d431e1f513f2d14ab38d0f` |
| [stock_account/models/stock_move.py](https://github.com/odoo/odoo/blob/18.0/addons/stock_account/models/stock_move.py)                         | `889cf908617ff2a59e57b01d9b0d5e27cae486fd` |
| [stock/models/stock_picking.py](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_picking.py)                                   | `430a87f7000cb1000cbea8f9289058ffef95463c` |
| [mrp/models/mrp_production.py](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_production.py)                                     | `185e604e7fb66f4409334f66ff8511d2958ad9aa` |
| [mrp/models/mrp_bom.py](https://github.com/odoo/odoo/blob/18.0/addons/mrp/models/mrp_bom.py)                                                   | `48e7bd93061684ed5a04065c0ba122e13855b42d` |
| [point_of_sale/models/pos_session.py](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_session.py)                       | `7d63ee5fdf612bff3f4d0b12095bca91c4c0529f` |
| [point_of_sale/models/pos_order.py](https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/models/pos_order.py)                           | `97b01cd9b1c294c91df0b340acbf77f094b0001e` |
| [hr_holidays/models/hr_leave.py](https://github.com/odoo/odoo/blob/18.0/addons/hr_holidays/models/hr_leave.py)                                 | `e349270bcd4773225952e821e52b984fb9802cd1` |
| [l10n_sa_edi/models/account_move.py](https://github.com/odoo/odoo/blob/18.0/addons/l10n_sa_edi/models/account_move.py)                         | `81d51b473b1d9766bc4e61ba30d71448d9a6f303` |
| [account/models/account_tax.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_tax.py)                                   | `738cc85ce0b1ae3b1489c8df24e315bd999932e5` |
| [stock/models/stock_lot.py](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_lot.py)                                           | `07ccbcf075c9d161c29645e72f2dd3df8816e3d6` |
| [analytic/models/analytic_distribution_model.py](https://github.com/odoo/odoo/blob/18.0/addons/analytic/models/analytic_distribution_model.py) | `e0299ccb03bf487f573ade0c644d4ece8f948ded` |
| [purchase_stock/models/account_invoice.py](https://github.com/odoo/odoo/blob/18.0/addons/purchase_stock/models/account_invoice.py)             | `d0355785240788f9234cafbf85af2bf778f4877b` |
| [stock_landed_costs/models/stock_landed_cost.py](https://github.com/odoo/odoo/blob/18.0/addons/stock_landed_costs/models/stock_landed_cost.py) | `1646bbcceebba32bd4c69cb1004aefd820a24ccf` |
| [account/models/account_payment.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_payment.py)                           | `3b78242de616f0a0b7f77ccf6f2eaae83e97a9ba` |
| [account/models/account_partial_reconcile.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_partial_reconcile.py)       | `37499fbc33407b1420a903afb20546b4c706ed70` |
| [product_expiry/models/stock_quant.py](https://github.com/odoo/odoo/blob/18.0/addons/product_expiry/models/stock_quant.py)                     | `677e4a77956106244d3f97086ae996d434b438a6` |
| [hr_expense/models/hr_expense_sheet.py](https://github.com/odoo/odoo/blob/18.0/addons/hr_expense/models/hr_expense_sheet.py)                   | `b9fba7b53b27609dfabaecccd63ba19eb2406082` |
| [account/models/account_payment_term.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_payment_term.py)                 | `e679b6ec3888e05665ea53def9fc8f7f54782072` |
| [stock/models/stock_quant.py](https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_quant.py)                                       | `60ba677209f1fadb079fa4a3d88334743545171b` |
| [account/models/company.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/company.py)                                           | `e50d9fffaffc479147d585fe29a37a61f54c0e04` |
| [l10n_sa_edi/models/account_edi_format.py](https://github.com/odoo/odoo/blob/18.0/addons/l10n_sa_edi/models/account_edi_format.py)             | `d6a43ec5e18758944ea67c22182d3de7379fbc54` |
| [pos_restaurant/models/pos_order.py](https://github.com/odoo/odoo/blob/18.0/addons/pos_restaurant/models/pos_order.py)                         | `7bf813d713f49e6722a9f2a5430de2c13ef1105a` |
| [sale/models/sale_order_line.py](https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order_line.py)                                 | `646b53897a9f0f412965c83e926f47c03227d6be` |
| [purchase/models/purchase_order_line.py](https://github.com/odoo/odoo/blob/18.0/addons/purchase/models/purchase_order_line.py)                 | `fb3c1e7ca6f164e0384a51545b961d29bed1599a` |
| [account/models/account_full_reconcile.py](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_full_reconcile.py)             | `519a7c0e78b9e37e0b230731e379e81fb7776493` |
| [loyalty/models/loyalty_program.py](https://github.com/odoo/odoo/blob/18.0/addons/loyalty/models/loyalty_program.py)                           | `e52288c74d4cfd06c487c2d34f9abf161f3af0ef` |

</div>

</div>

</div>

</div>

</div>

</div>

</div>
