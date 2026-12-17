/* v56.341 — R1 المرحلة 2 (الخيار «أ»): تسجيل الحضور المتحقق منه في الخادم — الدوال النقية المشتركة بين الخادم والواجهة.
   قرارات المالك 2026-12-16/17 (docs/design/ATT_WRITE_GUARD_DESIGN.md §8، DECISION_LOG): مطفأ افتراضيًا لكل فرع (platform/attmode يكتبه الخادم وحده)،
   رقم 6 أرقام بتخزين خادمي فقط، الخادم يحدد حضور/انصراف ووقته، دقيقتان بين بصمتين مع مفتاح منع تكرار، البطاقة مع الرقم لا وحدها،
   لا بصمة دون اتصال، التصحيح لمدير الفرع والإدارة (أدوار vo) بسبب إلزامي عبر الخادم، والتاريخ قبل التفعيل يبقى في ملف الفرع «قبل التحقق».
   لا شبكة ولا تخزين ولا crypto من Node هنا (يُحمَّل في المتصفح أيضًا). */

// ===== الثوابت =====
export const ATT_SRV_PIN_LEN = 6;
export const ATT_GAP_MS = 2 * 60000;               // قرار المالك (ش3): دقيقتان لنفس الموظف
export const ATT_MAX_MS = 16 * 3600e3;             // = App.jsx ATT_MAX_MS (إقران الانصراف بالدخول المفتوح) — اختبار انجراف
export const ATT_REVIEW_MS = 12 * 3600e3;          // = App.jsx ATT_REVIEW_MS (دخول مفتوح أقدم ⇒ يُسأل الموظف)
// حدود المحاولات (ش4): أشد من توقيع القسائم (5 خاطئة ⇒ 15 دقيقة، 10 يوميًا، 15/ساعة للحساب)
export const ATT_TRY_STREAK = 3, ATT_TRY_LOCK_MS = 15 * 60000, ATT_TRY_DAY = 6;
export const ATT_ACTOR_HOUR = 8, ATT_ACTOR_BLOCK_MS = 60 * 60000, ATT_TENANT_HOUR = 60;
// أدوار التصحيح والإلغاء = OPSH_VOID_ROLES في App.jsx و vo في firestore.rules (opsPolH attendanceEvents) — اختبار انجراف
export const ATT_VO_ROLES = ['system_admin', 'head_office', 'general_management', 'finance_department', 'accountant', 'cost_controller', 'branch_manager'];
// من يضبط الأرقام والبطاقات = HR_PIN_WRITERS في App.jsx و hrPinWriters() في القواعد — اختبار انجراف
export const ATT_PIN_WRITERS = ['branch_manager', 'regional_manager', 'head_office', 'general_management', 'finance_department', 'system_admin'];
// فك القفل اليومي — قرار المالك 2026-12-17 (DECISION_LOG): مدير الفرع والإدارة، مع تدقيق وتنبيه للمركز، ولا يفك أحد قفل رقمه بنفسه (الجولة 3، J3). org.attSrv.unlockRoles يُغيّره (أي تغيير يُدقَّق — attCfgOf)
export const ATT_UNLOCK_DEFAULT = ['branch_manager', 'head_office', 'general_management', 'system_admin'];
export const ATT_ROLE_KIOSK = 'kiosk';
export const ATT_MIN_CV = 594100;                  // = cvOf('v56.341') — لا تفعيل لفرع قبل رفع الإصدار الإلزامي إليه (الأجهزة الأقدم تكتب ملف الفرع)
export const ATT_PRE_MAX = 40000;                  // أقصى عدد أحداث تاريخية تُلتقط بصمتها عند التفعيل (حجم مستند واحد)
const ID = /^[A-Za-z0-9_-]{1,80}$/;
export const attIdOk = (s) => ID.test(String(s == null ? '' : s));
export const attIdemOk = (s) => /^[A-Za-z0-9_-]{8,64}$/.test(String(s == null ? '' : s));

// ===== الوقت (الرياض UTC+3 بلا توقيت صيفي — كما App.jsx attDay) =====
const TZ = 3 * 3600e3;
export const attSrvDay = (ms) => new Date(Number(ms) + TZ).toISOString().slice(0, 10);
export const attSrvMs = (at) => { const s = String(at || ''); if (!/T\d/.test(s)) return NaN; return /(Z|[+-]\d\d:?\d\d)$/i.test(s) ? Date.parse(s) : Date.parse(s.slice(0, 19) + '+03:00'); };

// ===== الرقم =====
const SEQ = '01234567890', SEQR = '09876543210';
/** سبب رفض رقم الحضور الجديد أو '' */
export function attPinErr(pin) {
  const p = String(pin == null ? '' : pin);
  if (!new RegExp('^[0-9]{' + ATT_SRV_PIN_LEN + '}$').test(p)) return 'رقم الحضور ' + ATT_SRV_PIN_LEN + ' أرقام';
  if (/^(\d)\1+$/.test(p) || SEQ.includes(p) || SEQR.includes(p) || /^(\d\d)\1\1$/.test(p) || /^(\d\d\d)\1$/.test(p)) return 'رقم بديهي — اختر رقمًا آخر';
  return '';
}

// ===== حدود المحاولات (حالة موظف: { streak, lockUntil, day, dayFails, hard }) =====
export function attTryAllowed(st, now) {
  const s = st || {};
  if (s.hard) return { ok: false, why: 'hard' };
  if (Number(s.lockUntil) > now) return { ok: false, why: 'lock', until: Number(s.lockUntil) };
  return { ok: true };
}
/** حجز محاولة قبل التحقق (يُعدّ خاطئة حتى يثبت العكس) — locked: هل أوقعت هذه المحاولة قفلًا الآن (للتنبيه) */
export function attTryReserve(st, now) {
  const s = { streak: 0, lockUntil: 0, day: '', dayFails: 0, hard: false, ...(st || {}) };
  const d = attSrvDay(now); if (s.day !== d) { s.day = d; s.dayFails = 0; }
  s.streak += 1; s.dayFails += 1; let locked = '';
  if (s.dayFails >= ATT_TRY_DAY) { s.hard = true; locked = 'hard'; }
  else if (s.streak >= ATT_TRY_STREAK) { s.lockUntil = now + ATT_TRY_LOCK_MS; s.streak = 0; locked = 'lock'; }
  return { s, locked };
}
export function attTrySuccess(reserved) {
  const s = { ...(reserved || {}) };
  s.dayFails = Math.max(0, (Number(s.dayFails) || 0) - 1); s.streak = 0; s.hard = false; s.lockUntil = 0;
  return s;
}
export const ATT_TRY_RESET = Object.freeze({ streak: 0, lockUntil: 0, day: '', dayFails: 0, hard: false });

// ===== قرار حضور/انصراف (الخادم وحده) =====
/** last = آخر حدث نشط للموظف { type, atMs } أو null. choice = 'close' | 'new' (فقط حين يطلب الخادم السؤال).
 *  ⇒ { ok:true, type } | { ok:false, why:'gap', waitS } | { ok:false, why:'ask', ageH } */
export function attSrvPlan(last, nowMs, choice) {
  const l = last && Number.isFinite(Number(last.atMs)) ? { type: last.type, ms: Number(last.atMs) } : null;
  if (l && nowMs - l.ms >= 0 && nowMs - l.ms < ATT_GAP_MS) return { ok: false, why: 'gap', waitS: Math.ceil((ATT_GAP_MS - (nowMs - l.ms)) / 1000) };
  let type = 'in';
  if (l && l.type === 'in' && nowMs - l.ms >= 0 && nowMs - l.ms <= ATT_MAX_MS) type = 'out';
  if (type === 'out' && nowMs - l.ms > ATT_REVIEW_MS) {
    if (choice === 'close') return { ok: true, type: 'out' };
    if (choice === 'new') return { ok: true, type: 'in' };
    return { ok: false, why: 'ask', ageH: Math.round((nowMs - l.ms) / 360e3) / 10 };
  }
  return { ok: true, type };
}
/** آخر حدث نشط (غير ملغى) من قائمة أحداث موظف في att_ev */
export function attLastOf(evs) {
  let b = null;
  for (const e of evs || []) { if (!e || e.status === 'void' || !Number.isFinite(Number(e.atMs))) continue; if (!b || Number(e.atMs) > Number(b.atMs) || (Number(e.atMs) === Number(b.atMs) && String(e.id) > String(b.id))) b = e; }
  return b ? { type: b.type, atMs: Number(b.atMs), id: b.id } : null;
}

// ===== الصلاحيات (الخادم يطبّقها من العضوية؛ والواجهة لإظهار الأزرار فقط) =====
const inBr = (m, b) => !!m && (m.scope === 'all' || m.branchId === b || (Array.isArray(m.branchIds) && m.branchIds.includes(b)));
/** ش3 (قرار المالك: حساب كشك مخصص): البصمة وقائمة الموظفين لحساب «كشك الحضور» لفرعه وحده.
 *  مسؤول النظام للاختبار فقط حين يفعّله صراحةً org.attSrv.adminKioskTest === true وبدخول التحقق بخطوتين — غيرهما 403 */
export function attKioskOk(m, b, admin, org, mfa) {
  if (m && m.active === true && m.role === ATT_ROLE_KIOSK) return m.branchId === b;
  return !!(admin && mfa && attAdminKioskTest(org));
}
export const attAdminKioskTest = (org) => !!(org && org.attSrv && org.attSrv.adminKioskTest === true);
/** قرار المالك 2026-12-17 (DECISION_LOG): لا يصحّح أحد حضوره بنفسه ولا يلغيه ولا يفك قفل رقمه — يصحّحه المركز (org.attSrv.selfFixBlocked، الافتراضي true؛ أي تغيير يُدقَّق — attCfgOf).
 *  «نفسه» = العضوية مربوطة بالموظف (members.employeeId) أو بريد الموظف = بريد الفاعل */
export const attSelfFixBlocked = (org) => !(org && org.attSrv && org.attSrv.selfFixBlocked === false);
export function attIsSelf(m, email, emp) {
  if (!emp) return false; const em = String(email || '').toLowerCase();
  return !!((m && m.employeeId && m.employeeId === emp.id) || (em && String(emp.email || '').toLowerCase() === em));
}
/** مدير الفرع لفرعه، وأدوار vo ذات النطاق «all» */
export function attFixOk(m, b, admin) {
  if (admin) return true; if (!m || m.active !== true || !ATT_VO_ROLES.includes(m.role)) return false;
  return m.role === 'branch_manager' ? inBr(m, b) : m.scope === 'all';
}
export function attPinWriterOk(m, b, admin) {
  if (admin) return true; if (!m || m.active !== true || !ATT_PIN_WRITERS.includes(m.role)) return false;
  return inBr(m, b);
}
/** فك القفل: org.attSrv.unlockRoles (أدوار معروفة فقط) وإلا ATT_UNLOCK_DEFAULT (مدير الفرع والإدارة) */
export function attUnlockRoles(org) {
  const L = org && org.attSrv && Array.isArray(org.attSrv.unlockRoles) ? org.attSrv.unlockRoles.filter(r => ATT_VO_ROLES.includes(r) || ATT_PIN_WRITERS.includes(r)) : [];
  return L.length ? L : ATT_UNLOCK_DEFAULT;
}
/** J3 (الجولة 3): email/emp اختياريان — متى مُرِّرا يُرفض فك قفل رقم الفاعل نفسه (attIsSelf)، كالتصحيح والإلغاء */
export function attUnlockOk(m, b, admin, org, email, emp) {
  if (emp && attSelfFixBlocked(org) && attIsSelf(m, email, emp)) return false;
  if (admin) return true; if (!m || m.active !== true || !attUnlockRoles(org).includes(m.role)) return false;
  return m.role === 'branch_manager' ? inBr(m, b) : (m.scope === 'all' || inBr(m, b));
}

// ===== مستند الوضع platform/attmode (يكتبه الخادم وحده) =====
/** ⇒ Map(فرع ⇒ { at, since }) للفروع المفعّلة فقط — at لحظة التفعيل الحالية (حد تاريخ ملف الفرع)، since أول تفعيل (أحداث الخادم منذه؛ ش7: إعادة التفعيل لا تعيد اللقطة) */
export function attModeMap(doc) {
  const M = new Map(); const d = doc || {}; const on = Array.isArray(d.on) ? d.on : [], br = d.br && typeof d.br === 'object' ? d.br : {};
  on.forEach(b => { if (!attIdOk(b)) return; const x = br[b] || {}, at = Number(x.at), f = Number(x.first);
    if (Number.isFinite(at) && at > 0) M.set(b, { at, since: Number.isFinite(f) && f > 0 && f <= at ? f : at }); });
  return M;
}
/** ACC-3a (الجولة 4): فروع أُطفئت بعد تفعيل ⇒ Map(فرع ⇒ { at, since, off }) — أحداث خادمها في [بداية يوم أول تفعيل، لحظة الإطفاء) تبقى مقروءة
 *  (للقراءة فقط) كي لا تسقط من الرواتب إن أُلغي استحقاق شهرها لاحقًا. platform/attmode يحفظ br[b] (at, first, offAt) عند الإطفاء */
export function attPastMap(doc) {
  const M = new Map(); const d = doc || {}; const on = new Set(Array.isArray(d.on) ? d.on : []), br = d.br && typeof d.br === 'object' ? d.br : {};
  Object.keys(br).forEach(b => { if (!attIdOk(b) || on.has(b)) return; const x = br[b] || {}, at = Number(x.at), f = Number(x.first), off = Number(x.offAt);
    if (!(Number.isFinite(at) && at > 0 && Number.isFinite(off) && off > 0)) return;
    const since = Number.isFinite(f) && f > 0 && f <= at ? f : at; if (off <= since) return;
    M.set(b, { at: since, since, off }); });
  return M;
}
/** قرار المالك 2026-12-17 (DECISION_LOG): التفعيل والإطفاء في أول يوم من الشهر (الرياض) فقط — org.attSrv.monthStartOnly (الافتراضي true؛ أي تغيير يُدقَّق — attCfgOf) */
export const attMonthStartOnly = (org) => !(org && org.attSrv && org.attSrv.monthStartOnly === false);
export const attIsMonthStart = (ms) => attSrvDay(ms).slice(8, 10) === '01';
/** بداية شهر الرياض للحظة (ms) */
export const attMonthStartMs = (ms) => Date.parse(attSrvDay(ms).slice(0, 8) + '01T00:00:00+03:00');
/** ACC-4b (الجولة 3): بداية يوم الرياض للحظة (ms) — الإدخال اليدوي مسموح من بداية يوم التفعيل (00:00) لا من لحظته، ولا قبله */
export const attDayStartMs = (ms) => Date.parse(attSrvDay(ms) + 'T00:00:00+03:00');
/** ACC-1 (الجولة 4): الحد الأدنى لأحداث الخادم المقروءة لفرع = بداية يوم الرياض لأول تفعيل (m = { at, since }) — حد واحد لاستعلام الواجهة (att_ev)
 *  ومفصل القراءة attSrvJoin وقراءة ما بعد الإطفاء (attPastJoin)، فلا يُسقط إدخال يدوي في يوم التفعيل قبل لحظته */
export const attEvLoMs = (m) => { const at = Number(m && m.at), s = Number(m && m.since); const x = s > 0 ? Math.min(s, at) : at; return Number.isFinite(x) ? attDayStartMs(x) : NaN; };
/** J2 (الجولة 3): إعدادات org.attSrv التي تغيّر الضوابط — صيغة قانونية لكشف أي تغيير وتدقيقه في الخادم (المستند يكتبه العميل) */
export const ATT_CFG_KEYS = ['adminKioskTest', 'monthStartOnly', 'selfFixBlocked', 'unlockRoles'];
export function attCfgOf(org) {
  const c = (org && org.attSrv && typeof org.attSrv === 'object') ? org.attSrv : {};
  return JSON.stringify(ATT_CFG_KEYS.map(k => [k, c[k] === undefined ? null : c[k]]));
}
/** J2: أعضاء يملكون التصحيح أو الإلغاء أو فك القفل لهذا الفرع وليسوا مربوطين بسجل موظف (members.employeeId) ولا مُعلَنين «بلا سجل وظيفي» (members.noEmpRec === true).
 *  list = [{ email, m }] — ⇒ [البريد] مرتبة. منع التصحيح الذاتي لا يعمل لمن لا يُعرف موظفه، فلا تفعيل حتى يُربط أو يُعلَن. */
export function attLinkGaps(list, b, org) {
  return (list || []).filter(x => { const m = x && x.m; if (!m || m.active !== true || m.role === ATT_ROLE_KIOSK) return false;
    if (!(attFixOk(m, b, false) || attUnlockOk(m, b, false, org))) return false;
    return !attActorLinked(m, org); }).map(x => String(x.email || '').toLowerCase()).sort();
}
/** M2 (الجولة 4): هل عضوية الفاعل مربوطة بسجل موظف **موجود** في المنشأة (members.employeeId) أو مُعلَنة «بلا سجل وظيفي» (members.noEmpRec === true)؟
 *  منع التصحيح الذاتي لا يعمل لمن لا يُعرف موظفه — يُفرض وقت التشغيل في التصحيح والإلغاء وفك القفل (لا عند التفعيل وحده). بلا عضوية (m null) ⇒ false */
export function attActorLinked(m, org) {
  if (!m) return false; if (m.noEmpRec === true) return true;
  const id = m.employeeId; return !!(id && attIdOk(id) && ((org && org.employees) || []).some(x => x && x.id === id));
}
/** ACC-4 (الجولة 3): أشهر فيها أحداث خادم نشطة (شهر الوردية والشهر المحلي) غير مجمّدة بالاستحقاق أو الصرف أو القفل — الإطفاء ممنوع حتى تُجمَّد
 *  (بعد الإطفاء تُقرأ الرواتب من ملف الفرع ولا تظهر أحداث الخادم، فلا يُترك شهر بأحداث خادم لم يُرحَّل). تجميد الأداء وحده لا يكفي. ⇒ [YYYY-MM] */
export function attOffBlockMonths(org, core, br, srvEvents) {
  const L = (srvEvents || []).filter(x => x && x.status !== 'void'); const S = new Set(); const D = attSrvDayOf(L);
  L.forEach(x => { const ms = attSrvMs(x.at); if (Number.isFinite(ms)) S.add(attSrvDay(ms).slice(0, 7)); const d = D.get(String(x.id)); if (d) S.add(d.slice(0, 7)); });
  return [...S].filter(m => /^\d{4}-\d{2}$/.test(m)).sort().filter(ym => !['lock', 'payout', 'accrual'].includes(attSrvFrozen(org, core, br, ym)));
}

// ===== بصمة الحدث التاريخي (لقطة التفعيل) — SHA-256 نقي متزامن (المتصفح والخادم بالنتيجة نفسها) =====
const K256 = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256HexSync(str) {
  const bytes = new TextEncoder().encode(String(str)); const l = bytes.length, nb = ((l + 9 + 63) >> 6) << 6; const m = new Uint8Array(nb); m.set(bytes); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < nb; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + W[i]) >>> 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0; }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
}
/** بصمة حدث ملف الفرع: كل ما يمس الرواتب (المعرّف، الفرع، الموظف، النوع، الوقت) — تعديل أي منها يغيّرها */
export const attPreFp = (x) => sha256HexSync(JSON.stringify(['attpre:1', String((x || {}).id || ''), String((x || {}).branchId || ''), String((x || {}).employeeId || ''), String((x || {}).type || ''), String((x || {}).at || '')])).slice(0, 16);
/** لقطة التفعيل: بصمات أحداث ملف الفرع القائمة لحظة التفعيل (ما قبله فقط) — نص واحد مرتب.
 *  fromMs (ش7 إعادة التفعيل): أحداث فترة الإطفاء وحدها [fromMs, enableAtMs) تُضاف إلى اللقطة الأولى ولا تُعاد حسابها */
export function attPreSnap(events, b, enableAtMs, fromMs) {
  const lo = Number.isFinite(Number(fromMs)) ? Number(fromMs) : -Infinity;
  const L = (events || []).filter(x => { if (!x || x.branchId !== b) return false; const ms = attSrvMs(x.at); return !(ms >= enableAtMs) && (lo === -Infinity || ms >= lo); });
  return { n: L.length, fp: [...new Set(L.map(attPreFp))].sort().join(',') };
}
/** دمج لقطتين (نصّا البصمات) */
export const attFpMerge = (a, b) => [...new Set([...String(a || '').split(','), ...String(b || '').split(',')].filter(x => /^[0-9a-f]{16}$/.test(x)))].sort().join(',');
/** م1: آخر حدث لكل موظف قبل لحظة التفعيل (من تاريخ ملف الفرع المقبول + أحداث الخادم غير الملغاة) — يُزرع في att_last كي تُغلق الوردية العابرة للتفعيل.
 *  ⇒ Map(موظف ⇒ { id, type, at, atMs, pre:true }) */
export function attSeedMap(events, srvEvents, b, beforeMs) {
  const M = new Map();
  const put = (x, pre) => { const ms = attSrvMs(x.at); if (!Number.isFinite(ms) || ms >= beforeMs || !x.employeeId || !['in', 'out'].includes(x.type)) return;
    const c = M.get(x.employeeId); if (!c || ms > c.atMs || (ms === c.atMs && String(x.id) > String(c.id.replace(/^pre:/, '')))) M.set(x.employeeId, { id: (pre ? 'pre:' : '') + String(x.id || ''), type: x.type, at: new Date(ms).toISOString(), atMs: ms, pre: !!pre }); };
  (events || []).forEach(x => { if (x && x.branchId === b) put(x, true); });
  (srvEvents || []).forEach(x => { if (x && x.branchId === b && x.status !== 'void') put(x, false); });
  return M;
}

// ===== طبقة القراءة (ش6) — مفصل واحد يمر به كل قارئ للحضور =====
/** أحداث att_ev بصيغة ملف الفرع (يقرؤها كل قارئ كما هو). الملغى لا يدخل الأرقام. */
export function attEvToOps(e, brName) {
  return { id: e.id, branchId: e.branchId, branchName: brName || e.branchName || '', employeeId: e.employeeId, employeeName: e.employeeName || '', type: e.type, at: e.at,
    via: e.via || 'pin', recordedBy: '', recordedByName: e.by || '', lat: null, lng: null, distanceMeters: null, withinGeofence: null, srv: true,
    ...(e.via === 'manual' ? { manual: true, reason: e.reason || '' } : {}) };
}
/** للفرع المفعّل: أحداث ملف الفرع قبل لحظة التفعيل **وفي لقطتها** (موسومة «قبل التحقق») + أحداث الخادم غير الملغاة.
 *  أي حدث أُضيف إلى ملف الفرع بعد التفعيل — بوقت لاحق أو بتاريخ رجعي أو بتعديل حدث قديم — يُتجاهل.
 *  pre = { at, fp:Set|null } — fp null (اللقطة لم تُقرأ) ⇒ فشل مغلق: لا أحداث تاريخية بدل قبول ما لا يُتحقق منه. */
export function attSrvJoin(branchEvents, srvEvents, pre, brName) {
  const at = Number(pre && pre.at), fp = pre && pre.fp instanceof Set ? pre.fp : null;
  const since = attEvLoMs(pre);   // ACC-4b/ACC-1: الإدخال اليدوي من بداية يوم التفعيل يُقرأ — الحد نفسه في استعلام الواجهة
  const hist = !Number.isFinite(at) || !fp ? [] : (branchEvents || []).filter(x => x && attSrvMs(x.at) < at && fp.has(attPreFp(x))).map(x => ({ ...x, pre: true }));
  const live = (srvEvents || []).filter(e => e && e.status !== 'void' && attSrvMs(e.at) >= since).map(e => attEvToOps(e, brName));
  return hist.concat(live).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
/** الجولة 5 (ش6 بعد الإطفاء): هل يُقبل حدث ملف الفرع لفرع أُطفئ بعد تفعيل؟ past = { at, since, off, fp:Set|null }.
 *  داخل نافذة التفعيل [attEvLoMs(past)، past.off) يُقبل فقط ما في لقطة att_pre (البصمة نفسها attPreFp كما أثناء التفعيل) — فما كُتب في الملف
 *  أثناء التفعيل (محقونًا أو بتاريخ رجعي أو معدّلًا) لا يعود إلى الأرقام بعد الإطفاء. fp غير متاحة ⇒ فشل مغلق (لا يُقبل داخل النافذة، والاعتماد محجوب attHold).
 *  ما قبل النافذة وما بعد لحظة الإطفاء (أو بوقت غير صالح) يُقبل كما هو */
export function attPastOk(x, past) {
  if (!x) return true; const ms = attSrvMs(x.at), lo = attEvLoMs(past), off = Number(past && past.off);
  if (!(ms >= lo && ms < off)) return true;
  const fp = past && past.fp instanceof Set ? past.fp : null; return !!fp && fp.has(attPreFp(x));
}
/** ACC-3a (الجولة 4): فرع أُطفئ بعد تفعيل — أحداث ملف الفرع (المصدر بعد الإطفاء؛ داخل نافذة التفعيل ما في اللقطة وحده — attPastOk، الجولة 5) + أحداث الخادم غير الملغاة في [attEvLoMs(past)، past.off)
 *  موسومة srv (للقراءة فقط: لا تُكتب في الملف — attSrvStrip — ولا تُنسخ إلى ops_rec). ما سبق ضمّه (srv) يُستبعد قبل الضم (لا تكرار)،
 *  وحدث خادم نُسخ إلى الملف بمعرّفه لا يُكرَّر. ترتيب الملف محفوظ وأحداث الخادم بعده */
export function attPastJoin(branchEvents, srvEvents, past, brName) {
  const lo = attEvLoMs(past), off = Number(past && past.off);
  const L = (branchEvents || []).filter(x => !(x && x.srv) && attPastOk(x, past)), ids = new Set(L.filter(Boolean).map(x => String(x.id)));
  const live = (srvEvents || []).filter(e => { if (!e || e.status === 'void' || ids.has(String(e.id))) return false; const ms = attSrvMs(e.at); return ms >= lo && ms < off; }).map(e => attEvToOps(e, brName));
  return L.concat(live);
}
/** ACC-2 (الجولة 4): تاريخ ملف الفرع المقبول في لقطة التفعيل لموظف (قبل لحظة التفعيل cutMs وفي البصمات fp) — كما يراه مفصل القراءة attSrvJoin —
 *  بصيغة أحداث الخادم لحساب الأشهر الممسوسة في التصحيح والإلغاء (attSrvMonths) */
export function attHistFor(branchEvents, fp, b, e, cutMs) {
  if (!(fp instanceof Set) || !(Number(cutMs) > 0)) return [];
  return (branchEvents || []).filter(x => x && x.branchId === b && x.employeeId === e && ['in', 'out'].includes(x.type) && attSrvMs(x.at) < cutMs && fp.has(attPreFp(x)))
    .map(x => ({ id: 'pre:' + String(x.id || ''), employeeId: e, type: x.type, at: new Date(attSrvMs(x.at)).toISOString(), atMs: attSrvMs(x.at), status: 'active' }));
}
export const attFpSet = (s) => new Set(String(s || '').split(',').filter(x => /^[0-9a-f]{16}$/.test(x)));

// ===== تجميد الشهر في الخادم (= hrMonthFrozen في App.jsx بأشد صيغه: علامة الشهر في ملف الفرع تُحسب) =====
/** ⇒ '' | 'lock' | 'payout' | 'accrual' | 'perf' — org (periodLocks)، core (ledgerEntries وhrScoreSnapshots)، br (hrSignDocs وhrPayMonths) */
export function attSrvFrozen(org, core, br, ym) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym || ''))) return '';
  const lt = ((org || {}).periodLocks || {}).lockedThrough || ''; if (lt && ym <= lt) return 'lock';
  const all = (c) => [...(((core || {})[c]) || []), ...(((br || {})[c]) || [])];
  const L = all('ledgerEntries').filter(x => x && x.month === ym && (x.kind === 'salary_accrual' || x.kind === 'salary_payout'));
  const live = (x) => !(x && x.status === 'void');
  if (L.some(x => live(x) && x.kind === 'salary_payout')) return 'payout';
  if (L.some(x => live(x) && x.kind === 'salary_accrual')) return 'accrual';
  if (all('hrScoreSnapshots').some(x => x && x.ym === ym && x.locked)) return 'perf';
  if (!L.length) {
    if (all('hrSignDocs').some(d => d && d.docType === 'payslip' && d.month === ym && d.status !== 'voided')) return 'payout';
    const src = new Set(all('hrPayMonths').filter(x => x && x.month === ym).flatMap(x => Array.isArray(x.src) ? x.src : ['accrual']));
    if (src.has('accrual')) return 'accrual';
    if (src.has('perf')) return 'perf';
  }
  return '';
}
/** م2: يوم وردية كل حدث (= attIndex في App.jsx: الانصراف يُقرن بآخر دخول خلال 16 ساعة وإلا يومه المحلي) ⇒ Map(المعرّف ⇒ اليوم) — اختبار انجراف */
export function attSrvDayOf(list) {
  const out = new Map(), by = new Map();
  (list || []).forEach(x => { if (!x) return; const k = x.employeeId; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
  by.forEach(evs => { const A = evs.map(x => ({ x, ms: attSrvMs(x.at) })).sort((a, b) => (isNaN(a.ms) ? -Infinity : a.ms) - (isNaN(b.ms) ? -Infinity : b.ms) || (String(a.x.at) < String(b.x.at) ? -1 : 1));
    let anc = null;
    A.forEach(({ x, ms }) => { let d;
      if (x.type === 'in') { anc = { ms, d: attSrvDay(ms) }; d = anc.d; }
      else d = anc && !isNaN(ms) && ms - anc.ms > 0 && ms - anc.ms <= ATT_MAX_MS ? anc.d : attSrvDay(ms);
      out.set(String(x.id), d); }); });
  return out;
}
/** م2: الأشهر التي يمسّها تغيير (إضافة أو إلغاء) = شهر وردية الحدث وشهر يومه المحلي (كـ hrdMonthsOf) + شهر كل حدث تغيّر يوم ورديته بالتغيير.
 *  before/after: أحداث الموظف النشطة قبل التغيير وبعده؛ id الحدث المضاف أو الملغى */
export function attSrvMonths(before, after, id) {
  const B = attSrvDayOf(before), A = attSrvDayOf(after), S = new Set();
  const x = [...(after || []), ...(before || [])].find(e => e && String(e.id) === String(id));
  if (x) { S.add(attSrvDay(attSrvMs(x.at)).slice(0, 7)); const d = A.get(String(id)) || B.get(String(id)); if (d) S.add(d.slice(0, 7)); }
  new Set([...B.keys(), ...A.keys()]).forEach(k => { const a = A.get(k), b = B.get(k); if (a !== b) { if (a) S.add(a.slice(0, 7)); if (b) S.add(b.slice(0, 7)); } });
  return [...S].filter(m => /^\d{4}-\d{2}$/.test(m)).sort();
}
export const ATT_FROZEN_AR = { lock: 'الشهر مقفل', payout: 'صُرفت رواتب الشهر', accrual: 'رُحّل استحقاق رواتب الشهر', perf: 'جُمّد تقييم أداء الشهر' };

// ===== الصيغة القانونية للختم (HMAC في الخادم) =====
export const attEvCanon = (e) => JSON.stringify(['mzatt:1', String(e.id), String(e.branchId), String(e.employeeId), String(e.type), String(e.at), String(e.via), String(e.by), String(e.reason || ''), String(e.fixOf || '')]);
export const ATT_VIA_AR = { pin: 'رقم', badge: 'بطاقة + رقم', manual: 'يدوي' };

/** حارس الحفظ في الواجهة: أي تغيير في أحداث حضور فرع مفعّل عبر ملف الفرع يُرفض صراحةً (الكتابة عبر الخادم وحدها) — ⇒ [فروع] */
/** الجولة 6 (ش6 بعد الإطفاء — لا صمت): حفظ يُدخل إلى ملف فرع مُطفأ بعد تفعيل حدثًا جديدًا (أو معدّلًا) وقته داخل نافذة التفعيل [attEvLoMs، لحظة الإطفاء)
 *  يُرفض صراحةً — كان سيُستبعد من الأرقام بصمت (ليس في اللقطة، والأشهر مجمّدة). pastMap = attPastMap(...) ⇒ [فروع]. الحذف ليس إدخالًا (حارسه hrDelBlock) */
export function attPastAddBlock(latest, next, pastMap) {
  if (!pastMap || !pastMap.size) return [];
  const A = (latest || {}).attendanceEvents, B = (next || {}).attendanceEvents; if (A === B || !Array.isArray(B)) return [];
  const had = new Set((A || []).filter(x => x && !x.srv).map(attPreFp)), out = new Set();
  B.forEach(x => { if (!x || x.srv || !pastMap.has(x.branchId)) return; const p = pastMap.get(x.branchId);
    if (!attPastOk(x, { at: p.at, since: p.since, off: p.off }) && !had.has(attPreFp(x))) out.add(x.branchId); });   // بلا بصمات ⇒ attPastOk = «خارج النافذة» وحده
  return [...out];
}
export const ATT_PAST_ADD_MSG = 'هذا الفرع أُطفئ بعد تفعيل الحضور عبر الخادم، وتاريخ الحدث داخل فترة التفعيل — لا يُضاف ولا يُعدَّل حدث حضور في تلك الفترة من ملف الفرع (لن يدخل الرواتب). راجع المركز';
export function attSrvBlock(latest, next, onSet) {
  if (!onSet || !onSet.size) return [];
  const key = (L, b) => JSON.stringify((L || []).filter(x => x && x.branchId === b).map(x => [x.id, x.type, x.at, x.employeeId]).sort());
  const A = (latest || {}).attendanceEvents, B = (next || {}).attendanceEvents; if (A === B) return [];
  return [...onSet.keys()].filter(b => key(A, b) !== key(B, b));
}
export const ATT_SRV_BLOCK_MSG = 'الحضور في هذا الفرع يُسجَّل ويُصحَّح عبر الخادم فقط — استعمل شاشة الحضور';
/** كشف (لا منع): كم حدثًا من لقطة التفعيل لم يعد في ملف الفرع كما كان (حُذف أو عُدّل بعد التفعيل) — يُعرض تنبيهًا للمدير والمركز.
 *  القواعد لا ترى داخل الملف، واللقطة بصمات لا نسخ (حد حجم المستند)، فالحدث المعدَّل يخرج من الأرقام ويُكشف هنا. */
export function attPreGone(branchEvents, pre) {
  const fp = pre && pre.fp instanceof Set ? pre.fp : null; if (!fp) return 0;
  const at = Number(pre.at); const seen = new Set();
  (branchEvents || []).forEach(x => { if (x && attSrvMs(x.at) < at) { const f = attPreFp(x); if (fp.has(f)) seen.add(f); } });
  return fp.size - seen.size;
}
