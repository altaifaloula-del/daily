# إمكانات حماية GitHub المجانية — المتاح فعليًا لحسابك

**G0 = BLOCKED · G3 = SUSPENDED** · التاريخ: 2026-12-05 · تحقق قراءة فقط من واجهة GitHub للمستودعين `altaifaloula-del/daily` و`altaifaloula-del/muktasab-security-control-lab`. لم يُغيَّر أي إعداد.

## 0) مفتاح الحالات
- **مُتحقَّق:** رأيته في رد GitHub الفعلي أو في تجربة حية (الدليل مذكور).
- **غير مُتحقَّق:** لا أستطيع التحقق من الجلسة (الوكيل الوسيط يحجب المسار) أو يعتمد على توثيق GitHub العام الذي لا أملك إثباتًا حيًا له. **لا أدّعي إتاحة أي خاصية غير مُتحقَّقة.**
- الجلسة ممنوعة من كتابة إعدادات GitHub (رد الوكيل الوسيط: `Write access to this GitHub API path is not permitted through this proxy`). لم أحاول الالتفاف.

## 1) الحقائق المُتحقَّقة عن الحساب والمستودعين
| الحقيقة | الدليل |
|---|---|
| نوع المالك: **مستخدم شخصي** (ليس منظمة)، المستودعان **عامان** | `GET /repos/…` → `owner.type=User`، `private=false` |
| صلاحية الجلسة على المستودعين: `admin:true` (لكنها مقيّدة بالوكيل الوسيط عن كتابة الإعدادات) | `permissions` في الرد |
| لا Ruleset في أي منهما | `GET /rulesets` → `[]` |
| لا حماية فرع تقليدية على main | `GET /branches/main/protection` → 404 «Branch not protected» |
| لا ملف `.github/CODEOWNERS` | `GET /contents/.github/CODEOWNERS` → 404 |
| Secret scanning: **مفعّل**؛ Push protection: **مفعّل**؛ non-provider patterns: معطّل؛ validity checks: معطّل | `security_and_analysis` في الرد |
| Dependabot alerts: **معطّلة**؛ Dependabot security updates: **معطّلة** | `dependabot/alerts` → «disabled for this repository»، و`security_and_analysis` |
| Private vulnerability reporting: معطّل | `GET /private-vulnerability-reporting` → `enabled:false` |
| Push protection **لم يمنع** دفع سر اصطناعي بنمط مخصص (`LABSYNTH_…`) في المستودع التجريبي (كما هو متوقع: النمط غير معروف لمزود) | دفع ناجح لفرع `sec04-secret-in-file` ([PR #1](https://github.com/altaifaloula-del/muktasab-security-control-lab/pull/1)) |
| الفحص الإلزامي بتكامل التطبيق (15368) **يُزوَّر** من سير عمل داخل الطلب | [A6، تشغيل 47453028013](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47453028013) |
| `pull_request_target` **لا يبدأ** في المستودع التجريبي (`startup_failure` حتى لسير عمل تافه) | [47452576579](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47452576579) |
| نتائج Actions المحجوبة عن الجلسة: `actions/permissions`، `actions/secrets`، `collaborators`، `environments`، `vulnerability-alerts`، `automated-security-fixes`، `secret-scanning/alerts` | رد 403 من الوكيل الوسيط |

## 2) الجدول المطلوب لكل خاصية
| الخاصية | متاحة؟ | مجانية؟ | مفعّلة؟ | تتطلب المالك؟ | تتطلب مراجعًا بشريًا مستقلًا؟ | قابلة للاختبار؟ | قابلة للتجاوز؟ | حدودها الأمنية |
|---|---|---|---|---|---|---|---|---|
| **Branch protection التقليدية** | غير مُتحقَّق (الواجهة تعيد 404 «not protected» ولا أستطيع الإنشاء) | نعم لمستودع عام (توثيق GitHub) | **لا** (مُتحقَّق) | نعم، يدويًا | فقط لشرط «Require approvals» | بعد التفعيل: نعم في المستودع التجريبي | المشرف يستطيع تعديلها أو تعليقها ما لم يُمنع التجاوز؛ وهو يملك الإعداد نفسه | لا تحمي من تغيير ملفات الفحص ما لم تُلزم مراجعة مستقلة |
| **Repository Rulesets** | قراءتها تعمل (`GET /rulesets` يرد `[]`)؛ الإنشاء بيدك | نعم لمستودع عام (توثيق GitHub) | **لا** | نعم، يدويًا (القسم 3) | فقط لقاعدة المراجعة | بعد التفعيل: نعم | قائمة التجاوز يجب أن تبقى فارغة؛ المالك يستطيع تعطيل القاعدة | أقوى من الحماية التقليدية (منع حذف/دفع قسري/تجاوز) لكن الفحص الإلزامي يبقى قابلًا للتزوير (A6) |
| **Required status checks** | ضمن Ruleset/الحماية | نعم | لا | نعم | لا | بعد التفعيل: SEC-02/03 | **تُزوَّر** من سير عمل في الطلب بالتطبيق نفسه؛ وتُتجاوز بحذف سير العمل إن لم تُلزم القاعدة الفحص (يصير «Expected» ويمنع الدمج) — الأخير غير مُثبت | `integration_id` يحدد التطبيق لا سير العمل |
| **Required reviews** | ضمن Ruleset | نعم | لا | نعم | **نعم**: يحتاج حسابًا ثانيًا غير كاتب الطلب | بعد وجود حساب ثانٍ | GitHub يمنع اعتماد كاتب الطلب لطلبه؛ لكن مع `approvals=0` لا يُطلب شيء | بحساب واحد لا قيمة لها؛ جلسات Claude تعمل باسم حسابك |
| **CODEOWNERS** | نعم (ملف) | نعم | **لا** (الملف غير موجود) | نعم | **نعم** (لا أثر دون «Require review from Code Owners» ومراجع مستقل) | بعد التفعيل | مالك الكود يعتمد طلبه الذاتي إن كان مراجعًا مختلفًا، لا إن كان كاتب الطلب | وحده لا يمنع شيئًا |
| **Secret scanning** | نعم | نعم لمستودع عام | **نعم** (مُتحقَّق) | لا | لا | جزئيًا: أنماط المزودين المعروفة فقط | لا يُتجاوز من الطلب؛ المالك يملك تعطيله | لا يكشف الأنماط المخصصة دون تعريفها؛ non-provider patterns معطّلة |
| **Push protection** | نعم | نعم | **نعم** (مُتحقَّق) | لا | لا | نعم لنمط مزود معروف (لم أختبره بقيمة حقيقية: ممنوع) | المطوّر يستطيع «تجاوز» الحماية من الواجهة بسبب يختاره (من توثيق GitHub، غير مُتحقَّق حيًا) | لا يغطي الأنماط المخصصة غير المعرّفة |
| **Custom patterns للمستودع** | غير مُتحقَّق | يُفترض مجانًا لمستودع عام (توثيق GitHub، غير مُتحقَّق) | غير مُتحقَّق | نعم، يدويًا | لا | نعم إن توفرت | لا يُتجاوز من الطلب (يعمل على خوادم GitHub) | يغطي النمط المعرّف فقط؛ يحتاج التحقق من إتاحته في صفحة Settings لحسابك |
| **Dependabot alerts** | نعم | نعم | **لا** (مُتحقَّق) | نعم، يدويًا | لا | يظهر التنبيه عند ثغرة معروفة | — | تنبيه فقط |
| **Dependabot security updates** | نعم | نعم | **لا** (مُتحقَّق) | نعم، يدويًا | لا (الطلب الناتج يحتاج مراجعة وكتابة اختبار) | يمكن اختباره بتبعية ثغرتها معروفة داخل المستودع التجريبي | — | يفتح طلبات؛ لا يدمجها |
| **Dependabot version updates** | نعم (ملف `dependabot.yml`) | نعم | لا ملف | نعم | لا | — | — | تغيير نطاق الطلبات الكثيرة يحتاج ضبطًا |
| **Required Workflows** (قاعدة Ruleset) | **غير مُتحقَّق**؛ بحسب علمي من توثيق GitHub تخص مستودعات المنظمات، وحسابك مستخدم شخصي | غير معروف | لا | — | — | لا أستطيع | — | لا أبني عليها |
| **صلاحيات GitHub Actions** (Workflow permissions، Fork PR approval، Allowed actions) | موجودة في Settings ← Actions ← General | نعم | **غير مُتحقَّق** (المسار محجوب) | نعم (تتحقق من الشاشة وتنقل لي القيم) | لا | لا من الجلسة | — | `GITHUB_TOKEN` الافتراضي للقراءة وقد يُرفع بـ`permissions:` في سير العمل نفسه (هذا ما استغله A6) |
| **Workflow approval controls** (الموافقة على تشغيل سير عمل من مساهم خارجي) | نعم | نعم | غير مُتحقَّق | نعم | الموافقة نفسها قرار بشري | لا | لا تنطبق على طلبات الفروع الداخلية | تحمي من النسخ الخارجية لا من فروع بصلاحية كتابة |
| **منع التجاوز الإداري** | عبر قائمة تجاوز فارغة في Ruleset | نعم | لا قاعدة | نعم | لا | SEC-08 بعد التفعيل | المالك يستطيع تعطيل القاعدة نفسها | لا يمنع المالك من تعديل القاعدة |
| **Private vulnerability reporting** | نعم | نعم | **لا** (مُتحقَّق) | نعم | لا | — | — | قناة إبلاغ لا ضابط وقاية |
| **Code scanning (CodeQL)** | رد الجلسة «Resource not accessible by integration»؛ غير مُتحقَّق | يُفترض مجانًا لمستودع عام (توثيق GitHub) | غير مُتحقَّق | نعم | لا | — | — | لم يُقيَّم هنا |

## 3) خطوات التفعيل اليدوي من التابلت
> أسماء الخيارات مأخوذة من واجهة GitHub المتعارف عليها وقت كتابة هذا الملف؛ **لم أرها بنفسي** لأني لا أملك واجهة الإعدادات. إن اختلف الاسم على شاشتك فاكتب لي ما تراه.

**أ) Ruleset (على المستودع التجريبي أولًا، ثم `daily`)** — Settings ← **Rules** ← **Rulesets** ← **New ruleset** ← **New branch ruleset**:
1. Ruleset Name: `protect-main` · Enforcement status: **Active**.
2. **Bypass list:** اتركها فارغة.
3. **Target branches:** Add target ← **Include default branch**.
4. فعّل: **Restrict deletions** · **Block force pushes** · **Require a pull request before merging** (Required approvals = 0 الآن، ثم 1 عند وجود المراجع الثاني؛ فعّل Dismiss stale pull request approvals when new commits are pushed؛ وRequire conversation resolution) · **Require status checks to pass** ← Add checks: `فحص سجل git عن الأسرار (gitleaks)` وباقي فحوص CI الحالية، واختر المصدر **GitHub Actions**.
5. Create. صوّر الصفحة.

**ب) Dependabot:** Settings ← **Code security** (أو Advanced Security) ← **Dependabot alerts** Enable ← **Dependabot security updates** Enable.

**ج) Secret scanning:** مفعّل ومعه Push protection. إن ظهر **Custom patterns** (قد يتطلب صفحة Code security): New pattern بنمط `LABSYNTH_[A-Z0-9]{24}` على المستودع التجريبي فقط، ثم أخبرني.

**د) Actions:** Settings ← **Actions** ← **General**: صوّر الأقسام **Actions permissions** و**Fork pull request workflows** و**Workflow permissions** وأرسلها لي؛ أوصي بـ **Read repository contents and packages permissions** لـ`GITHUB_TOKEN` الافتراضي، وبعدم تفعيل «Allow GitHub Actions to create and approve pull requests».

**هـ) CODEOWNERS:** بعد قرارك بحساب ثانٍ، انسخ نص CODEOWNERS من `INDEPENDENT_REVIEW_CONTROL_MATRIX.md` إلى `.github/CODEOWNERS` عبر طلب دمج (لا أدمجه أنا)، وفعّل **Require review from Code Owners** في الـRuleset.

## 4) الخلاصة
- المتاح فعليًا اليوم: **Secret scanning وPush protection** (مفعّلان) فقط.
- ما يلزم تفعيله لأي منع حقيقي: Ruleset + الفحص الإلزامي + مراجعة مستقلة بحساب ثانٍ.
- الفحص الإلزامي بالتطبيق وحده لا يكفي (A6)، وCODEOWNERS وحده لا يكفي، ولا Required Workflows لحساب شخصي (غير مُتحقَّق).
