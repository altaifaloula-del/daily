/**
 * v56.266 — البحث بالاسم في قوائم اختيار المورد والعميل والشريك (طلب المالك: «اجعل خيار البحث عن اسم الشريك أو المورد أو العميل أفضل»).
 * مفتاح للمنشأة: قرار المالك 2026-12-15 «يعمل للجميع فورًا» — مُشغَّل افتراضيًا، ويُطفأ فقط بـ org.uiCfg.partyPick === false (القوائم القديمة حرفيًا).
 * المفتاح مطفأ ⇒ القائمة القديمة نفسها حرفيًا. لا مساس بالبيانات: الاختيار يرسل القيمة نفسها التي كانت القائمة القديمة ترسلها.
 * دوال نقية بلا React: تُختبر في Node (tests/party-pick-266.test.mjs).
 */
import { acctNorm } from './acct-pick.js';

export const partyPickOn = (org) => !(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.partyPick === false);
export const partyPickSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), partyPick: !!on } });
export const PARTY_PICK_AR = 'البحث بالاسم في قوائم الموردين والعملاء والشركاء';
export const PARTY_PICK_HELP = 'قوائم اختيار المورد أو العميل أو الشريك تصبح خانة بحث: اكتب أي جزء من الاسم أو الرمز أو الجوال أو الرقم الضريبي فتظهر الجهات المطابقة. لا يغيّر أي بيانات.';

/** الموظف: الاسم والرمز فقط — جواله ورقم هويته قد يكونان محجوبين (v56.241 H2b) فلا يُطابَقان */
const isEmp = (p) => !!p && (p.type === 'employee' || p.rawType === 'employee' || /^emp:/.test(String(p.key || '')));
export const partyCode = (p) => (p && (p.code || p.storedCode)) || '';
export const partyVat = (p) => (p && !isEmp(p) && (p.vatNo || p.tax)) || '';
export const partyPhone = (p) => (p && !isEmp(p) && p.phone) || '';
/** أرقام الجوال: بلا مسافات أو شرطات، كي يطابق «0500 000» الرقم «0500000» */
const digits = (s) => acctNorm(s).replace(/[\s\-+()]/g, '');

/** مطابقة: كل كلمة في البحث يجب أن تظهر في الاسم أو الرمز أو الجوال أو الرقم الضريبي (بأي موضع وبأي ترتيب) */
export function partyMatch(p, q) {
  const t = acctNorm(q); if (!t) return true; if (!p) return false;
  const hay = acctNorm((p.name || '') + ' ' + partyCode(p) + ' ' + partyVat(p) + ' ' + partyPhone(p));
  const ph = digits(partyPhone(p));
  return t.split(' ').every(w => hay.includes(w) || (!!ph && /^[\d\-+()]+$/.test(w) && ph.includes(w.replace(/[\-+()]/g, ''))));
}

/** الترتيب: اسم مطابق تمامًا، ثم اسم يبدأ بالبحث، ثم كلمة في الاسم تبدأ به، ثم رمز أو جوال أو رقم ضريبي يبدأ به، ثم الباقي بترتيبه الأصلي */
export function partyRank(p, q) {
  const t = acctNorm(q); if (!t) return 9;
  const n = acctNorm(p && p.name);
  if (n === t) return 0;
  if (partyCodeHit(p, t)) return 0;   // v56.284 رقم المورد مطابق: «مورد-012» أو «12» أو «012»
  if (n.startsWith(t)) return 1;
  if (n.split(' ').some(w => w.startsWith(t))) return 2;
  const d = t.replace(/[\s\-+()]/g, '');
  if (acctNorm(partyCode(p)).startsWith(t) || (d && digits(partyPhone(p)).startsWith(d)) || acctNorm(partyVat(p)).startsWith(t)) return 3;
  return 4;
}

/** v56.266 (الخانة الواحدة للعميل): جهة مسجّلة اسمها يطابق النص المكتوب تمامًا بعد التطبيع (الهمزات والتاء المربوطة والمسافات) — وإلا null.
 *  تُستعمل كي لا يُقترح «عميل غير مسجّل» لاسم مسجّل فعلًا، وكي يُربط الاسم المكتوب كاملًا بالجهة المسجّلة. */
export function partyExact(list, text) {
  const t = acctNorm(text); if (!t) return null;
  return (list || []).find(p => p && acctNorm(p.name) === t) || null;
}

export function partyFilter(list, q, max = 60) {
  const arr = (list || []).filter(p => p && partyMatch(p, q));
  if (!acctNorm(q)) return arr.slice(0, max);
  return arr.map((p, i) => [p, partyRank(p, q), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]).slice(0, max);
}

const TYPE_AR = { supplier: 'مورد', customer: 'عميل', employee: 'موظف', other: 'أخرى' };
/** وسم النوع للعرض: النوع الإنجليزي يُترجم، والنص العربي الجاهز (كما في نموذج الإغلاق) يُعرض كما هو */
export const partyTypeAr = (p) => { const t = p && p.type; if (!t) return ''; return TYPE_AR[t] || (/[؀-ۿ]/.test(String(t)) ? String(t) : ''); };

/** مطابقة عامة على حقول يختارها الموضع (قائمة دفتر الشركاء): كل كلمة في البحث تظهر في أحد الحقول بعد التطبيع. الحقول المحجوبة يمررها الموضع فارغة. */
export function partyFieldsMatch(fields, q) {
  const t = acctNorm(q); if (!t) return true;
  const hay = acctNorm((fields || []).filter(v => v != null && v !== '').join(' '));
  return t.split(' ').every(w => hay.includes(w));
}

/* v56.284 — منتقي الموردين بالبحث (طلب عروض الأسعار): رقم الجهة المطابق تمامًا يتصدّر، وإبراز الجزء المطابق في الاسم والرقم والجوال والرقم الضريبي. عرض فقط. */
/** رقم الجهة مطابق: النص كاملًا (بعد التطبيع)، أو رقمه التسلسلي وحده («12» أو «012» ⇐ «مورد-012») */
export function partyCodeHit(p, q) {
  const c = acctNorm(partyCode(p)), t = acctNorm(q); if (!c || !t) return false;
  if (c === t) return true;
  const m = /(\d+)$/.exec(c);
  return !!m && /^\d+$/.test(t) && Number(m[1]) === Number(t);
}

/** يقسم النص إلى مقاطع [نص، مطابق؟] حسب كلمات البحث، مع تجاهل الهمزات والتشكيل والتاء المربوطة والأرقام الهندية كما في البحث نفسه.
 *  digitsOnly: للجوال — تُتجاهل المسافات والشرطات في النص الأصلي عند المطابقة. */
export function partyHl(text, q, digitsOnly) {
  const src = String(text == null ? '' : text); const t = acctNorm(q);
  if (!src || !t) return src ? [[src, false]] : [];
  // خريطة: كل حرف في النص المطبَّع ⇐ موضعه في النص الأصلي
  let norm = '', map = [];
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (digitsOnly && /[\s\-+()]/.test(ch)) continue;
    let n = /\s/.test(ch) ? ' ' : acctNorm(ch);
    if (n === ' ' && (norm === '' || norm.endsWith(' '))) continue;
    for (const c of n) { norm += c; map.push(i); }
  }
  const on = new Array(src.length).fill(false);
  const words = t.split(' ').map(w => digitsOnly ? w.replace(/[\s\-+()]/g, '') : w).filter(Boolean);
  for (const w of words) { let k = norm.indexOf(w); while (k >= 0) { for (let j = k; j < k + w.length; j++) on[map[j]] = true; k = norm.indexOf(w, k + w.length); } }
  // الحروف المحذوفة بالتطبيع (التشكيل) داخل مقطع مطابق تُلحق به كي لا يتقطّع الإبراز
  for (let i = 1; i < src.length; i++) if (!on[i] && on[i - 1] && acctNorm(src[i]) === '' && !/\s/.test(src[i])) on[i] = true;
  if (digitsOnly) for (let i = 1; i < src.length - 1; i++) if (!on[i] && /[\s\-+()]/.test(src[i])) { let a = i - 1, b = i + 1; while (b < src.length - 1 && /[\s\-+()]/.test(src[b])) b++; if (on[a] && on[b]) for (let j = i; j < b; j++) on[j] = true; }
  const out = []; for (let i = 0; i < src.length; i++) { const last = out[out.length - 1]; if (last && last[1] === on[i]) last[0] += src[i]; else out.push([src[i], on[i]]); }
  return out;
}
