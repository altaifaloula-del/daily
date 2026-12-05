# فهرس المجلس الاستشاري لمكتسب

فهرس فقط؛ لا يكرر المحتوى. الأعداد أدناه مأخوذة بالعدّ الفعلي للملفات بتاريخ 2026-12-04 على الفرع `council-v2`، ويتحقق منها آليًا `tests/ai-team/council-commands.test.mjs` و`tests/ai-team/council-integrity.test.mjs`.

## الأعداد المثبتة
| البند | العدد | المصدر | الحالة |
|---|---|---|---|
| الأدوار (الوكلاء) | 50 | `.claude/agents/*.md` + `docs/council/COUNCIL_REGISTRY.md` | 20 «قائم» + 30 «مسودة — بانتظار اختبارات القدرة» |
| المهارات | 43 | `.claude/skills/*/SKILL.md` | 24 أصلية + 19 جديدة |
| سيناريوهات القدرة v1 | 90 | `tests/council/evals/scenarios/` | 30 خبيرًا × 3؛ **لم تُشغَّل حيًا بعد** (التشغيل في G3) |
| سيناريوهات القدرة v2 | 120 | `tests/council/evals/v2/scenarios/` | **لم تُشغَّل حيًا بعد**؛ مفاتيحها عامة ⇒ للتدريب لا للحسم |
| سيناريوهات القدرة v3 | 72 | `tests/council/evals/v3/scenarios/` (أسئلة فقط) | مفاتيحها **خارج المستودع**؛ بيان بصمات مملّحة؛ v2 ∪ v3 تغطي الخمسين — الكفاية: `governance/G0/G0_OWNER_EXECUTION_PACK/06_QUALIFICATION_MATRIX_50.md` |
| أوامر المجلس | 10 | `.claude/commands/` | جديدة (2026-12-04) |
| حارس الصلاحيات | 1 | `.claude/hooks/council-guard.mjs` + `.claude/council-policy.json` | مسجّل في `.claude/settings.json` بفشل مغلق؛ الإثبات الحي في G3 |

«قائم» يعني أن الدور موجود ومستخدم منذ ما قبل V2.0، لا أنه اجتاز اختبارات القدرة الجديدة. حالة كل دور وفق سلّم التوجيه G0 (REGISTERED / DRAFT / TESTED / QUALIFIED / APPROVED / SUSPENDED) في `governance/council/ROLE_STATUS_REGISTER.md`: حاليًا 20 REGISTERED و30 DRAFT ولا شيء أعلى. الخبراء الثلاثون الجدد يُستشارون ولا يُبنى على رأيهم وحده حتى ينجحوا.

## الوثائق المرجعية (في `docs/council/`)
- السجل والحدود: `docs/council/COUNCIL_REGISTRY.md` · المسؤوليات: `docs/council/RACI_MATRIX.md` · الميثاق: `docs/council/COUNCIL_CHARTER.md`
- الاجتماعات: `docs/council/MEETING_PROTOCOL.md` · المراجعة المشتركة مع ChatGPT: `docs/council/CHATGPT_CLAUDE_PROTOCOL.md`
- القرارات: `docs/council/DECISION_LOG.md`، `docs/council/COUNCIL_DECISIONS_2026-11-26.md` · الاعتراضات: `docs/council/DISSENT_REGISTER.md`، `docs/council/g3/OPEN_OBJECTIONS.md`
- المخاطر: `docs/council/RISK_REGISTER.md` · الأدلة: `docs/council/EVIDENCE_REGISTER.md` · الجودة والأمن: `docs/council/QUALITY_POLICY.md`، `docs/council/SECURITY_POLICY.md`
- تصميم G1: `design-g1/` · تحضير G3: `g3/` · حماية `main` المقترحة: `github-protection/`

## الأوامر
| الأمر | الملف | الأدوار الأساسية |
|---|---|---|
| `/council` | `.claude/commands/council.md` | المنسق C01 يختار المختصين + مدقق من اللجنة 7 |
| `/council-audit` | `.claude/commands/council-audit.md` | C48، C11، C17، C49، C47، C44 |
| `/council-security` | `.claude/commands/council-security.md` | C17، C21، C22، C20، C19 (بلا C18) |
| `/council-finance` | `.claude/commands/council-finance.md` | C07، C08، C09، C10، C13، C12، C11 + C48 إلزامي |
| `/council-erp` | `.claude/commands/council-erp.md` | C24، C25، C37، C38، C39، C31، C04، C05 |
| `/council-design` | `.claude/commands/council-design.md` | C34، C40، C35، C36، C27 + C49 إلزامي |
| `/council-benchmark` | `.claude/commands/council-benchmark.md` | C04، C05، C03، C02، C06 |
| `/council-quality` | `.claude/commands/council-quality.md` | C46، C33، C30، C48، C49 + C47 للحكم |
| `/council-status` | `.claude/commands/council-status.md` | قراءة فقط |
| `/g0-review` | `.claude/commands/g0-review.md` | قراءة واختبار؛ الحكم توصية للمالك |

## ما أُعيد استخدامه بدل التكرار
- `governance/council/` = فهرس لـ `docs/council/`، لا نسخة منه.
- الحارس والسياسة والإعدادات القائمة استُخدمت كما هي؛ لم يُعدَّل `.claude/settings.json` (محمي من الحارس نفسه، ويعدّله المالك وحده).
- لم تُضف أدوار أو مهارات جديدة: العدد 50/43 مكتمل في PR #345، وتوسعة المجلس مجمّدة بقرار المالك (ديسمبر 2026).
