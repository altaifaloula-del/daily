<!--
توجيه المالك (2026-12-05، 01:29 بتوقيت الرياض) — «External Assurance Findings & Mandatory Remediation». أُرفق ملفًا في جلسة Claude.
الحفظ: النص أدناه منقول حرفيًا؛ يتحقق منه tests/ai-team/scoring-engine-hardening.test.mjs ببصمة SHA-256.
ليس ملف موافقة في docs/approvals/granted/، ولا تفويضًا لـ G3، ولا انتقالًا إلى G1.
-->

MUKTASAB — External Assurance Findings & Mandatory Remediation

المرجع

PR #345
Branch: council-v2
Baseline commit: f55dc14

أجرى ChatGPT مراجعة خارجية إضافية للحزم الثلاث، وفحص الشيفرة الفعلية لمحرك التصحيح، وشغّل حالات اختبار اصطناعية باستخدام Node.js.

ثبت تطابق السيناريوهات الـ371 بين نسختي الاختبار والتصحيح، وتطابق مفاتيح v5 الخمسين.

لكن اكتُشفت عيوب جديدة في محرك التأهيل.

أولًا: القيود غير القابلة للتجاوز

* G0 = BLOCKED.
* G3 = SUSPENDED.
* لا تشغّل أي عضو.
* لا تدمج أي PR.
* لا تلمس main أو PR #346.
* لا تعدّل الملفات المحمية دون تفويض.
* لا تسجل اعتمادًا باسم المالك.
* لا تنفق أي رصيد.
* لا تنشر مفاتيح الإجابات.
* لا تعتبر هذه المراجعة شهادة اعتماد بشري مستقل.

ثانيًا: إصلاح العيوب المكتشفة

AUD-01 — Missing Numeric Answer Accepted

ثبت أن gradeField يقبل undefined عندما تكون القيمة المتوقعة صفرًا.

أعد إنتاج العيب قبل إصلاحه.

ارفض الإجابة الرقمية المفقودة وnull والقيم غير الصالحة قبل التحويل الرقمي.

AUD-02 — Blank Numeric Answer Accepted

ثبت قبول النص الفارغ أو المسافات باعتبارها صفرًا.

اختبر كذلك:

* Empty string
* Whitespace
* Boolean
* Empty array
* Object
* NaN
* Infinity
* Missing field
* Malformed numeric strings

لا تسمح بالتحويل الضمني غير الآمن.

حافظ على دعم الأرقام العربية والإنجليزية الصحيحة وفق صيغة معلنة.

AUD-03 — Invalid Dimension Mapping

ثبت أن dims_map يستطيع منح بُعد حالة PASS عندما يشير إلى حقل غير موجود.

أنشئ Schema Validation صارمًا قبل التصحيح.

ارفض:

* الأبعاد غير المعروفة.
* الحقول غير الموجودة.
* خرائط الأبعاد الفارغة.
* أنواع التصحيح غير المعروفة.
* الحقول غير المغطاة وفق المعيار.
* المفاتيح المكررة.
* عدم تطابق معرف السؤال والمفتاح والدور.

اعتمد Fail Closed وليس Fail Open.

AUD-04 — Reviewer Identity & Independence

التحقق النصي من اسم المراجع لا يثبت استقلاليته.

صمّم آلية تحقق تشمل:

* Reviewer Registry.
* Verified Reviewer ID.
* Conflict of Interest Declaration.
* Separation of Duties.
* Signed Review Records.
* Answer Hash Binding.
* Rubric Version Binding.
* Scenario Version Binding.
* Immutable Audit Trail.

لا تدّعِ تحقق الهوية البشرية إذا لم تتوفر وسيلة حقيقية لإثباتها.

AUD-05 — Unresolved Grading Disputes

امنع الاعتماد النهائي إذا وجدت:

* خلافات غير محسومة.
* مراجعات ناقصة.
* مراجعات غير موثقة.
* حقول حرجة لم تُحكّم.
* عينة غير كافية لإثبات اتفاق المراجعين.

لا تعتبر عدم بلوغ 20 حكمًا دليلًا على الاتفاق.

ميّز بين نجاح تنفيذ أداة القياس ونجاح عملية الاعتماد.

ثالثًا: مراجعة شاملة لمحرك التصحيح

نفّذ مراجعة عدائية لجميع أنواع التصحيح، وليس العيوب الخمسة فقط.

افحص:

* Type Coercion.
* Schema Validation.
* Missing Answers.
* Empty Values.
* Numeric Tolerance.
* Set Metrics.
* Duplicate Answers.
* Critical Failure Enforcement.
* Mandatory Scenario Enforcement.
* Behavioral Evidence.
* Reviewer Authentication.
* Manifest Integrity.
* Cross-Suite Qualification.
* Exit Codes.
* False Positive Qualification.
* False Negative Qualification.

تحقق من أن اجتياز مجموعة واحدة لا يمنح الدور اعتمادًا شاملًا.

تحقق من أن الحقول السلوكية لا تعتمد على ادعاء الوكيل فقط.

رابعًا: سد فجوات التأهيل

وفق ملف القياسات:

D1: خمسة أعضاء فقط يمتلكون ثلاثة أدلة آلية على الأقل.

D9: اثنا عشر عضوًا.

D10: خمسة عشر عضوًا.

أعد بناء الأدلة الضعيفة وفق التخصص الحقيقي لكل عضو.

لا تستخدم عدد الأسئلة أو فشل وكيل سطحي واحد دليلًا كافيًا على الخبرة المهنية.

اختبر عدة استراتيجيات سطحية مستقلة، دون كشف المفاتيح.

استكمل معيار التأهيل ذي البوابات الست الذي سبق طلبه.

خامسًا: الاختبارات المطلوبة

* Regression Tests.
* Negative Tests.
* Boundary Tests.
* Property-Based Tests.
* Mutation Tests.
* Adversarial Tests.
* Fail-Closed Tests.
* Qualification Bypass Tests.

ازرع العيوب المكتشفة مجددًا داخل نسخة اختبار معزولة، وأثبت أن الاختبارات الجديدة تكتشفها.

أعد تصحيح جميع السيناريوهات الـ371 باستخدام المحرك المصحح دون تشغيل الأعضاء.

وثّق أثر الإصلاح على القياسات السابقة.

سادسًا: المخرجات

1. EXTERNAL_ASSURANCE_FINDINGS.md
2. SCORING_ENGINE_SECURITY_AUDIT.md
3. SCORING_REGRESSION_REPORT.md
4. REVIEWER_IDENTITY_CONTROL_DESIGN.md
5. QUALIFICATION_BYPASS_TEST_REPORT.md
6. UPDATED_COMPETENCY_GAP_MATRIX.csv
7. G0_REMAINING_BLOCKERS.md

احفظ العمل المسموح به في PR #345 فقط.

إذا احتاج الإصلاح تعديل ملف محمي، جهّز المقترح والاختبارات خارج الملف المحمي وانتظر التفويض.

أعد تقريرًا صريحًا يتضمن العيوب المؤكدة، والعيوب المحتملة، والإصلاحات، والاختبارات، والأدلة، والقيود المتبقية.

لا تعلن الجاهزية بسبب ارتفاع عدد الاختبارات الناجحة.

END OF DIRECTIVE