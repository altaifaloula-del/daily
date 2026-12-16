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
// v56.261 (H3c — مدقق صحة العمليات 2): تاريخ الإصدار بصيغة ISO موحّدة مهما كانت صيغة قراءته (نص الجهاز أو طابع Firestore) — يُعاد حساب الختم من المستند المحفوظ
const tsCanon = (v) => { if (v instanceof Date) return isFinite(v) ? v.toISOString() : ''; const s = str(v); if (!/^\d{4}-\d{2}-\d{2}T/.test(s)) return s; const t = Date.parse(s); return Number.isFinite(t) ? new Date(t).toISOString() : s; };
export function slipCanon(rec, { decl = '', sig = null, signedAt = '', nonce = '' } = {}) {
  const r = rec || {}; const L = r.lines && typeof r.lines === 'object' ? r.lines : {};
  const lines = Object.keys(L).sort().map(k => [k, r2(L[k])]);
  return JSON.stringify(['mzslip:1', str(r.id), str(r.refId), str(r.branchId), str(r.employeeId), str(r.docType), str(r.month), str(r.title),
    r2(r.amount), lines, str(r.reason), tsCanon(r.issuedAt), str(r.issuedBy), str(decl), sig ? JSON.stringify(sig) : '', str(signedAt), str(nonce)]);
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

/* ===== v56.261 (H3c، قرار المالك — مدقق صحة العمليات المحاسبية 5) — مطابقة المستندات القائمة قبل نقلها إلى السجل المحمي =====
   كل قسيمة تُطابَق بقيد صرف الراتب (salary_payout) للموظف في الشهر نفسه: مبلغها = مدين القيد (الصافي المصروف).
   والمكافأة/الجزاء بحركة السلف المرتبطة (rewardId)، والغرامة التأديبية بحركتها (correctiveId). أي فرق يُعلَّم ولا يُنقل بصمت.
   الملغى (voided) والمحضر بلا غرامة لا يحتاجان مطابقة مالية. الدالة نقية — لا قيم تُطبع منها. */
const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.01;
export function slipReconcile(docs, ledgerEntries, advances) {
  const pay = new Map(); for (const e of ledgerEntries || []) { if (!e || e.kind !== 'salary_payout' || e.status === 'void') continue; const k = String(e.partnerKey || '') + '|' + e.month; pay.set(k, (pay.get(k) || 0) + (Number(e.debit) || 0)); }
  const advBy = (f, id) => (advances || []).filter(a => a && a[f] === id && a.status !== 'void' && !a.voidAt && !a.voidedAt);
  return (docs || []).filter(d => d && SLIP_TYPES.includes(d.docType)).map(d => {
    const base = { id: d.id, docType: d.docType, status: d.status };
    if (d.status === 'voided') return { ...base, ok: true, why: 'voided' };
    if (d.amtHidden) return { ...base, ok: true, why: 'hidden', skip: true };   // v56.262 (H3d): نسخة فرع مجرّدة — صدرت في وضع الفصل ونسختها المحمية قائمة
    if (d.docType === 'corrective' && !(Number(d.amount) > 0)) return { ...base, ok: true, why: 'no-amount', skip: true };
    if (d.docType === 'payslip') { const k = 'emp:' + d.employeeId + '|' + d.month; if (!pay.has(k)) return { ...base, ok: false, why: 'no-payout' };
      return near(pay.get(k), d.amount) ? { ...base, ok: true, why: 'match' } : { ...base, ok: false, why: 'amount' }; }
    if (!d.refId) return { ...base, ok: false, why: 'no-ref' };   // مدقق صحة العمليات 3: بلا مرجع لا يُطابَق بأي سلفة
    const A = advBy(d.docType === 'corrective' ? 'correctiveId' : 'rewardId', d.refId);
    if (!A.length) return { ...base, ok: false, why: 'no-advance' };
    if (A.some(a => String(a.employeeId || '') !== String(d.employeeId || ''))) return { ...base, ok: false, why: 'employee' };
    return near(A.reduce((s, a) => s + (Number(a.amount) || 0), 0), d.amount) ? { ...base, ok: true, why: 'match' } : { ...base, ok: false, why: 'amount' };
  });
}
export const RECON_AR = { match: 'مطابق', voided: 'ملغى', 'no-amount': 'بلا مبلغ (يبقى على المسار القديم)', 'no-payout': 'لا قيد صرف للموظف في الشهر', amount: 'المبلغ يختلف عن المصدر المحاسبي', 'no-advance': 'لا حركة سلف مرتبطة', hidden: 'مجرّد في الفرع (صدر في وضع الفصل — نسخته محمية)', 'no-ref': 'بلا رقم مرجع للمكافأة أو الجزاء', employee: 'حركة السلف لموظف آخر', 'no-branch': 'خارج مستندات الفروع (في المستند المركزي) — يحتاج قرار المالك' };

/* ===== v56.262 (H3d، قرار المالك H3-6/1) — وضع الفصل: نسخة الفرع بلا مبالغ =====
   في وضع الفصل (org.hrPii.mode='split' مع slipSrv) تُحفظ القسيمة وإشعار المكافأة/الجزاء والمحضر بغرامة في مستند الفرع
   **بلا المبلغ ولا البنود** (amtHidden)، والمبلغ في السجل المحمي hr_slips وحده (يعرضه الكشك من الخادم بعد التحقق). */
export const hrsSplit = (org) => !!(org && org.hrPii && org.hrPii.on === true && org.hrPii.slipSrv === true && org.hrPii.mode === 'split');
export function hrsStrip(d) {
  if (!d || typeof d !== 'object') return d;
  const { lines, ...rest } = d;
  return { ...rest, amount: null, amtHidden: true };
}
/** المبلغ من المصدر المحاسبي (استدراك نسخة محمية فشلت ونسخة الفرع مجرّدة): القسيمة = صرف الراتب للموظف في الشهر،
 *  والمكافأة/الجزاء/الغرامة = حركة السلف المرتبطة لنفس الموظف. يعيد رقمًا أو null (لا يُخمَّن) */
export function slipSourceAmount(d, ledgerEntries, advances) {
  if (!d || !SLIP_TYPES.includes(d.docType)) return null;
  if (d.docType === 'payslip') {
    const L = (ledgerEntries || []).filter(e => e && e.kind === 'salary_payout' && e.status !== 'void' && e.partnerKey === 'emp:' + d.employeeId && e.month === d.month);
    return L.length ? Math.round(L.reduce((s, e) => s + (Number(e.debit) || 0), 0) * 100) / 100 : null;
  }
  if (!d.refId) return null;
  const f = d.docType === 'corrective' ? 'correctiveId' : 'rewardId';
  const A = (advances || []).filter(a => a && a[f] === d.refId && a.status !== 'void' && !a.voidAt && !a.voidedAt);
  if (!A.length || A.some(a => String(a.employeeId || '') !== String(d.employeeId || ''))) return null;
  return Math.round(A.reduce((s, a) => s + (Number(a.amount) || 0), 0) * 100) / 100;
}
/** مبلغ المكافأة/الجزاء المعتمد للتقارير (قرار المالك 8: مرجعها السلف المركزية): في وضع الفصل (finalHidden) من السلف المرتبطة،
 *  وإلا من الطلب. يعيد null إن كان محجوبًا ولا سلف مقروءة (جهاز الفرع) — يُستبعد من المجموع ويُعلَّم «محجوب» */
export function rwFinalAmt(r, advances) {
  if (!r) return 0;
  if (!r.finalHidden) return Number(r.amount) || 0;
  const A = (advances || []).filter(a => a && a.rewardId === r.id && a.status !== 'void' && !a.voidAt && !a.voidedAt && String(a.employeeId || '') === String(r.employeeId || ''));
  return A.length ? Math.round(A.reduce((s, a) => s + (Number(a.amount) || 0), 0) * 100) / 100 : null;
}

/* ===== v56.263 (H4) — تنظيف نسخ الفروع القديمة بعد التحويل إلى الفصل (قرار المالك: تنظيف بعد الفصل) =====
   القسيمة/الإشعار الصادر قبل الفصل يُجرَّد فقط إن وُجدت نسخته المحمية بالمبلغ نفسه (slipAmt: Map id⇒amount من hr_slips) — وإلا يبقى ويُعدّ.
   طلب المكافأة/الجزاء المعتمد يبقى بالمقترح ويُعلَّم «النهائي محجوب»، والغرامة المعتمدة تُحجب. نقية: تعيد الأجزاء الجديدة والأعداد. */
export function hrsStripLegacy(ops, slipAmt) {
  const o = ops || {}; const n = { docs: 0, missing: 0, rw: 0, cr: 0 }; const missing = [];
  const hrSignDocs = (o.hrSignDocs || []).map(d => {
    if (!d || !SLIP_TYPES.includes(d.docType) || d.amtHidden) return d;
    if (d.docType === 'corrective' && !(Number(d.amount) > 0)) return d;   // المحضر بلا غرامة على المسار القديم (قرار المالك)
    const v = slipAmt && slipAmt.get(String(d.id)); const a = v && typeof v === 'object' ? v.amount : v;
    // مدقق الأمن H4-9: المبلغ والموظف معًا
    if (a === undefined || a === null || Math.abs((Number(a) || 0) - (Number(d.amount) || 0)) >= 0.005 || (v && typeof v === 'object' && v.employeeId !== String(d.employeeId || ''))) { n.missing++; missing.push(d.id); return d; }
    n.docs++; return hrsStrip(d);
  });
  // مدقق الأمن H4-3: لا يُحجب نهائي مكافأة/غرامة إلا إن وُجدت سلفته المركزية غير الملغاة لنفس الموظف بالمبلغ نفسه (المرجع الباقي)
  const advSum = (f, id, emp) => { const A = (o.advances || []).filter(a => a && a[f] === id && a.status !== 'void' && !a.voidAt && !a.voidedAt && String(a.employeeId || '') === String(emp || ''));
    return A.length ? A.reduce((s, a) => s + (Number(a.amount) || 0), 0) : null; };
  const rewardRequests = (o.rewardRequests || []).map(r => {
    if (!r || r.status !== 'approved' || r.finalHidden) return r;
    const s = advSum('rewardId', r.id, r.employeeId); if (s === null || Math.abs(s - (Number(r.amount) || 0)) >= 0.005) { n.missing++; missing.push(r.id); return r; }
    n.rw++; const { proposedAmount, ...x } = r; return { ...x, amount: proposedAmount !== undefined ? proposedAmount : r.amount, finalHidden: true };
  });
  const hrCorrective = (o.hrCorrective || []).map(c => {
    if (!c || c.status !== 'approved' || c.fineHidden || !(Number(c.fineAmount) > 0)) return c;
    const s = advSum('correctiveId', c.id, c.employeeId); if (s === null || Math.abs(s - Number(c.fineAmount)) >= 0.005) { n.missing++; missing.push(c.id); return c; }
    n.cr++; return { ...c, fineAmount: null, fineHidden: true };
  });
  return { hrSignDocs, rewardRequests, hrCorrective, n, missing };
}
