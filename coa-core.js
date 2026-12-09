/* v56.139 — رموز بنود المصروفات الثابتة (COA-06)، وتعارض الرموز (COA-10)، وطلبات الحسابات (COA-08). دوال نقية. */
const ACC = /^(1401|51\d{2,3})$/;
export const catIsAdv = (c) => /سلف|مسحوبات/.test((c && c.n) || '');
/** رمز حساب البند: الثابت c.acc إن وُجد، وإلا من الاسم والترتيب كما كان */
export const catAccCode = (c, i) => c && ACC.test(String(c.acc || '')) ? String(c.acc) : catIsAdv(c) ? '1401' : '51' + String(i + 1).padStart(2, '0');
export const catsFrozen = (cats) => (cats || []).length > 0 && cats.every(c => c && ACC.test(String(c.acc || '')));
export const freezeCats = (cats) => (cats || []).map((c, i) => ({ ...c, acc: catAccCode(c, i) }));
/** أول رمز حر في 5101–5197. used: كل رمز في الدليل أو في قيد سابق */
export function nextCatCode(cats, used) {
  const u = new Set([...(used || [])].map(String)); (cats || []).forEach((c, i) => u.add(catAccCode(c, i))); ['5150', '5198', '5199'].forEach(c => u.add(c));
  for (let n = 5101; n <= 5197; n++) if (!u.has(String(n))) return String(n);
  return '';
}
const DYN = new Set(['تصنيفات مصروفات الوردية', 'خزينة الفرع', 'تحصيلات الشبكة والتحويل بالفرع', 'نقدٌ غادر الفرع للرئيسي ولم يُستلَم بعد']);
/** رموز متعارضة: حساب مخصّص يحل محله حساب تولّده المنصة (بنوع مختلف، أو لبند/فرع/تطبيق/مستودع)، أو رمز مولّد مرتين. accounts = buildAccounting(org, {}).accounts */
export function coaClashes(org, accounts) {
  const out = new Map(), by = {}, cust = {};
  ((org && org.customAccounts) || []).forEach(c => { if (c && c.code != null && !cust[c.code]) cust[c.code] = c; });
  (accounts || []).forEach(a => { const c = String(a.code); if (by[c]) out.set(c, [by[c].name, a.name]); else by[c] = a; });
  Object.values(cust).forEach(c => { const a = by[String(c.code)]; if (a && !a.custom && (a.kind !== (c.kind || 'exp') || a.appId || a.whId || DYN.has(a.link))) out.set(String(c.code), [c.name, a.name]); });
  return out;
}
/** أول تعارض جديد في next لم يكن في prev — رسالة أو '' */
export function coaClashMsg(prev, next) {
  for (const [c, [x, y]] of next) if (!prev.has(c)) return 'لم يُحفظ: الرمز ' + c + ' سيجمع حسابين: «' + x + '» و«' + y + '». ثبّت رموز البنود أو التطبيقات أو الفروع أولًا، أو اختر رمزًا آخر';
  return '';
}
/** حالة الطلب: الحساب الموجود بمعرّف الطلب يغلب حقل الحالة (الاعتماد = كتابة المسؤول في الدليل) */
export const coaReqState = (org, r) => ((org && org.customAccounts) || []).some(a => a && a.req && a.req === r.id) ? 'ok' : r.st === 'no' ? 'no' : 'pending';
/** خطأ طلب أو حساب جديد، أو '' */
export function coaNewErr({ code, name, kind, reason }, accounts, pending, needReason) {
  if (!String(code || '').trim() || !String(name || '').trim()) return 'أدخل رمز الحساب واسمه';
  if (!/^[0-9A-Za-z-]{2,12}$/.test(code)) return 'الرمز: أرقام أو أحرف إنجليزية (2–12)';
  if (!['asset', 'liab', 'equity', 'rev', 'exp'].includes(kind)) return 'اختر نوع الحساب';
  if ((accounts || []).some(a => !a.susp && a.code === code)) return 'الرمز مستعمل في الدليل — اختر رمزًا آخر';
  if ((pending || []).some(r => r.code === code)) return 'يوجد طلب معلّق بهذا الرمز';
  if (needReason && String(reason || '').trim().length < 5) return 'اكتب سبب الحاجة إلى الحساب';
  return '';
}
