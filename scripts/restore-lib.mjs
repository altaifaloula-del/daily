// v49.1 — MQ-171: تمرين الاستعادة (نقي وقابل للاختبار دون شبكة)
//  • disassemble: عكس assemble — قيمة منطقية ⇒ مستندات Firestore بصيغة المنصة (رأس {parts, ver, value} + أجزاء {chunk})
//  • fingerprint: بصمة النسخة المنطقية (الإعدادات + كل المجموعات + الأرصدة) للمقارنة قبل الاستعادة وبعدها
//  • reconcileProtected: مطابقة السجلات المحمية في النسخة (closings, fin_journal, fin_docs) مع البيانات — ناقص/مختلف/زائد
import crypto from 'node:crypto';

// v56.375 (قرار المجلس 7، BKP-02): التقطيع بالبايتات لا بالحروف — الحرف العربي بايتان، فكان جزء من 700,000 حرف يبلغ 1.4MB
//   ويتجاوز حد المستند (1,048,576 بايت) فتفشل الاستعادة عند الحاجة تحديدًا. الحد نفسه الذي تكتب به المنصة (storage.js CHUNK_BYTES)
export const CHUNK = 900000;   // بايت — أقل من حد المستند بهامش للحقول
/** نسخة طبق الأصل من splitUtf8 في storage.js (storage.js يستورد إعداد المستأجر فلا يُحمَّل في سكربتات Node) — اختبار يطابقهما */
export function splitUtf8(s, maxBytes = CHUNK) {
  const out = [];
  let start = 0, bytes = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const pair = c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length;
    const n = c < 0x80 ? 1 : c < 0x800 ? 2 : pair ? 4 : 3;
    if (bytes + n > maxBytes && i > start) { out.push(s.slice(start, i)); start = i; bytes = 0; }
    bytes += n;
    if (pair) i++;
  }
  out.push(s.slice(start));
  return out;
}
export function disassemble(values, size = CHUNK) {
  const docs = {};
  for (const [id, v] of Object.entries(values || {})) {
    if (v === undefined) continue;
    if (!id.startsWith('rms8_')) { docs[id] = v; continue; }   // مستندات التحكم كما هي
    const text = JSON.stringify(v), parts = splitUtf8(text, size);
    if (parts.length === 1) { docs[id] = { parts: 1, value: text, updatedAt: 0 }; continue; }
    const ver = 'r' + crypto.randomBytes(4).toString('hex'), n = parts.length;
    docs[id] = { parts: n, ver, updatedAt: 0 };
    for (let i = 0; i < n; i++) docs[id + '__' + ver + '_' + i] = { chunk: parts[i] };
  }
  return docs;
}
const stable = (x) => Array.isArray(x) ? x.map(stable) : (x && typeof x === 'object') ? Object.fromEntries(Object.keys(x).sort().map(k => [k, stable(x[k])])) : x;
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
/** بصمة لكل جزء من النسخة المنطقية: الإعدادات، كل مجموعة، والسجل التاريخي — للمقارنة الدقيقة بعد الاستعادة */
export function fingerprint(logical) {
  const out = { org: sha(JSON.stringify(stable(logical.org || null))), hist: sha(JSON.stringify(stable(logical.hist || null))), ops: {} };
  Object.keys(logical.ops || {}).sort().forEach(k => { out.ops[k] = { n: (logical.ops[k] || []).length, h: sha(JSON.stringify(stable(logical.ops[k]))) }; });
  return out;
}
export function diffPrints(a, b) {
  const d = [];
  if (a.org !== b.org) d.push('org'); if (a.hist !== b.hist) d.push('hist');
  new Set([...Object.keys(a.ops), ...Object.keys(b.ops)]).forEach(k => { const x = a.ops[k], y = b.ops[k]; if (!x || !y || x.h !== y.h) d.push(k + ' (' + (x ? x.n : 0) + ' ⇢ ' + (y ? y.n : 0) + ')'); });
  return d;
}
/** E = محرك المنصة (buildEngine). raw = { closings:{id:data}, fin_journal:{…}, fin_docs:{…} } */
export function reconcileProtected(E, logical, raw) {
  const ops = logical.ops || {}, rec = (c) => Object.entries((raw || {})[c] || {}).map(([id, d]) => ({ id, ...d })), out = {};
  if ((raw || {}).closings) { const r = E.clrCompare(ops.closings || [], rec('closings')); out.closings = { ok: r.ok, missing: r.missing.length, differ: r.differ.length, extra: r.extra.length }; }
  if ((raw || {}).fin_journal) { const r = E.fjCompare(ops.journalManual || [], rec('fin_journal')); out.journal = { ok: r.ok, missing: r.missing.length, differ: r.differ.length, extra: r.extra.length }; }
  if ((raw || {}).fin_docs) { const R = rec('fin_docs'); for (const [k, col] of [['pi', 'invoices'], ['si', 'salesInvoices'], ['cv', 'cashVouchers']]) {
    const r = E.fdCompare(k, ops[col] || [], R); out['docs_' + k] = { ok: r.ok, missing: r.missing.length, differ: r.differ.length, extra: r.extra.length }; } }
  return out;
}

/* ===== v56.375 — قرار المجلس 7 (BKP-01): الاستعادة إلى مشروع Firebase احتياطي =====
   دوال نقية للحراسة والتخطيط؛ الكتابة الفعلية في scripts/restore-standby.mjs. لا شيء هنا يعرف عنوان الإنتاج. */
export const PROD_DEFAULT = 'daily-5a260';
const PID_RE = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
/** يرفض أي هدف ليس مشروعًا احتياطيًا صريحًا: الإنتاج، أو مشروع منشأة مسجّلة، أو مشروع لا يطابق حساب الخدمة، أو تأكيد ناقص */
export function standbyGuard({ standby, prod, tenants = [], saProject, confirm, apply }) {
  const t = String(standby || '').trim();
  if (!t) return 'لم يُضبط معرّف المشروع الاحتياطي (STANDBY_FIREBASE_PROJECT_ID)';
  if (!PID_RE.test(t)) return 'معرّف المشروع الاحتياطي غير صالح: ' + t;
  const P = new Set([PROD_DEFAULT, String(prod || '').trim(), ...tenants.map(x => String(x || '').trim())].filter(Boolean));
  if (!String(prod || '').trim()) return 'لم يُضبط معرّف مشروع الإنتاج (PROD_PROJECT_ID) للمقارنة — يُرفض التشغيل احتياطًا';
  if (P.has(t)) return 'الهدف ' + t + ' مشروع إنتاج أو منشأة مسجّلة — الاستعادة إلى مشروع احتياطي فقط';
  if (String(saProject || '').trim() !== t) return 'حساب الخدمة لمشروع «' + (saProject || '—') + '» لا للمشروع الاحتياطي ' + t;
  if (apply && confirm !== 'RESTORE-' + t) return 'للكتابة اكتب التأكيد حرفيًا: RESTORE-' + t;
  return '';
}
/** قائمة الكتابة: مستندات المنصة المفككة + المجموعات الخام (السجلات المحمية وسجل التدقيق…) بلا مجموعة platform الخام */
export function standbyWrites(platformDocs, raw, rawTypes) {
  const out = [];
  Object.entries(platformDocs || {}).forEach(([id, d]) => out.push({ col: 'platform', id, data: d }));
  Object.entries(raw || {}).forEach(([col, m]) => { if (col === 'platform') return; Object.entries(m || {}).forEach(([id, d]) => out.push({ col, id, data: d, types: ((rawTypes || {})[col] || {})[id] || null })); });
  return out;
}
/** دفعات commit: ≤ 400 كتابة و≤ 8MB تقريبًا لكل طلب (حد الطلب 10MiB) */
export function standbyBatches(writes, maxN = 400, maxBytes = 8000000) {
  const B = []; let cur = [], bytes = 0;
  for (const w of writes || []) { const n = fsDocBytes(w.data) * 2 + 300;   // ×2: ترميز REST (أسماء الأنواع) أكبر من التخزين
    if (cur.length && (cur.length >= maxN || bytes + n > maxBytes)) { B.push(cur); cur = []; bytes = 0; }
    cur.push(w); bytes += n; }
  if (cur.length) B.push(cur);
  return B;
}
/** ترميز قيمة JS بصيغة حقول Firestore REST (منقول من restore-drill ليستعمله السكربتان) */
export const fsEncode = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(fsEncode) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsEncode(x)])) } };
/** v56.375 (مراجعة): ترميز بنوع الحقل الأصلي حسب typeHints (النسخ القديمة بلا أنواع ⇒ fsEncode العادي) */
export function fsEncodeTyped(v, hints, p = []) {
  const t = hints && hints[JSON.stringify(p)];
  if (t === 't' && typeof v === 'string') return { timestampValue: v };
  if (t === 'r' && typeof v === 'string') return { referenceValue: v };
  if (t === 'b' && typeof v === 'string') return { bytesValue: v };
  if (t === 'g' && v && typeof v === 'object') return { geoPointValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map((x, i) => fsEncodeTyped(x, hints, [...p, i])) } };
  if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsEncodeTyped(x, hints, [...p, k])])) } };
  return fsEncode(v);
}
/** حجم المستند كما يخزّنه Firestore تقريبًا (لا JSON.stringify الذي يضاعف علامات التنصيص المهربة): نصوص بالبايت + أسماء الحقول + 8 للأعداد */
export function fsDocBytes(v) {
  if (v === null || v === undefined || typeof v === 'boolean') return 1;
  if (typeof v === 'number') return 8;
  if (typeof v === 'string') return Buffer.byteLength(v, 'utf8') + 1;
  if (Array.isArray(v)) return v.reduce((a, x) => a + fsDocBytes(x), 0);
  return Object.entries(v).reduce((a, [k, x]) => a + Buffer.byteLength(k, 'utf8') + 1 + fsDocBytes(x), 0);
}
