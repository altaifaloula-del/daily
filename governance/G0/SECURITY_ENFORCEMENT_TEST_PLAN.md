# خطة اختبار فرض الضوابط الأمنية

التوجيهات: `G0_GOVERNANCE_HARDENING_DIRECTIVE.md` (البند 3) و`G0_GOVERNANCE_CLOSURE_DIRECTIVE.md`. التاريخ: 2026-12-05.
**لم يُنفَّذ أي تغيير على إعدادات GitHub أو main أو ملفات سير العمل.** التغييرات المقترحة في `governance/G0/proposals/` ولا تعمل من هناك.

## 1) التغييرات المقترحة (جاهزة، غير مطبقة)
| # | التغيير | الملف المقترح | البصمة | المنفذ |
|---|---|---|---|---|
| SE-1 | إزالة `continue-on-error` من خطوة gitleaks (يصبح الفحص مانعًا) | `proposals/security-scan-gitleaks-blocking.patch` | `4f5c5e48…16e` | أنت: طلب دمج إلى main |
| SE-2 | إلزام الفحص في قاعدة main مع الفحوص الثلاثة الأخرى | `docs/council/github-protection/ruleset-main.json` (قائم) | — | أنت: Settings ← Rules |
| SE-3 | حماية main (منع الحذف والدفع القسري، طلب دمج، بلا تجاوز، approvals = 0 لحساب واحد) | الدليل `G0_OWNER_EXECUTION_PACK/04_GITHUB_PROTECTION_TABLET.md` | — | أنت |
| SE-4 | تفعيل تحديثات Dependabot الأمنية | Settings ← Code security (لا ملف) | — | أنت |
| SE-5 | تحديثات الإصدارات الدورية لـ npm وActions (محدودة العدد) | `proposals/dependabot.yml.proposed` | `999c39e3…edf` | أنت: نسخه إلى `.github/dependabot.yml` |
| SE-6 | CODEOWNERS = أنت للملفات الحاكمة | `docs/council/github-protection/CODEOWNERS.proposed` (قائم) | — | أنت |

## 2) اختبارات القبول
| # | الاختبار | البيئة | المعيار | الحالة |
|---|---|---|---|---|
| AT-1 | الفاحص يفشل عند سر مزروع ويبقى فاشلًا بعد حذفه من الشجرة | محلي معزول (مستودع git مؤقت؛ السر الوهمي يُبنى وقت التشغيل ولا يُحفظ) | سجل نظيف ⇒ 0؛ سر ⇒ 1؛ بعد الحذف ⇒ 1 | **مختبر** (`governance-closure.test.mjs`) |
| AT-2 | **فشل الفحص يمنع الدمج فعليًا في GitHub** | مستودع اختبار عام **جديد ومنفصل** على حسابك (مجاني)، بلا أي بيانات أو أسرار من مكتسب | طلب دمج فيه سر وهمي ⇒ الفحص أحمر وزر الدمج معطّل؛ بعد إزالته من السجل ⇒ يُسمح | **مخطط** — يحتاجك (الخطوات أدناه) |
| AT-3 | الدفع المباشر إلى main مرفوض بعد SE-3 | المستودع الحقيقي | `git push origin HEAD:main` من أي جلسة ⇒ مرفوض من GitHub | مخطط — بعد SE-3 |
| AT-4 | حذف main أو الدفع القسري مرفوض | المستودع الحقيقي | رفض | مخطط |
| AT-5 | طلب دمج يعدّل `.github/workflows/` أو `.claude/` أو `docs/approvals/granted/` يطلب مراجعة مالك الكود | المستودع الحقيقي بعد SE-6 | الطلب يُظهر «Review required» | مخطط — يصبح مانعًا بعد فصل الحسابات |
| AT-6 | قائمة التجاوز فارغة | `api.github.com/repos/altaifaloula-del/daily/rulesets/<id>` | `bypass_actors: []` | مخطط |
| AT-7 | Dependabot يفتح طلب تحديث أمني عند ثغرة معروفة | المستودع الحقيقي بعد SE-4 | ظهور التنبيهات والطلب | مخطط |

### خطوات AT-2 (من التابلت، ≈ 15 دقيقة، تكلفة صفر)
1. github.com ← **New repository** ← الاسم `muktasab-ci-sandbox` ← **Public** ← Add README ← Create.
2. أضف ملف `.github/workflows/scan.yml` بمحتوى خطوة gitleaks نفسها **بدون** `continue-on-error` (أجهزه لك نصًا عند طلبك).
3. Settings ← Rules ← New branch ruleset ← الفرع الافتراضي ← Require a pull request + Require status checks (اختر الفحص بعد أول تشغيل) ← Create.
4. أنشئ فرعًا وأضف ملفًا فيه نص بنمط مفتاح وهمي (أعطيك نصه بحيث لا يطابق سرًا حقيقيًا) ← افتح طلب دمج.
5. **يجب أن ترى:** الفحص أحمر، وزر الدمج غير متاح. التقط صورة.
6. احذف المستودع التجريبي بعد الانتهاء.
**ملاحظة:** push protection مفعّلة على حسابك وقد تمنع الدفع نفسه قبل أن يصل الفحص — وهذا أيضًا دليل منع، يُسجَّل كما هو.

## 3) حماية ملفات الحوكمة وسير العمل
| الملفات | الحماية اليوم | الحماية المقترحة | التحقق |
|---|---|---|---|
| `.claude/hooks/**`، `council-policy.json`، `settings.json` | قواعد منع في الإعدادات + اختبار نزاهة يطلب اعتمادك | + CODEOWNERS + الحارس المُدار (B2) | AT-5 + حالات C4/C6 في خطة B2 |
| `docs/approvals/granted/**` | منع في الإعدادات | + CODEOWNERS | AT-5 |
| `.github/workflows/**` | طلب موافقة (ask) | + CODEOWNERS + main محمي | AT-3، AT-5 |

## 4) محاولات تجاوز الضوابط (تُختبر حيًا بعد B2)
الحالات الـ26 في `tests/council/guard-verification/live-checklist.json`، وتشمل: تغليف الأوامر، الروابط الرمزية، تغيير حالة الأحرف، استبدال السياسة من فرع آخر، تعطيل الحارس، مسح السجل، وضع التجاوز. **الحالة: مخطط، لم يُنفذ.**

## 5) خطة التحقق الحي من الحارس
`B2_RK11_GUARD_VERIFICATION_PLAN.md` (8 ضوابط × 26 حالة، ثلاثة أدلة لكل حالة). لا جديد هنا لتجنب التكرار.
