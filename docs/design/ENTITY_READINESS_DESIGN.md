# تصميم: «جاهزية المنشأة» — تنبيه البيانات الناقصة لكل نسخة (v56.366 — مقترح، غير محجوز بعد)

> الحالة: تصميم فقط، لا كود. المرحلة 4 من خطة «نسخة مستقلة لكل منشأة» (DECISION_LOG.md:314–315).
> المبدأ: **لا قاعدة جديدة.** كل فحص = حقل يقرؤه الكود اليوم أو يشترطه، والتنبيه يُظهر مبكرًا ما سيفشل أو يخرج ناقصًا لاحقًا.

## 1. المشكلة
في النموذج «ب» كل منشأة نسخة مستقلة (`org` = إعداداتها). عند فتح نسخة جديدة تعمل الرواتب والتأمينات وحماية الأجور والضريبة وفاتورة **بلا اعتراض**،
لكن البيانات الناقصة تظهر متأخرة: رمز QR يختفي بصمت، والموظف يُستبعد من الاستحقاق بصمت، والمخصص صفر بصمت، وملف حماية الأجور يُرفض يوم الصرف.

## 2. أين تُخزَّن هوية المنشأة اليوم (مصدران لا مصدر واحد)
| البيان | الحقل | يُحرَّر في | يُقرأ في |
|---|---|---|---|
| الاسم | `org.company.name` | SystemPanel.jsx:22,212 | الفاتورة App.jsx:11687، الإيصال 13459/13487، القسيمة Payroll.jsx:218 |
| الرقم الضريبي | `org.company.taxNumber` (نص حر بلا تحقق، SystemPanel.jsx:350) | — | QR المطبوع App.jsx:11691,11725,13459,13487 (يُحذف إن فرغ)، القسيمة Payroll.jsx:219 |
| السجل التجاري | `org.company.commercialReg` (SystemPanel.jsx:351) | — | الفاتورة App.jsx:11687,11732، القسيمة Payroll.jsx:219 |
| العنوان الوطني | `org.company.na` {bldg,street,district,city,zip,addl,short} ← نص `company.address` (SystemPanel.jsx:212,357) | — | الفاتورة `sAddr` App.jsx:11688 |
| بيانات فاتورة م2 | `org.einvCfg` {name,vat,crn,address{building,street,district,city,postal,plot}} | EInvoiceOnboard.jsx:56–59 | الخادم server-zatca-issue.js:69–71 (الاسم والرقم والسجل ترث `company` إن فرغت، **العنوان لا يرث**) |
| أجهزة الإصدار | `org.zatcaEgs[branchId][env]` | EInvoiceOnboard.jsx:73 | server-zatca-issue.js:67–68 |
| إعداد الضريبة | `org.taxCfg.enabled`، `org.cashflowCfg.vatFreq` | — | vatStatus App.jsx:9303–9317 |
| إعداد التأمينات | `org.gosiCfg` {enabled, ceiling, نسب…, newFrom, legalBase} | — | gosiRatesFor App.jsx:3498–3520 |

**لا يوجد في الكود** (بحث `grep -rn "molEst\|wpsCfg\|companyIban\|establishment\|gosiNo" App.jsx mods/hr` ⇒ لا نتيجة): رقم منشأة في التأمينات، ولا رقم منشأة في وزارة الموارد البشرية، ولا آيبان المنشأة لملف حماية الأجور. ملف WPS الحالي (Payroll.jsx:160–161) أعمدة الموظفين فقط. ⇒ **لا فحص لها** (انظر الأسئلة).

## 3. قائمة الفحوص
الخطورة: `bad` = سيفشل أو يُمنع أو يخرج رقم خاطئ؛ `warn` = يخرج مستند ناقص أو تقدير صامت. الأعداد فقط للموظفين (انظر §5).

| # | المجال | الفحص | الحقل | لماذا/أين يفشل اليوم | الخطورة |
|---|---|---|---|---|---|
| I1 | الهوية | اسم المنشأة فارغ | `company.name` | الفاتورة والقسيمة تطبع «المنشأة»/فارغ (Payroll.jsx:218، App.jsx:11687) | bad |
| I2 | الهوية | الضريبة مفعّلة والرقم الضريبي غير صالح (15 رقمًا يبدأ وينتهي بـ3) | `taxCfg.enabled` + `company.taxNumber` بـ `vatNoOk` (App.jsx:15477) | فارغ ⇒ QR يُحذف بصمت (11691,13459,13487)؛ غير صالح ⇒ QR بقيمة خاطئة لأن الشرط «غير فارغ» فقط | bad |
| I3 | الهوية | السجل التجاري فارغ | `company.commercialReg` | القسيمة تطبع «—» (Payroll.jsx:219)؛ وفاتورة م2 تشترط 10 أرقام (onboard.js:19) | warn |
| I4 | الهوية | العنوان الوطني ناقص | `company.na` بـ `naMissing` (App.jsx:2716) و`naErr` (2709) | الفاتورة الضريبية تطبع العنوان من `company.address` (11688)؛ ناقص ⇒ يطبع ناقصًا | warn |
| — | الهوية | رقم ضريبي والضريبة مطفأة | — | **موجود** في integrityChecks (SystemMaintenance.jsx:150–152) — يُعاد استعماله لا يُكرَّر | — |
| V1 | الضريبة | دورية الإقرار غير محددة ولا إقرار مقفل | `cashflowCfg.vatFreq` | vatStatus لا يحسب بداية الفترة ولا الموعد (App.jsx:9313–9317) ⇒ لا تنبيه موعد | warn |
| Z1 | فاتورة م2 | (يُفحص فقط إن وُجد `einvCfg` أو `zatcaEgs`) بيانات البائع ناقصة | `einvCfg` بعد الوراثة كما في الخادم | الخادم يرفض الإصدار 409 «بيانات المنشأة ناقصة» (server-zatca-issue.js:70–71، onboard.js:15–26) | bad |
| Z2 | فاتورة م2 | الرقم الضريبي/الاسم في `einvCfg` يخالف `company` | `einvCfg.vat` ≠ `company.taxNumber` | XML موقّع برقم (server-zatca-issue.js:70) والمطبوع وQR برقم آخر (App.jsx:11687) | bad |
| Z3 | فاتورة م2 | فرع نشط بلا جهاز أو شهادته منتهية في البيئة المختارة | `zatcaEgs[b.id][env].cert.validTo` | الإصدار يرفض «لا جهاز مسجّل» (server-zatca-issue.js:68)؛ الحالة بمنطق `deviceState` (EInvoiceOnboard.jsx:30) | warn |
| G1 | التأمينات | موظف نشط بلا جنسية معروفة (`saudi`/`nonSaudi`) | `nationality` بـ `natKnown` (ibm-core.js:38) | يُحسب بنسب عامة بلا سقف (App.jsx:3519)؛ ومع `payrollCfg.blockUnknownNat` يُمنع ترحيل الشهر كله (App.jsx:9585، ibm-core.js:52) | bad إن كان المنع مفعّلًا، وإلا warn |
| G2 | التأمينات | سعودي مشمول بلا نظام محدد (قديم/جديد) | `gosiSystem` بـ `gosiSysAssumed` (App.jsx:3523) | يُفترض «جديد» بتاريخ التعيين؛ التنبيه موجود داخل المسير فقط (Payroll.jsx:818–820) | warn |
| G3 | التأمينات | `gosiCfg.enabled` مطفأ ومشمولون موجودون | `gosiSubject` | لا اشتراكات في الاستحقاق (App.jsx:9519,13882) | warn |
| W1 | حماية الأجور | موظف نشط بلا آيبان أو بلا هوية/إقامة | `iban`؛ `idNumber`/`iqamaNo`/`nationalId` | الملف يخرج بخانات فارغة ثم رسالة (Payroll.jsx:165–166) | bad |
| W2 | حماية الأجور | آيبان غير موثّق أو مخالف | `ibanStatus(org,sigs).payees[].st` ∉ {ok, approved} (App.jsx:19102) | التصدير يُمنع كليًا (Payroll.jsx:158–159) | bad |
| P1 | الرواتب | موظف نشط بلا فرع أو بفرع غير موجود | `branchId` | يُستبعد بصمت من الاستحقاق (App.jsx:9575) ومن شاشة المسير (Payroll.jsx:42). integrityChecks يغطي «فرع محذوف» فقط لا «الفارغ» (SystemMaintenance.jsx:113) | bad |
| P2 | الرواتب | موظف نشط براتب أساسي صفر/فارغ | `baseSalary` | إجماليه صفر ⇒ لا استحقاق (App.jsx:9584–9585، payNatGaps يستبعد gross ≤ 0) | warn |
| P3 | الرواتب | موظف نشط بلا تاريخ تعيين | `hireDate` | مخصص نهاية الخدمة صفر (App.jsx:2614)؛ المسير يعرض «غير محدّد» (Payroll.jsx:608)؛ ويُعدّ عند تفعيل المخصص (Payroll.jsx:642) | bad إن كان المخصص مفعّلًا (`eosState(ops)` فيه `eos_open`، App.jsx:2621)، وإلا warn |

«نشط» = `isActive !== false && status !== 'terminated'` كما في complianceItems (App.jsx:21263) وتوقعات الرواتب (App.jsx:9422).

## 4. الدالة النقية — ملف جديد `ent-ready.js` (جذر المشروع، مثل `ent-group.js`)
```js
/** جاهزية المنشأة — نقية، بلا React ولا تخزين ولا شبكة.
 * @param org  مستند المنشأة (كما يراه الجهاز بعد hrpView)
 * @param ops  العمليات (لـ eosState فقط)
 * @param opts {
 *   can: string[]            // عناصر hr-pii المحمّلة على هذا الجهاز (hrpCan)؛ وضع off ⇒ الكل
 *   ibanSt?: {payees}|null   // ناتج ibanStatus إن حُمّلت التوقيعات، وإلا null ⇒ W2 «لم يُفحص»
 *   env?: 'simulation'|'production', today?: 'YYYY-MM-DD',
 *   vatNoOk, naMissing, naErr, sellerProblems, deviceState, natKnown, gosiSysAssumed, eosOpen  // دوال قائمة تُحقن
 * }
 * @returns { items:[{ id, area, st:'bad'|'warn'|'ok'|'hidden', title, detail, n?, fix, where }], bad, warn, hidden }
 */
export function entReadiness(org, ops, opts) {}
export const entReadyOn = (org) => grpOn(org) && !!(org.entReady && org.entReady.on === true);
```
- **الحقن لا النسخ:** `sellerProblems` في الخادم يستورد `node:crypto` (onboard.js:6) فلا يُستورد في الواجهة، و`vatNoOk/naMissing` في App.jsx الضخم. المستدعي يمرّر `einvSellerProblems` (EInvoiceOnboard.jsx:15) و`vatNoOk` و`naMissing` … فلا يتكرر أي منطق. `natKnown` و`payNatBlockOn` تُستوردان مباشرة من ibm-core.js (نقي).
- **شكل المخرج = شكل integrityChecks** (SystemMaintenance.jsx:63: `{id, st, title, detail, items, fix}`) ليُعرض بالمكوّن نفسه.
- `deviceState` غير مُصدَّر اليوم (EInvoiceOnboard.jsx:30) ⇒ يُضاف `export` فقط عند التنفيذ.

## 5. البيانات الشخصية (hr-pii)
- كل فحص موظفين يُعلن العنصر الذي يحتاجه: G1←`nat`، G3/P2←`sal`، W1←`iban`+`id`، W2←`iban`، P1/P3 لا شيء (`branchId` و`hireDate` في البطاقة المختصرة، hr-pii.js:4).
- إن لم يكن العنصر في `opts.can` ⇒ `st:'hidden'` ونص «غير ظاهر لك — يراه من يملك صلاحية …» بلا عدد. السبب: في وضع الفصل الحقل غائب عن مستند المنشأة (hr-pii.js:53–80) فلا يُفرَّق بين «فارغ» و«محجوب»، والعدّ هنا سيكون كاذبًا.
- المسموح يُعرض **عددًا فقط**، بلا أسماء ولا قيم ولا آيبان مقنّع. الإصلاح رابط إلى الشاشة المختصة (تعديل الراتب، ضبط حسابات الدفع) حيث تسري صلاحياتها.
- لا يُخزَّن الناتج ولا يُرسل للإشعارات أو الخادم (حساب عند العرض فقط). لا قراءة جديدة: `loadIbanSigs` تُستدعى بزر «افحص التوثيق» لا تلقائيًا (قراءة Firestore، App.jsx:19093).

## 6. أين تُعرض
- **بطاقة «جاهزية المنشأة»** في تبويب الإدارة «النظام» بجوار GroupCard/TplCard (Admin.jsx:309–311)، تظهر عند `entReadyOn(org)`، بنمط `tplCardOn` (EntGroupCards.jsx:57).
  ملف جديد `mods/admin/EntReadyCard.jsx` (أو داخل EntGroupCards.jsx). ترتيب: bad ثم warn ثم hidden؛ كل بند بعدده وزر «افتح الشاشة».
- **إعادة استعمال لا تكرار:** فحص «رقم ضريبي والضريبة مطفأة» و«فرع محذوف» و«الوثائق المنتهية» تبقى في integrityChecks (تبويب الصيانة) وcomplianceItems (المواعيد) ولا تُعاد. اختياريًا يضيف integrityChecks بندًا واحدًا مختصرًا «جاهزية المنشأة: n عاجل» يحيل للبطاقة.
- **شريط اختياري** (معطّل حتى في وضع التشغيل): سطر أعلى الإدارة لمسؤول النظام فقط عند وجود `bad`. يحتاج قرار المالك (س5).

## 7. المفتاح والتوافق الرجعي
- `org.entReady.on` — غائب = مطفأ. وفوقه شرط `grpOn(org)` (مطفأ افتراضيًا، ent-group.js:27). المطفأ ⇒ لا مكوّن يُرسم ولا حساب.
- قراءة فقط: لا كتابة في `org` أو `ops`، لا تغيير في أي قيد أو رقم أو قائمة ⇒ ميزان المراجعة والقوائم والإقرار مطابقة لـ main حرفيًا.
- يُحجز الرقم بـ `node scripts/reserve-version.mjs "جاهزية المنشأة"` قبل التنفيذ (v56.366 غير موجود في docs/VERSION_LEDGER.md حتى الآن).

## 8. خطة الاختبار
1. `tests/ent-ready.test.mjs` (بلا اعتماديات، أرقام وهمية): منشأة فارغة ⇒ I1–I4 فقط؛ منشأة كاملة ⇒ صفر bad/warn؛ كل صف من §3 بحالة تفعّله وحالة لا تفعّله.
2. PII: وضع split و`can=[]` ⇒ G1/W1/W2/P2 = hidden وبلا `n`؛ التأكد أن المخرج لا يحوي اسمًا أو آيبانًا أو رقم هوية (فحص نصي على JSON المخرج).
3. التوافق: `org` بلا `einvCfg/zatcaEgs` ⇒ Z1–Z3 غائبة؛ بلا `entReady` ⇒ `entReadyOn` = false.
4. اتساق الحقن: نفس رسائل `einvSellerProblems` تظهر في Z1 (لا نص جديد).
5. لقطة Playwright: البطاقة مطفأة (غير موجودة) ثم مفعّلة ببيانات وهمية. `npm run build`، `npm test`، `node scripts/quality-gate.mjs`.
6. المراجعة: `security-auditor` (§5)، `accounting-chief` (خطورة G1/P3 وتعريف «نشط»).

## 9. خطة الرجوع
إطفاء `org.entReady.on` أو `grpCfg.on` يخفي البطاقة فورًا؛ لا بيانات مكتوبة تحتاج تنظيفًا. التراجع الكامل = حذف ملفين واستدعاء واحد في Admin.jsx.

## 10. ما يحتاج قرار المالك (أسئلة حقيقية فقط)
1. **رقم المنشأة في التأمينات ووزارة الموارد البشرية وآيبان المنشأة لحماية الأجور:** غير موجودة في الكود. هل يطلبها ملف البنك/مدد الذي ترفعونه فعلًا؟ إن نعم فهي **حقول جديدة** (قرار بيانات) لا فحص — خارج هذه الدفعة.
2. **فاتورة م2 غير مسجّلة والضريبة مفعّلة:** هل يُنبَّه بأن المنشأة لم تبدأ التسجيل؟ الكود لا يشترطه اليوم (الإصدار للمحاكاة فقط، server-zatca-issue.js:64)، والتوصية: لا تنبيه حتى تحددوا موجة المنشأة.
3. **مصدران للعنوان والهوية** (`company.na` و`einvCfg.address`): هل نُبقي التنبيه Z2 فقط، أم يُوحَّد المصدر لاحقًا (تغيير بيانات يحتاج موافقة)؟ التوصية: التنبيه الآن، والتوحيد قرار مستقل.
4. **G1 وP3:** هل تعتمد الخطورة المقترحة (عاجل فقط حين يمنع المفتاح الترحيل / حين المخصص مفعّل)؟
5. **الشريط أعلى الشاشة:** نعم/لا، ولمن (مسؤول النظام فقط مقترح).
