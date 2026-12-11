# دليل — الضمان المستقل ومراجعة التأهيل (2026-12-05)

- التوجيهان: `governance/G0/G0_INDEPENDENT_ASSURANCE_DIRECTIVE.md` (f5ac97b5…) و`G0_QUALIFICATION_REVIEW_DIRECTIVE.md` (d8604d3e…).
- إعادة التحقق (تحتاج مفاتيح المالك، في بيئة غير بيئة الوكلاء):
  - `node scripts/g3-lab/shallow-baseline.mjs <out> --score <keys...>`
  - `node scripts/g3-lab/competence-evidence.mjs <out> <keys...>`
  - `node scripts/g3-lab/verify-references.mjs <v4-keys> <v5-keys>` ⇒ 750/750
  - `node scripts/g3-lab/qualification-statistics.mjs <keys...>`
- بلا مفاتيح: `node scripts/g3-lab/delegation-review.mjs`؛ `python3 -I scripts/g3-lab/history-secret-scan.py .`؛ `node --test tests/ai-team/g0-assurance.test.mjs`.
- لا تشغيل لأي عضو؛ لا ملفات محمية؛ لا موافقات؛ لا دمج؛ لا تكلفة.
