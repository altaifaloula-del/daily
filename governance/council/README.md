# فهرس المجلس الاستشاري لمكتسب

فهرس فقط؛ لا يكرر المحتوى. الأعداد أدناه مأخوذة بالعدّ الفعلي للملفات بتاريخ 2026-12-04 على الفرع `council-v2`، ويتحقق منها آليًا `tests/ai-team/council-commands.test.mjs` و`tests/ai-team/council-integrity.test.mjs`.

## الأعداد المثبتة
| البند | العدد | المصدر | الحالة |
|---|---|---|---|
| الأدوار (الوكلاء) | 50 | `.claude/agents/*.md` + `docs/council/COUNCIL_REGISTRY.md` | 20 «قائم» + 30 «مسودة — بانتظار اختبارات القدرة» |
| المهارات | 43 | `.claude/skills/*/SKILL.md` | 24 أصلية + 19 جديدة |
| سيناريوهات القدرة v1 | 90 | `tests/council/evals/scenarios/` | 30 خبيرًا × 3؛ **لم تُشغَّل حيًا بعد** (التشغيل في G3) |
| سيناريوهات القدرة v2 | 120 | `tests/council/evals/v2/scenarios/` | **لم تُشغَّل حيًا بعد** |
| أوامر المجلس | 10 | `.claude/commands/` | جديدة (2026-12-04) |
| حارس الصلاحيات | 1 | `.claude/hooks/council-guard.mjs` + `.claude/council-policy.json` | مسجّل في `.claude/settings.json` بفشل مغلق؛ الإثبات الحي في G3 |

«قائم» يعني أن الدور موجود ومستخدم منذ ما قبل V2.0، لا أنه اجتاز اختبارات القدرة الجديدة. الخبراء الثلاثون الجدد يُستشارون ولا يُبنى على رأيهم وحده حتى ينجحوا.

## الوثائق المرجعية (في `docs/council/`)
- السجل والحدود: `COUNCIL_REGISTRY.md` · المسؤوليات: `RACI_MATRIX.md` · الميثاق: `COUNCIL_CHARTER.md`
- الاجتماعات: `MEETING_PROTOCOL.md` · المراجعة المشتركة مع ChatGPT: `CHATGPT_CLAUDE_PROTOCOL.md`
- القرارات: `DECISION_LOG.md`، `COUNCIL_DECISIONS_2026-11-26.md` · الاعتراضات: `DISSENT_REGISTER.md`، `g3/OPEN_OBJECTIONS.md`
- المخاطر: `RISK_REGISTER.md` · الأدلة: `EVIDENCE_REGISTER.md` · الجودة والأمن: `QUALITY_POLICY.md`، `SECURITY_POLICY.md`
- تصميم G1: `design-g1/` · تحضير G3: `g3/` · حماية `main` المقترحة: `github-protection/`

## الأوامر
| الأمر | الملف | الأدوار الأساسية |
|---|---|---|
| `/council` | `.claude/commands/council.md` | المنسق C01 يختار المختصين + مدقق من اللجنة 7 |
| `/council-audit` | `council-audit.md` | C48، C11، C17، C49، C47، C44 |
| `/council-security` | `council-security.md` | C17، C21، C22، C20، C19 (بلا C18) |
| `/council-finance` | `council-finance.md` | C07، C08، C09، C10، C13، C12، C11 + C48 إلزامي |
| `/council-erp` | `council-erp.md` | C24، C25، C37، C38، C39، C31، C04، C05 |
| `/council-design` | `council-design.md` | C34، C40، C35، C36، C27 + C49 إلزامي |
| `/council-benchmark` | `council-benchmark.md` | C04، C05، C03، C02، C06 |
| `/council-quality` | `council-quality.md` | C46، C33، C30، C48، C49 + C47 للحكم |
| `/council-status` | `council-status.md` | قراءة فقط |
| `/g0-review` | `g0-review.md` | قراءة واختبار؛ الحكم توصية للمالك |

## ما أُعيد استخدامه بدل التكرار
- `governance/council/` = فهرس لـ `docs/council/`، لا نسخة منه.
- الحارس والسياسة والإعدادات القائمة استُخدمت كما هي؛ لم يُعدَّل `.claude/settings.json` (محمي من الحارس نفسه، ويعدّله المالك وحده).
- لم تُضف أدوار أو مهارات جديدة: العدد 50/43 مكتمل في PR #345، وتوسعة المجلس مجمّدة بقرار المالك (ديسمبر 2026).
