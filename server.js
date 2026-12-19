/**
 * خادم المنصة — Express
 *  • /api/store/:key      تخزين محلي في data/store.json — للتطوير فقط (مُعطّل في الإنتاج وعند ضبط Firebase)
 *  • /api/ai/analyze      وسيط آمن لتحليل المدير المالي الذكي (المفتاح لا يصل المتصفح)
 *  • /api/ai/invoice-read قراءة صورة فاتورة المورد كمقترح (server-aiinv.js — مُطفأ افتراضيًا؛ وفاتورة الخدمات والمصروفات بـ kind: 'svc' منذ v56.57)
 *  • /api/ai/feedback     وسيط آمن لتحليل تعليقات عملاء QR
 *  • يخدم ملفات dist في وضع الإنتاج
 *
 * الأمان:
 *  • نداءات الذكاء الاصطناعي تتطلب رمز Firebase (ID token) لمستخدم عضويته نشطة في members/{email}.
 *    التحقق يتم عبر واجهات Google الرسمية بنفس رمز المستخدم، فتطبَّق قواعد Firestore نفسها — لا حاجة لحساب خدمة.
 *  • حد معدل للطلبات لكل مستخدم/عنوان، وسقف لحجم الطلب، وترويسات أمان أساسية.
 */
import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { onboardEgs } from './zatca/onboard.js';
import { vaultReady, keyId, vaultCheck } from './zatca/vault.js';
import { createVerifier, denyText, memberGate } from './server-auth.js';
import { planAllows, PLAN_AR } from './plans.js';
import { billingConfig, mountBilling, moyasarGateway, firestoreStore, saTokenSource, memoryStore } from './server-billing.js';
import { providerConfig, mountProvider, writeTenantStatus } from './server-provider.js';
import { mountUserAdmin } from './server-users.js';
import { mountLedger } from './server-ledger.js';
import { mountZatcaChain } from './server-zatca-chain.js';
import { mountZatcaIssueDefault } from './server-zatca-issue.js';
import { mountComms } from './server-comms.js';   // v56.50 إرسال الرسائل للعملاء (المحوّل التجريبي وحده)
import { mountHrSign, firestoreHrStore } from './server-hrsign.js';
import { mountAtt, firestoreAttStore, attPinMatchStore, attKeysOf } from './server-att.js';   // v56.341 (R1 م2) الحضور المتحقق منه في الخادم — مطفأ (platform/attmode + ATT_SRV_KEY)   // v56.252 (H3a) توقيع القسائم عبر الخادم — مطفأ (platform/hrmode + HR_SIGN_KEY)
import { mountPosDisc } from './server-posdisc.js';
import { mountPosCredit } from './server-poscredit.js';   // v56.46 تفويض البيع الآجل من نقطة البيع   // v56.15 D5 الترحيل إلى الدفتر المخزّن من الخادم
import { mountPosDevices } from './server-posdev.js';
import { mountAppSettings } from './server-appsettings.js';   // v56.72 تفويض تعديل إعدادات التطبيق (مفاتيح بعينها عبر الخادم)   // v56.54 سجل أجهزة نقطة البيع بأرقام فريدة
import { mountAiInvoice } from './server-aiinv.js';   // v56.55 قراءة فاتورة المورد بالذكاء الاصطناعي كمقترح
import { mountAiRoutes } from './server-ai.js';   // v56.59 مسارات التحليل والتعليقات والنمو
import { healthAdmin, healthRedact, mountHealthConfig } from './server-health.js';   // v56.59 deep لمدير المنصة وحده، وبلا معرّف المشروع للعامة
import { createRateLimiter, apiIpLimiter, trustProxyValue, listenHost } from './server-ratelimit.js';   // v56.59 مفتاح مستقل لكل محدِّد
import { mountMcp } from './server-mcp.js';
import { mountRefs } from './server-refs.js';   // v54.4 مكتبة المراجع
import { mountAiLog } from './server-ailog.js';   // v54.6 سجل الذكاء الاصطناعي
import { refSearch, AI_NO_CREDIT, isNoCredit } from './ref-lib.mjs';   // v53.5 موصل Claude (MCP) للقراءة فقط
import { automationConfig, runAutomation, scheduleAutomation } from './server-automation.js';
import { loadTenants } from './tenants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8787;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.join(__dirname, 'data');
const STORE = path.join(DATA_DIR, 'store.json');

// إعدادات Firebase على الخادم (تُقبل أسماء VITE_ نفسها لتسهيل النشر على Render)
// تنظيف المفاتيح من مسافات أو أسطر أو علامات اقتباس قد تُلصق معها بالخطأ
const cleanKey = (v) => String(v || '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
// v51.0 (S1): سجل المستأجرين — الافتراضي (الطيف) من متغيرات البيئة نفسها، فلا يتغير سلوك الخادم الحالي
const TENANTS = loadTenants(process.env);
if (TENANTS.errors.length) console.warn('[mithqal] سجل المستأجرين:', TENANTS.errors.join(' · '));
const RAW_FB_KEY = TENANTS.def.apiKey;
const FB_API_KEY = cleanKey(RAW_FB_KEY);
const ANTHROPIC_KEY = cleanKey(process.env.ANTHROPIC_API_KEY);
// معرّف المشروع اختياري: إن لم يُضبط يُؤخذ من رمز المستخدم بعد التحقق منه بمفتاح المشروع
const FB_PROJECT = TENANTS.def.projectId;
const FB_READY = !!FB_API_KEY;


// تخزين الخادم المحلي: بلا مصادقة بطبيعته، فلا يعمل إلا للتطوير المحلي أو بتفعيل صريح، وأبدًا مع Firebase
const STORE_ENABLED = !FB_READY && (!IS_PROD || process.env.ENABLE_STORE_API === '1');

// أصول مسموح لها باستدعاء الواجهة من نطاق آخر (مثل GitHub Pages) — مفصولة بفواصل
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);

// مفتاح Firebase للويب مقيّد عادةً بنطاق الموقع (HTTP referrer) — نرسل عنوان موقعنا كي تقبل Google طلبات الخادم
const FB_REFERER = process.env.FIREBASE_REFERER || (ALLOWED_ORIGINS[0] ? ALLOWED_ORIGINS[0] + '/' : '');
const googleHeaders = (extra) => ({ ...(FB_REFERER ? { referer: FB_REFERER } : {}), ...(extra || {}) });

const app = express();
app.disable('x-powered-by');
app.set('query parser', 'simple');   // لا نستخدم الاستعلامات المتداخلة — يتجنب ثغرات qs المعروفة
// خلف موازن Render/Heroku — لحساب عنوان العميل الحقيقي في حد المعدل. v56.130 (S-08): قابل للضبط بـ TRUST_PROXY (الافتراضي 1 كما كان)
app.set('trust proxy', trustProxyValue(process.env.TRUST_PROXY));

/* ---- ترويسات أمان أساسية ---- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

/* ---- CORS للواجهة البرمجية فقط، وللأصول المسموحة صراحةً ---- */
app.use('/api', (req, res, next) => {
  const origin = String(req.headers.origin || '').replace(/\/+$/, '');
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

/* ---- حد معدل بسيط في الذاكرة (server-ratelimit.js) — v56.59: عدّاد مستقل لكل محدِّد ---- */
const { rateLimit, sweep: rlSweep } = createRateLimiter();
setInterval(rlSweep, 600000).unref();
// v56.130 (S-01): حد عام لكل عنوان IP على كل /api قبل أي تحقق من الهوية — سخيّ (API_IP_PER_MIN، افتراضيًا 300 في الدقيقة) فلا يمس مستخدمًا شرعيًا،
// ويمنع إغراق التحقق الخارجي (accounts:lookup) برموز مزوّرة متغيرة. فحص الصحة /api/health وإشعار الدفع /api/billing/webhook مستثنيان (لهما حدودهما).
app.use('/api', apiIpLimiter(rateLimit, process.env));

app.get('/api/health', (_req, res) => res.json({ ok: true, at: new Date().toISOString() }));

/* ================= التخزين المحلي (تطوير فقط) ================= */
// مفاتيح المنصة المعروفة فقط (rms8:org, rms8:br_<id> ...) — يمنع كتابة مفاتيح عشوائية أو __proto__
const KEY_RE = /^rms8:[A-Za-z0-9_-]{1,120}$/;
let storeCache = null;
let writing = Promise.resolve();

function loadStore() {
  if (storeCache) return storeCache;
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE, 'utf8'));
    storeCache = Object.assign(Object.create(null), parsed && typeof parsed === 'object' ? parsed : {});
  } catch {
    storeCache = Object.create(null);
  }
  return storeCache;
}
// كتابة ذرّية (ملف مؤقت ثم إعادة تسمية) ومتسلسلة — لا تتلف البيانات ولا تضيع كتابات متزامنة
function persistStore() {
  writing = writing.then(async () => {
    const tmp = STORE + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify(storeCache));
    await fs.promises.rename(tmp, STORE);
  });
  return writing;
}

if (STORE_ENABLED) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE)) fs.writeFileSync(STORE, '{}');

  const storeRouter = express.Router();
  storeRouter.use(express.json({ limit: '25mb' }));
  storeRouter.param('key', (req, res, next, key) => {
    if (!KEY_RE.test(key)) return res.status(400).json({ error: 'مفتاح غير صالح' });
    next();
  });
  storeRouter.get('/:key', (req, res) => {
    const store = loadStore();
    res.json({ key: req.params.key, value: Object.hasOwn(store, req.params.key) ? store[req.params.key] : null });
  });
  storeRouter.put('/:key', async (req, res) => {
    try {
      loadStore()[req.params.key] = req.body?.value ?? null;
      await persistStore();
      res.json({ ok: true, key: req.params.key });
    } catch (e) {
      console.error('store write failed', e);
      res.status(500).json({ error: 'تعذّر الحفظ' });
    }
  });
  storeRouter.delete('/:key', async (req, res) => {
    try {
      delete loadStore()[req.params.key];
      await persistStore();
      res.json({ ok: true });
    } catch (e) {
      console.error('store delete failed', e);
      res.status(500).json({ error: 'تعذّر الحذف' });
    }
  });
  app.use('/api/store', rateLimit({ windowMs: 60000, max: 600 }), storeRouter);
  console.warn('⚠️  واجهة /api/store مفعّلة بلا مصادقة — للتطوير المحلي فقط.');
} else {
  app.all('/api/store/:key', (_req, res) => res.status(404).json({ error: 'التخزين عبر الخادم غير مفعّل' }));
}

/* ================= التحقق من هوية المستخدم (v51.2 — لكل المنشآت، انظر server-auth.js) ================= */
// نتيجة التحقق تُحفظ مؤقتًا دقيقتين لتقليل النداءات الخارجية
const verifyMember = createVerifier({ T: TENANTS, headers: googleHeaders });
const tenantOf = (req) => TENANTS.byId((req.user && req.user.tenant) || 'default') || TENANTS.def;
// v51.3 (S4): الخاصية غير المشمولة في خطة المنشأة تُرفض هنا على الخادم — لا يكفي إخفاؤها في الواجهة
const requireFeature = (feature) => (req, res, next) => {
  const t = tenantOf(req);
  if (planAllows(t.plan, feature)) return next();
  res.status(402).json({ error: 'هذه الخاصية غير مشمولة في خطة «' + (PLAN_AR[t.plan] || t.plan) + '» — راجع اشتراكك', feature, plan: t.plan });
};

// v56.341 (R1 م2، ش2): البوابة في server-auth.js (memberGate) — نفس التحقق، ويُرفض حساب كشك الحضور في كل مسار إلا /api/att/roster و/api/att/punch
const requireMember = memberGate({ verify: (tok, info) => verifyMember(tok, info), fbReady: FB_READY, isProd: IS_PROD });

/* ================= الفوترة الإلكترونية — تسجيل أجهزة الإصدار لدى منصة «فاتورة» =================
   • للمفوَّضين فقط (مسؤول النظام، الإدارة العليا، المكتب الرئيسي) — الدور من سجل العضوية نفسه.
   • الرمز المؤقت لا يُسجَّل ولا يُخزَّن؛ المفتاح الخاص وكلمات سر الشهادات تعود مشفّرة بمفتاح الخادم (ZATCA_ENC_KEY).
   • الإنتاج (core) مقفل في هذه المرحلة: بيئة المطورين للتجربة، والمحاكاة لفحص الامتثال ببيانات المنشأة. */
// كل منشأة بمفتاح تشفير مستقل (الطيف: ZATCA_ENC_KEY كما هو) — جهاز منشأة لا يُفك بمفتاح أخرى
const tenantVault = (req) => { const t = tenantOf(req); return { secret: t.zatcaKey, tenant: t.id }; };
const ZATCA_ROLES = new Set(['system_admin', 'general_management', 'head_office']);
const zJson = express.json({ limit: '64kb' });
const zatcaAllowed = (req, res) => {
  if (FB_READY && !ZATCA_ROLES.has(req.user.role)) { res.status(403).json({ error: 'تسجيل أجهزة الفوترة للمفوَّضين فقط (مسؤول النظام أو المكتب الرئيسي)' }); return false; }
  return true;
};
// v56.0 (BUG-012): فحص مفتاح الخزنة عند الإقلاع — غيابه أو تغيّره عن البصمة المثبّتة (ZATCA_KEY_ID) يُسجَّل خطأً صريحًا
{ const vc = vaultCheck(undefined, process.env.ZATCA_KEY_ID);
  if (!vc.ok) console.error('[zatca] مفتاح تشفير أسرار الأجهزة: ' + ({ missing: 'غير مضبوط (ZATCA_ENC_KEY)', short: 'أقصر من 32 حرفًا', mismatch: 'تغيّر! البصمة ' + vc.kid + ' ≠ المثبّتة ' + vc.expected + ' — الأجهزة المسجّلة لن تُفك؛ أعد المفتاح الأصلي من النسخة الاحتياطية' })[vc.why]);
  else if (vc.kid) console.log('[zatca] بصمة مفتاح الخزنة ' + vc.kid + (vc.expected ? ' (مطابقة)' : ' — ثبّتها في ZATCA_KEY_ID لاكتشاف أي تغيّر')); }
app.get('/api/zatca/config', requireMember, (req, res) => res.json({ vault: vaultReady(tenantVault(req)), keyId: keyId(tenantVault(req)), envs: ['sandbox', 'simulation'], canOnboard: (!FB_READY || ZATCA_ROLES.has(req.user.role)) && planAllows(tenantOf(req).plan, 'zatca') }));
app.post('/api/zatca/onboard', requireMember, requireFeature('zatca'), rateLimit({ windowMs: 3600000, max: 12, keyFn: (r) => 'z:' + tenantOf(r).id + ':' + ((r.user && r.user.email) || r.ip) }), zJson, async (req, res) => {
  if (!zatcaAllowed(req, res)) return;
  const vault = tenantVault(req);
  if (!vaultReady(vault)) return res.status(503).json({ error: 'مفتاح تشفير الفوترة غير مضبوط على الخادم (ZATCA_ENC_KEY) — أضفه من إعدادات الخادم ثم أعد المحاولة' });
  const { env, otp, seller, branch, industry } = req.body || {};
  if (!['sandbox', 'simulation'].includes(env)) return res.status(400).json({ error: 'التشغيل الفعلي (الإنتاج) يُفعَّل في المرحلة الثالثة — اختر المحاكاة أو بيئة المطورين' });
  try {
    const r = await onboardEgs({ env, otp: String(otp || '').trim(), seller, branch, industry, vault });
    console.log('zatca onboard', tenantOf(req).id, env, (branch && branch.id) || '', r.ok ? 'ok' : 'failed', (req.user && req.user.email) || '');
    res.json(r);
  } catch (e) {
    console.error('zatca onboard error', e && e.message);
    res.status(502).json({ error: 'تعذّر الاتصال بمنصة «فاتورة» — أعد المحاولة بعد قليل' });
  }
});

/* ================= الاشتراك والدفع (v51.4 — S5، انظر server-billing.js) ================= */
const BILLING = billingConfig(process.env);
if (process.env.MQ_BILLING === '1' && !BILLING.enabled) console.warn('[mithqal] الفوترة معطّلة — إعداد ناقص:', BILLING.why.join(' · '));
// مدير المنشأة (platform/admins) يُقرأ برمز المستخدم نفسه من قاعدة منشأته — القواعد تسمح للعضو بقراءته
async function tenantAdminCheck(req) {
  const t = tenantOf(req), m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (!m || !t || !t.projectId || !req.user || !req.user.email) return false;
  try {
    const r = await fetch('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(t.projectId) + '/databases/(default)/documents/platform/admins', { headers: { authorization: 'Bearer ' + m[1].trim() } });
    if (!r.ok) return false;
    const vals = ((((await r.json()) || {}).fields || {}).emails || {}).arrayValue || {};
    return (vals.values || []).some(v => String(v.stringValue || '').toLowerCase() === req.user.email);
  } catch { return false; }
}
const CONTROL = BILLING.controlReady ? firestoreStore({ project: BILLING.controlProject, token: saTokenSource(BILLING.sa) }) : memoryStore();
// v51.8: أتمتة الاشتراكات (فاتورة مسبقة + تطبيق الحالة) — كل ساعة، وفور أي دفعة لمنشأتها
const AUTO = automationConfig(process.env);
const tenantTokens = new Map();
const tenantToken = (t) => { if (!tenantTokens.has(t.id)) tenantTokens.set(t.id, saTokenSource(t.sa)); return tenantTokens.get(t.id)(); };
const runAuto = (only) => runAutomation({ T: TENANTS, store: CONTROL, billing: BILLING, auto: AUTO, only, writeStatus: (t, status) => writeTenantStatus({ tenant: t, status, tokenFor: tenantToken }) });
if (BILLING.controlReady) scheduleAutomation(() => runAuto());
const onPaid = (tenantId) => BILLING.controlReady ? runAuto(tenantId).then(l => { if (l.length) console.log('[automation:paid]', JSON.stringify(l)); }) : null;
mountBilling(app, {
  express, requireMember, tenantOf, rateLimit, cfg: BILLING, adminCheck: tenantAdminCheck, store: CONTROL, onPaid,
  gateway: moyasarGateway({ secretKey: BILLING.secretKey })
});
/* ===== لوحة مزوّد مُكتسَب والتسجيل العام (v51.5 — S6، انظر server-provider.js) ===== */
// سجل المنشآت المنشور مع الواجهة (dist/tenants أو public/tenants) — للعرض في اللوحة فقط
let regCache = { t: 0, v: {} };
function readRegistry() {
  if (Date.now() - regCache.t < 60000) return regCache.v;
  const v = {};
  for (const dir of [path.join(__dirname, 'dist', 'tenants'), path.join(__dirname, 'public', 'tenants')]) {
    try { for (const f of fs.readdirSync(dir).filter(f => /^[a-z0-9-]+\.json$/.test(f))) { const c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (c && c.id + '.json' === f && !v[c.id]) v[c.id] = { id: c.id, name: c.name || '', plan: c.plan || '', status: c.status || 'active', firebase: { projectId: (c.firebase || {}).projectId || '' } }; } } catch { /* */ }
  }
  regCache = { t: Date.now(), v }; return v;
}
mountProvider(app, { express, requireMember, rateLimit, T: TENANTS, cfg: providerConfig(process.env), store: CONTROL, controlReady: BILLING.controlReady, registry: readRegistry, onPaid, runAuto: BILLING.controlReady ? () => runAuto() : null });
const SERVER_CV = (() => { try { const v = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'package.json'), 'utf8')).version.split('.').map(Number); return v[0] * 10000 + v[1] * 100 + (v[2] || 0); } catch { return 0; } })();
// v52.9: إدارة حسابات الدخول (الحالة وتعيين كلمة السر) لمسؤول النظام — بحساب خدمة المنشأة. v56.130 (L4): cv لسجل التدقيق
mountUserAdmin(app, { express, requireMember, rateLimit, T: TENANTS, cv: SERVER_CV });
// v56.15 (D5): الترحيل إلى دفتر القيود المخزّن من الخادم وحده — يجمع السطور بالهللات ويتحقق من الدور والفترة قبل الكتابة
mountLedger(app, { express, requireMember, rateLimit, T: TENANTS, cv: SERVER_CV });
// v56.315 (فاتورة م2 G2): سلسلة جهاز الإصدار على الخادم وحده — مطفأة ما لم يُضبط ZATCA_CHAIN=1 (مسار قراءة الطابور فقط)
mountZatcaChain(app, { requireMember, rateLimit, T: TENANTS });
// v56.329 (فاتورة م2 G3): إصدار الفواتير على الخادم — بيئة المطورين والمحاكاة فقط، مطفأ ما لم يُضبط ZATCA_ISSUE=1 مع ZATCA_CHAIN=1
mountZatcaIssueDefault(app, { express, requireMember, requireFeature, rateLimit, T: TENANTS, vaultOf: (t) => ({ secret: t.zatcaKey, tenant: t.id }) });
mountPosCredit(app, { express, requireMember, rateLimit, T: TENANTS });
mountPosDisc(app, { express, requireMember, rateLimit, T: TENANTS });   // v56.374 اعتماد خصم نقطة البيع برمز الإدارة (مع صلاحيات الخصم فقط)
// v56.252 (H3a): مفتاح التوقيع لكل منشأة مشتق من HR_SIGN_KEY ومعرّفها (لا يُفك توقيع منشأة بمفتاح أخرى)؛ بلا مفتاح أو حساب خدمة ⇒ 409
// v56.341 (R1 المرحلة 2): مفتاح الحضور لكل منشأة من ATT_SRV_KEY (أو HR_SIGN_KEY احتياطًا للتشغيل فقط — التفعيل يشترط ATT_SRV_KEY نفسه ش8) ومعرّفها
// ش4/M1: رقم التوقيع ≠ رقم الحضور — يُفحص عند تسجيل رقم التوقيع وحده (يقرأ رقم الحضور بمفاتيحه بعد استهلاك الرمز)؛ ضبط رقم الحضور لا يقرأ رقم التوقيع
{ const hrStores = new Map(), attStores = new Map();
  const hrSecret = (req) => { const k = process.env.HR_SIGN_KEY || ''; if (k.length < 32) return ''; const t = tenantOf(req); return k + '|' + t.id; };
  const attSrc = () => ((process.env.ATT_SRV_KEY || '').length >= 32 ? 'ATT_SRV_KEY' : (process.env.HR_SIGN_KEY || '').length >= 32 ? 'HR_SIGN_KEY' : '');
  const attSecret = (req) => { const src = attSrc(); if (!src) return ''; const t = tenantOf(req); return process.env[src] + '|' + t.id; };
  const hrStoreFor = (req) => { const t = tenantOf(req); if (!t || !t.sa) return null;
    if (!hrStores.has(t.id)) { const root = 'projects/' + (t.dataProject || t.projectId) + '/databases/(default)'; const tok = saTokenSource(t.sa);
      hrStores.set(t.id, firestoreHrStore({ api: 'https://firestore.googleapis.com/v1/' + root, root, token: () => tok() })); }
    return hrStores.get(t.id); };
  const attStoreFor = (req) => { const t = tenantOf(req); if (!t || !t.sa) return null;
    if (!attStores.has(t.id)) { const root = 'projects/' + (t.dataProject || t.projectId) + '/databases/(default)'; const tok = saTokenSource(t.sa);
      attStores.set(t.id, firestoreAttStore({ api: 'https://firestore.googleapis.com/v1/' + root, root, token: () => tok() })); }
    return attStores.get(t.id); };
  mountHrSign(app, { express, requireMember, rateLimit, secretFor: hrSecret, storeFor: hrStoreFor,
    attPinCheck: (req, b, e, pin) => attPinMatchStore(attStoreFor(req), attKeysOf(attSecret(req)), b, e, pin) });
  // v56.341 M1 (الجولة 4): ضبط رقم الحضور لا يقرأ رقم التوقيع إطلاقًا — التفرّد يُفحص في تسجيل رقم التوقيع وحده (attPinCheck أعلاه، بعد استهلاك الرمز)
  mountAtt(app, { express, requireMember, rateLimit, secretFor: attSecret, storeFor: attStoreFor, keySrcFor: () => attSrc() }); }
mountPosDevices(app, { express, requireMember, rateLimit, T: TENANTS });
mountAppSettings(app, { express, requireMember, rateLimit, T: TENANTS, cv: SERVER_CV });   // v56.72 — يعمل فقط حين يفعّل مسؤول النظام org.appSettingsUi.on ويضع مفوَّضين   // v56.54 — يعمل فقط حين يفعّل مسؤول النظام org.posCfg.devReg
mountComms(app, { express, requireMember, rateLimit, T: TENANTS });   // v56.50 — يعمل فقط حين يفعّل مسؤول النظام org.mkt.comms.sendOn، والمحوّل dryrun لا يرسل شيئًا   // v56.46 — يعمل فقط حين يفعّل المالك org.posCfg.credit
const AILOG = mountAiLog(app, { requireMember, rateLimit, T: TENANTS });   // v54.6 — قبل مسارات /api/ai و/api/refs و/api/mcp
// v56.130 (S-02): حد المنشأة مجتمعة على الذكاء الاصطناعي (AI_TENANT_PER_HOUR) محدِّد واحد مشترك بين /api/ai/* وترتيب المراجع ووكيل المراجعة
const aiTenantCap = rateLimit({ windowMs: 3600000, max: Number(process.env.AI_TENANT_PER_HOUR) || 120, keyFn: (r) => r.user && ('ait:' + tenantOf(r).id), name: 'ai-tenant' });
const REFS = mountRefs(app, { express, requireMember, requireFeature, aiCap: aiTenantCap, rateLimit, T: TENANTS, aiClient: ANTHROPIC_KEY ? aiClient : null, refModel: process.env.REF_MODEL || 'claude-haiku-5-5' });
mountMcp(app, { audit: AILOG.write, refs: { search: async (t, a) => { const L = await REFS.lib(t); return refSearch(L.chunks, L.docs, String(a.q || ''), { cat: a.cat, family: a.family, includeInactive: !!a.include_inactive, limit: 15 }); } }, express, requireMember, requireFeature, rateLimit, T: TENANTS, publicBase: String(process.env.MCP_PUBLIC_BASE || '').replace(/\/+$/, ''),
  // v53.9: حسابات الموصل في عامل معزول بحد ذاكرة — نفاد ذاكرته لا يُسقط الخادم
  isolate: IS_PROD ? { heapMb: Number(process.env.MCP_WORKER_MB) || 200, timeoutMs: 100000, hardMs: 600000 } : null });

/* ================= الذكاء الاصطناعي ================= */
const AI_MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
const AI_EFFORT = process.env.AI_EFFORT || 'medium';

let anthropic = null;
function aiClient() {
  if (!ANTHROPIC_KEY) { const e = new Error('ANTHROPIC_API_KEY غير مضبوط على الخادم'); e.status = 501; throw e; }
  if (!anthropic) anthropic = new Anthropic({ apiKey: ANTHROPIC_KEY });
  return anthropic;
}

// معاملات الطلب المشتركة بين التحليل وفحص الإعدادات — كي يختبر الفحص الطلب نفسه تمامًا
function messageParams({ system, user, maxTokens }) {
  return {
    model: AI_MODEL,
    max_tokens: maxTokens,
    output_config: { effort: AI_EFFORT },
    // عند رفض الطلب لأسباب السلامة يعيد الخادم المحاولة تلقائيًا على نموذج بديل مناسب
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    ...(system ? { system } : {}),
    // v56.55: user نص (كل المسارات السابقة كما هي) أو مصفوفة كتل محتوى (صورة + نص) لقراءة فاتورة المورد
    messages: [{ role: 'user', content: Array.isArray(user) ? user : String(user ?? '') }]
  };
}

// نص سبب الخطأ من Anthropic (مثل نفاد الرصيد أو معامل غير مدعوم) — دون أي مفاتيح
function apiErrorText(err) {
  const m = (err && err.error && err.error.error && err.error.error.message) || (err && err.message) || '';
  return String(m).replace(/sk-ant-[A-Za-z0-9_-]+/g, '[key]').slice(0, 300);
}

async function callClaude({ system, user, maxTokens }) {
  const client = aiClient();
  let msg;
  try {
    msg = await client.beta.messages.create(messageParams({ system, user, maxTokens }));
  } catch (err) {
    if (isNoCredit(err)) { console.error('anthropic error: رصيد غير كافٍ'); const e = new Error(AI_NO_CREDIT); e.status = 402; e.code = 'no-credit'; throw e; }
    if (err instanceof Anthropic.RateLimitError) { const e = new Error('مزود الذكاء الاصطناعي مشغول — أعد المحاولة بعد قليل'); e.status = 429; throw e; }
    const why = err instanceof Anthropic.AuthenticationError ? 'مفتاح Anthropic غير صالح'
      : err instanceof Anthropic.APIError ? ('HTTP ' + err.status + ' — ' + apiErrorText(err))
      : 'تعذّر الوصول إلى الخادم';
    console.error('anthropic error:', why);
    const e = new Error('فشل الاتصال بمزود الذكاء الاصطناعي: ' + why); e.status = 502; throw e;
  }
  if (msg.stop_reason === 'refusal') { const e = new Error('رفض مزود الذكاء الاصطناعي هذا الطلب'); e.status = 422; throw e; }
  if (msg.stop_reason === 'max_tokens') { const e = new Error('اقتُطع رد التحليل — أعد المحاولة'); e.status = 502; throw e; }
  const txt = msg.content.filter(x => x.type === 'text').map(x => x.text).join('\n').replace(/```json|```/g, '').trim();
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
  if (a < 0 || b <= a) { const e = new Error('رد غير صالح من مزود الذكاء الاصطناعي'); e.status = 502; throw e; }
  try { return JSON.parse(txt.slice(a, b + 1)); }
  catch { const e = new Error('رد غير صالح من مزود الذكاء الاصطناعي'); e.status = 502; throw e; }
}

/* ---- فحص الإعدادات: هل مفتاحا Firebase وAnthropic صالحان؟ (لا يكشف أي قيمة سرية) ---- */
let deepCache = null;   // نتيجة اختبار الطلب الحقيقي تُحفظ 10 دقائق — لا تكلفة متكررة
// v56.130 (S-06): التشخيص التفصيلي (النموذج، عدد المنشآت، فحص المفاتيح، الفوترة، نص خطأ Firebase) لمدير المنصة الموثّق وحده (healthAdmin)؛
// الطالب المجهول يتلقى { ok } فقط (حالة 200 كما كانت) ولا تُشغَّل له أي فحوص خارجية. انظر mountHealthConfig في server-health.js.
async function healthDetails(req, admin) {
  const out = { ok: true, model: AI_MODEL, tenants: { count: TENANTS.list.length, errors: TENANTS.errors.length }, billing: { enabled: BILLING.enabled }, control: { ready: BILLING.controlReady }, firebase: { configured: !!FB_API_KEY }, anthropic: { configured: !!ANTHROPIC_KEY } };
  if (FB_API_KEY) {
    try {
      const r = await fetch('https://identitytoolkit.googleapis.com/v1/projects?key=' + encodeURIComponent(FB_API_KEY), { headers: googleHeaders() });
      const j = await r.json().catch(() => ({}));
      out.firebase.valid = r.ok;
      if (!r.ok) {
        out.firebase.error = (j.error && j.error.message) || ('HTTP ' + r.status);
        // تشخيص شكل المفتاح فقط (دون قيمته): مفتاح الويب الصحيح 39 حرفًا ويبدأ بـ AIza
        out.firebase.hint = { length: FB_API_KEY.length, startsWithAIza: FB_API_KEY.startsWith('AIza'), hadExtraChars: RAW_FB_KEY !== FB_API_KEY };
      }
    } catch (e) { out.firebase.valid = false; out.firebase.error = 'network'; }
  }
  // v53.6: تشخيص حساب الخدمة (بلا أسرار): هل الملف صالح، ما مشروعه، وهل يقرأ بيانات مُكتسَب فعلًا (platform/rms8_org)
  { const sa = TENANTS.def.sa;
    if (!sa) out.serviceAccount = { set: false, ...(process.env.FIREBASE_SERVICE_ACCOUNT ? { error: 'الملف غير صالح أو project_id فيه لا يطابق FIREBASE_PROJECT_ID' } : {}) };
    else { out.serviceAccount = { set: true, project: TENANTS.def.dataProject || null, projectIdEnv: TENANTS.def.projectId || null };
      try { const tk = await saTokenSource(sa)(); const r = await fetch('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(TENANTS.def.dataProject) + '/databases/(default)/documents/platform/rms8_org?mask.fieldPaths=parts', { headers: { authorization: 'Bearer ' + tk } });
        out.serviceAccount.readsData = r.ok; if (!r.ok) out.serviceAccount.status = r.status; } catch (e) { out.serviceAccount.readsData = false; out.serviceAccount.error = 'تعذّر الحصول على رمز الخدمة'; } } }
  if (ANTHROPIC_KEY) {
    try {
      await aiClient().models.retrieve(AI_MODEL);
      out.anthropic.valid = true;
    } catch (e) {
      out.anthropic.valid = false;
      out.anthropic.error = e instanceof Anthropic.AuthenticationError ? 'invalid_key'
        : e instanceof Anthropic.NotFoundError ? 'model_not_available'
        : e instanceof Anthropic.APIError ? ('HTTP ' + e.status) : 'network';
    }
  }
  // ?deep=1: طلب تحليل حقيقي صغير بالمعاملات نفسها — يكشف نفاد الرصيد أو رفض معامل (v56.59: لمدير المنصة الموثّق وحده)
  if (req.query.deep === '1' && admin && out.anthropic.valid) {
    if (!deepCache || deepCache.exp < Date.now()) {
      let r;
      try {
        const msg = await aiClient().beta.messages.create(messageParams({ user: 'Reply with the word ok.', maxTokens: 512 }));
        r = { ok: true, stop_reason: msg.stop_reason, served_by: msg.model };
      } catch (e) {
        r = { ok: false, status: e && e.status, error: apiErrorText(e) };
      }
      deepCache = { r, exp: Date.now() + 600000 };
    }
    out.anthropic.message_test = deepCache.r;
    out.anthropic.valid = out.anthropic.valid && deepCache.r.ok;
  }
  out.ok = !!(out.firebase.valid && out.anthropic.valid);
  return healthRedact(out, admin);
}
mountHealthConfig(app, { rateLimit, isAdmin: (req) => healthAdmin(req, { verify: verifyMember, adminCheck: tenantAdminCheck }), configured: () => !!(FB_API_KEY && ANTHROPIC_KEY), details: healthDetails });


/* v56.55 — البند F: قراءة فاتورة المورد كمقترح (server-aiinv.js) — يعمل فقط حين يفعّل المسؤول org.purchaseCfg.aiRead، ولا يحفظ الصورة ولا المحتوى */
mountAiInvoice(app, { express, requireMember, requireFeature, rateLimit, T: TENANTS, ai: (o) => callClaude(o) });

// v56.59 — مسارات التحليل والتعليقات والنمو (server-ai.js): الهوية قبل الجسم، حد للمنشأة مجتمعة، والتحليل والنمو للأدوار المركزية
mountAiRoutes(app, { express, requireMember, requireFeature, rateLimit, tenantOf, ai: (o) => callClaude(o), adminCheck: tenantAdminCheck, open: !FB_READY, limT: aiTenantCap });

/* ---- مسارات /api غير المعروفة ---- */
app.use('/api', (_req, res) => res.status(404).json({ error: 'غير موجود' }));

/* ---- ملفات الإنتاج ---- */
const dist = path.join(__dirname, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, {
    setHeaders(res, file) {
      if (file.endsWith('index.html') || file.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
      else if (file.includes(path.sep + 'assets' + path.sep)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }));
  app.get('*', (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(dist, 'index.html')); });
}

/* ---- معالج أخطاء أخير: لا تُكشف تفاصيل داخلية ---- */
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'الطلب أكبر من المسموح' });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON غير صالح' });
  console.error(err);
  res.status(500).json({ error: 'خطأ في الخادم' });
});

// v56.130 (S-09): التطوير يستمع على 127.0.0.1 وحده (لا يُكشف خادم بلا مصادقة على الشبكة المحلية) ما لم يُضبط HOST؛ الإنتاج كما كان (كل الواجهات)
const HOST = listenHost(process.env, IS_PROD);
if (HOST) app.listen(PORT, HOST, () => console.log(`✅ خادم المنصة يعمل على http://${HOST}:${PORT}`));
else app.listen(PORT, () => console.log(`✅ خادم المنصة يعمل على http://localhost:${PORT}`));
