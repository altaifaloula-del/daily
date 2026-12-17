/**
 * v56.345 — قراءة مستند فاتورة المورد على جهاز المستخدم (docs/finance/07-AI-INVOICE-READ.md §16).
 * • الملف من الماسح الضوئي (PDF أو صورة) أو كاميرا الجوال أو السحب والإفلات: يُحوَّل هنا إلى صور صفحات.
 * • رمز QR الضريبي يُقرأ هنا بلا اتصال: BarcodeDetector إن دعمه المتصفح، وإلا jsQR.
 * • لا يُرسل شيء من هذا الملف إلى أي جهة؛ الإرسال للقراءة الذكية يبقى زرًا منفصلًا بموافقة المستخدم وبمفتاحه.
 * المكتبتان تُحمّلان عند الحاجة فقط (لا تثقلان فتح التطبيق).
 */
export const SCAN_MAX_PAGES = 3;          // نسخة AI_INV_MAX_PAGES (الخادم والمحرك)
export const SCAN_MAX_FILE_MB = 15;       // ملف الماسح قبل المعالجة
const ARCH_PX = 1100, ARCH_Q = 0.66;      // صورة الأرشيف والمعاينة (كما في v56.55)
const AI_PX = 1600, AI_Q = 0.72;          // صور الصفحات للقراءة الذكية (أوضح للنص الصغير)
const AI_BUDGET = 2.4 * 1024 * 1024;      // أقل من حد الخادم 2.5MB لمجموع الصفحات

export const isPdf = (fl) => !!fl && (fl.type === 'application/pdf' || /\.pdf$/i.test(fl.name || ''));
// أنواع الصور المقبولة (لا SVG): ما يفكّه المتصفح ويعاد ترميزه JPEG
export const isImg = (fl) => !!fl && /^image\/(jpeg|jpg|pjpeg|png|x-png|webp|gif|bmp|tiff|heic|heif|avif)$/i.test(fl.type || '');
const MAX_PX = 40e6;   // سقف بكسلات الصورة قبل الرسم (صورة صغيرة الحجم بأبعاد هائلة تُسقط التبويب)

const loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
const fileUrl = (fl) => new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result)); rd.onerror = rej; rd.readAsDataURL(fl); });
/** مصدر (صورة أو لوحة) ⇒ لوحة مصغرة بحد أقصى للضلع الأطول */
const toCanvas = (src, max) => { const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height; if (!(w > 0 && h > 0) || w * h > MAX_PX) throw new Error('أبعاد الصورة كبيرة جدًا أو غير صالحة');
  const sc = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height); return c; };
const b64Bytes = (u) => Math.floor((u.length - u.indexOf(',') - 1) * 3 / 4);

/* مكتبات فك الصور داخل الـPDF (JBIG2 وCCITT للمسح بالأبيض والأسود، وJPEG 2000، وألوان ICC): أصول من الموقع نفسه بأسماء Vite المجزّأة.
   pdf.js يطلبها باسم الملف، فنعطيه مصنعًا يحوّل الاسم إلى رابط الأصل — لا طلب لأي جهة خارجية. */
// import.meta.glob يحلّه Vite وقت البناء (أسماء مجزّأة من الموقع نفسه)؛ أدوات البناء الأخرى (محرك الاختبار) تتركه بلا تحميل
const WASM_GLOB = import.meta.glob(['/node_modules/pdfjs-dist/wasm/jbig2.wasm', '/node_modules/pdfjs-dist/wasm/openjpeg.wasm', '/node_modules/pdfjs-dist/wasm/jbig2_nowasm_fallback.js', '/node_modules/pdfjs-dist/wasm/openjpeg_nowasm_fallback.js'], { query: '?url', import: 'default' });
const WASM = Object.fromEntries(Object.entries(WASM_GLOB).map(([k, f]) => [k.split('/').pop(), f]));
class AssetDataFactory {
  constructor(o) { this.o = o || {}; }
  async fetch({ kind, filename }) {
    const get = kind === 'wasmUrl' && Object.prototype.hasOwnProperty.call(WASM, filename) ? WASM[filename] : null;
    if (!get) throw new Error('غير متاح: ' + kind + ' ' + filename);
    const u = await get(); const r = await fetch(u, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }
}
/** رسائل pdf.js بالعربية */
const pdfErr = (e) => { const n = (e && e.name) || ''; if (n === 'PasswordException') return new Error('الملف محمي بكلمة مرور — احفظه من الماسح بلا كلمة مرور');
  if (n === 'InvalidPDFException' || n === 'MissingPDFException' || n === 'FormatError') return new Error('ملف PDF تالف أو غير مكتمل'); return e; };

let pdfLib = null;
async function pdfjs() {
  if (pdfLib) return pdfLib;
  // العامل يُبنى ملف ‎.js عاديًا (?worker) — لا اعتماد على أن يخدم الخادم ‎.mjs بنوع JavaScript
  const [lib, W] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')]);
  lib.GlobalWorkerOptions.workerPort = new W.default();
  pdfLib = lib; return lib;
}

/**
 * ملفات (صور أو PDF واحد) ⇒ { pages: [لوحات بدقة كاملة], total } — حتى SCAN_MAX_PAGES صفحات.
 * الـPDF يُرسم داخل المتصفح بلا تشغيل أي نص برمجي منه (isEvalSupported: false، ولا روابط ولا نماذج).
 */
export async function filesToPages(files) {
  const list = [...(files || [])].filter(Boolean);
  if (!list.length) throw new Error('لم يُختر ملف');
  if (list.some(f => f.size > SCAN_MAX_FILE_MB * 1024 * 1024)) throw new Error('الملف أكبر من ' + SCAN_MAX_FILE_MB + ' ميغابايت');
  const pdfs = list.filter(isPdf);
  if (pdfs.length && list.length > 1) throw new Error('اختر ملف PDF واحدًا، أو صورًا فقط');
  if (!pdfs.length && list.some(f => !isImg(f))) throw new Error('الصيغ المقبولة: PDF أو صورة (JPEG أو PNG أو WebP أو HEIC حسب المتصفح)');
  if (pdfs.length) {
    const lib = await pdfjs();
    const task = lib.getDocument({ data: new Uint8Array(await pdfs[0].arrayBuffer()), isEvalSupported: false, enableXfa: false, disableFontFace: false,
      BinaryDataFactory: AssetDataFactory, wasmUrl: 'asset/', useWorkerFetch: false });
    try {
      let doc; try { doc = await task.promise; } catch (e) { throw pdfErr(e); }
      const pages = []; let skipped = 0;
      for (let i = 1; i <= doc.numPages && pages.length < SCAN_MAX_PAGES && i <= SCAN_MAX_PAGES + 3; i++) { const pg = await doc.getPage(i); const v0 = pg.getViewport({ scale: 1 });
        const sc = Math.min(3, 2000 / Math.max(v0.width, v0.height)); const vp = pg.getViewport({ scale: sc });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: g, viewport: vp, annotationMode: 0 }).promise;
        // الصفحة الفارغة (ظهر ورقة أو غلاف) تُتجاوز؛ وإن لم تبقَ صفحة فيها محتوى ⇒ غالبًا مسح لم يُفك: رفض واضح بدل أرشفة صفحة بيضاء
        if (blankCanvas(c)) { skipped++; continue; }
        pages.push(c); }
      if (!pages.length) throw new Error('صفحات الملف ظهرت فارغة — احفظ المسح بصيغة أخرى أو صوّر الفاتورة');
      return { pages, total: doc.numPages, skipped };
    } finally { try { await task.destroy(); } catch { /* تنظيف فقط */ } }
  }
  const imgs = list.slice(0, SCAN_MAX_PAGES); const pages = [];
  for (const f of imgs) pages.push(toCanvas(await loadImage(await fileUrl(f)), 2400));
  return { pages, total: list.length };
}

/** صفحة بيضاء تمامًا؟ (عيّنة مصغّرة) — صورة مسح لم تُفك تظهر بيضاء فلا تُؤرشف صفحة فارغة بصمت */
function blankCanvas(c) { const t = toCanvas(c, 200); const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  for (let i = 0; i < d.length; i += 4) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) return false; return true; }

/** صور الصفحات ⇒ { url: صورة الأرشيف (الصفحة الأولى), ai: [صور القراءة الذكية ضمن الحد] } — ai تُولَّد فقط إن طُلبت (القراءة الذكية مفعّلة) */
export function pagesToImages(pages, withAi) {
  const url = toCanvas(pages[0], ARCH_PX).toDataURL('image/jpeg', ARCH_Q);
  if (!withAi) return { url, ai: [] };
  let px = AI_PX, q = AI_Q, ai = [];
  const fits = (A) => A.reduce((a, u) => a + b64Bytes(u), 0) <= AI_BUDGET;
  for (let k = 0; k < 6; k++) { ai = pages.map(p => toCanvas(p, px).toDataURL('image/jpeg', q)); if (fits(ai)) break; px = Math.round(px * 0.8); q = Math.max(0.5, q - 0.06); }
  while (ai.length > 1 && !fits(ai)) ai = ai.slice(0, -1);   // آخر حل: صفحات أقل بدل رفض الخادم (413)
  return { url, ai: fits(ai) ? ai : [] };
}

let jsqr = null;
/** يبحث عن رمز QR في اللوحة: الصورة كاملة ثم أرباعها وبمقاسات أصغر (الرمز صغير في صفحة A4 الممسوحة) — يعيد نص الرمز أو null */
export async function findQr(canvas) {
  const tries = [];
  const W = canvas.width, H = canvas.height;
  const crop = (x, y, w, h, max) => { const c = document.createElement('canvas'); const sc = Math.min(1, max / Math.max(w, h)); c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc)); c.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height); return c; };
  tries.push(crop(0, 0, W, H, 1600), crop(0, 0, W, H, 900));
  for (const [x, y] of [[0, 0], [W / 2, 0], [0, H / 2], [W / 2, H / 2]]) tries.push(crop(Math.floor(x), Math.floor(y), Math.ceil(W / 2), Math.ceil(H / 2), 1200));
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try { const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      for (const c of tries) { const r = await det.detect(c); const hit = r.find(x => x && x.rawValue); if (hit) return hit.rawValue; } } catch { /* المتصفح يعلن الدعم ولا يعمل — نكمل بـ jsQR */ }
  }
  if (!jsqr) jsqr = (await import('jsqr')).default;
  for (const c of tries) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); const r = jsqr(d.data, c.width, c.height, { inversionAttempts: 'attemptBoth' }); if (r && r.data) return r.data; }
  return null;
}
