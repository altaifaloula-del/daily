# حماية الفرع الرئيسي — خطة RK-01 الجاهزة للتطبيق

**الحالة:** **غير مطبقة.** تطبيقها تغيير في إعدادات المستودع على GitHub يحتاج صلاحية المالك الشخصية (Admin)، ولا تملكها الجلسات ولا الوكلاء.
آخر تحديث: 2026-12-04 (توجيه G0 Security Hardening — ثالثًا).

## 1) الوضع الفعلي اليوم (مُتحقق منه عبر واجهة GitHub العامة، 2026-12-04)
| الفحص | النتيجة |
|---|---|
| المستودع | عام (`visibility: public`)، الفرع الافتراضي `main` |
| `GET /repos/altaifaloula-del/daily/branches/main` | `protected: false`، الحماية `enabled: false` |
| `GET /repos/altaifaloula-del/daily/rules/branches/main` | `[]` — لا Ruleset فعالة على `main` |
| صلاحيات رمز GitHub Actions في الملفات | كل الملفات الثمانية تعلن `contents: read`؛ `deploy.yml` وحده يضيف `pages: write` و`id-token: write` للنشر — **أقل صلاحية، لا تعديل مطلوب** |
| الإجراءات الخارجية المستخدمة | من GitHub فقط: `actions/checkout`، `setup-node`، `setup-java`، `cache`، `upload-artifact`، `upload-pages-artifact`، `deploy-pages` |
| أسماء الفحوص المطلوبة | مطابقة لأسماء الوظائف في `deploy.yml` و`security-scan.yml` (فُحصت من الملفات ومن نتائج تشغيل PR #345) |

**الخلاصة: RK-01 مفتوح ومؤكد.** أي حساب بصلاحية كتابة يستطيع الرفع مباشرة إلى `main` أو الرفع القسري أو حذفه.

## 2) قرار المالك المسجّل (Issue #344، 2026-12-03)
وافق المالك على «حماية main بعد التحقق من سلامة أعمال جلستي المالية ونقاط البيع»، وعلى «فصل حساب التنفيذ عن الاعتماد». **الشرط لم يُستوفَ بعد** (تقريرا الجلستين). لذلك الخطة جاهزة، والتوقيت قرارك.

## 3) التكلفة
- **Rulesets وحماية الفروع وCODEOWNERS متاحة مجانًا في المستودعات العامة على خطة GitHub Free** (توثيق GitHub الرسمي). المستودع عام، فلا تكلفة إضافية.
- إن تحوّل المستودع إلى خاص لاحقًا على خطة Free تتوقف هذه الخصائص — يُراجع القرار حينها.

## 4) ما يفعله `ruleset-main.json`
| المطلوب في التوجيه | القاعدة | الأثر |
|---|---|---|
| منع الرفع المباشر إلى main + إلزام طلبات الدمج | `pull_request` | لا تغيير على `main` إلا عبر طلب دمج |
| إلزام اجتياز CI | `required_status_checks` | لا دمج حتى تنجح: اختبارات القواعد (وفيها بوابة الجودة وإطار المجلس واختبار النزاهة)، والواجهة، والبناء، وفحص الأسرار gitleaks |
| منع Force Push | `non_fast_forward` | لا رفع قسري |
| منع حذف الفرع | `deletion` | لا حذف |
| تقييد تجاوز الحماية | `bypass_actors: []` | لا استثناء لأحد، ولا للمالك ولا لمديري المستودع |
| مراجعة التغييرات الحساسة + CODEOWNERS | `CODEOWNERS.proposed` + المرحلة B أدناه | انظر §5 |

لم يُضف فحص `npm audit` إلى الإلزامي عمدًا: ثغرة جديدة في مكتبة خارجية قد تمنع كل دمج دون خطأ منا. يبقى فحصًا ظاهرًا.
`required_approving_review_count = 0` في المرحلة A لأن GitHub لا يسمح لصاحب طلب الدمج باعتماده، والطلبات تُفتح اليوم بحسابك نفسه.

## 5) المرحلتان
- **المرحلة A (الآن، بلا حساب إضافي):** تطبيق `ruleset-main.json` كما هو، ونسخ `CODEOWNERS.proposed` إلى `.github/CODEOWNERS` للتنبيه التلقائي. الدمج يبقى بيدك، بعد نجاح الفحوص فقط.
- **المرحلة B (فصل التنفيذ عن الاعتماد — قرارك في #344):** حساب GitHub منفصل للجلسات والوكلاء بصلاحية Write فقط، يفتح طلبات الدمج؛ ثم تغيير `required_approving_review_count` إلى 1 و`require_code_owner_review` إلى `true` و`require_last_push_approval` إلى `true`. عندها لا يدخل `main` تغيير في الملفات الحاكمة دون موافقتك على GitHub. الحساب الإضافي مجاني، لكنه قرار هوية وصلاحيات لك.

## 6) الخطوات (تحتاج صلاحيتك الشخصية)
1. **تطبيق القاعدة:** GitHub ← المستودع ← Settings ← Rules ← Rulesets ← New ruleset ← Import a ruleset ← اختر `docs/council/github-protection/ruleset-main.json` ← تأكد أن Enforcement = Active ← Create.
2. **CODEOWNERS:** انسخ محتوى `CODEOWNERS.proposed` إلى ملف جديد `.github/CODEOWNERS` في طلب دمج.
3. **إعدادات Actions:** Settings ← Actions ← General (أسماء الخيارات كما في واجهة GitHub الإنجليزية وقد تختلف قليلًا):
   - Actions permissions: «Allow altaifaloula-del, and select non-altaifaloula-del, actions» مع تفعيل «Allow actions created by GitHub» فقط.
   - Fork pull request workflows from outside collaborators: «Require approval for all external contributors» (المستودع عام).
   - Workflow permissions: «Read repository contents and packages permissions».
   - ألغِ «Allow GitHub Actions to create and approve pull requests».
4. **تحقق بعد التطبيق:** افتح `https://api.github.com/repos/altaifaloula-del/daily/rules/branches/main` في المتصفح؛ يجب أن تظهر القواعد الأربع.
5. **أبلغ الجلسات الأخرى** (المالية ونقطة البيع): الرفع المباشر إلى `main` سيُرفض؛ العمل بطلبات الدمج.

## 7) الأثر الجانبي الذي يجب أن تعرفه
1. الجلسات الأخرى لن تستطيع الرفع إلى `main` مباشرة.
2. اختبار `council-integrity` يفشل عمدًا حتى تضيف سطر الاعتماد للملفات المحمية، فلن يُدمج فرع المجلس قبل اعتمادك. هذا مقصود.
3. إن تغيّرت أسماء وظائف CI يجب تحديث القاعدة، وإلا مُنع كل دمج.
