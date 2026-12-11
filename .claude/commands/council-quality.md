---
description: فحص الجودة لمكتسب — تشغيل الاختبارات الفعلية وبوابة الجودة وحكم PASS / CONDITIONAL PASS / FAIL / BLOCKED — بلا ادعاء نجاح غير مثبت
argument-hint: [--release]
---

# /council-quality — فحص الجودة

الخيار: $ARGUMENTS

الأدوار: `qa-engineer` (C46)، `test-automation-lead` (C33، مسودة)، `performance-expert` (C30، مسودة) عند الحاجة، `accounting-validation-agent` (C48) للأثر المحاسبي، `design-quality-auditor` (C49) للواجهة، والحكم الجامع لـ `quality-assurance-director` (C47).

شغّل فعليًا وبالترتيب، وانقل الأرقام كما هي:
1. `node scripts/council-guard-status.mjs`
2. `node --test tests/validation/*.test.mjs tests/ai-team/*.test.mjs`
3. `npm test` (يحتاج `npm ci` — يحتاج موافقة)
4. `npm run test:rules` (Java والمحاكي) و`npm run test:ui` (Playwright) عند تأثرهما.
5. `node scripts/quality-gate.mjs` أو `node scripts/quality-gate.mjs --release` إن طُلب `--release`.

قواعد الحكم:
- FAIL أو BLOCKED ليسا نجاحًا. الاختبار المُتخطّى أو المتعذّر «معلّق» وليس ناجحًا.
- فشل اختبار سلامة الملفات المحمية بانتظار اعتماد المالك هو **سلوك رقابي صحيح**؛ لا يُعالج بالالتفاف عليه ولا بموافقة ذاتية.
- لا يُعدَّل اختبار لكي ينجح. تغيير معيار اختبار يحتاج موافقة المالك.

المخرج: جدول (المجموعة — نجح — فشل — تُخطّي — السبب) والحكم المقترح، ويُحفظ الدليل في `governance/evidence/`.
