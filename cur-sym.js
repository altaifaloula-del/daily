/**
 * v56.342 — رمز الريال السعودي الرسمي (⃁ U+20C1، يونيكود 17) ورموز العملات الدولية بجانب المبالغ — طلب المالك 2026-12-17.
 * مفتاح للمنشأة: org.uiCfg.curSym === true، مُطفأ افتراضيًا. مُطفأ ⇒ «ر.س» و«SAR» ورموز العملات كما كانت حرفيًا.
 * عرض فقط: لا يمس أي رقم ولا قيدًا ولا حقلًا محفوظًا ولا ملف ZATCA (رمز العملة في الفاتورة الإلكترونية يبقى SAR)،
 * ولا Excel ولا CSV ولا رسائل المشاركة والإشعارات خارج البرنامج (تبقى «ر.س» لأن أجهزة كثيرة لا تعرض الرمز الجديد بعد).
 * الخط: خطوط البرنامج (IBM Plex Sans Arabic وغيرها) لا تحوي الرمز حتى اليوم، فيُحمَّل خط صغير جدًا (≈0.5 ك.ب) فيه الرمز وحده
 * (public/fonts/sar-sign-*.woff2، رخصة OFL) مضمومًا إلى عائلات خطوط البرنامج نفسها بـ unicode-range — فلا يتغير شكل أي حرف آخر.
 * دوال نقية بلا React: تُختبر في Node (tests/cur-sym-342.test.mjs). الجزء الحي في المتصفح (domCur) يستبدل النص المعروض فقط
 * بنمط مترجم الشاشة نفسه (i18n.js domI18n)، ويتجاوز الحقول والقوائم المنسدلة وما عليه data-nocur.
 */
export const SAR_SIGN = '\u20C1';
export const SAR_AR = 'ر.س';
export const CUR_SYM_AR = 'رمز الريال السعودي ورموز العملات بجانب المبالغ';
export const CUR_SYM_HELP = 'يظهر رمز الريال الرسمي ⃁ بدل «ر.س» في الشاشات والتقارير والمطبوعات، ورمز العملة الأجنبية ($ € £ ¥ …) بدل رمزها الحرفي (USD EUR …) بجانب المبالغ. عرض فقط: لا يغيّر أي رقم ولا قيد، والفاتورة الإلكترونية وملفات Excel تبقى كما هي.';

export const curSymOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.curSym === true);
export const curSymSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), curSym: !!on } });

/** العملات: الرمز المعروض والاسم العربي. العملات العربية بلا رمز موحّد عالميًا تُكتب باختصارها العربي المتعارف عليه. */
export const CUR_INFO = {
  SAR: { sym: SAR_SIGN, ar: 'ريال سعودي' },
  USD: { sym: '$', ar: 'دولار أمريكي' },
  EUR: { sym: '€', ar: 'يورو' },
  GBP: { sym: '£', ar: 'جنيه إسترليني' },
  JPY: { sym: '¥', ar: 'ين ياباني' },
  CNY: { sym: 'CN¥', ar: 'يوان صيني' },
  CHF: { sym: 'CHF', ar: 'فرنك سويسري' },
  CAD: { sym: 'CA$', ar: 'دولار كندي' },
  AUD: { sym: 'A$', ar: 'دولار أسترالي' },
  INR: { sym: '₹', ar: 'روبية هندية' },
  TRY: { sym: '₺', ar: 'ليرة تركية' },
  KRW: { sym: '₩', ar: 'وون كوري' },
  AED: { sym: 'د.إ', ar: 'درهم إماراتي' },
  KWD: { sym: 'د.ك', ar: 'دينار كويتي' },
  BHD: { sym: 'د.ب', ar: 'دينار بحريني' },
  QAR: { sym: 'ر.ق', ar: 'ريال قطري' },
  OMR: { sym: 'ر.ع', ar: 'ريال عماني' },
  EGP: { sym: 'ج.م', ar: 'جنيه مصري' },
  JOD: { sym: 'د.أ', ar: 'دينار أردني' },
};
/** قائمة عملات فواتير الموردين الأجنبية كما كانت (Suppliers.jsx) + العملات الرئيسية الأربع المضافة حين يُفعَّل المفتاح */
export const FX_CURS_OLD = ['SAR', 'USD', 'EUR', 'GBP', 'AED', 'KWD', 'BHD', 'QAR', 'OMR', 'EGP', 'JOD', 'TRY', 'CNY', 'INR'];
export const FX_CURS_MORE = ['JPY', 'CHF', 'CAD', 'AUD'];
export const fxCurList = (on) => on ? [...FX_CURS_OLD, ...FX_CURS_MORE] : FX_CURS_OLD;
/** نص خيار العملة في القائمة: مُطفأ ⇒ الرمز الحرفي وحده كما كان */
export const curOptLabel = (code, on) => { const c = String(code || ''); const i = CUR_INFO[c]; return on && i ? c + ' — ' + i.sym + ' ' + i.ar : c; };
/** رمز العملة للعرض (مُطفأ ⇒ الرمز الحرفي، والريال «ر.س» كما كان) */
export const curSym = (code, on = true) => { const c = String(code || 'SAR').toUpperCase(); if (!on) return c === 'SAR' ? SAR_AR : c; return (CUR_INFO[c] && CUR_INFO[c].sym) || c; };

const CODES = Object.keys(CUR_INFO).filter(c => c !== 'SAR');
const LRI = '\u2066', PDI = '\u2069';   // عزل اتجاه «الرمز مسافة الرقم» ليظهر الرمز يسار الرقم في العربية والإنجليزية معًا (تعليمات البنك المركزي)
const NUM = '([-−]?\\(?[-−]?\\d[\\d,]*(?:\\.\\d+)?\\)?)';
const RX_AMT = new RegExp(NUM + '\\s?(ر\\.س|SAR|' + CODES.join('|') + ')(?![\\u0621-\\u064A\\w])', 'g');   // «1,250.00 ر.س» / «1,000 USD» ⇒ الرمز قبل الرقم
const RX_AR = /(^|[^\u0621-\u064A])ر\.س(?![\u0621-\u064A])/g;   // «ر.س» كلمةً مستقلة (لا داخل كلمة أطول)، والنقطة بعدها في آخر الجملة تبقى
const RX_SAR = /\bSAR\b/g;                                          // في الواجهة الإنجليزية (بعد ترجمة «ر.س» إلى SAR)
/** هل في النص ما يُستبدل؟ فحص رخيص قبل التعابير */
export const curHas = (s) => typeof s === 'string' && (s.includes(SAR_AR) || /[A-Z]{3}/.test(s));
/**
 * يستبدل في نص معروض: «مبلغ ر.س» و«مبلغ SAR» ⇒ «⃁ مبلغ» (الرمز يسار الرقم بمسافة)، و«مبلغ USD» ⇒ «$ مبلغ»،
 * و«ر.س» وحدها ⇒ ⃁ (وSAR وحدها في الإنجليزية). يعيد النص نفسه إن لم يتغير شيء. نقي ومتكرر بأمان (تطبيقه مرتين = مرة).
 */
export function curText(s, opt = {}) {
  if (!curHas(s)) return s;
  let v = s.replace(RX_AMT, (_, n, c) => LRI + (c === SAR_AR || c === 'SAR' ? SAR_SIGN : CUR_INFO[c].sym) + ' ' + n + PDI);
  v = v.replace(RX_AR, '$1' + SAR_SIGN);
  if (opt.en) v = v.replace(RX_SAR, SAR_SIGN);
  return v;
}
/** عكس curText للريال (لمترجم الشاشة: قاموسه بـ«ر.س»): «⁦⃁ 50.00⁩» ⇒ «50.00 ر.س»، و⃁ وحدها ⇒ «ر.س» */
export const curUndo = (s) => typeof s === 'string' && s.includes(SAR_SIGN) ? s.replace(new RegExp(LRI + SAR_SIGN + ' ([^' + PDI + ']*)' + PDI, 'g'), '$1 ' + SAR_AR).split(SAR_SIGN).join(SAR_AR) : s;
/** للتصدير والنصوص الخارجة من البرنامج: يعيد «ر.س» مكان الرمز (Excel وCSV والمشاركة) */
export const curPlain = (s) => typeof s === 'string' && s.includes(SAR_SIGN) ? curUndo(s).replace(/[\u2066\u2069]/g, '') : s;

/** عائلات خطوط البرنامج والمطبوعات التي يُضم إليها الرمز (unicode-range: U+20C1 وحده، فلا يتغير أي حرف آخر) */
export const SAR_FAMILIES = ['IBM Plex Sans Arabic', 'MizanNum', 'Readex Pro', 'Manrope', 'Markazi Text', 'Tajawal', 'Cairo', 'Almarai', 'IBM Plex Mono', 'Noto Sans Arabic', 'MuktasabSAR'];
/** قواعد @font-face — url(f) يعطي رابط الملف (نسبي في styles.js، ومطلق في المستندات المطبوعة) */
export function sarFaceCss(url) {
  const u = (w) => url('fonts/sar-sign-' + w + '.woff2');
  return SAR_FAMILIES.map(f => "@font-face{font-family:'" + f + "';src:url('" + u('regular') + "') format('woff2');font-weight:100 550;font-display:block;unicode-range:U+20C1}"
    + "@font-face{font-family:'" + f + "';src:url('" + u('bold') + "') format('woff2');font-weight:551 900;font-display:block;unicode-range:U+20C1}").join('');
}

/**
 * المستندات المطبوعة (عارض الطباعة والنافذة المنفصلة): يستبدل في نص جسم المستند فقط — لا الوسوم ولا السمات ولا <style>/<script>/<title>/<textarea> —
 * ويضيف قواعد الخط في الرأس. faceCss: نص قواعد @font-face (فارغ ⇒ بلا إضافة). مستند بلا «ر.س» ولا رموز ⇒ يعود كما هو.
 */
export function curDocHtml(html, faceCss = '') {
  const h = String(html == null ? '' : html);
  const bi = h.search(/<body[^>]*>/i);
  if (bi < 0) return h;
  const en = /<html[^>]*\b(dir="ltr"|lang="en")/i.test(h.slice(0, bi));
  const head = h.slice(0, bi), body = h.slice(bi);
  let skip = null, changed = false;
  const out = body.split(/(<[^>]*>)/).map(p => {
    if (p.startsWith('<')) { const m = /^<\s*(\/?)\s*(style|script|title|textarea)\b/i.exec(p); if (m) skip = m[1] ? null : m[2].toLowerCase(); return p; }
    if (skip || !p) return p;
    const v = curText(p, { en }); if (v === p) return p;
    changed = true; return v.split(SAR_SIGN).join('<span class="mz-sar">' + SAR_SIGN + '</span>');   // يُلبس الرمز خطه صراحةً — مطبوعات بخط Tahoma وحده كذلك
  }).join('');
  if (!changed) return h;
  const st = faceCss ? '<style data-cursym>' + faceCss + ".mz-sar{font-family:'MuktasabSAR';font-weight:inherit}</style>" : '';
  return (st && /<\/head>/i.test(head) ? head.replace(/<\/head>/i, st + '</head>') : head + st) + out;
}

/* ——— المبالغ بلا تسمية عملة في بطاقات المؤشرات وصفوف الإجمالي: يُضاف الرمز قبلها بصريًا (CSS ::before) بوسم data-cur-amt —
   النص نفسه لا يتغير (النسخ والبحث والتصدير كما هي). خلايا الجداول العادية بلا رمز كي لا تزدحم (العنوان أو الإجمالي يكفي). ——— */
export const AMT_SEL = '.kpi-v,.tdy-kv,.tdy-brv,.rd-c b.num,.is-kpis b.num,tfoot td.num,tfoot th.num,tfoot td.n,tr.tot td.num,tr.tot td.n,tr.is-total td.num,tr.is-total .is-amt .num,.shv-tot .num,.pos-total .num,[data-cur-amt-ok]';
/** هل النص مبلغ بتنسيق المنصة (money: فواصل آلاف ومنزلتان عشريتان، وقد يكون سالبًا أو بين قوسين)، بلا تسمية عملة؟ */
export const isAmtText = (t) => /^[-−]?\(?[-−]?\d{1,3}(,\d{3})*\.\d{2}\)?$/.test(String(t == null ? '' : t).trim());
export const AMT_CSS = "[data-cur-amt]::before{content:'\\20C1';font-family:'MuktasabSAR';font-weight:inherit;margin-inline-end:.28em;display:inline-block;direction:ltr}";

/* ——— الجزء الحي في المتصفح: يستبدل النص المعروض بعد كل رسم (MutationObserver) بنمط مترجم الشاشة ——— */
const SKIP = 'script,style,textarea,input,select,option,pre,code,[contenteditable],[data-nocur],[data-noi18n-cur]';
let OBS = null, EN_FN = () => false;
function tagAmt(e) {
  if (!e || e.nodeType !== 1 || !e.matches(AMT_SEL) || e.closest(SKIP)) return;
  const want = e.children.length === 0 && isAmtText(e.textContent);
  if (want !== e.hasAttribute('data-cur-amt')) { if (want) e.setAttribute('data-cur-amt', ''); else e.removeAttribute('data-cur-amt'); }
}
function fixText(n) {
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  tagAmt(p);
  const s = n.nodeValue; if (!curHas(s)) return;
  const v = curText(s, { en: EN_FN() }); if (v !== s) n.nodeValue = v;
}
function walk(n) {
  if (!n) return;
  if (n.nodeType === 3) { fixText(n); return; }
  if (n.nodeType !== 1 || n.closest(SKIP)) return;
  tagAmt(n); n.querySelectorAll(AMT_SEL).forEach(tagAmt);
  const w = document.createTreeWalker(n, 4); let x; const list = []; while ((x = w.nextNode())) list.push(x); list.forEach(fixText);
}
/** عند الإطفاء أثناء العمل: يعود الرمز ⃁ إلى «ر.س» (أو SAR بالإنجليزية) فورًا؛ رموز العملات الأجنبية تعود مع أول إعادة رسم أو تحديث للصفحة */
function unwalk(n) {
  if (!n || n.nodeType !== 1) return;
  n.querySelectorAll('[data-cur-amt]').forEach(e => e.removeAttribute('data-cur-amt'));
  const back = EN_FN() ? 'SAR' : SAR_AR;
  const w = document.createTreeWalker(n, 4); let x; while ((x = w.nextNode())) { const s = x.nodeValue; if (s && s.includes(SAR_SIGN)) x.nodeValue = s.split(SAR_SIGN).join(back); }
}
/** تشغيل/إيقاف الاستبدال الحي. enFn: هل الواجهة إنجليزية الآن؟ */
export function domCur(on, enFn) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const was = !!OBS;
  if (OBS) { OBS.disconnect(); OBS = null; }
  if (typeof enFn === 'function') EN_FN = enFn;
  if (!on) { if (was) unwalk(document.body); return; }
  walk(document.body);
  OBS = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fixText(m.target); else { tagAmt(m.target); m.addedNodes.forEach(walk); } } });
  OBS.observe(document.body, { subtree: true, childList: true, characterData: true });
}
/* مفتاح على مستوى الوحدة (كـ dhSetOn): يُضبط من المنشأة عند كل رسم — للمطبوعات التي لا تستلم المنشأة */
let _on = false;
export const curSymSetOn = (org) => { _on = curSymOn(org); return _on; };
export const curSymIsOn = () => _on;
