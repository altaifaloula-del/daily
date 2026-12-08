/**
 * حد معدل بسيط في الذاكرة (نُقل من server.js في v56.59).
 * v56.59 (مراجعة الأمان): لكل محدِّد مفتاح خاص به — بادئة فريدة لكل نداء rateLimit() — فلا تتشارك المحدِّدات بلا keyFn
 * عدّاد req.ip نفسه (كان محدِّد بنافذة دقيقة يعيد ضبط عدّاد محدِّد بنافذة ساعة على العنوان نفسه فيُلغي حدّه).
 * name اختياري لتسمية البادئة؛ now يُحقن للاختبار.
 */
export function createRateLimiter({ now = Date.now } = {}) {
  const buckets = new Map(); let seq = 0;
  function rateLimit({ windowMs, max, keyFn, name } = {}) {
    const pre = 'rl' + (++seq) + (name ? ':' + name : '') + '|';
    return (req, res, next) => {
      const t = now();
      const key = pre + ((keyFn ? keyFn(req) : '') || req.ip || 'anon');
      let b = buckets.get(key);
      if (!b || t - b.start > windowMs) { b = { start: t, n: 0, w: windowMs }; buckets.set(key, b); }
      b.n++;
      if (b.n > max) {
        res.setHeader && res.setHeader('Retry-After', String(Math.ceil((b.start + windowMs - t) / 1000)));
        return res.status(429).json({ error: 'طلبات كثيرة — أعد المحاولة بعد قليل' });
      }
      next();
    };
  }
  /** تنظيف العدّادات المنتهية (كل نافذة بطولها، وأطولها ساعة) */
  const sweep = () => { const t = now(); for (const [k, b] of buckets) if (t - b.start > Math.max(b.w || 0, 3600000)) buckets.delete(k); };
  return { rateLimit, sweep, buckets };
}

/** v56.130 (S-01): حد عام لكل عنوان IP على /api قبل أي تحقق من الهوية — API_IP_PER_MIN (افتراضيًا 300 في الدقيقة).
 *  يُركَّب بـ app.use('/api', ...) فيكون req.path نسبيًا. فحص الصحة (/api/health — healthCheckPath في render.yaml) وإشعار الدفع
 *  (/api/billing/webhook — مصدره بوابة الدفع ولها حدها الخاص) مستثنيان كي لا يُسقط حدٌّ عامٌّ مراقبةً أو دفعة. */
export const API_IP_EXEMPT = new Set(['/health', '/billing/webhook']);
export function apiIpLimiter(rateLimit, env = process.env) {
  const max = Math.floor(Number(env.API_IP_PER_MIN)) > 0 ? Math.floor(Number(env.API_IP_PER_MIN)) : 300;
  const lim = rateLimit({ windowMs: 60000, max, keyFn: (r) => 'apiip:' + (r.ip || 'anon'), name: 'api-ip' });
  return (req, res, next) => API_IP_EXEMPT.has(String(req.path || '').replace(/\/+$/, '')) ? next() : lim(req, res, next);
}

/** v56.130 (S-08): قيمة «trust proxy» من TRUST_PROXY — عدد القفزات (رقم)، أو true/false، أو قائمة عناوين/أسماء Express (loopback، 10.0.0.0/8 ...).
 *  غير مضبوط أو فارغ ⇒ 1 (السلوك السابق خلف موازن Render). */
export function trustProxyValue(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return 1;
  if (/^\d+$/.test(s)) return Number(s);
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
  return s;
}

/** v56.130 (S-09): عنوان الاستماع — الإنتاج بلا تغيير (بلا تحديد = كل الواجهات، ويُتجاهل HOST فلا يغيّره متغير تضبطه منصة الاستضافة)؛
 *  التطوير: HOST إن ضُبط صراحةً، وإلا 127.0.0.1 وحده (لا يُكشف خادم التطوير بلا مصادقة على الشبكة المحلية). */
export function listenHost(env = process.env, isProd = env.NODE_ENV === 'production') {
  if (isProd) return undefined;
  return String(env.HOST || '').trim() || '127.0.0.1';
}
