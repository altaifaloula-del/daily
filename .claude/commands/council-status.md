---
description: حالة مشروع مكتسب والمجلس — الحارس، أعداد الوكلاء والمهارات والسيناريوهات، الفرع، طلبات الدمج، البوابات والموافقات المعلقة — قراءة فقط
---

# /council-status — حالة المشروع والمجلس

قراءة فقط. اجمع الأرقام بالأوامر، لا من الذاكرة ولا من الوثائق:

1. الحارس: `node scripts/council-guard-status.mjs`
2. الفرع والتغييرات: `git branch --show-current` و`git status` و`git log --oneline -5`
3. الأعداد الفعلية:
   - الوكلاء: `ls .claude/agents | wc -l` (المتوقع 50 وفق `docs/council/COUNCIL_REGISTRY.md`)
   - المهارات: `ls .claude/skills | wc -l` (المتوقع 43)
   - أوامر المجلس: `ls .claude/commands`
   - سيناريوهات القدرة: عدد ملفات `tests/council/evals/scenarios/**/*.json` (90) و`tests/council/evals/v2/scenarios/**/*.json` (120) — دون قراءة مفاتيح الإجابات (ممنوعة).
4. حالة الخبراء: كم «قائم» وكم «مسودة — بانتظار اختبارات القدرة» من عمود الحالة في السجل.
5. البوابات: `governance/G0/README.md`، والطلبات في `docs/approvals/requests/`، والممنوح في `docs/approvals/granted/` (قراءة فقط).
6. المخاطر والاعتراضات المفتوحة: `docs/council/RISK_REGISTER.md` و`docs/council/DISSENT_REGISTER.md` و`docs/council/g3/OPEN_OBJECTIONS.md`.

المخرج: لوحة نصية قصيرة بالعربية — الرقم الفعلي مقابل المعلن، وأي اختلاف يُذكر صراحة.
