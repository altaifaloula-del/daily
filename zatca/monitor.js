/**
 * v56.343 — فاتورة م2: متابعة الفواتير المرسلة إلى منصة «فاتورة» — دوال نقية بلا شبكة ولا قاعدة بيانات.
 * تستعملها شاشة المتابعة (mods/acct/ZatcaMonitor.jsx) ومسار القراءة على الخادم (server-zatca-issue.js).
 *   • explainMsg: رسالة المنصة الرسمية (رمز + نص إنجليزي) ⇐ شرح عربي بسيط + خطوة إصلاح + أين يُصلَح.
 *   • monitorRows: مستندات سلسلة الجهاز ⇐ صفوف «تحتاج انتباهًا» مرتبة بالخطورة، مع سبب التعليق وخطوات الإصلاح.
 * لا تكتب شيئًا ولا تغيّر حالة أي مستند — العرض فقط.
 *
 * مصادر الرموز (يُتحقق منها في بيئة المحاكاة قبل الإنتاج):
 *   • قواعد الأعمال BR-KSA-* في «معيار تنفيذ الفاتورة الإلكترونية XML» الصادر عن الهيئة (zatca.gov.sa).
 *   • BR-KSA-98 «تُرسل المبسّطة خلال 24 ساعة» و KSA-13 «PIH is inValid» و invalid-invoice-hash: مجتمع مطوري الهيئة zatca1.discourse.group.
 * رمز غير معروف ⇐ شرح عام حسب عائلته (حسابات، عنوان، توقيع…) مع النص الرسمي كما هو، ولا يُخترع له سبب.
 */
// نفس قيم zatca/chain.js (لا يُستورد منه: يحمل التوقيع وnode:crypto إلى المتصفح) — اختبار يتحقق من التطابق
export const ALERT_HOURS = 20, DEADLINE_HOURS = 24;

// أين يُصلَح الخلل (يظهر للمستخدم كاسم شاشة)
export const WHERE = {
  seller: 'المحاسبة ← الربط مع «فاتورة» ← بيانات المنشأة',
  buyer: 'بطاقة العميل (الاسم، الرقم الضريبي، العنوان الوطني)',
  item: 'بطاقة الصنف (نسبة الضريبة وسبب الإعفاء)',
  doc: 'المستند نفسه في مصدره (فاتورة المبيعات أو نقطة البيع)',
  system: 'الدعم الفني لمُكتسَب — خلل في توليد الفاتورة لا في بياناتك',
  device: 'المحاسبة ← الربط مع «فاتورة» ← أجهزة الإصدار',
  none: 'لا يحتاج إجراء منك'
};

/** الرموز المعروفة: title = المعنى بالعربية، fix = خطوة الإصلاح، at = مكان الإصلاح */
export const CATALOG = {
  // ——— بيانات البائع (المنشأة)
  'BR-08': { title: 'عنوان المنشأة في الفاتورة ناقص', fix: 'أكمل العنوان الوطني للمنشأة كاملًا ثم احفظ.', at: 'seller' },
  'BR-KSA-09': { title: 'حقل ناقص في عنوان المنشأة (الشارع، المبنى، الرمز البريدي، المدينة، الحي)', fix: 'أكمل حقول العنوان الوطني للمنشأة كلها.', at: 'seller' },
  'BR-KSA-08': { title: 'معرّف المنشأة (السجل التجاري) مكرر أو بنوع غير صحيح أو فيه رموز', fix: 'أبقِ معرّفًا واحدًا من الأنواع المقبولة (السجل التجاري CRN، أو ترخيص MOM/MLS/SAG، أو OTH) بأرقام وحروف فقط بلا رموز أو مسافات.', at: 'seller' },
  'BR-KSA-37': { title: 'رقم مبنى المنشأة ليس 4 أرقام', fix: 'اكتب رقم المبنى 4 أرقام كما في العنوان الوطني.', at: 'seller' },
  'BR-KSA-39': { title: 'الرقم الضريبي للمنشأة غير موجود', fix: 'أدخل الرقم الضريبي للمنشأة.', at: 'seller' },
  'BR-KSA-40': { title: 'الرقم الضريبي للمنشأة غير صحيح', fix: 'الرقم الضريبي 15 رقمًا يبدأ بـ3 وينتهي بـ3.', at: 'seller' },
  'BR-KSA-64': { title: 'الرقم الإضافي في عنوان المنشأة ليس 4 أرقام', fix: 'اكتب الرقم الإضافي 4 أرقام من العنوان الوطني أو اتركه فارغًا.', at: 'seller' },
  'BR-KSA-66': { title: 'الرمز البريدي للمنشأة ليس 5 أرقام', fix: 'اكتب الرمز البريدي 5 أرقام.', at: 'seller' },
  // ——— بيانات المشتري (العميل)
  'BR-10': { title: 'عنوان المشتري غير موجود (مطلوب في الفاتورة الضريبية)', fix: 'أكمل العنوان الوطني في بطاقة العميل.', at: 'buyer' },
  'BR-KSA-10': { title: 'عنوان المشتري ناقص (الشارع أو المدينة أو الرمز البريدي أو الدولة)', fix: 'أكمل عنوان العميل في بطاقته.', at: 'buyer' },
  'BR-KSA-14': { title: 'معرّف المشتري الآخر مكرر أو بنوع غير صحيح أو فيه رموز', fix: 'أبقِ معرّفًا واحدًا صحيحًا للعميل (سجل تجاري أو هوية) بلا رموز.', at: 'buyer' },
  'BR-KSA-25': { title: 'اسم المشتري فارغ في مبسّطة معفاة للتعليم أو الصحة', fix: 'اكتب اسم المشتري.', at: 'buyer' },
  'BR-KSA-42': { title: 'اسم المشتري غير موجود في الفاتورة الضريبية', fix: 'اكتب اسم العميل في بطاقته.', at: 'buyer' },
  'BR-KSA-44': { title: 'الرقم الضريبي للمشتري غير صحيح', fix: 'الرقم الضريبي للعميل 15 رقمًا يبدأ بـ3 وينتهي بـ3، بلا حروف أو رموز.', at: 'buyer' },
  'BR-KSA-46': { title: 'فاتورة تصدير تحمل رقمًا ضريبيًا للمشتري', fix: 'احذف الرقم الضريبي من بطاقة العميل الأجنبي.', at: 'buyer' },
  'BR-KSA-49': { title: 'إعفاء التعليم أو الصحة بلا رقم هوية وطنية للمشتري', fix: 'أضف رقم الهوية الوطنية في بطاقة العميل.', at: 'buyer' },
  'BR-KSA-63': { title: 'المشتري سعودي وحقل من عنوانه فارغ', fix: 'أكمل كل حقول العنوان الوطني للعميل.', at: 'buyer' },
  'BR-KSA-65': { title: 'الرقم الإضافي في عنوان المشتري ليس 4 أرقام', fix: 'اكتبه 4 أرقام أو اتركه فارغًا (اختياري).', at: 'buyer' },
  'BR-KSA-67': { title: 'الرمز البريدي للمشتري ليس 5 أرقام', fix: 'اكتب الرمز البريدي للعميل 5 أرقام.', at: 'buyer' },
  'BR-KSA-71': { title: 'فاتورة مبسّطة مجمّعة بلا اسم مشترٍ', fix: 'اختر اسم العميل.', at: 'buyer' },
  'BR-KSA-81': { title: 'فاتورة ضريبية لمشترٍ غير مسجّل بلا معرّف آخر', fix: 'أضف السجل التجاري أو رقم الهوية في بطاقة العميل.', at: 'buyer' },
  // ——— الأصناف والضريبة
  'BR-E-10': { title: 'بند معفى بلا سبب إعفاء', fix: 'أضف رمز سبب الإعفاء ونصه في بطاقة الصنف.', at: 'item' },
  'BR-O-09': { title: 'بند «خارج نطاق الضريبة» عليه ضريبة', fix: 'اجعل ضريبة البند صفرًا.', at: 'item' },
  'BR-KSA-69': { title: 'بند بنسبة صفر بلا سبب', fix: 'أضف رمز السبب ونصه في بطاقة الصنف.', at: 'item' },
  'BR-KSA-CL-04': { title: 'رمز سبب الإعفاء أو النسبة الصفرية غير موجود أو ليس من قائمة الهيئة (VATEX-SA)', fix: 'اختر رمز السبب من قائمة الهيئة في بطاقة الصنف.', at: 'item' },
  'BR-KSA-CL-05': { title: 'نص سبب الإعفاء أو النسبة الصفرية غير موجود', fix: 'أضف نص السبب في بطاقة الصنف.', at: 'item' },
  'BR-KSA-DEC-01': { title: 'نسبة الخصم خارج 0–100 أو بأكثر من منزلتين', fix: 'اكتب نسبة خصم رقمية بين 0 و100 بمنزلتين على الأكثر.', at: 'doc' },
  'BR-KSA-DEC-04': { title: 'مبلغ البند شاملًا الضريبة بأكثر من منزلتين عشريتين', fix: 'خلل تقريب في توليد الفاتورة — أبلغ الدعم الفني.', at: 'system' },
  // ——— المستند
  'BR-KSA-07': { title: 'فوترة ذاتية على فاتورة تصدير', fix: 'ألغِ الفوترة الذاتية لهذا المستند.', at: 'doc' },
  'BR-KSA-15': { title: 'الفاتورة الضريبية بلا تاريخ توريد', fix: 'أدخل تاريخ التوريد في المستند.', at: 'doc' },
  'BR-KSA-17': { title: 'إشعار دائن أو مدين بلا سبب إصدار', fix: 'اكتب سبب الإشعار.', at: 'doc' },
  'BR-KSA-72': { title: 'مبسّطة مجمّعة بلا تاريخ بداية أو نهاية التوريد', fix: 'أدخل التاريخين.', at: 'doc' },
  // ——— المهلة والسلسلة والتوقيع
  'BR-KSA-98': { title: 'أُرسلت المبسّطة بعد مضي 24 ساعة على إصدارها', fix: 'قُبلت مع تحذير. عالج سبب التأخير (انقطاع الخادم أو الاتصال) حتى لا يتكرر؛ التأخر المتكرر مخالفة.', at: 'none' },
  'KSA-13': { title: 'تجزئة الفاتورة السابقة (PIH) لا تطابق سلسلة الجهاز', fix: 'لا تعدّل الفاتورة. أبلغ الدعم الفني ليفحص سلسلة الجهاز (قد تكون أُرسلت فاتورة من جهاز آخر بالشهادة نفسها).', at: 'system' },
  'invalid-invoice-hash': { title: 'تجزئة الفاتورة المرسلة لا تطابق محتواها', fix: 'خلل تقني في التوقيع — أبلغ الدعم الفني ولا تعدّل الفاتورة.', at: 'system' }
};

// عائلات الرموز غير المدرجة: شرح عام لا يخترع سببًا محددًا
const FAMILIES = [
  [/hash|PIH|KSA-13/i, { title: 'خلل في تجزئة الفاتورة أو سلسلتها', fix: 'خلل تقني — أبلغ الدعم الفني ولا تعدّل الفاتورة.', at: 'system' }],
  [/sign|certif|xades|qr/i, { title: 'خلل في التوقيع الإلكتروني أو الشهادة أو رمز QR', fix: 'خلل تقني — أبلغ الدعم الفني. إن تكرر مع كل الفواتير فقد تكون شهادة الجهاز انتهت: أعد تسجيله.', at: 'system' }],
  [/XSD|schema/i, { title: 'بنية ملف الفاتورة لا تطابق المعيار', fix: 'خلل تقني في توليد الفاتورة — أبلغ الدعم الفني.', at: 'system' }],
  [/^BR-(CO|DEC|S|Z|E|O|AE|IC|G)-|^BR-KSA-(DEC|F|EN16931)/i, { title: 'خلل في حساب المبالغ أو الضريبة داخل الفاتورة', fix: 'غالبًا تقريب أو جمع في توليد الفاتورة — أبلغ الدعم الفني، وراجع نسبة ضريبة الأصناف.', at: 'system' }],
  [/^BR-CL-|^BR-KSA-CL-/i, { title: 'رمز غير معتمد في الفاتورة (عملة، دولة، نوع ضريبة…)', fix: 'أبلغ الدعم الفني مع رمز الرسالة.', at: 'system' }],
  [/^BR-KSA-/i, { title: 'قاعدة سعودية لم تتحقق في بيانات الفاتورة', fix: 'اقرأ النص الرسمي أدناه وصحّح البيان المذكور فيه، وإن لم يتضح أبلغ الدعم الفني.', at: 'doc' }],
  [/^BR-/i, { title: 'قاعدة من قواعد الفاتورة لم تتحقق', fix: 'اقرأ النص الرسمي أدناه وصحّح البيان المذكور فيه، وإن لم يتضح أبلغ الدعم الفني.', at: 'doc' }]
];

/** رسالة رسمية من المنصة ⇒ { code, level, title, fix, at, where, official, known } */
export function explainMsg(m = {}) {
  const code = String((m && m.code) || '').trim();
  const level = /warn/i.test(String((m && (m.type || m.status)) || '')) ? 'warning' : 'error';
  const hit = Object.prototype.hasOwnProperty.call(CATALOG, code) ? CATALOG[code] : null;
  const fam = hit ? null : (FAMILIES.find(([re]) => re.test(code + ' ' + String((m && m.category) || ''))) || [])[1];
  const e = hit || fam || { title: 'رسالة من المنصة', fix: 'اقرأ النص الرسمي أدناه، وإن لم يتضح أبلغ الدعم الفني مع رمز الرسالة.', at: 'system' };
  return { code, level, title: e.title, fix: e.fix, at: e.at, where: WHERE[e.at], official: String((m && m.message) || '').slice(0, 300), known: !!hit };
}

/** تنبيهات إعداد يرجعها الخادم مع الحالة المعلّقة (لا يحلّها التكرار) */
export const ALERTS = {
  csid: { title: 'رفضت المنصة الدخول (401): غالبًا شهادة جهاز الإصدار منتهية أو ملغاة', fix: 'تحقق من تاريخ شهادة الجهاز؛ إن انتهت أعد تسجيل جهاز الفرع برمز OTP جديد ثم أعد الإرسال. إن كانت سارية، أو رُفضت بعد إعادة التسجيل لسبب في التوقيع، أبلغ الدعم الفني.', at: 'device' },
  'clearance-off': { title: 'المنصة أوقفت الاعتماد مؤقتًا (303)', fix: 'تعليمات الهيئة في هذه الحالة: تُرسل الفاتورة الضريبية عبر الإبلاغ بدل الاعتماد — هذا غير مدعوم بعد في مُكتسَب. لا تسلّمها للعميل، وأبلغ الدعم الفني.', at: 'system' },
  'already-submitted': { title: 'المنصة تقول إنها استلمت هذه الفاتورة سابقًا (409) — ضاع ردّها الأول', fix: 'لا تُعِد الإرسال. طابِق حالتها في بوابة «فاتورة»، وأبلغ الدعم الفني لتسجيل النتيجة الصحيحة.', at: 'system' }
};

// تصنيف الصف: cat ⇒ العنوان والدرجة (الأخطر أولًا)
export const CATS = {
  rejected: { label: 'مرفوضة — لم تُصحَّح', tone: 'b-rose', rank: 0 },
  overdue: { label: 'متأخرة عن مهلة 24 ساعة', tone: 'b-rose', rank: 1 },
  draft: { label: 'مسودة عالقة قبل الختم', tone: 'b-rose', rank: 2 },
  alert: { label: 'تقترب من مهلة 24 ساعة', tone: 'b-amber', rank: 3 },
  awaiting: { label: 'ضريبية بانتظار الاعتماد', tone: 'b-amber', rank: 4 },
  pending: { label: 'بانتظار الإبلاغ', tone: 'b-amber', rank: 5 },
  warned: { label: 'مقبولة مع تحذير', tone: 'b-dim', rank: 6 },
  corrected: { label: 'مرفوضة — صُحّحت', tone: 'b-mint', rank: 7 }
};

const hoursBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;
const parseMsgs = (v) => { if (Array.isArray(v)) return v; try { const j = JSON.parse(v || '[]'); return Array.isArray(j) ? j : []; } catch { return []; } };

/** سبب التعليق بجملة واحدة، حسب الحالة وآخر محاولة */
function whyPending(d, cat, ageHours) {
  if (d.alert && ALERTS[d.alert]) return ALERTS[d.alert].title;
  if (!(d.tries > 0)) return 'خُتمت ولم تُرسل بعد (لم تبدأ محاولة الإرسال).';
  const http = Number(d.http) || 0;
  const base = http >= 500 ? 'منصة «فاتورة» ردّت بخطأ من جهتها (' + http + ')' : http === 429 ? 'المنصة طلبت التمهّل (طلبات كثيرة)' : http ? 'ردّ غير متوقع من المنصة (' + http + ')' : 'لم يصل رد من المنصة (انقطاع اتصال أو مهلة)';
  return base + ' — ' + d.tries + (d.tries === 1 ? ' محاولة' : ' محاولات') + (cat === 'awaiting' ? '؛ لا تُسلَّم للعميل قبل الاعتماد.' : '.');
}

/**
 * docs: [{ uuid, icv, kind, state, sealedAt, tries, lastTry, doneAt, msgs, alert, http, invId, issueDate, replaces, replacedBy }]
 * opts: { now, openDraft: uuid المسودة المحجوزة إن وُجدت }
 * ⇒ { rows, counts, total }  — المقبولة بلا تحذير لا تظهر.
 */
export function monitorRows(docs = [], { now = new Date().toISOString(), openDraft = '' } = {}) {
  const rows = [];
  for (const d0 of Array.isArray(docs) ? docs : []) {
    const d = d0 && typeof d0 === 'object' ? d0 : {};
    const msgs = parseMsgs(d.msgs).map(explainMsg);
    const errs = msgs.filter(m => m.level === 'error'), warns = msgs.filter(m => m.level === 'warning');
    // المهلة تُحسب من وقت إصدار الفاتورة (بتوقيت الرياض) — للمصحّحة هو تاريخ المرفوضة الأصلي؛ وإلا من وقت الختم
    const issuedAt = d.issueDate && d.issueTime ? d.issueDate + 'T' + d.issueTime + '+03:00' : d.sealedAt;
    const ageHours = issuedAt && Number.isFinite(Date.parse(issuedAt)) ? hoursBetween(issuedAt, now) : 0;
    let cat = null;
    if (d.state === 'rejected') cat = d.replacedBy ? 'corrected' : 'rejected';
    else if (d.state === 'queued') cat = d.kind === 'standard' ? 'awaiting' : ageHours >= DEADLINE_HOURS ? 'overdue' : ageHours >= ALERT_HOURS ? 'alert' : 'pending';
    else if ((d.state === 'reported' || d.state === 'cleared') && warns.length) cat = 'warned';
    if (!cat) continue;
    let why, steps;
    if (cat === 'rejected' || cat === 'corrected') {
      why = errs.length ? 'رفضتها المنصة: ' + errs.map(e => e.title).join('؛ ') : 'رفضتها المنصة دون تفاصيل في الرد.';
      steps = cat === 'corrected' ? ['صُحّحت بالمستند ' + d.replacedBy + ' — لا إجراء.']
        : [...new Set(errs.map(e => e.fix + ' (' + e.where + ')'))]
          .concat(['بعد التصحيح أصدر فاتورة مصحّحة جديدة تحمل مرجع المرفوضة وتاريخ إصدارها الأصلي — مرة واحدة فقط.',
            'لا تحذف المرفوضة ولا تصدر لها إشعارًا دائنًا: تبقى في سلسلة الجهاز كما هي.']);
      if (d.kind === 'simplified') steps.push('إن سُلّمت للعميل فالمصحّحة هي ما يُعتمد لدى الهيئة.');
    } else if (cat === 'warned') {
      why = 'قُبلت، لكن المنصة نبّهت: ' + warns.map(w => w.title).join('؛ ');
      steps = [...new Set(warns.map(w => w.fix + (w.at !== 'none' ? ' (' + w.where + ')' : '')))].concat(['لا يُعاد إرسالها؛ الإصلاح للفواتير القادمة.']);
    } else {
      why = whyPending(d, cat, ageHours);
      const al = d.alert && ALERTS[d.alert];
      steps = al ? [al.fix + ' (' + WHERE[al.at] + ')'] : ['أعد الإرسال: يُرسل النص الموقّع نفسه برقمه نفسه — لا فاتورة جديدة.'];
      if (d.leaseUntil && Date.parse(d.leaseUntil) > Date.parse(now)) steps.unshift('تُرسل الآن من جلسة أخرى — حدّث الشاشة بعد دقيقة.');
      if (cat === 'overdue') steps.push('تجاوزت 24 ساعة: أرسلها الآن، وستُقبل غالبًا مع تحذير التأخير (BR-KSA-98). عالج سبب الانقطاع حتى لا يتكرر.');
      if (cat === 'alert') steps.push('بقي أقل من ' + Math.max(0, Math.ceil(DEADLINE_HOURS - ageHours)) + ' ساعة على مهلة الإبلاغ.');
      if (cat === 'awaiting') steps.push('لا تسلّم الفاتورة الضريبية للعميل قبل اعتمادها.');
    }
    rows.push({ uuid: d.uuid, icv: d.icv, invId: d.invId || '', issueDate: d.issueDate || '', kind: d.kind, state: d.state, cat, ...CATS[cat],
      ageHours: Math.round(ageHours * 10) / 10, tries: d.tries || 0, lastTry: d.lastTry || '', http: Number(d.http) || 0, alert: d.alert || '',
      why, steps, msgs, canResend: d.state === 'queued' && d.alert !== 'already-submitted', replaces: d.replaces || '', replacedBy: d.replacedBy || '' });
  }
  if (openDraft) rows.push({ uuid: openDraft, icv: null, invId: '', issueDate: '', kind: '', state: 'reserved', cat: 'draft', ...CATS.draft, ageHours: 0, tries: 0, lastTry: '', http: 0, alert: '',
    why: 'حُجز لها رقم في سلسلة الجهاز ولم تُختم. إن بقيت بعد تحديث الشاشة بدقائق فقد انقطع الخادم أثناء التوقيع، وهي تمنع إصدار أي فاتورة بعدها من هذا الجهاز.',
    steps: ['أعد طلب إصدار الفاتورة نفسها بالمعرّف نفسه من مصدرها: تُكمل بالرقم المحجوز نفسه.', 'إن لم يتم ذلك أبلغ الدعم الفني لإلغاء المسودة بأثر تدقيق (لم تُسلَّم ولم تُرسل).'],
    msgs: [], canResend: false, replaces: '', replacedBy: '' });
  rows.sort((a, b) => a.rank - b.rank || (a.icv || 0) - (b.icv || 0));
  const counts = Object.fromEntries(Object.keys(CATS).map(k => [k, rows.filter(r => r.cat === k).length]));
  return { rows, counts, total: rows.length, open: rows.filter(r => r.cat !== 'corrected' && r.cat !== 'warned').length };
}
