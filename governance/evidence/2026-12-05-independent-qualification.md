# دليل — توجيه التأهيل المستقل (2026-12-05)

- التوجيه: `governance/G0/G0_INDEPENDENT_QUALIFICATION_DIRECTIVE.md` (بصمة النص = بصمة المرفق 3745e00e…).
- إعادة التحقق:
  - `node scripts/g3-lab/delegation-matrix.mjs` ⇒ سليمة: 50 عضوًا، 57 قرارًا.
  - `node scripts/g3-lab/qualification-coverage.mjs --hidden --json` ⇒ depth.min = 3، atLeast3 = 500.
  - `node scripts/g3-lab/qualification-statistics.mjs <مجلدات المفاتيح>` (مفاتيح المالك).
  - `node tests/council/evals/score.mjs <answers> --suite v4 --keys <مفاتيح v4> --reviews <ملف المراجعات>`.
  - `node --test tests/ai-team/council-delegation.test.mjs tests/ai-team/council-evals-v3bc.test.mjs tests/ai-team/g0-owner-decisions.test.mjs`.
- حالة main: `api.github.com/repos/altaifaloula-del/daily/branches/main` ⇒ protected: false؛ `/rulesets` ⇒ [].
- لا تشغيل وكلاء؛ لا ملفات محمية؛ لا موافقات؛ لا دمج؛ لا تكلفة.
