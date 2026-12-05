# بوابة G0 — مكتسب

## الحالة: BLOCKED

وثيقة التوجيه حُفظت حرفيًا واعتمدها المالك **مرجعيةً للحوكمة** (2026-12-04) دون اعتماد الجاهزية، وطلب **استمرار BLOCKED**. توجيه الجاهزية (20:35) أكّد BLOCKED، وعلّق تفويض G3 حتى اعتماد صريح منه، واعتمد حماية main مبدئيًا مع ترك تنفيذها له. البوابة موقوفة على إجراءات بيد المالك (تطبيق علاج RK-11، اعتماد الملفات المحمية، حماية `main`) وعلى إثبات الحارس حيًا. التفاصيل والقائمة الموحدة في `G0_SECURITY_HARDENING_REPORT.md`؛ `G0_READINESS_REPORT.md` لقطة سابقة من اليوم نفسه.

**اكتمال التوثيق ليس اعتمادًا.** لا تتغير الحالة إلى APPROVED إلا بملف يكتبه المالك في `docs/approvals/granted/`.

## الملفات
| الملف | المحتوى |
|---|---|
| `G0_GOVERNANCE_DIRECTIVE.md` | توجيه المالك حرفيًا — **معتمد مرجعيةً للحوكمة (2026-12-04) دون اعتماد الجاهزية التشغيلية** (بصمة SHA-256) |
| `G0_SECURITY_HARDENING_DIRECTIVE.md` | توجيه التحصين الأمني حرفيًا (2026-12-04) |
| **`G0_FINAL_READINESS_AND_BLOCKERS_AR.md`** | **التقرير الموحد الحالي (2026-12-05) — ابدأ منه** |
| **`OWNER_APPROVAL_REGISTER_AR.md`** | **السجل الوحيد لقراراتك المعلقة** |
| `GOVERNANCE_HARDENING_PROPOSAL.md` · `SECURITY_ENFORCEMENT_TEST_PLAN.md` · `REPOSITORY_PRIVACY_DECISION_REPORT.md` · `PROFESSIONAL_COMPETENCY_GAP_PLAN.md` · `SYSTEM_MUTATION_FAULT_INJECTION_PLAN.md` · `PHASE_EXIT_CRITERIA.md` · `SCORING_ENGINE_REFERENCE.json` | مخرجات إغلاق الحوكمة |
| `G0_GOVERNANCE_CLOSURE_DIRECTIVE.md` | التوجيه حرفيًا |
| `EXTERNAL_ASSURANCE_FINDINGS.md` | عيوب محرك التأهيل وإصلاحها |
| `SCORING_ENGINE_SECURITY_AUDIT.md` · `SCORING_REGRESSION_REPORT.md` · `REVIEWER_IDENTITY_CONTROL_DESIGN.md` · `QUALIFICATION_BYPASS_TEST_REPORT.md` · `UPDATED_COMPETENCY_GAP_MATRIX.csv` | مخرجات المعالجة |
| `SIX_GATE_QUALIFICATION_STANDARD.md` · `INDEPENDENT_GRADING_PROTOCOL.md` | المعيار ذو البوابات الست وبروتوكول التصحيح المستقل |
| `G0_EXTERNAL_ASSURANCE_REMEDIATION_DIRECTIVE.md` · `G0_GOVERNANCE_HARDENING_DIRECTIVE.md` | التوجيهان حرفيًا |
| `G0_INDEPENDENT_ASSURANCE_READINESS.md` | تقرير الضمان المستقل السابق |
| `OWNER_APPROVAL_DECISION_PACK_AR.md` | القرارات المطلوبة منك بالعربية |
| `G0_REMAINING_BLOCKERS.md` | العوائق المتبقية |
| `DELEGATION_CRITICAL_REVIEW.md` · `GITHUB_SECURITY_OPTIONS_MATRIX.md` · `COUNCIL_QUALIFICATION_STANDARD.md` | المراجعة النقدية للمصفوفة، خيارات أمن GitHub، معيار التأهيل |
| `G0_INDEPENDENT_ASSURANCE_DIRECTIVE.md` · `G0_QUALIFICATION_REVIEW_DIRECTIVE.md` | التوجيهان حرفيًا (بصمة SHA-256) |
| `G0_QUALIFICATION_STATUS_REPORT.md` | تقرير المستويات الستة السابق |
| `G0_INDEPENDENT_QUALIFICATION_DIRECTIVE.md` | توجيه التأهيل المستقل ومصفوفة التفويض حرفيًا (بصمة SHA-256) |
| `../../docs/council/delegation/DELEGATION_MATRIX.md` | مصفوفة التفويض المؤسسية المقترحة (50 عضوًا، 57 قرارًا) |
| `G0_READINESS_FINAL_REPORT.md` | تقرير توجيه الجاهزية (2026-12-04 20:35) |
| `G0_READINESS_DIRECTIVE.md` | توجيه الجاهزية والتأهيل حرفيًا (بصمة SHA-256) — تعليق G3، حماية main مبدئيًا، تجربة Codespaces واحدة |
| `G0_QUALIFICATION_READINESS_MATRIX.md` | مصفوفة التأهيل 10×50 (مولّدة آليًا) |
| `B2_RK11_GUARD_VERIFICATION_PLAN.md` | خطة التحقق الحي من الحارس (8 ضوابط، 26 حالة) |
| `C47_EXTERNAL_BENCHMARK_REVIEW.md` | آلية المراجعة الخارجية للمقارنات |
| `ISSUE_344_ITEM_REVIEW.md` | قرارات #344 بندًا بندًا بعمود لقرارك |
| `G0_EXIT_CRITERIA_AND_COSTS.md` | معايير الخروج، التكلفة، إعدادات Codespaces، خطوات التابلت |
| **`G0_OWNER_EXECUTION_PACK/`** | **حزمة تنفيذ المالك (الحالية): الأدلة العشرة والقائمة المرتبة — ابدأ من `README.md` فيها** |
| `G0_OWNER_DECISION_DIRECTIVE.md` | توجيه قرارات المالك (Security Enforcement & Qualification) حرفيًا |
| `TABLET_CONTINUITY_DIRECTIVE.md` | خطة الاستمرار بالتابلت كما وردت |
| `G0_SECURITY_HARDENING_REPORT.md` | تقرير التحصين السابق (الحالة والأدلة حتى commit `0674431`) |
| `RK11_THREAT_MODEL_AND_DESIGN.md` | نمذجة التهديدات والعلاج v2.1 |
| `PROTECTED_FILES_REVIEW.md` | مراجعة الملفات المحمية ونص الاعتماد المطلوب |
| `COUNCIL_QUALIFICATION_PLAN.md` | خطة اختبارات القدرة |
| `ISSUE_344_DECISIONS.md` | المهمة #344 مستعادة وقراراتها |
| `G0_REGISTER.md` | التحقق من المرجعية، مصفوفة النطاق، تغطية الاختصاصات، الاعتماديات، القرارات، الاعتمادات، فهرس الأدلة |
| `PR_OVERLAP_MATRIX.md` | منع التكرار بين PR #345 وPR #346 والمهمة #344 |
| `EXTERNAL_TOOLS_ASSESSMENT.md` | تقييم الأدوات الخمس — لا تثبيت |
| `G0_READINESS_REPORT.md` | حكم `/g0-review` المقترح والقرارات المطلوبة |
| `../council/ROLE_STATUS_REGISTER.md` | حالة الأدوار الخمسين وفق السلّم الستة |

## تفويض المالك التنفيذي المحدود (2026-12-05، 02:05)
| الملف | المحتوى |
|---|---|
| `G0_OWNER_AUTHORIZED_EXECUTION_DIRECTIVE.md` | نص التفويض حرفيًا |
| `G0_AUTHORIZED_EXECUTION_FINAL_REPORT_AR.md` | **ابدأ هنا** — التقرير الموحد والعوائق وما يحتاجه المالك |
| `UPDATED_OWNER_APPROVAL_REGISTER_AR.md` | **المرجع الوحيد للقرارات** (يحل محل `OWNER_APPROVAL_REGISTER_AR.md`) |
| `OWNER_AUTHORIZATION_SCOPE_AR.md` | نطاق التفويض والصلاحيات الفعلية للجلسة |
| `MAIN_BRANCH_PROTECTION_EVIDENCE.md`، `GITLEAKS_ENFORCEMENT_REPORT.md`، `SECURITY_LAB_LIVE_TEST_REPORT.md`، `DEPENDABOT_SECURITY_STATUS.md` | الأمن |
| `DELEGATION_MATRIX_HARDENING_REPORT.md` | تحصين التفويض وسجل العضوية وسجل التدقيق |
| `ESBUILD_INSTALLATION_SECURITY_REPORT.md`، `ACCOUNTING_ENGINE_MUTATION_REPORT.md` | esbuild وقياس المحرك المحاسبي (متعذران) |
| `SPECIALIST_111_COMPLETION_REPORT.md`، `V7_REFERENCE_REGISTER.json` | الحالات التخصصية ومراجعها (السجل يُستبعد من مساحة الخبراء) |
| `INDEPENDENT_REVIEW_HANDOVER.md` | تسليم حزمة المراجعة الخارجية |

## ملاحظة على التسمية
«G0» في `PROJECT_AUDIT/ERP_V48/PROJECT_MASTER_PLAN.md` هي بوابة خط الأساس للمرحلة 00 من مشروع v48 (اعتمدها المالك في نوفمبر 2026). أما هذا المجلد فبوابة G0 لحوكمة المجلس الدائم. لا يُخلط بينهما.
