/* v56.80 — ترتيب تطبيقات الرئيسية لكل مستخدم على جهازه (طلب المالك 2026-11-29).
   محلي فقط (localStorage) — لا كتابة في Firestore. المفتاح يضم معرّف المنشأة وبصمة بريد المستخدم (لا البريد نفسه).
   الترتيب لا يغيّر الصلاحيات: يُطبَّق على قائمة التطبيقات المرئية للمستخدم فقط. دوال نقية قابلة للاختبار في Node. */

// بصمة FNV-1a بطول 32 بت (ست عشرية) — لإخفاء البريد في اسم المفتاح، لا لغرض أمني
export const hoHash = (s) => {
  let h = 0x811c9dc5;
  const t = String(s == null ? '' : s);
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};

export const HO_PREFIX = 'mq:apporder:v1:';
export const homeOrderKey = (tenantId, user) => {
  const u = user || {};
  const who = String(u.email || u.id || '').trim().toLowerCase();
  return HO_PREFIX + (String(tenantId || 'default')) + ':' + hoHash(who);
};

/** يدمج الترتيب المحفوظ مع التطبيقات المرئية الآن (بترتيبها الافتراضي):
 *  - المحذوف أو غير المرئي يُتجاهل، والمكرر يُحذف.
 *  - الجديد يدخل في موضعه الافتراضي: بعد أقرب تطبيق يسبقه في الترتيب الافتراضي (وإلا في البداية). */
export const mergeOrder = (saved, visible) => {
  const vis = Array.isArray(visible) ? visible : [];
  const set = new Set(vis);
  const out = [];
  const seen = new Set();
  (Array.isArray(saved) ? saved : []).forEach(id => { if (set.has(id) && !seen.has(id)) { seen.add(id); out.push(id); } });
  vis.forEach((id, i) => {
    if (seen.has(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) { const k = out.indexOf(vis[j]); if (k > -1) { at = k + 1; break; } }
    out.splice(at, 0, id); seen.add(id);
  });
  return out;
};

/** نقل تطبيق خطوات (سالب = إلى الأمام/البداية) مع الحصر داخل القائمة */
export const moveId = (order, id, delta) => {
  const a = (order || []).slice();
  const from = a.indexOf(id);
  if (from < 0 || !delta) return a;
  const to = Math.max(0, Math.min(a.length - 1, from + delta));
  if (to === from) return a;
  a.splice(to, 0, a.splice(from, 1)[0]);
  return a;
};

/** مفاتيح الأسهم ← خطوة النقل؛ في العربية (RTL) السهم الأيسر = التالي، والأيمن = السابق */
export const arrowDelta = (key, rtl, cols) => {
  const c = Math.max(1, cols | 0);
  if (key === 'ArrowLeft') return rtl ? 1 : -1;
  if (key === 'ArrowRight') return rtl ? -1 : 1;
  if (key === 'ArrowUp') return -c;
  if (key === 'ArrowDown') return c;
  return 0;
};

/** قراءة الترتيب: المفتاح الجديد، وإلا الترتيب القديم (v15.16) للتوافق الرجعي، وإلا لا شيء. أي خطأ تخزين ⇒ الافتراضي */
export const readOrder = (store, key, legacy) => {
  try {
    const raw = store && store.getItem(key);
    if (raw) { const v = JSON.parse(raw); if (Array.isArray(v)) return v.filter(x => typeof x === 'string'); }
  } catch { return []; }
  return Array.isArray(legacy) ? legacy.filter(x => typeof x === 'string') : [];
};
export const writeOrder = (store, key, order) => { try { store.setItem(key, JSON.stringify(order || [])); return true; } catch { return false; } };
export const clearOrder = (store, key) => { try { store.removeItem(key); return true; } catch { return false; } };
