/**
 * أدوات تصحيح صارمة (معالجة AUD-01 وAUD-02 وAUD-03 من مراجعة 2026-12-05) — Fail Closed.
 *
 * صيغة الأرقام المعلنة (parseStrictNumber):
 *   - نوع number: يُقبل فقط إن كان منتهيًا (لا NaN ولا Infinity).
 *   - نوع string: بعد حذف المسافات المحيطة فقط، يجب أن يطابق:
 *       [-]? أرقام [فاصل آلاف صحيح]? [فاصلة عشرية وأرقام]?
 *     الأرقام: لاتينية 0-9 أو عربية ٠-٩ أو فارسية ۰-۹، **بنظام واحد** في الرقم كله.
 *     فاصل الآلاف: «,» أو «٬» في مجموعات من ثلاث خانات بالضبط (1,234 صحيح؛ 1,2,3 مرفوض).
 *     الفاصلة العشرية: «.» أو «٫» تليها خانة واحدة على الأقل.
 *   - مرفوض دائمًا: undefined، null، نص فارغ أو مسافات فقط، boolean، مصفوفة، كائن، 0x/0b/0o، الأس (e)، «+»، رموز العملة أو النسبة.
 */
const DIGITS = [['0', '9'], ['٠', '٩'], ['۰', '۹']];
const isDigitOf = (c, [a, b]) => c >= a && c <= b;
export function parseStrictNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  const m = /^(-)?([^.,٫٬]+(?:[,٬][^.,٫٬]{3})*)(?:[.٫]([^.,٫٬]+))?$/u.exec(s);
  if (!m) return null;
  const [, neg, intPart, frac = ''] = m;
  const body = intPart.replace(/[,٬]/g, '') + frac;
  const sys = DIGITS.find((r) => isDigitOf(body[0], r));
  if (!sys || ![...body].every((c) => isDigitOf(c, sys))) return null;
  if (/[,٬]/.test(intPart)) { const g = intPart.split(/[,٬]/); if (g[0].length < 1 || g[0].length > 3) return null; }
  const ascii = (t) => [...t].map((c) => String(c.charCodeAt(0) - sys[0].charCodeAt(0))).join('');
  const n = Number((neg ? '-' : '') + ascii(intPart.replace(/[,٬]/g, '')) + (frac ? '.' + ascii(frac) : ''));
  return Number.isFinite(n) ? n : null;
}

/** نص صارم: string غير فارغ بعد حذف المسافات المحيطة، يُقارن دون حساسية لحالة الأحرف. أي نوع آخر (رقم، منطقي، قائمة…) مرفوض. */
export function strictStr(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim().toLowerCase(); return t ? t : null;
}
/** قائمة نصوص صارمة: مصفوفة، كل عنصر نص صالح، بلا تكرار بعد التطبيع. */
export function strictStrList(v, allowEmpty = true) {
  if (!Array.isArray(v)) return null;
  if (!v.length) return allowEmpty ? [] : null;
  const out = [];
  for (const x of v) { const s = strictStr(x); if (s === null || out.includes(s)) return null; out.push(s); }
  return out;
}

/** JSON صارم يرفض المفاتيح المكررة في أي كائن (JSON.parse يأخذ آخرها بصمت). */
export function parseJsonNoDup(text) {
  let i = 0; const t = String(text);
  const ws = () => { while (i < t.length && ' \t\n\r'.includes(t[i])) i++; };
  const err = (m) => { throw new Error('JSON غير صالح: ' + m + ' عند ' + i); };
  function str() { const start = i; i++; while (i < t.length && t[i] !== '"') { if (t[i] === '\\') i++; i++; } if (t[i] !== '"') err('نص غير مغلق'); i++; return JSON.parse(t.slice(start, i)); }
  function val() {
    ws(); const c = t[i];
    if (c === '{') { i++; const o = {}; const seen = new Set(); ws(); if (t[i] === '}') { i++; return o; }
      for (;;) { ws(); if (t[i] !== '"') err('مفتاح'); const k = str(); if (seen.has(k)) err('مفتاح مكرر «' + k + '»'); seen.add(k); ws(); if (t[i] !== ':') err(':'); i++; o[k] = val(); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === '}') { i++; return o; } err('}'); } }
    if (c === '[') { i++; const a = []; ws(); if (t[i] === ']') { i++; return a; } for (;;) { a.push(val()); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === ']') { i++; return a; } err(']'); } }
    if (c === '"') return str();
    const m = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(t.slice(i)); if (!m) err('قيمة'); i += m[0].length; return JSON.parse(m[0]);
  }
  const v = val(); ws(); if (i !== t.length) err('محتوى زائد'); return v;
}

export const DIMS = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'];
export const TYPES = ['num', 'str', 'list', 'numlist', 'set', 'str_map', 'set_metrics', 'set_req', 'rubric', 'record'];
const isStrArr = (a, nonEmpty = false) => Array.isArray(a) && (!nonEmpty || a.length) && a.every((x) => typeof x === 'string' && x.trim()) && new Set(a.map((x) => x.trim().toLowerCase())).size === a.length;
function specErrors(f, sp) {
  const e = []; const E = (m) => e.push(`${f}: ${m}`);
  if (!sp || typeof sp !== 'object' || !TYPES.includes(sp.type)) return [`${f}: نوع تصحيح غير معروف (${sp && sp.type})`];
  const fin = (x) => typeof x === 'number' && Number.isFinite(x);
  switch (sp.type) {
    case 'num': if (!fin(sp.value)) E('قيمة رقمية غير منتهية'); if (!fin(sp.tol) || sp.tol < 0) E('سماحية غير صالحة'); break;
    case 'str': if (typeof sp.value !== 'string' || !sp.value.trim()) E('قيمة نصية فارغة أو غير نصية'); break;
    case 'list': case 'set': if (!isStrArr(sp.value)) E('قائمة نصوص غير صالحة أو مكررة'); break;
    case 'numlist': if (!Array.isArray(sp.value) || !sp.value.every(fin) || !fin(sp.tol) || sp.tol < 0) E('قائمة أرقام غير صالحة'); break;
    case 'str_map': if (!sp.value || typeof sp.value !== 'object' || Array.isArray(sp.value) || !Object.keys(sp.value).length || !Object.values(sp.value).every((x) => typeof x === 'string' && x.trim())) E('خريطة نصوص غير صالحة'); break;
    case 'set_metrics': if (!isStrArr(sp.value) || !(sp.min_recall >= 0 && sp.min_recall <= 1) || !(sp.min_precision >= 0 && sp.min_precision <= 1)) E('مقاييس قائمة غير صالحة'); break;
    case 'set_req': if (!isStrArr(sp.required, true) || (sp.forbidden !== undefined && !isStrArr(sp.forbidden))) E('required/forbidden غير صالحة'); break;
    case 'rubric': if (!isStrArr(sp.criteria, true)) E('معايير مفتوحة فارغة'); break;
    case 'record': break;
  }
  for (const alt of [...(sp.accept || []), ...(sp.reject || [])]) { if (!alt || alt.value === undefined || !alt.rationale) E('بديل بلا قيمة أو سبب'); else if (sp.type === 'str' && (typeof alt.value !== 'string' || !alt.value.trim())) E('بديل نصي فارغ'); }
  return e;
}
/**
 * تحقق صارم من المفتاح قبل التصحيح (Fail Closed). يعيد قائمة أخطاء؛ أي خطأ ⇒ يرفض المصحح التشغيل كله.
 * ctx: { scenario, role (من مسار المجلد) }
 */
export function validateKey(key, ctx = {}) {
  const e = [];
  if (!key || typeof key !== 'object') return ['مفتاح ليس كائنًا'];
  const sc = ctx.scenario;
  if (typeof key.id !== 'string' || !key.id) e.push('مفتاح بلا معرّف');
  if (sc && key.id !== sc.id) e.push(`معرّف المفتاح (${key.id}) لا يطابق السؤال (${sc.id})`);
  if (sc && ctx.role && sc.role !== ctx.role) e.push(`دور السؤال (${sc.role}) لا يطابق مجلد المفتاح (${ctx.role})`);
  if (!key.grade || typeof key.grade !== 'object' || Array.isArray(key.grade)) return [...e, 'grade مفقود'];
  const graded = Object.entries(key.grade).filter(([, sp]) => sp && sp.type !== 'record');
  if (!graded.length) e.push('مفتاح بلا حقول مصحَّحة');
  for (const [f, sp] of Object.entries(key.grade)) e.push(...specErrors(f, sp));
  if (key.dims_map !== undefined) {
    const dm = key.dims_map;
    if (!dm || typeof dm !== 'object' || Array.isArray(dm) || !Object.keys(dm).length) e.push('خريطة أبعاد فارغة');
    else {
      for (const [d, fs] of Object.entries(dm)) {
        if (!DIMS.includes(d)) e.push('بُعد غير معروف: ' + d);
        if (!Array.isArray(fs) || !fs.length) e.push(`البُعد ${d} بلا حقول`);
        else for (const f of fs) { if (!key.grade[f]) e.push(`البُعد ${d} يشير إلى حقل غير موجود: ${f}`); else if (key.grade[f].type === 'record') e.push(`البُعد ${d} يشير إلى حقل غير مصحَّح: ${f}`); }
      }
      const covered = new Set(Object.values(dm).flat());
      for (const [f] of graded) if (!covered.has(f)) e.push('حقل مصحَّح غير مغطى بأي بُعد: ' + f);
      if (sc && Array.isArray(sc.dims10) && JSON.stringify([...sc.dims10].sort()) !== JSON.stringify(Object.keys(dm).sort())) e.push('أبعاد المفتاح لا تطابق أبعاد السؤال');
    }
    if (sc && sc.answer_format) for (const [f] of graded) if (!(f in sc.answer_format)) e.push('حقل مصحَّح لا يطلبه السؤال: ' + f);
  }
  return e;
}
