# AGENTS.md — مكتسب (Muktasab)

هذا الملف **فهرس** لأي وكيل برمجي يعمل على المستودع (ChatGPT/Codex أو غيرهما). القواعد المعتمدة ليست هنا؛ هي في المصادر أدناه، ولا تُكرر.

## اقرأ قبل أي عمل
1. `CLAUDE.md` — قواعد المالك الثابتة (العربية، لا افتراض لقواعد العمل، بوابات G0–G5، لا دمج ولا نشر ولا ترحيل ولا تعديل إنتاج دون موافقة صريحة، المستودع عام).
2. `PROJECT_AUDIT/ERP_V48/DECISION_LOG.md` — قرارات المالك (لا تُخالف).
3. `tests/security/CONSTITUTION.md` و`docs/SECURITY_GUARDRAILS.md` — الحدود الأمنية.
4. `docs/council/COUNCIL_CHARTER.md` — ميثاق المجلس الاستشاري ودستوره.
5. `docs/council/CHATGPT_CLAUDE_PROTOCOL.md` — بروتوكول المراجعة المشتركة: **لا اتصال آلي بين ChatGPT وClaude**؛ القناة GitHub والناقل المالك.

## المجلس
- السجل: `docs/council/COUNCIL_REGISTRY.md` · المسؤوليات: `docs/council/RACI_MATRIX.md` · الاجتماعات: `docs/council/MEETING_PROTOCOL.md`.
- الاعتراضات: `docs/council/DISSENT_REGISTER.md` · المخاطر: `docs/council/RISK_REGISTER.md` · الأدلة: `docs/council/EVIDENCE_REGISTER.md`.

## الجودة
- `node scripts/quality-gate.mjs` — الحكم الحاكم (PASS / CONDITIONAL PASS / FAIL / BLOCKED). لا يُعتبر FAIL أو BLOCKED نجاحًا.
- `node --test tests/validation/*.test.mjs tests/ai-team/*.test.mjs` — التحقق المحاسبي المستقل وسلامة الإطار.

## ممنوع على أي وكيل
تعديل `.claude/hooks/**` أو `.claude/council-policy.json` أو `.claude/settings.json` أو `docs/approvals/granted/**` أو مفاتيح `tests/council/evals/keys/**`، ونشر أي تفصيل ثغرة في المستودع العام.
