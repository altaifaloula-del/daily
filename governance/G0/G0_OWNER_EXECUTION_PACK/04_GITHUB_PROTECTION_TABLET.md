# 04 — حماية الفرع `main` من متصفح التابلت

> **تحديث 2026-12-05 (تفويض المالك، S1):** القاعدة صارت 5 فحوص مربوطة بمصدر GitHub Actions، مع حل المحادثات. الجلسة لا تملك تطبيقها (403)؛ الدليل والخطوات في `../MAIN_BRANCH_PROTECTION_EVIDENCE.md`.

**المستودع:** `altaifaloula-del/daily` · **فرع المجلس:** `council-v2` · **طلب الدمج:** PR #345 (مسودة، لا دمج).
**قرارك (توجيه الجاهزية):** «اعتماد حماية main من حيث المبدأ، مع ترك التنفيذ الفعلي للمالك». لم أنفذ شيئًا ولا أستطيع.

## 0) الوضع الحالي — فُحص من واجهة GitHub العامة في 2026-12-05
| البند | الحالة الآن | كيف تحققت |
|---|---|---|
| ظهور المستودع | **عام (public)** | `api.github.com/repos/altaifaloula-del/daily` |
| حماية `main` (Branch protection) | **غير مفعّلة** (`protected: false`) | `…/branches/main` |
| قواعد Rulesets | **لا شيء** (`[]`) | `…/rulesets` و`…/rules/branches/main` |
| CODEOWNERS على `main` | **غير موجود** | `…/contents/.github/CODEOWNERS` |
| الدمج التلقائي | معطّل | `allow_auto_merge: false` |
| الإجراءات المستخدمة في CI | كلها من GitHub نفسه (`actions/*`)، وكل سير عمل يحدد صلاحياته صراحة | قراءة ملفات `.github/workflows` على `main` |
| أسماء الفحوص المطلوبة (5 بعد تحديث 2026-12-05) | موجودة وناجحة على آخر commit في `main` | `…/commits/<sha>/check-runs` |

## 0-ب) خيارات الحماية المتاحة دون أي اشتراك (المستودع عام على GitHub Free)
| الخيار | متاح مجانًا؟ | التوصية |
|---|---|---|
| Rulesets (قواعد الفروع) | نعم للمستودعات العامة | **الأساس** (القسم 2 أو 3) |
| Branch protection rules (الطريقة القديمة) | نعم | بديل إن لم تظهر Rulesets؛ نفس الخيارات |
| منع الحذف والدفع القسري | نعم | ✓ |
| إلزام طلب دمج | نعم | ✓ مع **Required approvals = 0** — لأنك الحساب الوحيد، وGitHub لا يسمح لك باعتماد طلبك؛ رقم 1 سيمنعك أنت من الدمج |
| إلزام نجاح الفحوص | نعم | ✓ الفحوص الخمسة |
| CODEOWNERS | نعم | تنبيه الآن، ومانع بعد فصل الحسابات (#344 بند 10) |
| قواعد الوسوم وبيئات النشر | لم أتحقق من شروط إتاحتها | ليست مطلوبة الآن |
| اعتماد إلزامي من مراجع (approvals ≥ 1) | نعم، لكنه يحتاج حسابًا ثانيًا | بعد قرار فصل الحسابات |

**التكلفة: صفر.** Rulesets وحماية الفروع وCODEOWNERS مجانية للمستودعات العامة على خطة GitHub Free، والمستودع عام.
**الصلاحية:** حسابك فقط (Admin). لا يستطيع Claude ولا أي وكيل تنفيذها.
**ملاحظة صادقة عن الصور:** لا أستطيع الدخول إلى حسابك لالتقاط صور صفحات الإعدادات. بدلها: كل خطوة تذكر **النص الظاهر على الشاشة** حرفيًا كما في واجهة GitHub الإنجليزية، و«يجب أن ترى» بعد كل خطوة. إن أرسلت لي لقطة شاشة من التابلت عند أي خطوة أؤكد لك أنها صحيحة قبل الضغط.

## 1) التوصية بتقديم الموعد، والتعارض مع #344
**قرار #344 الحرفي (التعليق 8، 2026-12-03):** «حماية main بعد التحقق من سلامة أعمال جلستي المالية ونقاط البيع» و«حماية main تنتظر تقريري الجلستين».
**حالة الشرط (فُحصت 2026-12-04):**
- لا يوجد تقرير سلامة من جلسة نقطة البيع في المستودع أو طلبات الدمج.
- من جلسة المالية: PR #262 «docs: ملخص تسليم المسار المالي (16-HANDOFF)» مفتوح منذ 2026-11-26 وما زال «ينتظر مراجعة مستقلة».
- **الشرط غير مستوفى.**

**توصيتي: فعّل المرحلة A الآن** (قرار لك، لا أغيّر قرارك السابق نيابة عنك). الأسباب:
1. `main` بلا أي حماية (مؤكد عبر واجهة GitHub العامة): أي جلسة أو حساب بصلاحية كتابة يستطيع الدفع المباشر أو القسري أو الحذف.
2. الحارس لم يكن محمّلًا في جلسة واحدة على الأقل (RK-09)، والجلسة الرئيسية تتجاوزه أصلًا (A13) — الحماية الخادمية هي الضابط الوحيد المستقل عن الوكلاء.
3. **أثر منخفض على الجلستين:** آخر 60 commit على `main` كلها دخلت عبر طلبات دمج، ولا دفع مباشر واحد. فإلزام طلب الدمج لا يغيّر طريقتهما.
4. الأثر الوحيد الفعلي: لا دمج حين يفشل CI — وهذا هو المقصود.
**التعارض:** تقديم الموعد يخالف ترتيب #344 (الحماية بعد التقريرين). إن وافقت، وثّق ذلك بنص القرار في `03` §3، ويبقى شرط مراجعة أعمال الجلستين قائمًا منفصلًا.

## 2) الطريقة السريعة: استيراد القاعدة الجاهزة
**أ) نزّل ملف القاعدة على التابلت**
1. افتح: `github.com/altaifaloula-del/daily/blob/council-v2/docs/council/github-protection/ruleset-main.json`
2. الشاشة: محتوى JSON، وفوقه أزرار. اضغط **Download raw file** (أيقونة سهم للأسفل).
3. يجب أن ترى: ملف `ruleset-main.json` في «التنزيلات».

**ب) استورد القاعدة**
1. افتح: `github.com/altaifaloula-del/daily/settings/rules`
   - الشاشة: عنوان **Rulesets**، وزر أخضر **New ruleset**.
   - **توقف إذا** ظهرت «Upgrade» أو طلب دفع.
2. اضغط **New ruleset** ← اختر **Import a ruleset** ← اختر الملف المنزّل.
3. الشاشة: نموذج ممتلئ باسم `muktasab-protect-main`. تحقق قبل الحفظ:
   | الحقل | يجب أن يكون |
   |---|---|
   | Enforcement status | **Active** |
   | Bypass list | **فارغة** |
   | Target branches | **Default** (أو `main`) |
   | Restrict deletions | ✓ |
   | Block force pushes | ✓ |
   | Require a pull request before merging | ✓ (Required approvals = 0) |
   | Require status checks to pass | ✓ وفيها 5 فحوص (المصدر GitHub Actions): «اختبارات قواعد الأمان (محاكي Firestore)»، «اختبارات الواجهة (Chromium)»، «بناء الواجهة»، «فحص سجل git عن الأسرار (gitleaks)»، «فحص ثغرات الاعتماديات (npm audit)» |
   | Require conversation resolution before merging | ✓ |
4. اضغط **Create**.
5. **يجب أن ترى:** القاعدة في القائمة بشارة **Active**.

## 3) الطريقة اليدوية (إن تعذّر التنزيل أو الاستيراد)
**New ruleset ← New branch ruleset**، ثم:
1. Ruleset name: `muktasab-protect-main`
2. Enforcement status: **Active**
3. Target branches ← **Add target** ← **Include default branch**
4. فعّل: **Restrict deletions**، **Block force pushes**، **Require a pull request before merging** (اترك Required approvals = 0)، **Require status checks to pass** ← **Add checks** ← اكتب الأسماء الخمسة أعلاه حرفيًا واخترها، ومصدرها GitHub Actions؛ وفعّل **Require conversation resolution before merging**.
5. لا تضف أحدًا في **Bypass list**.
6. **Create**.

## 4) إعدادات GitHub Actions (من التابلت)
`github.com/altaifaloula-del/daily/settings/actions`:
| الإعداد | الاختيار |
|---|---|
| Actions permissions | **Allow altaifaloula-del, and select non-altaifaloula-del, actions and reusable workflows** مع ✓ **Allow actions created by GitHub** فقط |
| Fork pull request workflows from outside collaborators | **Require approval for all external contributors** |
| Workflow permissions | **Read repository contents and packages permissions** |
| Allow GitHub Actions to create and approve pull requests | ☐ (غير مفعّل) |
اضغط **Save** تحت كل قسم. كل الإجراءات المستخدمة في المستودع من GitHub نفسه (`actions/*`)، فلن يتعطل CI.

## 5) CODEOWNERS (اختياري للمرحلة A، أساسي للمرحلة B)
صفحة المستودع ← الفرع `council-v2` ← **Add file ← Create new file** ← الاسم `.github/CODEOWNERS` ← الصق محتوى `docs/council/github-protection/CODEOWNERS.proposed` ← **Commit**.
أثره في المرحلة A: تنبيهك بكل تغيير في الملفات الحاكمة. يصبح مانعًا في المرحلة B (حساب منفصل للجلسات).

## 6) التحقق بعد التطبيق
افتح في المتصفح: `api.github.com/repos/altaifaloula-del/daily/rules/branches/main`
- **قبل:** `[]`
- **بعد:** قائمة فيها `deletion` و`non_fast_forward` و`pull_request` و`required_status_checks`.
**توقف وارجع إليّ إذا** بقيت `[]` بعد الحفظ.

## 7) التراجع
`settings/rules` ← اختر القاعدة ← Enforcement status: **Disabled** (أو Delete). يعود الوضع كما كان فورًا.
