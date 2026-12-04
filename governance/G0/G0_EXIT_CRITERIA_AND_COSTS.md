# معايير الخروج من G0، تقدير التكلفة، تجربة Codespaces، وخطوات التابلت

التوجيه: `G0_READINESS_DIRECTIVE.md`. التاريخ: 2026-12-04. **G0 = BLOCKED. تفويض G3 معلّق. لا انتقال إلى G1.**

## 1) معايير الخروج من G0 (كلها مطلوبة؛ لا يغلق G0 تلقائيًا)
| # | المعيار | الدليل القابل لإعادة الاختبار | الحالة |
|---|---|---|---|
| X1 | B2/RK-11: نجاح الحالات الـ26 في `B2_RK11_GUARD_VERIFICATION_PLAN.md` حيًا بأدلتها الثلاثة | سجلات `governance/evidence/` + `denials.jsonl` + بصمات | **مفتوح** |
| X2 | رقعة RK-11 v2.1 مطبقة بيدك وبصماتها مطابقة | `01_RK11_APPLY_GUIDE.md` + `node --test tests/ai-team/rk11-proposal.test.mjs` | **مفتوح** (بيدك) |
| X3 | حماية `main` مفعّلة (قاعدة + 4 فحوص إلزامية + CODEOWNERS) | صفحة Rulesets + محاولة دفع مباشر مرفوضة | **مقبول مبدئيًا — التنفيذ بيدك** |
| X4 | الالتزامات المحمية الأربعة (7ee6a63، c540945، 975fc0f، a23d24f) مراجعة ومعتمدة منك أو مرفوضة | سطر `council-protected-approved-through` في `docs/approvals/granted/` | **مفتوح** (بيدك) |
| X5 | مراجعة مفاتيح الاختبار من مراجع مستقل (GQ-04) | تقرير مراجعة مؤرخ | **مفتوح** |
| X6 | قرارات #344 السبعة عشر معلَّمة منك | `ISSUE_344_ITEM_REVIEW.md` معبأ | **مفتوح** (بيدك) |
| X7 | تغطية الأبعاد العشرة لكل عضو بأسئلة مخفية = 500/500 | `node scripts/g3-lab/qualification-coverage.mjs --hidden` | **مستوفى** (تغطية أسئلة، ليست نجاحًا) |
| X8 | مفاتيح الاختبار خارج المستودع والسجلات وملفات الوكلاء | `tests/ai-team/council-evals-v3bc.test.mjs` | **مستوفى** (اختبار آلي) |
| X9 | آلية C47 جاهزة ومدققها مختبر | `tests/ai-team/benchmark-claims.test.mjs` | **مستوفى للآلية**؛ إغلاق الفجوة يحتاج أول دفعة مراجعة خارجية |
| X10 | بوابة الجودة بلا FAIL في الإطار، وكل الاختبارات تمر عدا ما ينتظر قرارك | `node scripts/quality-gate.mjs` | **مفتوح** (FAIL بسبب X4) |
| X11 | قرارك المكتوب بالخروج من G0 | ملف في `docs/approvals/granted/` تكتبه أنت | **مفتوح** |

**ملاحظة:** تأهيل الوكلاء (تشغيلهم على الأسئلة) **ليس** شرطًا للخروج من G0؛ هو عمل G3 بعد X1 وتصريحك.

## 2) تقدير التكلفة قبل أي إجراء
| الإجراء | من | التكلفة المقدرة | شرط بقائها صفرًا |
|---|---|---|---|
| حماية main + CODEOWNERS | أنت من المتصفح | 0 | المستودع عام (القواعد مجانية للعام) |
| تطبيق رقعة RK-11 | أنت | 0 | — |
| تجربة Codespaces واحدة (2 نواة، ≤ 4 ساعات) | أنت | 0 — تستهلك نحو 8 من 120 ساعة-نواة مجانية شهريًا | **لا وسيلة دفع على الحساب**؛ عند نفاد الحصة يتوقف الاستخدام بدل الفوترة |
| Claude Code داخل الـ Codespace | أنت | 0 إضافي | تسجيل الدخول باشتراكك القائم؛ لا مفتاح API مدفوع |
| مراجعة خارجية (ChatGPT يدويًا) | أنت | 0 إضافي | حسابك القائم؛ لا ربط آلي |
| فصل الحسابات (حساب GitHub ثانٍ) | أنت | 0 | حساب مجاني |
| الإعدادات المُدارة من الخادم (بديل B2) | — | **مدفوع** (خطة Team/Enterprise) | غير موصى به الآن؛ قرارك |
| تشغيل 50 وكيلًا على 341 سيناريو | — | ضمن اشتراكك، لكنه استهلاك كبير لحدود الاستخدام | **ممنوع حاليًا**؛ بعد X1 وتصريحك |

## 3) مراجعة إعدادات تجربة Codespaces الواحدة (قبل فتحها)
المصدر: توثيق GitHub الرسمي (اطلاع 2026-12-04) — حصة الحساب الشخصي المجاني 120 ساعة-نواة و15 GB شهريًا، والاستخدام يتوقف عند نفادها ما لم تُضف وسيلة دفع وحد إنفاق.
| الإعداد | القيمة المطلوبة | أين |
|---|---|---|
| وسيلة الدفع | **لا شيء** | github.com/settings/billing |
| حد إنفاق Codespaces | 0 دولار (الافتراضي بلا وسيلة دفع) | الصفحة نفسها |
| نوع الجهاز | 2-core | عند الإنشاء: «...» ← New with options |
| مهلة الخمول | 30 دقيقة أو أقل | github.com/settings/codespaces ← Default idle timeout |
| مدة الاحتفاظ | يوم واحد | الصفحة نفسها ← Default retention period |
| الفرع | `council-v2` فقط | عند الإنشاء |
| الأسرار | **لا أسرار Codespaces** ولا ملفات مفاتيح | github.com/settings/codespaces ← Secrets فارغ |
| بعد الانتهاء | **Delete** للـ Codespace (لا Stop فقط) | github.com/codespaces |
**مخاطر معروفة:** رمز GITHUB_TOKEN داخل الـ Codespace يستطيع الدفع إلى المستودع ⇒ فعّل حماية main (X3) **قبل** التجربة.

## 4) خطوات التابلت (بالترتيب، من متصفح GitHub)
### أ. حماية main (≈ 10 دقائق)
1. افتح `github.com/altaifaloula-del/daily` ← **Settings** ← **Rules** ← **Rulesets** ← **New ruleset** ← **New branch ruleset**.
2. الاسم: `main-protection`. Enforcement status: **Active**.
3. Target branches ← **Add target** ← **Include default branch**.
4. فعّل: **Restrict deletions**، **Block force pushes**، **Require a pull request before merging** (Required approvals: 1)، **Require status checks to pass**.
5. في الفحوص أضف بالأسماء الأربعة حرفيًا (من `docs/council/github-protection/ruleset-main.json`): «اختبارات قواعد الأمان (محاكي Firestore)»، «اختبارات الواجهة (Chromium)»، «بناء الواجهة»، «فحص سجل git عن الأسرار (gitleaks)».
6. **Bypass list:** اتركها فارغة. ← **Create**.
7. التحقق: افتح أي ملف على main ← أيقونة القلم ← يجب أن يعرض «Propose changes» (فرع جديد) لا الحفظ المباشر.

### ب. ضبط الفوترة قبل Codespaces (≈ 3 دقائق)
1. الصورة الرمزية ← **Settings** ← **Billing and licensing** ← **Payment information**: تأكد أنه لا توجد بطاقة.
2. **Settings** ← **Codespaces**: Default idle timeout = 30، Default retention period = 1 day، Secrets = لا شيء.

### ج. التجربة الواحدة (لا تبدأ قبل أ و ب)
1. افتح PR #345 ← **Code** ← تبويب **Codespaces** ← «...» ← **New with options** ← Branch `council-v2`، Machine **2-core** ← **Create**.
2. في الطرفية: `node scripts/council-guard-status.mjs` والتقط صورة الناتج.
3. اتبع `02_B2_MANAGED_SETTINGS.md` ثم قائمة `live-checklist.json` بطلب من Claude داخل الـ Codespace، حالة حالة.
4. عند الانتهاء أو بعد 4 ساعات كحد أقصى: `github.com/codespaces` ← «...» ← **Delete**.

### د. قرارات #344
افتح `governance/G0/ISSUE_344_ITEM_REVIEW.md` في PR #345 وضع علامتك على كل بند في تعليق على الطلب أو في ملف موافقة تكتبه أنت.
