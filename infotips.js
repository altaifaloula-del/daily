/* v56.86 — شرح الأقسام خلف زر «i» (قرار المالك 2026-11-30: على كل التطبيقات) — معطّل افتراضيًا: org.uiCfg.infoTips === true.
   دوال نقية بلا React — تُختبر في Node (tests/infotips-86.test.mjs). المكوّن نفسه في mods/ui/InfoTip.jsx.

   قاعدة ما يُطوى وما يبقى ظاهرًا (موثّقة هنا وفي ملاحظات الإصدار):
   • يُطوى خلف «i»: فقرات الشرح الطويلة (className="hint" و"note" والفقرة الشارحة الباهتة تحت العناوين) — أكثر من 6 كلمات.
   • يبقى ظاهرًا دائمًا (لا يُطوى أبدًا):
     – أخطاء التحقق والرسائل الحمراء/الكهرمانية (b-rose / b-amber / warn / err، أو لون rose/amber في النمط)؛
     – التحذيرات التي تمس المال أو البيانات: الفترة المقفلة، الرصيد غير الكافي، منع الترحيل، الشهر المجمّد، تنبيهات التأمينات (GOSI)
       والجنسية، تنبيهات الضريبة (VAT)، تنبيهات التكرار، الحذف النهائي والاستبدال، وكل ما يحمل ⚠/🔒/✓/✗؛
     – شارات الحالة، وحالات «لا يوجد…» الفارغة، ورسائل الصلاحية («للاطلاع فقط»)؛
     – تلميحات الحقول القصيرة (6 كلمات أو أقل)، وكل نص فيه قيمة من البيانات أو الإعداد ({…} في JSX) — ومنه عناوين التقارير
       الفرعية التي تحمل الفترة أو المصدر (قاعدة المالك: ما يمس معنى الأرقام يبقى ظاهرًا)؛
     – ما يصف القفل أو الاعتماد أو الصلاحية («يُقفل»، «قبل الاعتماد»، «للمراجعة»، «لمسؤول النظام»…)؛
     – نصوص المطبوعات (rptShell / printA4 / الإيصالات) وملفات Excel — هذه نصوص HTML/جداول لا تمر بالمكوّن أصلًا.
   • المفتاح مطفأ ⇒ يُصيَّر النص كما كان حرفيًا (الوسم نفسه والصنف والنمط والسمات) فلا يتغير التخطيط. */

/** علامات التحذير والحالة — ما يحملها يبقى ظاهرًا */
export const TIP_WARN_RX = /⚠|🔒|⛔|❌|✗|🚫|❗|‼|✖|✓|✔|✅|🎉/;
/** كلمات ما يمس المال أو البيانات أو يصف حالة/صلاحية — ما يحملها يبقى ظاهرًا (القاعدة أعلاه؛ تستعملها أداة التحويل والاختبار) */
export const TIP_KEEP_RX = /يُقفل|يقفل|تُقفل|لا تُمس|لا تمس|لا يُمس|مقترح[^.]*للمراجعة|قبل الاعتماد|بعد الاعتماد|حتى يُعتمد|حتى يعتمد|صلاحية التعديل|صلاحية الاعتماد|صلاحية للإدارة|الصلاحيات|لمسؤول النظام|للإدارة العليا|لمن له|مقفل|مقفلة|إقفال|الإقفال|مُقفل|رصيد غير كاف|لا يكفي|غير كافٍ|يُمنع|ممنوع|محظور|لا يُرحَّل|لا يرحل|مجمّد|مجمد|تجميد|التأمينات|GOSI|الجنسية|ضريب|VAT|زكاة|مكرر|مكرّر|تكرار|خطأ|تعذّر|محجوب|حُجب|يحذف|حذف|نهائي|ستحل|سيُسجَّل خروج|لا يمكن|لا يُمكن|غير مفعّل|غير صحيح|غير موجود|انتبه|تجاوز|للعرض فقط|للاطلاع فقط|مُعطَّلة حاليًا|شكرًا|يوجد تقييم|مقترح فقط|مرفقة من|غير موثوق|نسخة من فاتورة|على الأقل أولًا|بيانات ناقصة|تالف|يتطلب اتصال|اضغط «حفظ»|مسار الفحص مفعّل|منتجاتك بلا|(عُرض|تُعرض|يُعرض|يظهر|عُرضت) أول|\d{1,3}(,\d{3})+\.\d\d/;

/** المفتاح: مطفأ افتراضيًا — لا يُفعَّل إلا بـ true صريحة */
export const infoTipsOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.infoTips === true);

/** ما يصل أجهزة الفروع عبر dirOf: المفتاح المنطقي وحده */
export const uiCfgDir = (org) => ({ infoTips: infoTipsOn(org), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.keepTab === true ? { keepTab: true } : {}), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.motion === true ? { motion: true } : {}), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.partyPick === false ? { partyPick: false } : {}), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.dataHub === false ? { dataHub: false } : {}), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.curSym === true ? { curSym: true } : {}), ...(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.prodBrowse === true ? { prodBrowse: true } : {}) });   // v56.371: prodBrowse كذلك (حين يُفعَّل فقط)   // v56.342: curSym يصل أجهزة الفروع (نقطة البيع والإغلاق) حين يُفعَّل فقط   // v56.312: dataHub كذلك (حين يُطفأ فقط)   // v56.286: partyPick كذلك (نموذج الإغلاق ونقطة البيع على أجهزة الفروع)   // v56.132: motion كذلك   // v56.122: keepTab يصل الأجهزة حين يُفعَّل فقط

/** كتابة المفتاح في المنشأة (بلا مساس بباقي uiCfg) — تُعيد نسخة جديدة */
export const infoTipsSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), infoTips: !!on } });

/** عدد كلمات نص (للقاعدة: 6 كلمات أو أقل يبقى ظاهرًا) */
export const tipWords = (s) => String(s == null ? '' : s).trim().split(/\s+/).filter(Boolean).length;
export const TIP_MIN_WORDS = 7;

/** هل يُطوى النص؟ — الطول وحده؛ الاستثناءات (التحذيرات والحالات) يقررها موضع الاستعمال لا هذه الدالة */
export const tipCollapsible = (s) => tipWords(s) >= TIP_MIN_WORDS;

/** حد الشاشة الضيقة: لوحة سفلية (bottom sheet) حتى 600px، وفوقها نافذة صغيرة مثبتة على الزر */
export const TIP_NARROW = 600;
export const tipNarrow = (vw) => Number(vw) <= TIP_NARROW;

/** الاسم المسموع للزر: «شرح: <العنوان>» — بالإنجليزية «Explanation: <title>» */
export const tipLabel = (title, en) => (en ? 'Explanation: ' : 'شرح: ') + String(title == null ? '' : title).trim();

/** عرض النافذة: 340px أو عرض الشاشة ناقص الهامشين أيهما أقل */
export const tipWidth = (vw, max = 340, pad = 8) => Math.max(160, Math.min(max, Number(vw) - 2 * pad));

/** موضع النافذة المثبتة على الزر داخل حدود الشاشة.
 *  r: مستطيل الزر { left, right, top, bottom } · vw/vh: الشاشة · pw/ph: حجم النافذة · rtl: اتجاه الواجهة.
 *  تحت الزر أولًا ومحاذاة بدايته (يمين في العربية، يسار في الإنجليزية)؛ إن لم تتسع تحته وتتسع فوقه ⇒ فوقه؛ ثم تُحصر داخل الشاشة. */
export function tipPlace(r, vw, vh, pw, ph, rtl, gap = 6, pad = 8) {
  let left = rtl ? r.right - pw : r.left;
  left = Math.max(pad, Math.min(left, vw - pw - pad));
  let top = r.bottom + gap, side = 'below';
  if (top + ph > vh - pad && r.top - gap - ph >= pad) { top = r.top - gap - ph; side = 'above'; }
  top = Math.max(pad, Math.min(top, vh - ph - pad));
  return { left: Math.round(left), top: Math.round(top), side };
}

/* ===== حالة المفتاح على الجهاز (مخزن صغير بلا React) — يضبطه جذر المنصة من المنشأة، وتقرؤه كل الأغلفة ===== */
let ON = false; const SUBS = new Set();
export const getInfoTips = () => ON;
export function setInfoTips(v) { const n = !!v; if (n === ON) return; ON = n; SUBS.forEach(f => { try { f(); } catch { } }); }
export const subInfoTips = (f) => { SUBS.add(f); return () => SUBS.delete(f); };

/* ===== نافذة واحدة مفتوحة في كل مرة ===== */
let CUR = null;
/** فتح نافذة: يُغلق السابقة إن كانت غيرها */
export function tipClaim(closeFn) { if (CUR && CUR !== closeFn) { const c = CUR; CUR = null; try { c(); } catch { } } CUR = closeFn; }
export function tipRelease(closeFn) { if (CUR === closeFn) CUR = null; }
export const tipOpenNow = () => CUR !== null;
