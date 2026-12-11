# المقارنة — دليل الحسابات (2026-12-09)

من وثائق عامة، معظمها مقتطفات بحث؛ لم تُجرَّب بيئات المنافسين.

| النظام | الممارسة الموثقة | ما نأخذه |
|---|---|---|
| SAP S/4HANA | [تغيير نوع حساب عليه قيود غير مسموح عادةً](https://userapps.support.sap.com/sap/support/knowledge/en/3780495) | منع تغيير النوع بعد أول حركة |
| Odoo 19 | [أنواع فرعية للحساب](https://www.odoo.com/documentation/saas-19.2/applications/finance/accounting/get_started/chart_of_accounts.html) | نوع فرعي يقود القوائم |
| Dynamics 365 | [حسابات ترحيل وحسابات إجمالي](https://learn.microsoft.com/dynamics365/finance/general-ledger/main-account-types) | فصل المجموعة عن الحركة |
| NetSuite | [الحذف لما لا نشاط عليه](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_N1444958.html) | الإيقاف بدل الحذف |
| ERPNext | [التجميد بعد فحص الإعدادات](https://docs.frappe.io/erpnext/freeze-account) | فحص الارتباطات |

لم تُدرس بعد: Oracle Fusion، Xero، Zoho Books، Sage Intacct، دفترة، رواء.

# المقارنة — القيود اليومية (2026-12-09)

| النظام | الممارسة الموثقة | ما نأخذه |
|---|---|---|
| Odoo 19 | [بصمة متسلسلة للقيود المرحّلة](https://www.odoo.com/documentation/19.0/applications/finance/accounting/reporting/data_inalterability.html) | كشف أي تعديل لاحق (JE-07) |
| Dynamics 365 | [لا حذف للمرحّل، واعتماد بحدود مبالغ، وإدخال من Excel](https://learn.microsoft.com/en-us/dynamics365/finance/general-ledger/general-journal-processing) | الاستيراد (JE-12)؛ الاعتماد بحدود موجود عندنا |
| Dynamics 365 | [تسلسل مستمر بلا فجوات](https://learn.microsoft.com/en-us/training/modules/configure-ledgers-journals-dyn365-finance/implement-voucher) | رقم ثابت (JE-03) |
| SAP S/4HANA | [سبب العكس شرط](https://userapps.support.sap.com/sap/support/knowledge/en/3244985) | JE-09 |

**النظام السعودي:** [نظام الدفاتر التجارية](https://nezams.com/%D9%86%D8%B8%D8%A7%D9%85-%D8%A7%D9%84%D8%AF%D9%81%D8%A7%D8%AA%D8%B1-%D8%A7%D9%84%D8%AA%D8%AC%D8%A7%D8%B1%D9%8A%D8%A9/) (م1، م6، م8): دفتر يومية منتظم بالعربية، ومستندات تتيح مراجعة القيود، وحفظ عشر سنوات. نص لائحته (قواعد الحاسب الآلي) تعذّر فتحه. نظام جديد للمعاملات التجارية وافق عليه مجلس الوزراء 27/10/2026 ويُنقل أنه سيحل محله؛ لم يُتحقق من نصه.

# المقارنة — الأستاذ العام وميزان المراجعة (2026-12-09)

| النظام | الممارسة الموثقة | ما نأخذه |
|---|---|---|
| Dynamics 365 | [ميزان ملخص بأرصدة أول وآخر المدة والمدين والدائن، ونسخة مقارنة بالسنة الماضية](https://learn.microsoft.com/en-us/dynamics365/finance/general-ledger/trial-balance-financial-reports) | GL-03، GL-05 |
| Business Central | [ميزان حسب الفترة بأرصدة 12 فترة](https://learn.microsoft.com/en-au/dynamics365/business-central/reports/report-38) | GL-05 |
| Odoo 19 | ميزان بأول المدة والحركة وآخرها، ومقارنة، ومعاينة القيود المسودة ([Cybrosys](https://www.cybrosys.com/blog/how-the-trial-balance-report-in-odoo-19-ensures-accurate-financial-records)) | GL-05، GL-07 |


# المقارنة — البنوك والتسوية البنكية (2026-12-09)

من الوثائق الرسمية العامة فقط (غرفة نظيفة، لا كود ولا تصميم منقول).

| السلوك | Business Central | Odoo | مُكتسَب v56.148 |
|---|---|---|---|
| البنود غير المطابقة تنتقل للتسوية التالية | نعم (الحركات غير المسوّاة تظهر في التسوية التالية) | نعم (الحركة تبقى غير مسوّاة حتى تُطابق) | لا (BK-01) |
| مطابقة يدوية سطر كشف ↔ عدة قيود | نعم (Match Manually) والآلية لا تلغي اليدوية | نعم (مطابقة مع قيود قائمة أو دفعات مجمّعة) | لا (BK-03) |
| فك مطابقة | نعم | نعم | لا حاجة له اليوم لأن لا شيء يُحفظ؛ يلزم مع BK-03 |
| رصيد آخر كشف محفوظ ويُقارن | نعم (Balance Last Statement) | رصيد افتتاحي وختامي للكشف | لا (BK-04) |
| الفرق المتبقي | لا ترحيل قبل التطابق | يُعالج لاحقًا أو يُشطب بنموذج | يُحفظ بلا سبب (BK-05) |
| قواعد معالجة الحركات المتكررة | نعم | نعم (نماذج المطابقة) | نعم، معطّلة افتراضيًا (v56.108، v56.127) |
| استيراد الكشف | ملف أو خدمة بنكية | ملف أو تغذية بنكية | ملف (xlsx، CSV، MT940)؛ التغذية المباشرة خارج النطاق (تكلفة) |

المصادر: Microsoft Learn — Reconcile Bank Accounts، وBank reconciliation training module؛ Odoo Documentation — Bank reconciliation.

# المقارنة — الضريبة (2026-12-09)

| السلوك | Odoo | مُكتسَب v56.150 |
|---|---|---|
| قفل الفترة الضريبية بعد الإقرار | نعم: «تاريخ قفل الإقرار الضريبي»، ويُحدَّث تلقائيًا عند اعتماد الإقرار | لا (TX-01) |
| معاملة متأخرة بتاريخ فترة مقفلة | أثرها الضريبي يُنقل إلى أول فترة مفتوحة | تغيّر الفترة المقفلة وتسقط من التالية (TX-01) |
| الرصيد الدائن المرحّل | جزء من نموذج الإقرار السعودي (البند 15) | صفر ثابت (TX-02) |

المصادر: Odoo Documentation — Tax return (VAT declaration/report)؛ نموذج الإقرار السعودي (البنود 13–16).

# المقارنة — الأصول الثابتة (2026-12-10)

| السلوك | Odoo | مُكتسَب v56.159 |
|---|---|---|
| تعديل المدة أو القيمة | يُعاد حساب السطور المتبقية فقط | يُعاد حساب كل الجدول من الشراء (FA-01) |
| فئة الأصل بحساباتها وطريقتها | نعم (فئة/نموذج أصل) | حساب واحد (FA-02) |
| إنشاء الأصل من سطر فاتورة مورد | نعم | لا (FA-04) |

المصادر: Odoo Documentation — Non-current assets؛ IFRS Foundation — Module 10/17؛ AASB (IAS 8 مطابق) الفقرات 32–38.
