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
