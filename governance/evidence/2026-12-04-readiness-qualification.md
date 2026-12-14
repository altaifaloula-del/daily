# دليل — توجيه الجاهزية والتأهيل (2026-12-04)

- التوجيه: `governance/G0/G0_READINESS_DIRECTIVE.md` (بصمة النص = بصمة المرفق الأصلي 3a954d39…).
- الأسئلة: v3b (76)، v3c (50)، v3d (23) في `tests/council/evals/`؛ المفاتيح (149 + 72 لـ v3) خارج المستودع، سُلّمت للمالك ملفات zip.
- أوامر إعادة التحقق:
  - `node scripts/g3-lab/qualification-coverage.mjs --hidden` ⇒ 500/500.
  - `node tests/council/evals/score.mjs <answers> --suite v3c --keys <مفاتيح خارج المستودع>`.
  - `node scripts/g3-lab/answer-position-bias.mjs <مجلدات المفاتيح>` ⇒ 45.0% مقابل 46.0%.
  - `node --test tests/ai-team/council-evals-v3bc.test.mjs tests/ai-team/guard-verification-plan.test.mjs tests/ai-team/benchmark-claims.test.mjs`.
- لم يُشغَّل أي وكيل؛ لا ملفات محمية؛ لا موافقات.
