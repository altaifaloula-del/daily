# G1 — خريطة الفهارس وقواعد الدرجة الموزونة

## 1. الفهارس بدل التكرار (قرار المالك 3)
**القاعدة:** الملف المطلوب الذي له مصدر قائم يُنشأ **فهرسًا قصيرًا** فيه: الغرض، والمصدر المعتمد بمساره، ومن يملك تحديثه، وتاريخ آخر مراجعة. **لا نسخ للمحتوى.** ولا يُنشأ سجل جديد إلا حيث لا مصدر مكافئًا.
فحص G3: ملف الفهرس أقصر من حد معين، ويحتوي رابطًا لمصدر موجود فعلًا (يفشل الاختبار إذا اختفى المصدر).

| الملف المطلوب | النوع | المصدر المعتمد | المالك (ID) |
|---|---|---|---|
| `AGENTS.md` (الجذر) | **فهرس** | `CLAUDE.md` + السياسات أدناه. يقرؤه ChatGPT/Codex وغيرهما | C01 |
| `CLAUDE.md` | **تحديث** (الأعداد وإشارة إلى المجلس فقط) | — | المالك |
| `docs/council/COUNCIL_CHARTER.md` | **جديد** | دستور المجلس (البنود العشرون) — لا مكافئ قائمًا | المالك |
| `docs/council/COUNCIL_REGISTRY.md` | **جديد** | من `design-g1/01` — المصدر الوحيد للأسماء | C01 |
| `docs/council/COUNCIL_ARCHITECTURE.md` | **فهرس + إضافة** | `docs/AI_TEAM_ARCHITECTURE.md` (يُحدَّث هناك) | C01 |
| `docs/council/EXPERT_RESPONSIBILITIES.md` | **فهرس** | ملفات `.claude/agents/*.md` نفسها (لا تكرار للاختصاصات) | C01 |
| `docs/council/RACI_MATRIX.md` | **جديد** | من `design-g1/02` | C01 |
| `docs/council/MEETING_PROTOCOL.md` | **جديد** | لا مكافئ قائمًا | C01 |
| `docs/council/DECISION_LOG.md` | **فهرس** | `PROJECT_AUDIT/ERP_V48/DECISION_LOG.md` (قرارات المالك) + `docs/council/COUNCIL_DECISIONS_2026-11-26.md` | المالك |
| `docs/council/DISSENT_REGISTER.md` | **جديد** | لا مكافئ قائمًا | C01 |
| `docs/council/RISK_REGISTER.md` | **جديد** + إحالة | `PROJECT_AUDIT/BUG_REGISTER.md` للعيوب؛ السجل الجديد للمخاطر المؤسسية فقط | C44 |
| `docs/council/QUALITY_POLICY.md` | **فهرس** | `docs/QUALITY_CONTROL_FRAMEWORK.md` + `docs/HUMAN_APPROVAL_POLICY.md` + `scripts/quality-gate.mjs` | C47 |
| `docs/council/SECURITY_POLICY.md` | **فهرس** | `docs/SECURITY_GUARDRAILS.md` + `tests/security/CONSTITUTION.md` + `design-g1/06` | C17 |
| `docs/council/CHATGPT_CLAUDE_PROTOCOL.md` | **جديد** | من `design-g1/05` | C45 |
| `docs/council/EVIDENCE_REGISTER.md` | **فهرس + سجل** | `docs/AGENT_SKILL_TEST_RESULTS.md` وتقارير `docs/*_REPORT.md` وروابط CI؛ يضيف فقط ربط كل اعتماد بأدلته وبمن كتب ومن اعتمد | C47 |
| `docs/council/SAP_ODOO_GAP_ANALYSIS.md` | **فهرس + امتداد** | `docs/finance/02-GAP-ANALYSIS.md` + `PROJECT_AUDIT/FUNCTIONAL_AUDIT/FUNCTIONAL_GAP_REGISTER.md`؛ المقارنة الجديدة مع SAP/Odoo تُكتب بعد التفعيل (Deep Audit) | C04، C05 |
| `docs/council/ROADMAP.md` | **فهرس** | `PROJECT_AUDIT/ERP_V48/PROJECT_MASTER_PLAN.md` | C02 |

## 2. الدرجة الموزونة — مؤشر معلوماتي فقط (قرار المالك 4)
**الأوزان المعتمدة:** الدقة المحاسبية 20، الأمن 20، الهندسة 15، سلامة البيانات 15، التكامل التشغيلي 10، التصميم 10، الأداء 5، الامتثال 5. الهدف المرجعي 95.

**القواعد:**
1. **الحاكم هو حكم البوابة القائمة** (PASS / CONDITIONAL PASS / FAIL / BLOCKED). الدرجة لا ترفع حكمًا ولا تخفضه.
2. **المحور غير المقاس يظهر «غير مقاس»** ولا يأخذ أي درجة، **ولا يعاد توزيع وزنه** على المحاور الأخرى. مثال: إذا قيست محاور مجموع أوزانها 60 فقط، تُعرض الدرجة «x من 60 مقاسة، و40 غير مقاسة»، وليس رقمًا من 100.
3. لا محور يُقاس إلا بمقياس آلي معلن المصدر (أمر وناتجه). الحكم البشري يُعرض نصًا، ولا يُحوَّل إلى رقم.
4. أي فشل حرج يُعرض أعلى التقرير **قبل** الدرجة، مع عبارة «الدرجة لا تعوض هذا الفشل».
5. لا تُعرض الدرجة في أي مكان دون الحكم الحاكم بجانبها.

**مقاييس مقترحة (تتحدد في G2، وبعضها غير متاح اليوم):**
| المحور | مقياس ممكن اليوم | الحالة |
|---|---|---|
| الدقة المحاسبية | `tests/validation` (التحقق المستقل) + engine-validation | متاح |
| الأمن | اختبارات القواعد على المحاكي + فحص الأسرار + `npm audit` | متاح جزئيًا |
| الهندسة | `npm test` + البناء | متاح |
| سلامة البيانات | اختبارات التزامن والاستعادة القائمة | متاح جزئيًا |
| التكامل التشغيلي | — | **غير مقاس** |
| التصميم | `design-lint` + لقطات Playwright | متاح جزئيًا |
| الأداء | `tests/perf.test.mjs` | متاح جزئيًا |
| الامتثال | — | **غير مقاس** (لا يُقاس آليًا؛ يحتاج مختصًا) |
