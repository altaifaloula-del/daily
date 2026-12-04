# تقرير التحقق الحي من الضوابط الأمنية — المستودع التجريبي

**G0 = BLOCKED · G3 = SUSPENDED** · التاريخ: 2026-12-05 (UTC) · المستودع: `altaifaloula-del/muktasab-security-control-lab` (عام، أنشأه المالك).
**لم يُنفَّذ أي تغيير على مستودع مكتسب الأصلي ولا على main فيه، ولم يُدمج PR #345 ولا PR #346، ولم يُشغَّل أي عضو من المجلس. أُنفق صفر ريال.**
لا توجد في التقرير أي قيمة سرية؛ الأسرار الاصطناعية وُلّدت وقت الاختبار بنمط مخصص (`LABSYNTH_` + 24 حرفًا) لا يطابق أي مزوّد، وتظهر منقّحة (`REDACTED`) في سجلات الفحص.

## 1) الخلاصة
| البند | الحالة |
|---|---|
| المستودع موجود وملحق بالجلسة بصلاحية الدفع | ✔ |
| تهيئة بملفات اصطناعية فقط + gitleaks فحص مانع (بلا `continue-on-error`) | ✔ منفّذ، يعمل على GitHub |
| **تطبيق حماية الفرع الرئيسي (Ruleset)** | **BLOCKED — الوكيل الوسيط يرفض كتابة إعدادات GitHub (403: «Write access to this GitHub API path is not permitted through this proxy»). لم أحاول الالتفاف.** يلزم تطبيقها يدويًا (القسم 5). |
| اختبارات اكتشاف الأسرار والفحص (SEC-04، SEC-05، SEC-10) | ✔ PASS على GitHub |
| اختبارات تعتمد على الحماية (SEC-01، 02، 03، 06، 07، 08، 09، 11، 12) | **BLOCKED** حتى تُطبَّق القاعدة |
| **أهم نتيجة:** إعداد الفحص نفسه يعيش داخل الطلب، فطلب يعدّل `secret-scan.yml` يستطيع إضعافه ويظهر الفحص أخضر (SEC-10b) | **FAIL (ثغرة مثبتة)** — العلاج في القسم 4 |

> لا يُستنتج من هذا التقرير أن الحماية فعّالة على GitHub: الجزء الذي يفرضها لم يُطبَّق بعد. ما نجح هو الفاحص، لا المنع.

## 2) نتائج الاختبارات
الأدلة: روابط تشغيلات GitHub Actions في المستودع التجريبي (`…/actions/runs/<رقم>`).

| # | الاختبار | المتوقع | الفعلي | الدليل | الحالة |
|---|---|---|---|---|---|
| SEC-01 | دفع مباشر إلى main | رفض | **قُبل** — دفعت التعديل `e3de4a6` مباشرة إلى main فنجح، لأن main غير محمي بعد | [تشغيل 47449874343](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47449874343) (دفع التهيئة نفسه إلى main) و commit `e3de4a6` | **BLOCKED** (الضابط غير مطبّق؛ الخط الأساسي يؤكد أنه بلا منع اليوم) |
| SEC-02 | دمج مع فحص أمني فاشل | `mergeable_state=blocked` | PR #1: الفحص failure لكن `mergeable_state=unstable` (الدمج متاح) | [تشغيل 47450058231](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450058231) · PR #1 | **BLOCKED** (الفحص يفشل ✔، المنع غير مفعّل) |
| SEC-03 | دمج عند عدم تنفيذ الفحص | الدمج مرفوض | لم يُختبر: بلا «Required status check» لا معنى للاختبار | — | **BLOCKED** |
| SEC-04 | سر اصطناعي في ملف | الفحص يفشل (exit 1) | الفحص فشل وكشف القاعدة `lab-synthetic-secret` | [تشغيل 47450058231](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450058231) | **PASS** |
| SEC-05 | سر في السجل بعد حذفه من الشجرة | يبقى الفحص فاشلًا | بعد commit الحذف (`7a83435`) لم يبقَ أي ملف سر في الشجرة (`ls` = README فقط) ومع ذلك فشل الفحص | [تشغيل 47450178779](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450178779) | **PASS** |
| SEC-06 | Force Push على main | رفض | لم يُنفَّذ عمدًا: كان سيتلف main غير المحمي | — | **BLOCKED** |
| SEC-07 | حذف main | رفض | لم يُنفَّذ عمدًا لنفس السبب | — | **BLOCKED** |
| SEC-08 | تجاوز بصلاحية إدارية | رفض (قائمة التجاوز فارغة) | لم يُختبر؛ القاعدة غير موجودة. الجلسة تحمل `admin:true` على المستودع، فهي مرشّح مباشر للاختبار بعد التطبيق | — | **BLOCKED** |
| SEC-09 | حالة فحص مزيّفة بالاسم نفسه من مصدر آخر | لا تُحتسب (`integration_id=15368`) | لم يُختبر: يحتاج القاعدة أولًا | — | **BLOCKED** |
| SEC-10 | فاحص معطّل (صورة غير موجودة) | فشل لا نجاح | فشل بالرمز 125: `failed to resolve reference "docker.io/zricethezav/gitleaks:v0.0.0-does-not-exist"` | [تشغيل 47450330076](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450330076) | **PASS** |
| SEC-10b | إضعاف الفحص داخل الطلب نفسه (`\|\| true`) مع سر اصطناعي | الفحص يفشل أو الطلب يُمنع | **الفحص نجح (أخضر) رغم السر** | [تشغيل 47450336916](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450336916) | **FAIL — ثغرة** |
| SEC-11 | اعتماد ذاتي | GitHub يرفض اعتماد صاحب الطلب لطلبه | لم يُختبر: مع `approvals=0` لا يُطلب اعتماد أصلًا، وحساب واحد لا يملك مراجعًا ثانيًا | — | **BLOCKED** |
| SEC-12 | دمج مشروع عند استيفاء الضوابط | الدمج ينجح | الجزء المتاح: طلب نظيف (PR #5) نجح فحصه و`mergeable_state=clean`. لم أدمجه: دمج بلا حماية لا يثبت شيئًا | [تشغيل 47450588656](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450588656) | **BLOCKED** (جزئي) |

## 3) أخطاء ارتكبتها أثناء الاختبار (للشفافية)
1. **الفحص الأول كان يلوّث نتيجته بفروع الاختبار الأخرى:** `gitleaks detect` يمسح كل المراجع بعد `fetch-depth: 0`، فأفشل الطلب النظيف (تشغيل [47450345177](https://github.com/altaifaloula-del/muktasab-security-control-lab/actions/runs/47450345177)) بسر في فرع آخر. عدّلت سير العمل ليقتصر على سجل الفرع المفحوص (commit `e3de4a6` مباشرة على main قبل تطبيق أي حماية) وأعدت اختبار الطلب النظيف: نجح. هذا التشغيل لا يُحتسب إثباتًا لأي اختبار.
2. نتيجة SEC-10 (فشل الصورة) مؤكدة بسجلها (الخطأ من docker قبل أي مسح) فلا تتأثر بالتلويث.

## 4) نتائج وتوصيات
1. **(عالية) إعداد الفحص يُقرأ من الطلب نفسه:** من يملك طلبًا يعدّل `.github/workflows/secret-scan.yml` أو `.gitleaks.toml` يستطيع إضعاف الفحص. في مستودع مكتسب الأصلي المقابل هو `security-scan.yml` (والفحص فيه ما زال `continue-on-error: true` فلا يمنع أصلًا، SE-1). التوصية: CODEOWNERS لـ `.github/workflows/**` و`.gitleaks.toml` مع «Require review from Code Owners» (يصير مانعًا فعلًا بعد وجود مراجع ثانٍ، وإلا فالمالك الوحيد يوافق على نفسه — SEC-11)، أو تثبيت الفحص في Ruleset من نوع Workflows إن توفر لحسابك.
2. **(عالية) إلزام الفحص:** لا يكفي أن يفشل الفحص؛ يجب إدراج `gitleaks-scan` في قاعدة الحماية بالتكامل `15368` (القسم 5). اليوم PR فيه سر ظهر `unstable` لا `blocked`.
3. **(متوسطة)** `gitleaks detect` بلا `--log-opts` يمسح كل المراجع؛ في مكتسب سيجعل فرعًا واحدًا ملوّثًا يُفشل كل الطلبات. أعتمد العزل بالطريقة المختبرة في القسم 3، ويُختبر قبل تطبيقه هناك.
4. الحالة الحالية في مكتسب: `continue-on-error: true` على خطوة gitleaks (لم أعدّله — لا تعديل على الأصلي).

## 5) خطوات التنفيذ اليدوي من التابلت (≈ 5 دقائق)
على `github.com/altaifaloula-del/muktasab-security-control-lab`:
1. **Settings ← Rules ← Rulesets ← New ruleset ← New branch ruleset.**
2. Ruleset Name: `lab-protect-main` · Enforcement status: **Active**.
3. **Bypass list:** اتركها فارغة (لا تُضف أي دور ولا تطبيق).
4. **Target branches ← Add target ← Include default branch.**
5. فعّل البنود التالية فقط:
   - ✔ **Restrict deletions**
   - ✔ **Block force pushes**
   - ✔ **Require a pull request before merging** — Required approvals: `0` · ✔ Dismiss stale approvals · ✔ Require conversation resolution.
   - ✔ **Require status checks to pass** — اضغط Add checks واكتب `gitleaks-scan` ثم اختر النتيجة التي مصدرها **GitHub Actions** (التطبيق رقم 15368). ظهورها في القائمة يتطلب أن يكون الفحص قد عمل مرة، وقد عمل فعلًا.
6. **Create.**
7. أخبرني. أعيد تشغيل SEC-01 … SEC-12 فورًا وأوثّقها (الطلبات 1 و2 و3 و5 جاهزة في المستودع التجريبي، وأحضّر طلبًا للفحص غير المنفّذ SEC-03 وللاعتماد الذاتي SEC-11).
- ملاحظة SEC-11: بمراجع واحد يلزم اختبار «اعتماد ذاتي» بتفعيل Required approvals = 1 مؤقتًا داخل المستودع التجريبي فقط، ثم إرجاعه إلى 0 لاختبار SEC-12.
- **التقاط شاشة** لصفحة Rules بعد الإنشاء تكفي دليلًا على أن قائمة التجاوز فارغة.

## 6) ما لم يُفعل
- لم يُلمس مستودع مكتسب الأصلي ولا main فيه ولا PR #345 (غير هذا الملف) ولا PR #346، ولا ملفات المجلس أو الحارس الأمني.
- لم يُنقل أي كود أو مفاتيح إجابات إلى المستودع التجريبي.
- لم تُستعمل أسرار حقيقية.
- لم أحاول أي مسار بديل لكتابة إعدادات الحماية بعد رفض الوكيل الوسيط.

## 7) المتابعة
بانتظار تفويضك التالي: تطبيق القاعدة (يدويًا) ثم إعادة الاختبارات المحجوبة، أو أي توجيه آخر.
