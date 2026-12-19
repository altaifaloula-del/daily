// v41.8 — مكتبة النسخ الاحتياطي الليلي (نقية وقابلة للاختبار دون شبكة)
//  • decodeValue: قيمة Firestore REST ⇒ قيمة JS
//  • assemble: يعيد تجميع مستندات rms8_* المقسّمة (رأس {parts, ver, value} + أجزاء {chunk}) ويكشف الجزء المفقود أو JSON التالف
//  • composeLogical: نسخة منطقية بصيغة المنصة نفسها {meta, org, ops, hist} — يفحصها «فحص نسخة» داخل المنصة
//  • encrypt/decrypt: AES-256-GCM بمفتاح PBKDF2-SHA256 (210000 دورة) — الصيغة نفسها يفكّها المتصفح بـ WebCrypto
//    الملف: 'MZBK1' (5 بايت) + ملح 16 + متجه 12 + (نص مشفّر ‖ وسم 16)
import crypto from 'node:crypto';

export const MAGIC = 'MZBK1', ITER = 210000;

/** v56.375 (قرار المجلس 7، مراجعة): أنواع Firestore التي لا يحفظها JSON (الطابع الزمني والمرجع والبايتات والموقع) — مسار كل حقل منها
 *  ليعيدها الاسترجاع بنوعها (السجلات المحمية: at == request.time طابع زمني). المسار = JSON لمصفوفة المفاتيح والفهارس. فارغ ⇒ {} */
const FS_TYPED = { timestampValue: 't', referenceValue: 'r', bytesValue: 'b', geoPointValue: 'g' };
export function typeHints(fields, pre = [], out = {}) {
  const walk = (v, p) => { if (!v || typeof v !== 'object') return;
    for (const k of Object.keys(FS_TYPED)) if (k in v) { out[JSON.stringify(p)] = FS_TYPED[k]; return; }
    if ('arrayValue' in v) (v.arrayValue.values || []).forEach((x, i) => walk(x, [...p, i]));
    else if ('mapValue' in v) Object.entries(v.mapValue.fields || {}).forEach(([k, x]) => walk(x, [...p, k])); };
  Object.entries(fields || {}).forEach(([k, v]) => walk(v, [...pre, k]));
  return out;
}
export function decodeValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return v.stringValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('referenceValue' in v) return v.referenceValue;
  if ('bytesValue' in v) return v.bytesValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
export const decodeFields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, decodeValue(v)]));

const CHUNK_RE = /^(.+)__(?:([a-z0-9]{4,20})_)?(\d{1,3})$/;
/** docs: { id: data } لمجموعة platform ⇒ { values: { baseId: object }, raw: { id: data }, errors: [{id, err}] } */
export function assemble(docs) {
  const values = {}, errors = [];
  const heads = Object.keys(docs).filter(id => !CHUNK_RE.test(id));
  for (const id of heads) {
    const d = docs[id] || {};
    if (!id.startsWith('rms8_')) { values[id] = d; continue; }   // مستندات تحكم (admins/security/release) كما هي
    const parts = d.parts || 1;
    if (!Number.isInteger(parts) || parts < 1 || parts > 500) { errors.push({ id, err: 'parts=' + d.parts }); continue; }
    let text;
    if (parts === 1) text = d.value;
    else {
      const cs = [];
      for (let i = 0; i < parts; i++) { const c = docs[id + '__' + (d.ver ? d.ver + '_' : '') + i]; if (!c || typeof c.chunk !== 'string') { errors.push({ id, err: 'جزء مفقود ' + i }); cs.length = 0; break; } cs.push(c.chunk); }
      if (!cs.length) continue; text = cs.join('');
    }
    if (typeof text !== 'string' || !text) { values[id] = undefined; continue; }
    try { values[id] = JSON.parse(text); } catch { errors.push({ id, err: 'JSON تالف' }); }
  }
  return { values, errors };
}

/** النسخة المنطقية بصيغة «النسخ الاحتياطي» في المنصة: ops = المركزي + كل مستندات الفروع مدموجة */
export function composeLogical(values, meta = {}) {
  const org = values.rms8_org || null, core = values.rms8_core || {}, ops = {};
  const merge = (src) => Object.entries(src || {}).forEach(([k, v]) => { if (Array.isArray(v)) ops[k] = [...(ops[k] || []), ...v]; });
  merge(core);
  // v56.274 (HR-07): الفرع المنقول (org.hrPinDoc.branches) أرقامه من مستند rms8_pin_<b> وحده — الحقل القديم في مستند فرعه مُتجاهَل كما في التطبيق
  //   (يكتبه أي عضو)، فلا تكرار ولا عودة لرقم محقون. الفرع غير المنقول كما كان، ومستند أرقامه (إن بقي بعد تراجع) خامٌ في pin فقط.
  //   مراجعة الأمن (ج): الفرع المنقول بلا مستند أرقام في النسخة ⇒ [] (كالتطبيق: إغلاق آمن) لا الحقل القديم، ويُذكر في meta.pinMissing
  const pinOn = new Set(((org && org.hrPinDoc && Array.isArray(org.hrPinDoc.branches)) ? org.hrPinDoc.branches : []).filter(b => typeof b === 'string' && b));
  const pinMissing = [...pinOn].filter(b => values['rms8_pin_' + b] === undefined || values['rms8_pin_' + b] === null).sort();
  Object.keys(values).filter(k => /^rms8_br_/.test(k)).sort().forEach(k => { const b = k.slice(8); const v = values[k];
    merge(pinOn.has(b) && v && typeof v === 'object' ? { ...v, hrPins: ((values['rms8_pin_' + b] || {}).hrPins) || [] } : v); });
  // v52.7 (G3-A): فواتير نقطة البيع الشهرية لكل فرع تُضم إلى posOrders (بلا تكرار مع ما بقي في مستند الفرع)
  const seenPos = new Set((ops.posOrders || []).map(o => o && o.id));
  Object.keys(values).filter(k => /^rms8_pos_.+_[0-9]{6}$/.test(k)).sort().forEach(k => ((values[k] || {}).orders || []).forEach(o => { if (o && !seenPos.has(o.id)) { seenPos.add(o.id); (ops.posOrders = ops.posOrders || []).push(o); } }));
  const branchesDocs = Object.keys(values).filter(k => /^rms8_br_/.test(k)).length;
  // v56.37: أسماء عملاء الولاء المفصولة (سجل لكل فرع + سجل المركز) — تُحفظ كما هي
  const lynKs = Object.keys(values).filter(k => /^rms8_lyb_/.test(k) || k === 'rms8_lyc').sort(); const lyn = lynKs.length ? Object.fromEntries(lynKs.map(k => [k, values[k] || null])) : null;
  // v56.241 (H2b، مدقق الأمن): مستندات بيانات الموظفين المحمية تُحفظ في النسخة (كانت تضيع في وضع الفصل) — منفصلة كما في السحابة
  const hrpKs = Object.keys(values).filter(k => /^rms8_hrp_(id|iban|sal|mob|nat)$/.test(k)).sort(); const hrp = hrpKs.length ? Object.fromEntries(hrpKs.map(k => [k.slice(9), values[k] || null])) : null;
  const pinKs = Object.keys(values).filter(k => /^rms8_pin_[A-Za-z0-9_-]{1,80}$/.test(k)).sort(); const pin = pinKs.length ? Object.fromEntries(pinKs.map(k => [k, values[k] || null])) : null;
  return { ...(hrp ? { hrp } : {}), ...(pin ? { pin } : {}), meta: { app: 'rms8', kind: 'nightly', exportedAt: new Date().toISOString(), by: 'النسخ الليلي (GitHub Actions)', branchesDocs, ...(pinMissing.length ? { pinMissing } : {}), ...meta }, org, ops, hist: values.rms8_hist || null, loy: values.rms8_loy || null, ...(lyn ? { loyNames: lyn } : {}) };
}

export function encrypt(buf, pass) {
  if (!pass || String(pass).length < 12) throw new Error('مفتاح النسخ قصير — 12 حرفًا على الأقل');
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(Buffer.from(String(pass), 'utf8'), salt, ITER, 32, 'sha256');
  const c = crypto.createCipheriv('aes-256-gcm', key, iv); const ct = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([Buffer.from(MAGIC), salt, iv, ct, c.getAuthTag()]);
}
export function decrypt(file, pass) {
  const b = Buffer.from(file); if (b.slice(0, 5).toString() !== MAGIC) throw new Error('ليس ملف نسخة ميزان مشفّرًا');
  const salt = b.slice(5, 21), iv = b.slice(21, 33), body = b.slice(33, b.length - 16), tag = b.slice(b.length - 16);
  const key = crypto.pbkdf2Sync(Buffer.from(String(pass), 'utf8'), salt, ITER, 32, 'sha256');
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]);
}

/** v56.241 (H2b، مدقق الأمن): أجزاء يتيمة لمستند مقسّم — أجزاء لا يشير إليها الرأس الحالي (نسخة ver أخرى، أو رقم ≥ parts).
 *  تبقى قابلة للقراءة بقاعدة المستند نفسه، فقد تحمل نسخة قديمة كاملة من الحقول الحساسة (التفريغ بعد 60 ثانية «بأفضل جهد»).
 *  docs: { id: data } لمجموعة platform ⇒ [{ id, bytes }] (الأحجام فقط — لا قيم). base: اسم المستند الأساسي. */
export function orphanChunks(docs, base = 'rms8_org') {
  const head = docs[base]; const out = [];
  const ver = head && head.ver ? String(head.ver) : '', parts = head ? Number(head.parts) || 1 : 0;
  for (const id of Object.keys(docs)) {
    const m = CHUNK_RE.exec(id); if (!m || m[1] !== base) continue;
    const cv = m[2] || '', i = Number(m[3]);
    const live = !!head && parts > 1 && cv === ver && i < parts;
    if (!live) out.push({ id, bytes: typeof (docs[id] || {}).chunk === 'string' ? Buffer.byteLength(docs[id].chunk, 'utf8') : 0 });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
/** v56.241 (مدقق الأمن): يفصل الأجزاء اليتيمة إلى ما يُحذف بأمان (أقدم من minAgeMin دقيقة) وما هو حديث (قد يكون نسخة كتابة جارية) */
export function orphanSafe(orphans, updTimes, nowMs, minAgeMin) {
  const ok = [], young = [];
  for (const x of orphans || []) { const t = Date.parse((updTimes || {})[x.id] || ''); (Number.isFinite(t) && nowMs - t >= minAgeMin * 60000 ? ok : young).push(x); }
  return { ok, young };
}
