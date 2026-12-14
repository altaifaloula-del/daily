// v56.252 (H3a) — حجب مبالغ مستندات التوقيع: الدوال النقية المشتركة بين الواجهة والخادم (قرارات المالك 2026-12-14، DECISION_LOG).
//   لا شبكة ولا تخزين هنا. مطفأ افتراضيًا: لا يُستعمل شيء منه ما لم يُفعَّل org.hrPii.slipSrv (H3b وما بعدها).

// ===== رقم التوقيع (قرار المالك: 6 أرقام، مستقل عن رقم الحضور) =====
export const SIGN_PIN_LEN = 6;
const SEQ = '0123456789', SEQR = '9876543210';
/** سبب رفض رقم التوقيع أو «» — attMatch: هل يطابق رقم الحضور للموظف (يحسبه الخادم من بصمات hrPins) */
export function signPinErr(pin, { attMatch = false } = {}) {
  const p = String(pin == null ? '' : pin);
  if (!new RegExp('^[0-9]{' + SIGN_PIN_LEN + '}$').test(p)) return 'رقم التوقيع ' + SIGN_PIN_LEN + ' أرقام';
  if (/^(\d)\1+$/.test(p)) return 'رقم بديهي — اختر رقمًا آخر';
  if (SEQ.includes(p) || SEQR.includes(p)) return 'رقم بديهي — اختر رقمًا آخر';
  if (/^(\d\d)\1\1$/.test(p) || /^(\d\d\d)\1$/.test(p)) return 'رقم بديهي — اختر رقمًا آخر';
  if (attMatch) return 'لا يكون رقم التوقيع هو رقم الحضور';
  return '';
}

// ===== سياسة المحاولات (قرار المالك: 5 خاطئة ⇒ 15 دقيقة؛ 10 خاطئة في اليوم ⇒ قفل لا يفكه إلا صاحب صلاحية الرواتب) =====
export const TRY_STREAK = 5, TRY_LOCK_MS = 15 * 60000, TRY_DAY = 10;
// الحد العام (مدقق الأمن: التخمين الأفقي — رقم واحد على كل الموظفين): لكل مستخدم/جهاز وللمنشأة في الساعة
export const ACTOR_HOUR = 15, ACTOR_BLOCK_MS = 60 * 60000, TENANT_HOUR = 100, TENANT_BLOCK_MS = 15 * 60000;
const ryDay = (ms) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);   // يوم الرياض
const hourOf = (ms) => Math.floor(ms / 3600e3);

/** حالة موظف: هل تُقبل محاولة الآن؟ st = { streak, lockUntil, day, dayFails, hard } */
export function tryAllowed(st, now) {
  const s = st || {};
  if (s.hard) return { ok: false, why: 'hard' };
  if (Number(s.lockUntil) > now) return { ok: false, why: 'lock', until: Number(s.lockUntil) };
  return { ok: true };
}
/** حجز محاولة قبل التحقق (مدقق الأمن: يمنع سباق الطلبات المتوازية) — يُعدّ خاطئة حتى يثبت العكس */
export function tryReserve(st, now) {
  const s = { streak: 0, lockUntil: 0, day: '', dayFails: 0, hard: false, ...(st || {}) };
  const d = ryDay(now); if (s.day !== d) { s.day = d; s.dayFails = 0; }
  s.streak += 1; s.dayFails += 1;
  if (s.dayFails >= TRY_DAY) s.hard = true;
  else if (s.streak >= TRY_STREAK) { s.lockUntil = now + TRY_LOCK_MS; s.streak = 0; }
  return s;
}
/** نجاح التحقق: تُلغى المحاولة المحجوزة (لا تُحسب خاطئة) وتصفَّر السلسلة */
export function trySuccess(reserved) {
  const s = { ...(reserved || {}) };
  s.dayFails = Math.max(0, (Number(s.dayFails) || 0) - 1); s.streak = 0; s.hard = false; s.lockUntil = 0;
  return s;
}
/** حد المستخدم/المنشأة في الساعة: c = { hour, fails, blockUntil } */
export function capAllowed(c, now) { return !(Number((c || {}).blockUntil) > now); }
export function capFail(c, now, max, blockMs) {
  const s = { hour: 0, fails: 0, blockUntil: 0, ...(c || {}) }; const h = hourOf(now);
  if (s.hour !== h) { s.hour = h; s.fails = 0; }
  s.fails += 1; const alert = s.fails === max;   // تنبيه مرة واحدة في الساعة عند بلوغ الحد
  if (s.fails >= max && blockMs > 0 && !(Number(s.blockUntil) > now)) s.blockUntil = now + blockMs;
  return { s, alert };
}

// ===== الصيغة القانونية للبصمة (قرار المالك: بمفتاح على الخادم — HMAC يُحسب في الخادم وحده على هذا النص) =====
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const str = (v) => (v == null ? '' : String(v));
/** نص ثابت لمحتوى القسيمة/الإشعار الموقَّع عليه: المبلغ والبنود (مقرّبة لمنزلتين) ونص الإقرار المعروض حرفيًا ومسار التوقيع والوقت */
export function slipCanon(rec, { decl = '', sig = null, signedAt = '', nonce = '' } = {}) {
  const r = rec || {}; const L = r.lines && typeof r.lines === 'object' ? r.lines : {};
  const lines = Object.keys(L).sort().map(k => [k, r2(L[k])]);
  return JSON.stringify(['mzslip:1', str(r.id), str(r.refId), str(r.branchId), str(r.employeeId), str(r.docType), str(r.month), str(r.title),
    r2(r.amount), lines, str(r.reason), str(r.issuedAt), str(r.issuedBy), str(decl), sig ? JSON.stringify(sig) : '', str(signedAt), str(nonce)]);
}

// ===== حقول السجل المحمي hr_slips (مطابقة للقواعد) =====
export const SLIP_TYPES = ['payslip', 'reward', 'penalty', 'corrective'];
export const SLIP_KEYS = ['id', 'refId', 'branchId', 'employeeId', 'employeeName', 'docType', 'month', 'title', 'amount', 'lines', 'reason', 'status', 'issuedAt', 'issuedBy'];
/** فحص نقي لسجل يُنشأ من المركز (لا توقيع ولا بصمة في الإنشاء) — يعيد '' أو السبب */
export function slipShapeErr(r) {
  if (!r || typeof r !== 'object') return 'سجل غير صالح';
  const extra = Object.keys(r).filter(k => !SLIP_KEYS.includes(k)); if (extra.length) return 'حقول غير متوقعة: ' + extra.join('، ');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(str(r.id)) || !/^[A-Za-z0-9_-]{1,80}$/.test(str(r.branchId)) || !/^[A-Za-z0-9_-]{1,80}$/.test(str(r.employeeId))) return 'معرّف غير صالح';
  if (!SLIP_TYPES.includes(r.docType)) return 'نوع غير معروف';
  if (r.status !== 'pending') return 'الإنشاء بحالة «معلّق» فقط';
  if (typeof r.amount !== 'number' || !isFinite(r.amount) || r.amount < 0 || r.amount > 10000000) return 'مبلغ غير صالح';
  if (r.lines != null && (typeof r.lines !== 'object' || Array.isArray(r.lines) || Object.keys(r.lines).length > 20 || Object.values(r.lines).some(v => typeof v !== 'number' || !isFinite(v)))) return 'بنود غير صالحة';
  if (str(r.title).length > 200 || str(r.reason).length > 1000 || str(r.employeeName).length > 120) return 'نص أطول من المسموح';
  return '';
}

// ===== نص الإقرار المعتمد (مدقق الأمن: يُختم نص الخادم برقم إصداره لا نص الجهاز) =====
export const DECL_VER = 1;
export const DECL = {
  payslip: 'أقر أنا الموظف الموقّع أدناه باستلام راتبي عن الشهر المذكور بالمبلغ والبنود الموضحة أعلاه.',
  reward: 'أقر باطلاعي على إشعار المكافأة المذكور أعلاه وبمبلغه.',
  penalty: 'أقر باطلاعي على إشعار الجزاء المذكور أعلاه وبمبلغه، ولا يعني توقيعي موافقتي على أسبابه.',
  corrective: 'أقر باطلاعي على محضر الإجراء التأديبي المذكور أعلاه وما ترتب عليه من مبلغ، ولا يعني توقيعي موافقتي على أسبابه.'
};
export const declOf = (docType) => (DECL[docType] ? DECL_VER + ':' + DECL[docType] : '');
