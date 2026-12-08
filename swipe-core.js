/* v56.125 — منطق «السحب للتفعيل/الإلغاء» (نقي، بلا DOM) لمفاتيح صفحة «صيانة النظام».
   الاتجاه منطقي: التفعيل بالسحب نحو نهاية السطر (inline-end)، والإلغاء نحو بدايته — فينعكس تلقائيًا في العربية.
   السحب لا يغيّر منطق أي مفتاح: يستدعي ضغطة الزر نفسها (فيبقى سؤال التأكيد وسجل التدقيق كما هما). */
export const SWIPE_MIN = 48, SWIPE_MAX = 72, SWIPE_TAP = 6;

/** dx = الإزاحة الفعلية بالبكسل (يمين موجب)، rtl = اتجاه الزر، on = الحالة الحالية.
 *  تُرجع 'toggle' عند بلوغ العتبة في الاتجاه الصحيح فقط، وإلا null. */
export function swipeDecision(dx, on, rtl, min = SWIPE_MIN, dy = 0) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dy) >= Math.abs(dx)) return null;   // سحب رأسي/قطري = تمرير لا تبديل
  const ldx = rtl ? -dx : dx;                 // الإزاحة نحو نهاية السطر موجبة
  if (!on && ldx >= min) return 'toggle';
  if (on && ldx <= -min) return 'toggle';
  return null;
}

/** الإزاحة المسموح عرضها أثناء السحب: نحو الهدف فقط وبحدٍّ أقصى */
export function swipeClamp(dx, on, rtl, max = SWIPE_MAX) {
  if (!Number.isFinite(dx)) return 0;
  const ldx = rtl ? -dx : dx;
  const c = on ? Math.max(-max, Math.min(0, ldx)) : Math.max(0, Math.min(max, ldx));
  return c === 0 ? 0 : (rtl ? -c : c);
}

/** هل الإزاحة سحبٌ (لا نقرة)؟ */
export const isDrag = (dx) => Number.isFinite(dx) && Math.abs(dx) > SWIPE_TAP;

/** الزر مفتاح تبديل إن حمل سمة data-…-toggle؛ وحالته «مفعّل» إن كان فيه class gh (إجراؤه الإيقاف) */
export function isToggleAttrs(names) { return names.some(n => /^data-.+-toggle$/.test(n)); }
export const isOnClass = (cls) => /(^|\s)gh(\s|$)/.test(String(cls || ''));

export const SWIPE_KEY = 'mq:swipe';
export function swipeOn(storage) { try { return storage.getItem(SWIPE_KEY) === '1'; } catch { return false; } }
export function swipeSet(storage, v) { try { if (v) storage.setItem(SWIPE_KEY, '1'); else storage.removeItem(SWIPE_KEY); } catch { /* */ } }
