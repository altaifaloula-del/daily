# نتائج المراجعة المالية والتشغيلية

[متابعة الحفظ المتزامن وتوقيع القسائم والمطابقة المالية وحدود الاختبارات](ATOMIC_RECHECK.md)

[العودة إلى سجل المقارنات](MECHANISMS.md) · [التغييرات في طلب 529](https://github.com/altaifaloula-del/daily/pull/529) · [النسخة المختبرة](https://github.com/altaifaloula-del/daily/commit/7d7affff36ebd75b506c4baa771fed147f31472c)

الهدف هو تحديد ما يمكن الاعتماد عليه في كل عملية. «نجح» يخص المثال المحدد فقط. لا تُعد نتيجة اختبار آلي اعتمادًا لمعاملات فعلية أو إثباتًا للنشر. لم أستخدم سجلات منشأة أو مفاتيح إنتاج. الأولويات في [السجل](MECHANISMS.md) تخص المخاطر السابقة للتحقق.

## العيوب التي عولجت

| المسار | ما كشفته المراجعة | ما تغير وكيف يعاد فحصه |
|---|---|---|
| M06 فحص الاستلام | كان فحص الحالة داخل تحديث الأمر يسمح بإضافة الحركات قبله عند وصول قرار قديم | [شاشة المورد](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/mods/inv/Suppliers.jsx) تفحص آخر حالة وتفاصيل الدفعة والمستودع والحركات قبل كتابة أي جزء. أعد إرسال فحص بعد قبول جهاز آخر، وتحقق من عدم إنشاء حركة جديدة أو تحديث سعر الشراء |
| M06 الاعتماد | الأمر المنفرد لا يستخدم كل حراس الفاتورة المدمجة. قرار رفض قديم قد يزيل فاتورة بديلة | [حراس الأوامر](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/po-merge-core.js) يشترطون بقاء المرجع عند القرار على كل الأوامر. فشل القرار لا يسجل نجاحًا. يفحص مسار الشاشة هوية مقدم الفرق حتى إذا كان مديرًا |
| M06 المطابقة | أمكن تغيير رأس الفاتورة مع بقاء كميات البنود صحيحة | [المطابقة](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/operations-review.js) تراجع السعر والتكلفة والكمية المقبولة والمبلغ والضريبة ومجموع الدفعات. مثال 8 من 10 بسعر 50 يعطي 400. هذه مطابقة حسابية ولا تتحقق من قانونية نسبة الضريبة |
| M07 العملة | ظهر أمر بعملة أخرى ضمن مرشحي الدمج | فحص العملة في الترشيح والتحقق والحفظ. عند غياب العملة في الأمرين يبقى السلوك القديم. لا ينفذ هذا تحويل عملة |
| M08 التحصيل | يمكن أن يتغير المتبقي بعد عرض النموذج | [إصدار السند](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/mods/acct/CashVouchers.jsx) يعيد قراءة مستندات العميل قبل الترقيم ويمنع تكرار التخصيص أو تجاوزه المتبقي أو قيمة السند. المبلغ غير المخصص ممكن |
| M09 السداد | كان فحص المبلغ مستقلًا لكل صف. قُبل في الاختبار توزيع 1000 على سند 999 قبل التعديل | [فحص الدفع](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/App.jsx) يرفض التكرار والمورد المختلف والمبالغ غير الصالحة والتجاوز. التحقق يشمل إنشاء السند والاعتماد. جولة السداد تفحص تكرار المستند بين الاقتراحات |
| M12 الغذاء | الاختبار التاريخي في accounting كان يتوقع اقتراح 3 وحدات منتهية. عدم وجود اختبار مستقل في فهرس المقارنة لم يكن دليلًا على غياب الاختبار | استبعاد المنتهي من اقتراح الصرف وفق تاريخ الرياض. إذا بقي رصيد منتهٍ مقدّر في الصنف والمستودع يتوقف الصرف الجديد أو زيادته للبيع والتحضير والصرف اليدوي. تبقى حركة الإتلاف متاحة. لا يُستنتج من غياب التاريخ أن الدفعة صالحة |

## حدود القبول في العمليات الخمس والعشرين

| العملية | الدليل المحلي | ما يلزم قبل إغلاق البند بالكامل |
|---|---|---|
| M01 الهيكل | حفظ بُعد الفرع على أسطر الدفتر | مطابقة المعرّفات مع سجل الكيانات القانونية والمستودعات الفعلي |
| M02 الإقفال | حراس الإقفال ورفض السطر مزدوج الطرف | اعتماد حدود الفترات وفحص قيود التصحيح المتأخرة في نسخة مخولة |
| M03 وعد التسليم | اختبارات موافقة العرض وإنشاء الأمر | إثبات الحجز وموعد توريد الأربع وحدات غير المتاحة. الرصيد وحده لا يثبت موعد التسليم |
| M04 التسليم | نجح تسليم 6 وفوترة 4 وإرجاع 1 من غير المفوتر. الصافي 5 والمتبقي للفوترة 1 والمخزون 15 من 20 | تكرار العملية ضمن صلاحيات فرع فعلي |
| M05 العروض | اختبارات البحث عن المورد | البحث لا يثبت مقارنة تكلفة الوحدة بعد الشحن والضريبة غير القابلة للاسترداد |
| M06 المطابقة | نجاح الحالة 400 ورفض اختلاف الإجمالي أو التكلفة أو الدفعات أو مرجع الاستلام | مطابقة الفاتورة الأصلية مع الفحص وقيد الاستلام وحساب البضاعة غير المفوترة. الفاتورة اليدوية خارج هذه المطابقة |
| M07 الدمج | رفض اختلاف SAR وUSD في المراحل الثلاث | توثيق العملة في السجلات القديمة وفحص سياسة تعدد العملات |
| M08 التحصيل | فاتورتان 150 و200. تخصيص 150 و100 أبقى 100. فشل تكرار التخصيص | مطابقة كشف البنك والتسوية مع السند الفعلي |
| M09 السداد | رفض مقترح 1000 بعد سداد 300 ورفض التوزيعات غير الصالحة عند الاعتماد | مطابقة التحويل البنكي والتوقيع الثاني وقائمة المعلق |
| M10 التحويل | اختبار المتبقي ومنع إعادة الصرف | إقرار مسؤولية عجز الشحن واختبار 20 مرسلة و18 مستلمة وواحدة مرفوضة وواحدة عالقة |
| M11 التكلفة | اختبارات تكلفة شرائح FIFO والإرجاع بإذن | إعادة بناء طبقات عينة تشغيل ومطابقتها بالمخزون والأستاذ |
| M12 الصلاحية | حد منتصف الليل في الرياض، حالات الصرف والبيع والإنتاج والإتلاف، وعزل المستودعات | الرصيد مستنتج من الحركة. تحقّق من الدفعات فعليًا، وافحص مزامنة مبيعات الانقطاع قبل التعميم. لا تسجّل إتلافًا وهميًا لتجاوز الإيقاف |
| M13 الإنتاج | اختبارات احتياج الوصفة وحركات المواد والناتج | التحقق من فصل الهدر غير الطبيعي قبل تحميل الخامات على الناتج الفعلي |
| M14 تقسيم الطاولة | تقسيم 100 إلى 33.33 و33.33 و33.34 ومجموع 10000 هللة | مطابقة الضريبة المطبوعة والتحصيلات الفعلية |
| M15 المرتجعات | باقي الضريبة في آخر مرتجع جزئي وحدود إعادة الإرجاع | تجربة جهازين مع إلغاء وعودة الاتصال |
| M16 المزامنة | التخزين المحلي وإعادة الفتح وتقارير الإقفال | اختبار انقطاع فعلي مع طلبات متعارضة. قفل التبويبات لا يضمن ذرية مستندات الفروع |
| M17 الولاء | احتساب حصة النقاط والإطفاء بالقيمة الدفترية | تتبع مرتجع بعد استبدال جزئي ومطابقة الالتزام |
| M18 الضريبة | اختبار فاتورة متأخرة بعد الإقفال وترحيل الرصيد | مطابقة أصل الإقرار مع التعديلات والحسابات في فترة مخولة |
| M19 الفوترة | اختبارات انتهاء مهلة الاعتماد والإبلاغ ونتيجة غير معلومة | حسم حالة طلب مقبول بلا رد في بيئة اختبار الهيئة قبل إعادة إرساله |
| M20 الأصول | بدء الإهلاك في شهر الجاهزية | ربط مستند الجاهزية وتعديل العمر بسجل الأصل والأستاذ |
| M21 العملات | سداد جزئي قبل التقييم وعكس التقييم أول الشهر التالي | اعتماد مصدر السعر وتوزيع الربحية على الفروع |
| M22 الرواتب | اختبارات إعدادات ترحيل الرواتب والإجازات | مراجعة تصحيح غياب بعد الاعتماد وسجل الفروق دون تعديل أصل المسير |
| M23 الاعتماد | حد 1000 لا يطلب اعتمادًا عند 999.99 أو 1000 ويطلبه عند 1000.01 | إثبات إبطال الاعتماد عند تعديل المبلغ لاحقًا ومطابقة منفصلة لكل مورد |
| M24 المخصص | إدخال فرق 900 ناقص 750 أعطى 150 مدين 5508 ودائن 1690. قُبل حد 150 ورُفض عكس 160 | أساس التسعير والمخصص لكل صنف ومنع ازدواج خسارة الهدر يتطلب مستندات تقييم |
| M25 التقارير | اختبارات انتقال رصيد حقوق الملكية بين الفترات | مطابقة حقوق الملكية وحركة الملاك والتوزيعات مع ميزان مراجعة مخول |

## إعادة الاختبارات

تتضمن [حالات المراجعة](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/operations-audit.test.mjs) اختبارات محددة للضوابط، وتتضمن [دورة المبيعات](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/so-flow-300.test.mjs) حالة الإرجاع بعد الفوترة الجزئية. تتضمن المجموعة اختبارات لمنطق الأعمال واختبارات لبنية الشيفرة. لا تمثل قياس حمل لخادم أو اختبار اختراق أو رأيًا مهنيًا مستقلًا في القوائم المالية.

أعيد التشغيل بعد تثبيت النسخة المحددة أعلاه. نجحت 552 حالة في 51 ملفًا دون فشل أو إلغاء أو تخطٍّ أو تأجيل. لا تُجمع مع نتائج الجولة السابقة. نفّذ كل ملف في عملية مستقلة مثل `GOMAXPROCS=2 node tests/operations-audit.test.mjs` من جذر نسخة الاختبار بعد تثبيت تبعيات التطوير.

نجح البناء محليًا مع أربعة تحذيرات عن اعتماد دائري بين حزم الواجهة. نجح [فحص الاعتماديات والأسرار](https://github.com/altaifaloula-del/daily/actions/runs/50209873628) و[نشر المعاينة](https://github.com/altaifaloula-del/daily/actions/runs/50209873698). كان [مسار التحقق الشامل](https://github.com/altaifaloula-del/daily/actions/runs/50209873850) في الانتظار عند التوثيق.

| الملف | الحالات الناجحة |
|---|---:|
| [accounting.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/accounting.test.mjs) | 137 |
| [apadv-172.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/apadv-172.test.mjs) | 2 |
| [apappr-173.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/apappr-173.test.mjs) | 3 |
| [bank-149.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/bank-149.test.mjs) | 6 |
| [bank-150.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/bank-150.test.mjs) | 1 |
| [bank-fixes-61.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/bank-fixes-61.test.mjs) | 17 |
| [bank-import.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/bank-import.test.mjs) | 17 |
| [bank-stmt-126.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/bank-stmt-126.test.mjs) | 8 |
| [br-ar-65.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/br-ar-65.test.mjs) | 6 |
| [close-guard-248.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/close-guard-248.test.mjs) | 9 |
| [closing-report-277.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/closing-report-277.test.mjs) | 8 |
| [concurrency.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/concurrency.test.mjs) | 6 |
| [cv-approval.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/cv-approval.test.mjs) | 7 |
| [cv-copy.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/cv-copy.test.mjs) | 6 |
| [cv-manual-recheck.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/cv-manual-recheck.test.mjs) | 3 |
| [dept-dim.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/dept-dim.test.mjs) | 9 |
| [equity-statement.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/equity-statement.test.mjs) | 4 |
| [fa-162.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/fa-162.test.mjs) | 9 |
| [fa-164.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/fa-164.test.mjs) | 4 |
| [fx-reval.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/fx-reval.test.mjs) | 3 |
| [grni-unify-93.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/grni-unify-93.test.mjs) | 6 |
| [hr-leave-flow.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/hr-leave-flow.test.mjs) | 4 |
| [landed-cost-131.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/landed-cost-131.test.mjs) | 7 |
| [ledger-branch.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/ledger-branch.test.mjs) | 7 |
| [ledger.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/ledger.test.mjs) | 11 |
| [loy-157.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/loy-157.test.mjs) | 4 |
| [neg-transfer-272.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/neg-transfer-272.test.mjs) | 7 |
| [nrv-174.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/nrv-174.test.mjs) | 3 |
| [operations-audit.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/operations-audit.test.mjs) | 10 |
| [operations-review-360.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/operations-review-360.test.mjs) | 4 |
| [pay-run.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pay-run.test.mjs) | 10 |
| [payroll-gap-250.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/payroll-gap-250.test.mjs) | 21 |
| [po-merge-328.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/po-merge-328.test.mjs) | 18 |
| [pos-credit.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-credit.test.mjs) | 20 |
| [pos-decisions-56.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-decisions-56.test.mjs) | 23 |
| [pos-offline.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-offline.test.mjs) | 18 |
| [pos-restaurant.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-restaurant.test.mjs) | 10 |
| [pos-return-exact-254.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-return-exact-254.test.mjs) | 7 |
| [pos-return-recheck-253.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/pos-return-recheck-253.test.mjs) | 6 |
| [possplit.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/possplit.test.mjs) | 3 |
| [rfq-sup-search-284.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/rfq-sup-search-284.test.mjs) | 6 |
| [rsv-169.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/rsv-169.test.mjs) | 3 |
| [server-ledger.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/server-ledger.test.mjs) | 7 |
| [so-flow-300.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/so-flow-300.test.mjs) | 30 |
| [sup-gaps-234.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/sup-gaps-234.test.mjs) | 2 |
| [tab-keep-122.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/tab-keep-122.test.mjs) | 7 |
| [taxplus-152.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/taxplus-152.test.mjs) | 4 |
| [vat-151.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/vat-151.test.mjs) | 2 |
| [wh-transfer-265.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/wh-transfer-265.test.mjs) | 10 |
| [wht.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/wht.test.mjs) | 6 |
| [zatca-timeout-289.test.mjs](https://github.com/altaifaloula-del/daily/blob/7d7affff36ebd75b506c4baa771fed147f31472c/tests/zatca-timeout-289.test.mjs) | 11 |
