/* v56.78.1 — حارس قراءات Firestore (الخطة المجانية 50 ألف قراءة/يوم): دوال نقية بلا React ولا تخزين.
   • عدّاد قراءات الجلسة لكل مصدر (أعداد فقط، بلا أي بيانات) — يُعرض لمسؤول النظام في «صيانة النظام».
   • تباعد الاستطلاع الاحتياطي (بلا استماع لحظي) ونفاد الحصة.
   • سجل التدقيق تزايديًا: الجديد فقط بعد آخر لحظة معروفة، والتوقف والتبويب مخفي.
   موضعها جذر المستودع (كما rec-core.js) فلا تُسحب في حزم mods/ ولا تتعارض مع ENGINE_EXPORTS. */

/* ---------- عدّاد القراءات ---------- */
const M = { t0: Date.now(), by: Object.create(null) };
/** يضيف n قراءة لمصدر (مثل 'get:org' أو 'listen:pulse' أو 'audit') — أعداد فقط */
export function meterAdd(src, n = 1) {
  const k = Number(n); if (!(k > 0)) return;
  const s = String(src || 'other').slice(0, 40);
  const r = M.by[s] || (M.by[s] = { n: 0, calls: 0 });
  r.n += k; r.calls += 1;
}
/** لقطة العدّاد: الإجمالي ومعدله بالساعة والمصادر مرتبة تنازليًا */
export function meterSnap(now = Date.now()) {
  const rows = Object.keys(M.by).map(src => ({ src, n: M.by[src].n, calls: M.by[src].calls })).sort((a, b) => b.n - a.n || (a.src < b.src ? -1 : 1));
  const total = rows.reduce((s, r) => s + r.n, 0);
  const mins = Math.max(1, (now - M.t0) / 60000);
  return { since: M.t0, mins: Math.round(mins), total, perHour: Math.round(total * 60 / mins), rows };
}
export function meterReset(now = Date.now()) { M.t0 = now; M.by = Object.create(null); }
/** صنف المستند للعدّاد (بلا معرّفات الفروع): rms8:br_x ⇒ br */
export function keyClass(key) {
  const k = String(key || '').replace(/^rms8:/, '');
  const m = /^(br|bf|lyb|pos)_/.exec(k);
  return m ? m[1] : (k.split(/[_:]/)[0] || 'other').slice(0, 16);
}

/* ---------- الاستطلاع الاحتياطي ---------- */
export const POLL_MIN_MS = 30000, POLL_MAX_MS = 15 * 60000, QUOTA_WAIT_MS = 15 * 60000, QUOTA_MIN_MS = 10 * 60000;
/** موعد الاستطلاع التالي (مللي ثانية):
 *  • نفاد الحصة ⇒ حتى موعد الاستئناف، و10 دقائق على الأقل (التكرار كان يستهلك ما تبقى ويُطيل التوقف).
 *  • خارج Firestore (خادم المشروع/المحلي) ⇒ الفاصل كما كان.
 *  • Firestore مع استماع لحظي ⇒ الفاصل كما هو (15 دقيقة).
 *  • Firestore بلا استماع ⇒ تباعد متزايد 30 ث ← 1 د ← 2 د … حتى 15 دقيقة (كان كل 8 ثوانٍ: عاصفة قراءات). */
export function pollDelay({ base, fs, steps = 0, quotaUntil = 0, now = Date.now() }) {
  if (quotaUntil && quotaUntil > now) return Math.max(quotaUntil - now, QUOTA_MIN_MS);
  if (!fs || base >= POLL_MAX_MS) return base;
  return Math.min(POLL_MAX_MS, Math.max(POLL_MIN_MS, base) * 2 ** Math.min(Math.max(0, steps | 0), 10));
}
/** هل خطأ Firestore نفادُ حصة؟ */
export const isQuotaErr = (e) => !!e && /resource-exhausted|RESOURCE_EXHAUSTED/.test(String(e.code || '') + ' ' + String(e.message || ''));

/* ---------- سجل التدقيق تزايديًا ---------- */
export const AUDIT_FULL = 300, AUDIT_INC = 50, AUDIT_OVERLAP_MS = 60000, AUDIT_VIS_MS = 60000, AUDIT_HIDDEN_MS = 15 * 60000;
/** لحظة البدء للجلب التزايدي: أحدث وقت خادم معروف ناقص دقيقة تداخل (الكتابات المتزامنة)؛ 0 ⇒ جلب كامل */
export function auditSince(feed) {
  let mx = 0; (Array.isArray(feed) ? feed : []).forEach(x => { const t = Number(x && x.srvAt) || 0; if (t > mx) mx = t; });
  return mx ? mx - AUDIT_OVERLAP_MS : 0;
}
/** دمج الجديد مع الموجود بلا تكرار (بالمعرّف)، الأحدث أولًا، بسقف AUDIT_FULL.
 *  full=true ⇒ وصل الجلب التزايدي إلى حده دون أن يتصل بأحدث المعروف (قد يكون فاته شيء) فيُعاد الجلب كاملًا مرة. */
export function auditMerge(prev, fresh, limit = AUDIT_INC, cap = AUDIT_FULL) {
  const by = new Map();
  (Array.isArray(prev) ? prev : []).forEach(x => { if (x && x.id) by.set(x.id, x); });
  const f = Array.isArray(fresh) ? fresh : [];
  f.forEach(x => { if (x && x.id) by.set(x.id, x); });
  const list = [...by.values()].sort((a, b) => (b.at || 0) - (a.at || 0) || (Number(b.srvAt) || 0) - (Number(a.srvAt) || 0)).slice(0, cap);
  // فجوة محتملة فقط إن امتلأت النتيجة ولم تصل إلى أحدث ما كان معروفًا (نافذة التداخل لا تُحتسب فجوة)
  let known = 0; (Array.isArray(prev) ? prev : []).forEach(x => { const t = Number(x && x.srvAt) || 0; if (t > known) known = t; });
  const oldest = f.reduce((m, x) => Math.min(m, Number(x && x.srvAt) || 0), Infinity);
  return { list, full: f.length >= limit && oldest > known };
}
/** فاصل تحديث السجل: ظاهر ⇒ كل دقيقة (تزايدي: قراءة واحدة إن لم يجد جديدًا)؛ مخفي ⇒ كل 15 دقيقة إن كانت
 *  تنبيهات النشاط على الجهاز مفعّلة، وإلا 0 = متوقف حتى يعود التبويب */
export function auditDelay({ hidden, notify }) { return hidden ? (notify ? AUDIT_HIDDEN_MS : 0) : AUDIT_VIS_MS; }

/** حلقة تحديث السجل (قابلة للاختبار بمؤقتات وهمية):
 *  fetch(max, sinceMs) ⇒ مصفوفة | {denied} (رفض القواعد وحده) | null (مهلة/شبكة/حصة ⇒ إعادة في الموعد) ؛ quotaUntil() ⇒ لا جلب قبله ؛ onFeed(list) ؛ hidden() ؛ notify() ؛ now() ؛ setT/clearT.
 *  الأول كامل (300)، ثم الجديد فقط (50) بعد آخر وقت خادم بتداخل دقيقة؛ بلوغ الحد ⇒ كامل مرة؛ الرفض ⇒ توقف نهائي. */
export function auditPoller({ fetch, onFeed, quotaUntil = () => 0, hidden = () => false, notify = () => false, now = () => Date.now(), setT = setTimeout, clearT = clearTimeout }) {
  let feed = null, h = 0, busy = false, needFull = true, stop = false, dead = false, lastGo = 0, whole = false;   // v56.297: whole = جلب كامل ناجح وما تلاه بلا فجوة
  const go = async () => {
    if (busy || dead || stop || quotaUntil() > now()) return; busy = true; lastGo = now();
    try {
      const since = needFull || !Array.isArray(feed) ? 0 : auditSince(feed);
      const r = await fetch(since ? AUDIT_INC : AUDIT_FULL, since);
      if (dead) return;
      if (r && r.denied) { stop = true; return; }
      if (!Array.isArray(r)) return;
      if (!since) { needFull = false; whole = true; feed = r; onFeed(feed, { whole }); return; }
      const m = auditMerge(feed, r); needFull = m.full; if (m.full) whole = false;
      const same = m.list.length === feed.length && m.list.every((x, i) => x === feed[i] || (x.id === feed[i].id && x.srvAt === feed[i].srvAt));
      if (!same) { feed = m.list; onFeed(feed, { whole }); }   // لا جديد ⇒ لا إعادة رسم
    } catch { /* شبكة — المحاولة في الموعد التالي */ } finally { busy = false; }
  };
  const plan = () => { clearT(h); h = 0; if (dead || stop) return; let ms = auditDelay({ hidden: hidden(), notify: notify() }); const qu = quotaUntil(); if (ms && qu > now()) ms = Math.max(ms, qu - now()); if (ms) h = setT(async () => { h = 0; await go(); plan(); }, ms); };
  return {
    start: () => go().then(plan),
    go,
    onVis: () => { if (!hidden() && now() - lastGo > 30000) go(); plan(); },
    stop: () => { dead = true; clearT(h); h = 0; },
    get state() { return { feed, needFull, whole, stopped: stop, timer: !!h }; }
  };
}

/** جدولة الاستطلاع الاحتياطي (سلسلة مواعيد بتباعد متزايد) — tick() يقرأ؛ steps يزيد ما دام بلا استماع */
export function pollLoop({ base, fs, live, tick, quotaUntil = () => 0, now = () => Date.now(), setT = setTimeout, clearT = clearTimeout }) {
  let h = 0, steps = 0, dead = false;
  const next = () => { clearT(h); if (dead) return; h = setT(run, pollDelay({ base, fs, steps, quotaUntil: quotaUntil(), now: now() })); };
  const run = async () => { if (dead) return; if (!quotaUntil()) { try { await tick(); } catch { } } if (!live) steps++; next(); };
  next();
  return { stop: () => { dead = true; clearT(h); }, get steps() { return steps; } };
}

/* ---------- إيقاف الاستماع والتبويب مخفي ---------- */
export const LISTEN_PAUSE_MS = 3 * 60000, VIS_REFRESH_GAP_MS = 5 * 60000;
