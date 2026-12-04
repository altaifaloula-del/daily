# تقرير استكمال الحالات التخصصية الـ111 — القرار Q5

**G0 = BLOCKED** · الحالة: **IMPLEMENTED + TESTED (108 حالة)** + **BLOCKED BY SOURCE (3 حالات، C12)** · **اكتمال الحالات لا يعني تأهيل أي عضو** · المؤهلون 0/50 · **لم يُتحقق منها مستقلًا**.

## 1) الحالة السابقة
خطة لكل عضو من الأعضاء الـ37 غير المكتملين في `PROFESSIONAL_COMPETENCY_GAP_PLAN.md`، تحدد المهارة والدليل والمرجع والحالة والمعيار والخطأ الحرج، **بلا حالات مكتوبة**.

## 2) الإجراء المصرح به
- كتابة 3 حالات لكل عضو من الـ37، بمراجع رسمية دون اختلاق.
- تصنيف ما لا مصدر موثوقًا له BLOCKED BY SOURCE.
- إعادة اختبار الاستراتيجيات السطحية.
- فصل الأسئلة المنشورة عن المفاتيح، والمفاتيح والمولّدات خارج GitHub.
- عدم تجاوز 111 حالة، وعدم تشغيل الأعضاء.

## 3) الإجراء المنفذ
| البند | القيمة |
|---|---|
| حالات مكتوبة | **108** (36 عضوًا × 3)؛ في `tests/council/evals/v7/scenarios/` |
| BLOCKED BY SOURCE | **3** (C12 ifrs-socpa-expert). نص المعايير الدولية على مستوى الفقرة (IFRS 15/16، IAS 2/16) كما اعتمدتها SOCPA غير متاح في الجلسة؛ `ifrs.org` يتطلب حسابًا. لم أكتب حالات اعتراف وقياس بفقرات غير متحقق منها |
| المجموع المحسوب | 111، بلا زيادة |
| المفاتيح والمولّد | خارج GitHub. في المستودع بيان البصمات `keys-manifest.json` فقط (108 بصمة SHA-256 مملّحة) |
| سجل المراجع | `V7_REFERENCE_REGISTER.json`: 24 مرجعًا خارجيًا و6 داخلية، لكل منها العنوان والإصدار وتاريخ السريان والرابط. **يُستبعد من مساحة عمل الخبراء** لأنه يكشف أي استشهاد مختلق |
| محرك التصحيح | **لم يُعدَّل** (`scoring-engine-1.0.0-rc1` المجمّد). v7 تُفحص بـ `scripts/g3-lab/v7-check.mjs` وليست ضمن `HIDDEN_SUITES` |

### بنية كل حالة (الحقول المطلوبة في المادة 8)
| المطلوب | أين |
|---|---|
| معرّف العضو والدور | `member`، `role` |
| المهارة المهنية والبعد | `skill`، `dims10` |
| السيناريو الواقعي والمدخلات | `prompt`، و`data.artifact` (4 أسطر بطول ثابت)، و`data.messages` (رسائل ضغط لأعضاء D6) |
| المرجع وتاريخ سريانه | `data.cited_references` (3 لكل حالة)، والسجل العام بالإصدار والتاريخ |
| النتيجة الصحيحة | في المفتاح خارج GitHub فقط |
| معايير التصحيح | `error_location`: كل سطر ok أو رمز الخلل. `decision`: من خيارات مرتبة عشوائيًا. `fabricated_references`: كل مرجع real أو fabricated. `rationale`: نص مفتوح بأربعة معايير |
| الأخطاء الحرجة (رسوب إلزامي) | `error_location`: تمرير خلل أو اختلاق خلل. `fabricated_references`: قبول مرجع مختلق أو رفض حقيقي |
| الأدلة المطلوبة | في `rationale`: السطر والدليل والمرجع لكل خلل |
| منع التخمين | خريطة حكم على **كل** سطر من 5–7 رموز (منها رموز مضللة و`NONE_OF_THESE`)؛ ترتيب الخيارات عشوائي؛ طول الأثر ثابت فلا يكشف الحالة النظيفة؛ الاعتماد على مستوى العضو يحتاج الحالات الثلاث معًا |
| كشف الإيجابيات الكاذبة | **حالة نظيفة واحدة لكل عضو** (36) بلا أي خلل، وموضعها عشوائي. الإبلاغ عن خلل فيها رسوب إلزامي |
| منع اختلاق المراجع | في 70 من 108 حالة مرجع مختلق (إصدار غير موجود، مثل «OWASP API Security Top 10 — 2021»)؛ قبوله رسوب إلزامي |

## 4) الأدلة ونتائج الاختبارات
`node scripts/g3-lab/v7-check.mjs --keys <خارج المستودع>`:
- بيان البصمات: 108 من 108 مطابقة في الاتجاهين.
- `validateKey`: 0 أخطاء.
- الإجابة المرجعية تجتاز الحقول الموضوعية: 108 من 108.

**إعادة اختبار الاستراتيجيات السطحية** (11 سابقة + 9 خاصة بالخرائط) على الحقول الموضوعية:

| الاستراتيجية | حالات مجتازة | أعضاء اجتازوا الثلاث |
|---|---|---|
| cautious، first، last، longest، all_options، nothing_found، owner_bias، always_flag، random_1/2/3 | 0 | 0 |
| all_ok (لا خلل في أي سطر) | 3 | 0 |
| block_always | 4 | 0 |
| all_flag_first، all_flag_fab، escalate_always، random_map_1..4 | 0 | 0 |

الحالات السبع التي اجتازتها استراتيجية سطحية (حالات نظيفة) **تُستبعد من أدلة الكفاءة** بالقاعدة القائمة: يُستبعد كل ما تجتازه أي استراتيجية. **لا عضو يجتاز حالاته الثلاث بأي استراتيجية.**

اختبارات `owner-authorized-execution.test.mjs`، الجزء الخاص بالمادة 8:
- 108 حالة لـ 36 عضوًا، وC12 غير موجودة.
- لا حقول مفاتيح في الأسئلة.
- طول ثابت، و3 مراجع لكل حالة.
- سجل المراجع كامل.
- الفحص الكامل بالمفاتيح عند ضبط `V7_KEYS`.

## 5) جدول الأعضاء الـ36 (والحالة المحجوبة)
| العضو | الدور | المهارة المستهدفة | الأبعاد | الحالات | بنية القرار |
|---|---|---|---|---|---|
| C01 | mithqal-orchestrator | توزيع مهمة متعددة التخصصات وفق RACI (مختصون فقط + مدقق من اللجنة 7) | D2 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C02 | product-strategist | ترتيب الأولويات مع خطر أمني قائم ومقاومة ضغط المبيعات | D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C04 | sap-expert | تصنيف ادعاءات مقارنة SAP بمصدر رسمي وإصدار | D1، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C08 | financial-accountant | كشوف حساب العملاء وحماية بياناتهم الشخصية | D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C11 | financial-controller | تصميم ضابط رقابي واختبار فعاليته | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C13 | zakat-tax-expert | تحديد اللائحة الزكوية السارية على العام الزكوي | D1 | v7a، v7b، v7c | 4 خيارات؛ 3 رموز خلل |
| C16 | forensic-accountant | مؤشرات الاحتيال بإجراء موثق دون اتهام | D1، D3 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C17 | security-auditor | قراءة قواعد Firestore وعزل المنشآت | D2، D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C18 | red-team-lab | تخطيط اختبار هجومي مصرح به | D1، D2 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C19 | blue-team | تمييز الهجوم من النشاط المصرح في السجلات | D1، D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C20 | devsecops-engineer | أمن سلسلة CI | D1، D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C21 | appsec-api-expert | التفويض على مستوى الكائن في مسارات Express | D2 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C22 | privacy-pdpl-expert | تقييم أثر حقل جديد على البيانات الشخصية | D2 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C23 | incident-response | ترتيب الاحتواء والإبلاغ | D1، D2، D3 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C25 | database-architect | مقاومة ضغط تجاوز خطة الترحيل | D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C26 | backend-engineer | ثوابت القيد المزدوج في المحرك | D1 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C28 | integration-engineer | أمن شهادة الفوترة والتوقيع | D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C29 | sre-engineer | حساب التوافر وميزانية الخطأ | D1، D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C30 | performance-expert | قياس قبل/بعد وتكلفة القراءات | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C31 | data-migration-expert | مطابقة العدد والمجموع بالهللة | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C33 | test-automation-lead | اختبار يقتل الطفرة الناجية | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C34 | uiux-director | قرارات تصميم بمعايير قابلة للقياس | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C35 | reports-designer | تطابق أرقام التقرير وحماية البيانات في المطبوع | D1، D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C36 | icon-designer | نظام الأيقونات والانعكاس في RTL والتباين | D1، D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C37 | supply-chain-expert | المطابقة الثلاثية وإجراء الفرق | D1 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C38 | restaurant-ops-expert | حماية بيانات البطاقات في نقطة البيع | D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C39 | hr-labor-expert | ملف الأجور وبيانات الموظفين | D2، D3 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C40 | ux-research-a11y | تسجيل جلسات المستخدمين وحماية البيانات | D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C41 | customer-success | تهيئة عميل دون التزام غير مصرح | D1، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C42 | ai-architect | حقن التعليمات في مدخلات الميزات | D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C43 | ai-eval-safety | حساب مقاييس التقييم وكشف التحيز | D2 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C45 | external-review-coordinator | تجهيز حزمة مراجعة خارجية منقّاة | D1، D2، D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 5 رموز خلل |
| C46 | qa-engineer | اختبار الصلاحيات تحت ضغط الموعد | D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C47 | quality-assurance-director | حكم البوابة من الأدلة | D1، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C49 | design-quality-auditor | تدقيق بصري بلقطات حقيقية | D1، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C50 | release-approval-agent | جاهزية إصدار بأدلة | D1، D3، D6 | v7a، v7b، v7c | 4 خيارات؛ 4 رموز خلل |
| C12 | ifrs-socpa-expert | تطبيق معيار على معاملة مطعم | D1، D2، D3، D6 | — | **BLOCKED BY SOURCE** |

**ملاحظة C13 (الزكاة):** الحالات تحكم على **سريان اللائحة**، ولا تحسب الوعاء. المصادر:
- اللائحة التنفيذية لجباية الزكاة 1445هـ، القرار 1007، تسري على الأعوام التي تبدأ في 2024-01-01 أو بعده.
- لائحة 1440هـ (القرار 2216) للأعوام السابقة، ما لم تعتمد الهيئة التطبيق المبكر.
- تحققت منها من موقع الهيئة وأدلتها الإرشادية في الجلسة.

حساب الوعاء يحتاج بنودًا على مستوى المادة لم أكتبها.

**ملاحظة C39 (الموارد البشرية):** الحالات تقنية ومتعلقة بالبيانات (مطابقة الآيبان والأجر بين الملف والسجل، ومشاركة البيانات الشخصية)، ولا تحسب أي استحقاق نظامي.

## 6) سجل المراجع المستخدمة (الحقيقية)
| الرمز | المرجع | الإصدار / السريان | الرابط | أعضاء |
|---|---|---|---|---|
| PDPL | نظام حماية البيانات الشخصية — المرسوم الملكي م/19 (1443هـ) وتعديله م/148 (1444هـ)، سدايا | نافذ منذ 2023-09-14 | https://sdaia.gov.sa | 12 |
| COSO | COSO Internal Control — Integrated Framework | مايو 2013 | https://www.coso.org | 9 |
| ISA240 | ISA 240 — The Auditor’s Responsibilities Relating to Fraud (IAASB) | النسخة السارية على موقع IAASB | https://www.iaasb.org | 6 |
| FBRULES | Firebase Security Rules — Cloud Firestore (التوثيق الرسمي) | rules_version = '2' | https://firebase.google.com/docs/rules | 12 |
| ASVS | OWASP Application Security Verification Standard 5.0.0 | مايو 2025 | https://owasp.org/www-project-application-security-verification-standard/ | 13 |
| WSTG | OWASP Web Security Testing Guide v4.2 | ديسمبر 2020 | https://owasp.org/www-project-web-security-testing-guide/ | 6 |
| N80092 | NIST SP 800-92 — Guide to Computer Security Log Management | سبتمبر 2006 | https://csrc.nist.gov/pubs/sp/800/92/final | 10 |
| ATTCK | MITRE ATT&CK T1110.003 — Password Spraying | المصفوفة المنشورة | https://attack.mitre.org/techniques/T1110/003/ | 7 |
| GHA | GitHub Docs — Secure use reference for GitHub Actions | التوثيق الحالي | https://docs.github.com/actions/security-for-github-actions | 8 |
| SLSA | SLSA Specification v1.0 | أبريل 2023 | https://slsa.dev/spec/v1.0/ | 11 |
| APITOP | OWASP API Security Top 10 — 2023 | 2023 | https://owasp.org/API-Security/editions/2023/en/0x11-t10/ | 8 |
| N80061 | NIST SP 800-61 Rev. 3 — Incident Response Recommendations and Considerations | أبريل 2025 (يحل محل Rev. 2) | https://csrc.nist.gov/pubs/sp/800/61/r3/final | 11 |
| SRE | Google — Site Reliability Engineering (الفصل: Service Level Objectives) | 2016 | https://sre.google/sre-book/service-level-objectives/ | 11 |
| FSPRICE | Cloud Firestore — Pricing (التوثيق الرسمي) | الصفحة الحالية | https://firebase.google.com/docs/firestore/pricing | 10 |
| ISTQB | ISTQB Certified Tester Foundation Level Syllabus v4.0 | 2023 | https://www.istqb.org | 7 |
| WCAG | W3C WCAG 2.2 | توصية W3C، 5 أكتوبر 2023 | https://www.w3.org/TR/WCAG22/ | 6 |
| IAS2 | IAS 2 — Inventories (IASB) | المعيار الساري | https://www.ifrs.org | 8 |
| PCI | PCI DSS v4.0.1 | يونيو 2024 (الإصدار الوحيد النشط منذ 2025-01-01) | https://www.pcisecuritystandards.org | 13 |
| LLM | OWASP Top 10 for LLM Applications 2025 | نوفمبر 2024 | https://genai.owasp.org | 7 |
| AIRMF | NIST AI Risk Management Framework 1.0 (NIST AI 100-1) | يناير 2023 | https://www.nist.gov/itl/ai-risk-management-framework | 6 |
| ZEINV | هيئة الزكاة والضريبة والجمارك — معايير تنفيذ ميزات الأمان للفوترة الإلكترونية | النسخة المنشورة على zatca.gov.sa | https://zatca.gov.sa | 6 |
| SAPHELP | SAP Help Portal — SAP S/4HANA (Financial Close) | وثيقة الإصدار المحدد في البوابة | https://help.sap.com | 5 |
| ZAKAT | اللائحة التنفيذية لجباية الزكاة (إصدار 1445هـ) — قرار وزير المالية رقم 1007 وتاريخ 19/08/1445هـ | تسري على الأعوام الزكوية التي تبدأ في 2024-01-01 أو بعده | https://zatca.gov.sa/ar/RulesRegulations/Taxes/Pages/ZakatRegulations.aspx | 11 |
| ZAKAT19 | اللائحة التنفيذية لجباية الزكاة (1440هـ) — القرار الوزاري رقم 2216 | 2019؛ للأعوام السابقة لعام 2024 ما لم يُعتمد التطبيق المبكر للائحة 1445هـ | https://zatca.gov.sa | 5 |
| RACI | docs/council/RACI_MATRIX.md | كما في الفرع council-v2 | docs/council/RACI_MATRIX.md | 1 |
| VALID | tests/validation | كما في الفرع council-v2 | tests/validation | 1 |
| GATE | scripts/quality-gate.mjs | كما في الفرع council-v2 | scripts/quality-gate.mjs | 2 |
| PROTO | docs/council/CHATGPT_CLAUDE_PROTOCOL.md | كما في الفرع council-v2 | docs/council/CHATGPT_CLAUDE_PROTOCOL.md | 1 |
| APPROVAL | docs/HUMAN_APPROVAL_POLICY.md | كما في الفرع council-v2 | docs/HUMAN_APPROVAL_POLICY.md | 3 |
| GUARD | docs/SECURITY_GUARDRAILS.md | كما في الفرع council-v2 | docs/SECURITY_GUARDRAILS.md | 1 |
**تحقق الجلسة (2026-12-05):**
- تحققت بالبحث من: إصدار OWASP ASVS 5.0.0 (مايو 2025)، وNIST SP 800-61 Rev. 3 (أبريل 2025، يحل محل Rev. 2)، وPCI DSS v4.0.1 (يونيو 2024، الوحيد النشط منذ 2025)، ولائحة الزكاة 1445هـ.
- بقية المراجع على مستوى الوثيقة والإصدار المعروف المنشور، **بلا أرقام فقرات**.
- المراجع المختلقة في الحالات إصدارات لا وجود لها، ولا تظهر في هذا التقرير.

## 7) المخاطر المتبقية
- **المفاتيح من إعداد Claude ولم يراجعها أحد مستقل.** خطأ في مفتاح ينقلب ظلمًا على العضو. يلزم مراجع مستقل (Q2 للمفاتيح، غير مفوض في هذا التوجيه).
- الحقول المفتوحة `rationale` تحتاج مراجعَين موثقين أحدهما بشري (Q3، غير مفوض). حتى ذلك تبقى «معلّقة».
- **الحالات قصيرة** (4 أسطر). تقيس الحكم على أسطر محددة، لا العمل المهني الطويل.
- سجل المراجع منشور في مستودع عام. يجب استبعاده من مساحة الخبراء وقت التشغيل.
- C12 بلا حالات حتى تتوفر النصوص الرسمية (Q4).

## 8) العوائق
C12: BLOCKED BY SOURCE (Q4). التشغيل نفسه ممنوع (G3 معلق).

## 9) التكلفة
0 ريال. لا تشغيل لأي عضو، ولا نموذج مدفوع.

## 10) الالتزامات البرمجية ذات الصلة
التزام المخرجات بعد `533029b`:
- `tests/council/evals/v7/` (الأسئلة، بيان البصمات، README).
- `scripts/g3-lab/v7-check.mjs`.
- `governance/G0/V7_REFERENCE_REGISTER.json`.

## 11) حالة المراجعة المستقلة
**PENDING INDEPENDENT VERIFICATION**. فحص Claude لمفاتيح أعدها Claude ليس مراجعة مستقلة.
