/**
 * v56.363 — نشاط لكل فرع (طلب المالك 2026-12-18: «أريد أن تكون تحتوي لأكثر من نشاط» ← اختار «فروع بأنشطة مختلفة»).
 * المرحلتان 1 و2 من الخطة: الأساس (نشاط رئيسي لكل فرع) + الشاشات والمصطلحات حسب نشاط الفرع. **عرض فقط**:
 * لا يمس أي رقم ولا قيدًا ولا حركة مخزون ولا ملف ZATCA، ولا يكتب بيانات غير حقل الفرع «act» ومفتاح المنشأة actCfg.on.
 * مفتاح للمنشأة: org.actCfg.on === true، مُطفأ افتراضيًا. مُطفأ ⇒ كل فرع «مطعم أو مقهى» والسلوك حرفيًا كما كان.
 * الفرع بلا نشاط محدد = «مطعم أو مقهى» (السلوك الحالي)، فلا يتغير أي فرع حتى يُختار له «معرض تجزئة».
 * دوال نقية بلا React: تُختبر في Node (tests/biz-act-363.test.mjs). الجزء الحي (domAct) يستبدل النص المعروض فقط
 * بنمط cur-sym.js، ويضع علامة خفية (U+2060) بعد كل عبارة مستبدلة كي يعود النص الأصلي بدقة عند الإطفاء أو التحويل للإنجليزية.
 */
export const ACT_TPL = {
  food: { ar: 'مطعم أو مقهى', hint: 'الوضع الحالي: الطاولات والمطبخ وتطبيقات التوصيل والوصفات ومؤشرات تكلفة الطعام' },
  retail: { ar: 'معرض تجزئة (أثاث وسجاد وغيرها)', hint: 'تُخفى أقسام المطعم في هذا الفرع، وتصير «تكلفة الطعام» «تكلفة البضاعة» في شاشات فروع التجزئة' },
};
export const ACT_KEYS = Object.keys(ACT_TPL);
export const ACT_TITLE = 'نشاط لكل فرع';

export const actOn = (org) => !!(org && typeof org === 'object' && org.actCfg && typeof org.actCfg === 'object' && org.actCfg.on === true);
export const actSet = (org, on) => ({ ...(org || {}), actCfg: { ...((org && org.actCfg && typeof org.actCfg === 'object' && !Array.isArray(org.actCfg)) ? org.actCfg : {}), on: !!on } });
/** نشاط سجل الفرع نفسه (بلا اعتبار للمفتاح): «retail» صراحةً فقط، وغيره «food» */
export const brActRaw = (b) => (b && b.act === 'retail') ? 'retail' : 'food';
/** نشاط الفرع الفعلي: مُطفأ أو فرع غير معروف ⇒ «food» */
export function brAct(org, brId) {
  if (!actOn(org) || !brId) return 'food';
  const b = ((org && org.branches) || []).find(x => x && x.id === brId);
  return brActRaw(b);
}
export const isRetailBr = (org, brId) => brAct(org, brId) === 'retail';
/**
 * نشاط مجموعة فروع (نطاق المستخدم أو التقرير): «food» أو «retail» أو «mixed».
 * ids فارغة ⇒ كل الفروع النشطة. مُطفأ ⇒ «food» دائمًا.
 */
export function scopeAct(org, ids) {
  if (!actOn(org)) return 'food';
  const all = ((org && org.branches) || []).filter(b => b && b.id);
  const want = Array.isArray(ids) && ids.filter(Boolean).length ? new Set(ids.filter(Boolean)) : null;
  const L = want ? all.filter(b => want.has(b.id)) : all.filter(b => b.isActive !== false);
  const kinds = new Set(L.map(brActRaw));
  if (!kinds.size) return 'food';
  return kinds.size === 1 ? [...kinds][0] : 'mixed';
}
/** عدد فروع كل نشاط (لبطاقة الإعداد) */
export function actCounts(org) {
  const c = { food: 0, retail: 0 };
  ((org && org.branches) || []).forEach(b => { if (b && b.id) c[brActRaw(b)]++; });
  return c;
}
/** حقل الفرع في دليل أجهزة الفروع: لا يُرسل إلا وهو مُفعَّل والفرع تجزئة — فالدليل بشكله القديم حرفيًا ما دام مُطفأ */
export const actDirBranch = (org, b) => (actOn(org) && brActRaw(b) === 'retail') ? { act: 'retail' } : {};
export const actDir = (org) => actOn(org) ? { actCfg: { on: true } } : {};

/* ——— المصطلحات: عبارات «الطعام» في مؤشرات التكلفة ⇒ «البضاعة» حين يكون كل نطاق المستخدم فروع تجزئة ———
   أزواج حرفية (لا تعابير عامة) كي لا تمس «جودة الطعام» و«حرارة الطعام» وأسماء الأصناف. الأطول أولًا. */
export const ACT_MARK = '\u2060';
export const ACT_WORDS = [
  ['تكلفة الطعام', 'تكلفة البضاعة'],
  ['طعام + عمالة', 'بضاعة + عمالة'],
  ['طعام+عمالة', 'بضاعة+عمالة'],
  ['الطعام والعمالة', 'البضاعة والعمالة'],
  ['الطعام − العمالة', 'البضاعة − العمالة'],
  ['الطعام %', 'البضاعة %'],
  ['· الطعام:', '· البضاعة:'],
];
export const actHas = (s) => typeof s === 'string' && s.includes('طعام');
/** يستبدل العبارات في نص معروض، ويعلّم كل استبدال بعلامة خفية. نقي ومتكرر بأمان (تطبيقه مرتين = مرة). */
export function actText(s) {
  if (!actHas(s)) return s;
  let v = s;
  for (const [a, b] of ACT_WORDS) if (v.includes(a)) v = v.split(a).join(b + ACT_MARK);
  return v;
}
/** للطباعة والتصدير من الشاشة: يحذف العلامة الخفية ويُبقي النص كما ظهر */
export const actPlain = (s) => typeof s === 'string' && s.includes(ACT_MARK) ? s.split(ACT_MARK).join('') : s;
/** عكس actText بدقة (العبارات المعلَّمة وحدها — «تكلفة البضاعة» الأصلية في البرنامج لا تُمس) */
export function actUndo(s) {
  if (typeof s !== 'string' || !s.includes(ACT_MARK)) return s;
  let v = s;
  for (const [a, b] of ACT_WORDS) { const k = b + ACT_MARK; if (v.includes(k)) v = v.split(k).join(a); }
  return v;
}

/* ——— الجزء الحي في المتصفح: يستبدل النص المعروض بعد كل رسم (MutationObserver) ——— */
const SKIP = 'script,style,textarea,input,select,option,pre,code,[contenteditable],[data-noact]';   // القوائم المنسدلة لا تُمس (خيار بلا value يأخذ نصه قيمةً)
let OBS = null;
function fixText(n) {
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  const s = n.nodeValue; if (!actHas(s)) return;
  const v = actText(s); if (v !== s) n.nodeValue = v;
}
function walk(n) {
  if (!n) return;
  if (n.nodeType === 3) { fixText(n); return; }
  if (n.nodeType !== 1 || n.closest(SKIP)) return;
  const w = document.createTreeWalker(n, 4); let x; const list = []; while ((x = w.nextNode())) list.push(x); list.forEach(fixText);
}
function unwalk(n) {
  if (!n || n.nodeType !== 1) return;
  const w = document.createTreeWalker(n, 4); let x; while ((x = w.nextNode())) { const s = x.nodeValue; if (s && s.includes(ACT_MARK)) x.nodeValue = actUndo(s); }
}
/** تشغيل/إيقاف استبدال المصطلحات. الإيقاف يعيد النص الأصلي فورًا (قبل مترجم الإنجليزية) */
export function domAct(on) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const was = !!OBS;
  if (OBS) { OBS.disconnect(); OBS = null; }
  if (!on) { if (was) unwalk(document.body); return; }
  walk(document.body);
  OBS = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fixText(m.target); else m.addedNodes.forEach(walk); } });
  OBS.observe(document.body, { subtree: true, childList: true, characterData: true });
}
