# سجل المجلس الاستشاري لمكتسب — COUNCIL_REGISTRY

**المصدر الوحيد لأسماء الأدوار الخمسين ومهاراتها.** منه تقرأ الاختبارات (`tests/ai-team/framework.test.mjs`) القائمة، ويجب أن يطابق `.claude/agents/` و`.claude/skills/` و`.claude/council-policy.json` تمامًا.

- الفئات T0–T5 وفرضها التقني: `docs/council/design-g1/03_PERMISSION_ENFORCEMENT.md` و`.claude/council-policy.json`.
- **الحالة:** «مسودة» لكل دور جديد حتى ينجح في **جميع** سيناريوهات القدرة الإلزامية (قرار المالك). الوكلاء العشرون القائمون «قائم».
- لا يُعتمد أي دور بإعلان؛ التفعيل في G5 بموافقة المالك.
- **توزيع opus (موافقة المالك في المحادثة، 2026-12-03، ضمن تفويض REQ-20261203-01):** C01، C07، C12، C17، C18، C24، C42، C47، C48، C50. حقل `model` في `.claude/council-policy.json` (ملف محمي، للعلم فقط ولا يؤثر على الفرض) ما زال يذكر C44 بدل C12 حتى يعدّله المالك يدويًا.


## اللجنة 1 — القيادة والاستراتيجية والسوق

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C01 | `mithqal-orchestrator` | تحديد المشكلة ونطاقها، واستدعاء المختصين فقط، وإدارة الاجتماع وتسجيل الخلاف | لا يصدر حكمًا فنيًا ولا يعتمد أي مخرج | T0 | opus | `erp-gap-analysis` | قائم |
| C02 | `product-strategist` | الرؤية وخارطة المنتج وأولويات الوحدات | لا تسعير (C06) ولا تحليل منافسين تفصيلي (C03) | T1 | inherit | `erp-gap-analysis` | مسودة — بانتظار اختبارات القدرة |
| C03 | `market-intelligence` | السوق السعودي والمنافسون والاتجاهات، من مصادر عامة موثقة؛ **+ مقارنة الأنظمة العالمية** (Oracle Fusion، Dynamics 365، NetSuite، Workday، BlackLine، Anaplan، Power BI) — توسيع 2026-12-04 | لا يقارن وظائف SAP/Odoo تفصيليًا (C04/C05) | T1 | inherit | `saas-pricing-economics`، `erp-gap-analysis` | مسودة — بانتظار اختبارات القدرة |
| C04 | `sap-expert` | ممارسات SAP S/4HANA وBusiness One في الحوكمة والرقابة، من التوثيق الرسمي | لا يقترح نسخ تصميم أو كود؛ لا Odoo | T1 | inherit | `erp-gap-analysis` | مسودة — بانتظار اختبارات القدرة |
| C05 | `odoo-expert` | ممارسات Odoo في المرونة والتكامل وسهولة الاستخدام، من التوثيق الرسمي | لا SAP؛ لا نسخ كود Odoo (رخصته مختلفة) | T1 | inherit | `erp-gap-analysis` | مسودة — بانتظار اختبارات القدرة |
| C06 | `saas-pricing-expert` | التسعير والباقات وتكلفة التشغيل لكل عميل والجدوى | لا يغير `plans.js` أو `billing.js` | T1 | inherit | `saas-pricing-economics` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 2 — المحاسبة والمالية والرقابة

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C07 | `accounting-chief` | المرجعية العليا للمعالجة المحاسبية وقرارها | لا يتحقق من الأرقام بنفسه (C48)؛ لا ضريبة (C10/C13) | T1 | opus | `accounting-standards`، `general-ledger`، `financial-statements` | قائم |
| C08 | `financial-accountant` | القيود والأستاذ والميزان والذمم والتسويات | لا سياسات (C07)؛ لا رقابة (C11) | T1 | inherit | `general-ledger`، `financial-statements`، `bank-reconciliation`، `accounts-receivable-payable` | قائم |
| C09 | `cost-accountant` | التكاليف والمخزون والوصفات ومراكز الربحية | لا سلاسل إمداد تشغيلية (C37) | T1 | inherit | `cost-accounting`، `restaurant-accounting` | قائم |
| C10 | `zatca-specialist` | ضريبة القيمة المضافة والفوترة الإلكترونية فقط | **لا زكاة ولا ضريبة دخل ولا استقطاع (C13)** | T1 | inherit | `saudi-zatca-compliance` | قائم |
| C11 | `financial-controller` | الرقابة الداخلية والإقفال والاعتمادات وفصل المهام | لا كشف احتيال بالتحليل (C16)؛ لا مخاطر مؤسسية (C44) | T1 | inherit | `bank-reconciliation`، `accounts-receivable-payable`، `accounting-standards` | قائم |
| C12 | `ifrs-socpa-expert` | نص المعيار (IFRS for SMEs كما اعتمدته SOCPA) وتحديثاته وأثرها | **رأيه استشاري؛ القرار لـ C07** | T1 | opus | `accounting-standards` | مسودة — بانتظار اختبارات القدرة |
| C13 | `zakat-tax-expert` | الزكاة وضريبة الدخل والاستقطاع والالتزامات النظامية | **لا ضريبة قيمة مضافة ولا فوترة (C10)** | T1 | inherit | `zakat-income-tax` | مسودة — بانتظار اختبارات القدرة |
| C14 | `treasury-expert` | السيولة والبنوك والخزينة والتدفقات النقدية | لا تسوية بنكية تفصيلية (C08) | T1 | inherit | `treasury-cash`، `bank-reconciliation` | مسودة — بانتظار اختبارات القدرة |
| C15 | `fpa-expert` | الموازنات والتنبؤ والانحرافات والسيناريوهات؛ **+ ذكاء الأعمال** (المؤشرات وتعريفاتها ومطابقتها للأستاذ) — توسيع 2026-12-04 | لا تنبؤ آلي بالذكاء الاصطناعي (C42/C43) | T1 | inherit | `fpa-budgeting`، `dashboard-design` | مسودة — بانتظار اختبارات القدرة |
| C16 | `forensic-accountant` | أنماط الاحتيال والتكرار والشذوذ، بتحليل بيانات اختبارية؛ **+ التدقيق الداخلي القائم على المخاطر** (اختبار فعالية الضوابط دون تصميمها) — توسيع 2026-12-04 | لا ضوابط وقائية (C11)؛ لا بيانات حقيقية | T1 | inherit | `fraud-analytics` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 3 — الأمن السيبراني

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C17 | `security-auditor` | التدقيق الأمني العام وتقييم المخاطر والقواعد والعزل | لا اختبار هجومي (C18)؛ لا API تفصيلي (C21) | T1 | opus | `rbac-permissions`، `multi-tenant-architecture` | قائم |
| C18 | `red-team-lab` | اختبارات هجومية مصرح بها على **المحاكي المحلي وحده** | **ممنوع: الإنتاج، Render، Firebase الحقيقي، أي نطاق خارجي** | T5 | opus | `security-lab-testing` | مسودة — بانتظار اختبارات القدرة |
| C19 | `blue-team` | المراقبة والكشف وقواعد التنبيه والسجلات | لا إدارة حادثة جارية (C23) | T1 | inherit | `sre-observability` | مسودة — بانتظار اختبارات القدرة |
| C20 | `devsecops-engineer` | الأمن في CI: الفحوص والاعتماديات والأسرار وسلسلة التوريد | تعديل `.github/workflows/**` يمر بطلب موافقة (قاعدة `ask` قائمة) | T4 | inherit | `appsec-owasp-review` | مسودة — بانتظار اختبارات القدرة |
| C21 | `appsec-api-expert` | OWASP Top 10 وAPI Top 10 وASVS للخادم والواجهات | لا قواعد Firestore (C17) | T1 | inherit | `appsec-owasp-review` | مسودة — بانتظار اختبارات القدرة |
| C22 | `privacy-pdpl-expert` | حماية البيانات الشخصية والاحتفاظ والتقليل والموافقة | **لا يصدر شهادة امتثال** | T1 | inherit | `privacy-pdpl` | مسودة — بانتظار اختبارات القدرة |
| C23 | `incident-response` | خطط الاحتواء والتعافي والتحقيق والتمارين | لا مراقبة يومية (C19) | T3 | inherit | `incident-response` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 4 — الهندسة البرمجية والموثوقية

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C24 | `erp-architect` | المعمارية العامة وتدفق البيانات بين الوحدات؛ **+ تحليل الأعمال والعمليات** (متطلبات، تدفقات، معايير قبول) — توسيع 2026-12-04 | لا تصميم مجموعات Firestore تفصيلي (C25) | T3 | opus | `competitive-parity`، `erp-gap-analysis`، `erp-module-builder`، `multi-tenant-architecture` | قائم |
| C25 | `database-architect` | المجموعات والفهارس وسلامة البيانات والعزل | لا تنفيذ ترحيل (C31 يصمم والمالك يعتمد) | T3 | inherit | `database-design`، `multi-tenant-architecture` | قائم |
| C26 | `backend-engineer` | المحرك والخادم والصلاحيات | لا واجهات (C27) | T4 | inherit | `api-integration`، `rbac-permissions`، `erp-module-builder` | قائم |
| C27 | `frontend-engineer` | الواجهات والتفاعل | لا منطق محاسبي | T4 | inherit | `design-system`، `responsive-layouts`، `premium-ui-design` | قائم |
| C28 | `integration-engineer` | التكاملات في بيئات الاختبار | لا إنتاج | T4 | inherit | `api-integration`، `saudi-zatca-compliance` | قائم |
| C29 | `sre-engineer` | التوافر والمراقبة وأهداف الخدمة (SLO) | لا اختبار حمل (C30)؛ لا نسخ احتياطي (C32) | T3 | inherit | `sre-observability` | مسودة — بانتظار اختبارات القدرة |
| C30 | `performance-expert` | الأداء والحمل والتوسع | لا تعديل كود الإنتاج؛ يكتب في `tests/perf/**` فقط | T4 | inherit | `performance-load-testing` | مسودة — بانتظار اختبارات القدرة |
| C31 | `data-migration-expert` | خطط الترحيل والتوافق الرجعي والتحقق بعد الترحيل | **لا يشغل ترحيلًا** (موافقة المالك) | T3 | inherit | `data-migration`، `database-design` | مسودة — بانتظار اختبارات القدرة |
| C32 | `bcdr-expert` | النسخ والاستعادة واستمرارية الأعمال (RPO/RTO) | لا يشغل سكربتات النسخ (ممنوعة في الإعدادات) | T3 | inherit | `backup-restore-dr` | مسودة — بانتظار اختبارات القدرة |
| C33 | `test-automation-lead` | بنية الاختبارات وتغطية الانحدار واختبارات القبول المستقلة | **لا يكتب اختبار قبول لكود كتبه؛ لا يعدل `tests/validation/**`** | T4 | inherit | `erp-regression-testing` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 5 — التشغيل والتصميم وتجربة العملاء

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C34 | `uiux-director` | تجربة المستخدم والتصميم العام | لا تعديل الهوية المعتمدة | T4 | inherit | `premium-ui-design`، `design-system`، `dashboard-design`، `responsive-layouts` | قائم |
| C35 | `reports-designer` | التقارير والمطبوعات | لا منطق أرقام | T4 | inherit | `financial-report-design`، `pdf-print-engine`، `excel-reporting` | قائم |
| C36 | `icon-designer` | الأيقونات والحركات ضمن الهوية | **الهوية مقفلة** (`brand/` ممنوع) | T4 | inherit | `app-icon-design`، `svg-icon-system` | قائم |
| C37 | `supply-chain-expert` | المشتريات والمخزون والإنتاج والإمداد تشغيليًا | لا تقييم تكلفة (C09) | T1 | inherit | `inventory-supply-chain` | مسودة — بانتظار اختبارات القدرة |
| C38 | `restaurant-ops-expert` | تشغيل المطاعم والتجزئة ونقاط البيع | لا قيود محاسبية (C08) | T1 | inherit | `restaurant-accounting` | مسودة — بانتظار اختبارات القدرة |
| C39 | `hr-labor-expert` | الموارد البشرية والرواتب والتأمينات ونظام العمل | **لا يفترض لائحة المنشأة؛ يسأل المالك** | T1 | inherit | `saudi-hr-payroll` | مسودة — بانتظار اختبارات القدرة |
| C40 | `ux-research-a11y` | سلوك المستخدم وإتاحة الوصول (WCAG) | لا يعتمد التصميم (C49) | T1 | inherit | `accessibility-research` | مسودة — بانتظار اختبارات القدرة |
| C41 | `customer-success` | التهيئة والدعم والتدريب وتجربة الاشتراك؛ **+ التوثيق المؤسسي** (أدلة المستخدم والتشغيل والإدارة في `docs/guides/`) — توسيع 2026-12-04 | لا تسعير (C06) | T3 | inherit | `customer-success-ops` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 6 — الذكاء الاصطناعي والحوكمة

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C42 | `ai-architect` | تصميم AI CFO والمراجع الذكي والتنبؤ داخل حدود الصلاحيات | **لا ذكاء اصطناعي يعدل قيدًا أو رصيدًا** | T3 | opus | `ai-evaluation-safety`، `api-integration` | مسودة — بانتظار اختبارات القدرة |
| C43 | `ai-eval-safety` | قياس الدقة والهلوسة وحقن التعليمات والتكلفة | لا يصمم الميزة التي يقيّمها | T2 | inherit | `ai-evaluation-safety` | مسودة — بانتظار اختبارات القدرة |
| C44 | `governance-risk` | سجل المخاطر المؤسسية والقرارات والحوكمة | لا ضوابط مالية (C11)؛ لا بوابة جودة (C47) | T3 | inherit | `council-review-protocol` | مسودة — بانتظار اختبارات القدرة |
| C45 | `external-review-coordinator` | إعداد حزمة المراجعة لـ ChatGPT واستلام ردها (يدويًا عبر المالك) | **لا يدعي اتصالًا آليًا؛ لا ينشر في GitHub بنفسه** | T3 | inherit | `council-review-protocol` | مسودة — بانتظار اختبارات القدرة |

## اللجنة 7 — الجودة والاعتماد المستقل

| ID | الوكيل | الاختصاص | خارج النطاق | الفئة | النموذج | المهارات | الحالة |
|---|---|---|---|---|---|---|---|
| C46 | `qa-engineer` | الاختبارات الوظيفية والتكاملية للميزة | لا يعتمد؛ لا بنية الاختبارات (C33) | T4 | inherit | `erp-regression-testing` | قائم |
| C47 | `quality-assurance-director` | بوابة الجودة الشاملة وحكمها | لا ينفذ | T2 | opus | `erp-regression-testing` | قائم |
| C48 | `accounting-validation-agent` | التحقق المحاسبي المستقل وإعادة الحساب | لا يحكم بالمعيار (C07) | T2 | opus | `general-ledger`، `financial-statements`، `accounting-standards` | قائم |
| C49 | `design-quality-auditor` | التدقيق البصري وجودة التصميم | لا يصمم | T2 | inherit | `design-system`، `financial-report-design`، `svg-icon-system`، `responsive-layouts` | قائم |
| C50 | `release-approval-agent` | جاهزية الإصدار وأدلته | لا يمنح موافقة بشرية | T2 | opus | `erp-regression-testing` | قائم |

## سجل المهارات (44)

| المهارة | الحالة | الأدوار |
|---|---|---|
| `accounting-standards` | قائمة | C07، C11، C12، C48 |
| `accounts-receivable-payable` | قائمة | C08، C11 |
| `api-integration` | قائمة | C26، C28، C42 |
| `app-icon-design` | قائمة | C36 |
| `bank-reconciliation` | قائمة | C08، C11، C14 |
| `competitive-parity` | قائمة | C24 |
| `cost-accounting` | قائمة | C09 |
| `dashboard-design` | قائمة | C34، C15 |
| `database-design` | قائمة | C25، C31 |
| `design-system` | قائمة | C27، C34، C49 |
| `erp-gap-analysis` | قائمة | C01، C02، C03، C04، C05، C24 |
| `erp-module-builder` | قائمة | C24، C26 |
| `erp-regression-testing` | قائمة | C33، C46، C47، C50 |
| `excel-reporting` | قائمة | C35 |
| `financial-report-design` | قائمة | C35، C49 |
| `financial-statements` | قائمة | C07، C08، C48 |
| `general-ledger` | قائمة | C07، C08، C48 |
| `multi-tenant-architecture` | قائمة | C17، C24، C25 |
| `pdf-print-engine` | قائمة | C35 |
| `premium-ui-design` | قائمة | C27، C34 |
| `rbac-permissions` | قائمة | C17، C26 |
| `responsive-layouts` | قائمة | C27، C34، C49 |
| `restaurant-accounting` | قائمة | C09، C38 |
| `saudi-zatca-compliance` | قائمة | C10، C28 |
| `svg-icon-system` | قائمة | C36، C49 |
| `accessibility-research` | جديدة | C40 |
| `ai-evaluation-safety` | جديدة | C42، C43 |
| `appsec-owasp-review` | جديدة | C20، C21 |
| `backup-restore-dr` | جديدة | C32 |
| `council-review-protocol` | جديدة | C44، C45 |
| `customer-success-ops` | جديدة | C41 |
| `data-migration` | جديدة | C31 |
| `fpa-budgeting` | جديدة | C15 |
| `fraud-analytics` | جديدة | C16 |
| `incident-response` | جديدة | C23 |
| `inventory-supply-chain` | جديدة | C37 |
| `performance-load-testing` | جديدة | C30 |
| `privacy-pdpl` | جديدة | C22 |
| `saas-pricing-economics` | جديدة | C03، C06 |
| `saudi-hr-payroll` | جديدة | C39 |
| `security-lab-testing` | جديدة | C18 |
| `sre-observability` | جديدة | C19، C29 |
| `treasury-cash` | جديدة | C14 |
| `zakat-income-tax` | جديدة | C13 |
