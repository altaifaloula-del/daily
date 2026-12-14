# نظام المراجعة البشرية المستقلة — مصفوفة الضوابط (مقترح قابل للتطبيق)

**G0 = BLOCKED · G3 = SUSPENDED** · التاريخ: 2026-12-05 · **مقترح فقط: لم يُدخل إلى main ولم تُفعَّل أي صلاحية جديدة.**
**لا نموذج ذكاء اصطناعي (Claude أو غيره) يُعدّ مراجعًا بشريًا.** مراجعات الوكلاء استشارية وتُسجَّل كأدلة، ولا تُحتسب اعتمادًا.

## 1) الواقع الحالي (مُتحقَّق)
- حساب GitHub واحد (`altaifaloula-del`) يملك المستودع، وجلسات Claude تعمل **باسمه** (كل تشغيل Actions للطلبات يظهر `actor=altaifaloula-del`، [مثال](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47449874343)).
- لا CODEOWNERS ولا Ruleset ولا حماية فرع (القسم 1 من `GITHUB_FREE_SECURITY_CAPABILITIES.md`).
- نتيجة ذلك: **لا فصل مهام حقيقي على GitHub**: من يكتب الطلب هو من يعتمده، وGitHub يمنع اعتماد كاتب الطلب لطلبه لكنه لا يعرف أن الجلسة ليست المالك.
- لذلك لا يمكن ضمان «مراجعة مستقلة» دون **إنسان ثانٍ بحساب مستقل**. لم أُنشئ حسابات، ولا أقترح حسابات وهمية أو مشتركة.

## 2) المبادئ
1. لا اعتماد ذاتي: كاتب التغيير (بشرًا أو وكيلًا يعمل باسمه) لا يعتمده.
2. المراجع لا يعتمد تغييراته بنفسه.
3. تغيير الشيفرة بعد الاعتماد **يُلغي** الاعتماد (Dismiss stale approvals).
4. تعديل `CODEOWNERS` نفسه والملفات الحاكمة يحتاج مراجعة مالك الكود.
5. أقل صلاحية ممكنة: لا Admin لمن لا يحتاجه.
6. لا مشاركة حسابات ولا كلمات مرور ولا رموز.
7. المراجع الأمني والمراجع المحاسبي مستقلان عن كاتب التغيير ما أمكن؛ وإن اجتمع دوران في شخص (المالك) سُجّل ذلك استثناءً صريحًا بقرار.

## 3) مصفوفة الأدوار والصلاحيات (مقترح)
الرموز: ✔ يملك · ◐ مقيّد · ✘ لا يملك · **ممنوع** = يتعارض مع الفصل.

| الصلاحية | مالك المشروع | المطور (بشر أو وكيل) | المراجع البشري | المراجع الأمني | مسؤول الإصدار | منفذ الاختبارات |
|---|---|---|---|---|---|---|
| كتابة تغيير على فرع | ✔ | ✔ | ✘ | ✘ | ✘ | ◐ ملفات الاختبار فقط |
| فتح طلب دمج | ✔ | ✔ | ✘ | ✘ | ✔ (إصدار) | ✘ |
| اعتماد طلب | ◐ ليس طلبه | ✘ **ممنوع** على طلبه | ✔ ليس كاتبه | ✔ للملفات الأمنية ليس كاتبها | ✘ | ✘ |
| الدمج إلى main | ✔ بعد استيفاء الضوابط | ✘ | ✘ | ✘ | ◐ ينفّذ ما اعتُمد فقط | ✘ |
| تعديل `.github/**` و`CODEOWNERS` | ◐ بمراجعة | ◐ يقترح | ◐ يراجع | ✔ يراجع إلزاميًا | ✘ | ✘ |
| تعديل Ruleset/Secrets/Actions settings | ✔ وحده | ✘ | ✘ | ✘ | ✘ | ✘ |
| تعديل قواعد Firebase/الفهارس | ◐ بمراجعة | ◐ يقترح | ✔ | ✔ | ◐ ينشر ما اعتُمد | ✘ |
| نشر الإنتاج | ✔ تفويض صريح | ✘ | ✘ | ✘ | ◐ ينفّذ بتفويض المالك | ✘ |
| كتابة `docs/approvals/granted/**` | ✔ وحده | ✘ ممنوع | ✘ | ✘ | ✘ | ✘ |
| تشغيل الاختبارات | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| إسقاط/تخفيف اختبار | ✘ بلا قرار | ✘ | ✘ | ✘ | ✘ | ✘ **ممنوع** |

الوكلاء الآليون (مطور/محاسب/أمن…) في هذا المشروع **مطوّرون أو مدققون استشاريون** وليسوا مراجعين بشريين.

## 4) ما يلزم تطبيقه لتصير المراجعة نافذة (إجراءات المالك)
| # | الإجراء | يتحقق به | العائق الحالي |
|---|---|---|---|
| 1 | **شخص بشري ثانٍ بحساب GitHub مستقل** يُضاف مساهمًا بأقل صلاحية (Write) لا Admin | اعتماد مستقل | غير متوفر؛ لم أنشئ شيئًا |
| 2 | Ruleset على main: طلب دمج + approvals = 1 + Dismiss stale approvals + Require review from Code Owners + Require conversation resolution + الفحوص الإلزامية + قائمة تجاوز فارغة | يفرض ما سبق | يدوي (الجلسة ممنوعة من الإعدادات) |
| 3 | ملف `.github/CODEOWNERS` (القسم 5) عبر طلب دمج | يحدد من يراجع ماذا | بعد الحساب الثاني |
| 4 | الحساب الثاني مراجع على الملفات الأمنية؛ والمالك على المحاسبية | فصل المهام | — |
| 5 | تفعيل 2FA (مفاتيح مرور) لكلا الحسابين | يمنع انتحال المراجع | يدوي |
| 6 | سجل التدقيق: مراجعة شهرية لـ Settings ← Audit log (إن توفر لحسابك) | كشف تعطيل القواعد | غير مُتحقَّق من إتاحته |

**ملاحظة صريحة:** بحساب واحد فقط، يمكن تفعيل الـRuleset والفحوص (فتُمنع الأخطاء والدفع المباشر)، لكن **لا يمكن منع الجلسة التي تعمل باسمك من تعديل الفحص** (A1/A6/R7) — لأن المراجعة المستقلة المنشودة غير موجودة. وإن تعذّر الحساب الثاني فالبديل الأضعف: تثبيت الفحص خارج Actions (Custom pattern للـSecret scanning) مع قبول أن الفحص المحاسبي/الأمني الآخر يبقى بلا حارس مستقل.

## 5) مقترح CODEOWNERS (قابل للنسخ إلى `.github/CODEOWNERS` بقرار المالك؛ استبدل `@reviewer-2` بحساب المراجع الحقيقي بعد وجوده)
```
# الملفات الحاكمة: لا تُدمج تعديلاتها دون مراجعة مالك الكود (يشترط تفعيل Require review from Code Owners)
# سير العمل والإجراءات والفحص الأمني
/.github/workflows/             @altaifaloula-del @reviewer-2
/.github/actions/               @altaifaloula-del @reviewer-2
/.github/CODEOWNERS             @altaifaloula-del @reviewer-2
/.github/dependabot.yml         @altaifaloula-del @reviewer-2
/.gitleaksignore                @altaifaloula-del @reviewer-2
/.gitleaks.toml                 @altaifaloula-del @reviewer-2
# الحوكمة وصلاحيات الوكلاء والمجلس
/governance/                    @altaifaloula-del
/docs/approvals/                @altaifaloula-del
/docs/council/                  @altaifaloula-del
/.claude/                       @altaifaloula-del @reviewer-2
/tests/council/                 @altaifaloula-del
/tests/ai-team/                 @altaifaloula-del
/tests/validation/              @altaifaloula-del
/scripts/quality-gate.mjs       @altaifaloula-del @reviewer-2
/CLAUDE.md                      @altaifaloula-del
/AGENTS.md                      @altaifaloula-del
# قواعد Firebase والفهارس والنشر
/firestore.rules                @altaifaloula-del @reviewer-2
/firestore.tenant.rules         @altaifaloula-del @reviewer-2
/firestore.control.rules        @altaifaloula-del @reviewer-2
/firestore.indexes.json         @altaifaloula-del @reviewer-2
/firebase.json                  @altaifaloula-del @reviewer-2
/firebase.tenant.json           @altaifaloula-del @reviewer-2
/firebase.control.json          @altaifaloula-del @reviewer-2
/.firebaserc                    @altaifaloula-del @reviewer-2
/render.yaml                    @altaifaloula-del @reviewer-2
/Dockerfile                     @altaifaloula-del @reviewer-2
/Procfile                       @altaifaloula-del @reviewer-2
# المصادقة والتفويض وعزل المنشآت
/server-auth.js                 @altaifaloula-del @reviewer-2
/server-users.js                @altaifaloula-del @reviewer-2
/server-ratelimit.js            @altaifaloula-del @reviewer-2
/read-guard.js                  @altaifaloula-del @reviewer-2
/tenant.js                      @altaifaloula-del @reviewer-2
/tenant-boot.js                 @altaifaloula-del @reviewer-2
/tenants.js                     @altaifaloula-del @reviewer-2
/scripts/tenant-provision.mjs   @altaifaloula-del @reviewer-2
/scripts/tenant-rules.mjs       @altaifaloula-del @reviewer-2
# محرك الترحيل المحاسبي والخادم المحاسبي
/server-ledger.js               @altaifaloula-del @reviewer-2
/rec-core.js                    @altaifaloula-del
/eosb-core.js                   @altaifaloula-del
/ibm-core.js                    @altaifaloula-del
/tests/audit-b1-acct.test.mjs   @altaifaloula-del
# النشر والإصدارات
/package.json                   @altaifaloula-del
/package-lock.json              @altaifaloula-del
/PROJECT_AUDIT/RELEASE_NOTES.md @altaifaloula-del
/scripts/restore-lib.mjs        @altaifaloula-del
/scripts/nightly-backup.mjs     @altaifaloula-del
```
**ملاحظات:** (أ) محرك الترحيل المحاسبي يقع داخل `App.jsx` (دوال `buildAccounting` وما حولها) ولا يمكن حماية جزء من ملف في CODEOWNERS؛ ولا أقترح وضع `App.jsx` كله تحت مراجعة إلزامية لأنه يتغير في كل إصدار — القرار لك. (ب) التحقق المحاسبي المستقل يبقى في `tests/validation/**` (محمي أعلاه). (ج) المقترح بتغطية المسارات الحالية في `origin/main` عند 3ad036b؛ مسارات جديدة تحتاج مراجعة دورية للملف.

## 6) فصل المهام لكل مسار تغيير
| نوع التغيير | يكتبه | يراجعه | يعتمده نهائيًا | ينفّذ نشره |
|---|---|---|---|---|
| ميزة/إصلاح عادي | مطور/وكيل | مراجع بشري ثانٍ | المالك | مسؤول الإصدار بتفويض |
| تغيير ملفات أمنية/Workflows/Rules | مطور/وكيل | **المراجع الأمني** (إلزامي) | المالك | مسؤول الإصدار |
| تغيير محاسبي | مطور/وكيل | محاسب مراجع + تحقق مستقل آلي (استشاري) | المالك | مسؤول الإصدار |
| تعديل CODEOWNERS/Ruleset | المالك | المراجع الأمني | المالك | — |
