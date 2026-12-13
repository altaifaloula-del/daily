/**
 * v56.223 — البحث برقم الحساب أو اسمه في قوائم اختيار الحساب (طلب المالك 2026-12-13). مفتاح للمنشأة: org.uiCfg.acctPick === true، مطفأ افتراضيًا.
 * المفتاح مطفأ ⇒ القائمة المنسدلة القديمة نفسها حرفيًا. لا مساس بالحسابات ولا القيود: اختيار الرمز فقط.
 * دوال نقية بلا React: تُختبر في Node (tests/acct-pick-223.test.mjs).
 */
export const acctPickOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.acctPick === true);
export const acctPickSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), acctPick: !!on } });
export const ACCT_PICK_AR = 'البحث في الحسابات برقمها أو اسمها';
export const ACCT_PICK_HELP = 'قوائم اختيار الحساب تصبح خانة بحث: اكتب أي جزء من رقم الحساب أو اسمه (مثل «12» أو «بنك» أو «مصروف كهر») فتظهر الحسابات المطابقة. لا يغيّر أي حساب أو قيد.';

const AR_DIG = '٠١٢٣٤٥٦٧٨٩', FA_DIG = '۰۱۲۳۴۵۶۷۸۹';
/** تطبيع للبحث: أرقام هندية/فارسية ← لاتينية، حذف التشكيل والتطويل، توحيد الألف والياء والتاء المربوطة، وحروف صغيرة */
export function acctNorm(s) {
  return String(s == null ? '' : s)
    .replace(/[٠-٩]/g, d => String(AR_DIG.indexOf(d))).replace(/[۰-۹]/g, d => String(FA_DIG.indexOf(d)))
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
/** مطابقة بأي جزء من الكلمة: كل كلمة في البحث يجب أن تظهر في «الرقم الاسم» (بأي موضع) */
export function acctMatch(a, q) {
  const t = acctNorm(q); if (!t) return true;
  const hay = acctNorm(((a && a.code) || '') + ' ' + ((a && a.name) || ''));
  return t.split(' ').every(w => hay.includes(w));
}
/** ترتيب النتائج: الرقم الذي يبدأ بالبحث أولًا، ثم ما يبدأ اسمه به، ثم الباقي بترتيبه الأصلي */
export function acctFilter(list, q, max = 60) {
  const t = acctNorm(q); const arr = (list || []).filter(a => a && acctMatch(a, q));
  if (!t) return arr.slice(0, max);
  const rank = (a) => acctNorm(a.code).startsWith(t) ? 0 : acctNorm(a.name).startsWith(t) ? 1 : 2;
  return arr.map((a, i) => [a, rank(a), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]).slice(0, max);
}
