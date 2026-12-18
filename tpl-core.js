/**
 * v56.365 — قالب منشأة جديدة (المرحلة 2 من خطة «نسخة مستقلة لكل منشأة»، طلب المالك 2026-12-19 «ثم التالي»).
 * تصدير إعدادات عامة من منشأة إلى ملف، واستيرادها في نسخة منشأة أخرى (مشروع Firebase آخر) — حتى تبدأ المنشأة الجديدة
 * بدليل الحسابات نفسه (شرط التقرير الموحّد لاحقًا) وبنود المصروف والتصنيفات وسياسات الموارد البشرية.
 * قائمة سماح ثابتة: لا بيانات منشأة (الاسم والسجل والرقم الضريبي)، ولا فروع ولا موظفين ولا مستخدمين ولا موردين ولا عملاء،
 * ولا أي حركة أو قيد أو رصيد، ولا إعدادات الفوترة الإلكترونية أو التأمينات (أرقام خاصة بكل منشأة).
 * الاستيراد إضافة فقط: لا يستبدل قيمة موجودة ولا يحذف شيئًا؛ الإعداد الموجود يبقى كما هو ويُذكر في المعاينة أنه تُخطّي.
 */
export const TPL_KIND = 'mq-entity-template';
export const TPL_V = 1;
export const TPL_MAX_BYTES = 2 * 1024 * 1024;
export const TPL_PARTS = Object.freeze([
  { id: 'coa', ar: 'دليل الحسابات وتصنيفه', keys: ['customAccounts', 'coaV2', 'accCls', 'costClass'] },
  { id: 'cats', ar: 'بنود المصروف والتصنيفات وتطبيقات التوصيل', keys: ['expenseCats', 'catList', 'deliveryApps'] },
  { id: 'hr', ar: 'الأقسام والوظائف وسياسات الموارد البشرية', keys: ['departments', 'positions', 'hrPolicies', 'leaveCfg', 'eosCfg', 'laborCfg', 'trainingPrograms', 'roleKpis', 'pointsRules', 'rewardTiers', 'kpiTargets'] }
]);   // الترقيم لا يُنسخ: تشغيله يحتاج رموز الفروع، فيُشغَّل في كل منشأة من بطاقته
export const TPL_KEY_AR = Object.freeze({ customAccounts: 'الحسابات المضافة للدليل', coaV2: 'الدليل المتقدم', accCls: 'تصنيف الحسابات (مشتريات/مصروف)', costClass: 'تصنيف التكلفة (ثابتة/متغيرة)',
  expenseCats: 'بنود المصروف', catList: 'التصنيفات', deliveryApps: 'تطبيقات التوصيل', departments: 'الأقسام', positions: 'الوظائف', hrPolicies: 'سياسات الموارد البشرية',
  leaveCfg: 'إعداد الإجازات', eosCfg: 'إعداد نهاية الخدمة', laborCfg: 'إعداد العمل والدوام', trainingPrograms: 'برامج التدريب', roleKpis: 'مؤشرات الأداء للأدوار',
  pointsRules: 'قواعد النقاط', rewardTiers: 'مستويات المكافآت', kpiTargets: 'مستهدفات الأداء' });
const PART_IX = Object.fromEntries(TPL_PARTS.map(p => [p.id, p]));
const ALL_KEYS = new Set(TPL_PARTS.flatMap(p => p.keys));
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// حقول تخص منشأة بعينها تُحذف من أي عنصر (ميزانية، طلب داخلي، أشخاص، فروع)
const DROP_FIELDS = new Set(['req', 'budgetLimitMonthly', 'managerId', 'managerEmpId', 'empId', 'employeeId', 'userId', 'branchId', 'branchIds', 'by', 'at', 'mizanBatch', 'importBatch']);

/** نسخ نظيف بعمق محدود: لا مفاتيح خطرة، نصوص بلا رموز تحكم وبطول محدود */
export function tplClean(v, depth = 0) {
  if (depth > 8) return undefined;
  if (v == null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 500);
  if (Array.isArray(v)) return v.slice(0, 5000).map(x => tplClean(x, depth + 1)).filter(x => x !== undefined);
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { if (BAD_KEYS.has(k) || k.length > 80) continue; const c = tplClean(x, depth + 1); if (c !== undefined) o[k] = c; } return o; }
  return undefined;
}
const dropFields = (x) => { if (!x || typeof x !== 'object' || Array.isArray(x)) return x; const o = {}; for (const [k, v] of Object.entries(x)) if (!DROP_FIELDS.has(k)) o[k] = v; return o; };
const prep = (k, v) => { const c = tplClean(v); if (Array.isArray(c)) return c.map(dropFields); return c; };

/** يبني القالب من إعدادات المنشأة الحالية للأجزاء المختارة — دالة نقية */
export function tplBuild(org, partIds, meta = {}) {
  const parts = {};
  (partIds || []).filter(id => PART_IX[id]).forEach(id => { const o = {};
    PART_IX[id].keys.forEach(k => { const v = org && org[k]; if (v == null) return; const c = prep(k, v); if (c !== undefined) o[k] = c; });
    parts[id] = o; });
  return { kind: TPL_KIND, v: TPL_V, ver: String(meta.ver || ''), from: String(meta.from || ''), at: String(meta.at || ''), parts };
}

/** يقرأ ملف القالب ويتحقق منه — يعيد { tpl } أو { error } */
export function tplParse(text) {
  const s = String(text == null ? '' : text);
  if (s.length > TPL_MAX_BYTES) return { error: 'الملف أكبر من الحد المسموح (2 ميغابايت)' };
  let j; try { j = JSON.parse(s); } catch { return { error: 'الملف ليس قالب منشأة صالحًا' }; }
  if (!j || j.kind !== TPL_KIND) return { error: 'الملف ليس قالب منشأة من مُكتسَب' };
  if (j.v !== TPL_V) return { error: 'إصدار القالب غير مدعوم' };
  if (!j.parts || typeof j.parts !== 'object') return { error: 'القالب فارغ' };
  const parts = {};
  for (const [id, o] of Object.entries(j.parts)) { if (!PART_IX[id] || !o || typeof o !== 'object') continue; const q = {};
    for (const [k, v] of Object.entries(o)) if (PART_IX[id].keys.includes(k) && ALL_KEYS.has(k)) { const c = prep(k, v); if (c !== undefined) q[k] = c; }
    parts[id] = q; }
  if (!Object.keys(parts).length) return { error: 'لا يوجد في القالب جزء معروف' };
  return { tpl: { kind: TPL_KIND, v: TPL_V, ver: String(j.ver || '').slice(0, 20), from: String(j.from || '').slice(0, 40), at: String(j.at || '').slice(0, 30), parts } };
}

const keyOf = (k, x) => { if (!x || typeof x !== 'object') return JSON.stringify(x);
  if (k === 'customAccounts') return 'c:' + String(x.code || '');
  return x.id != null ? 'i:' + x.id : x.code != null ? 'c:' + x.code : x.role != null ? 'r:' + x.role : 'n:' + String(x.name || ''); };
const isEmpty = (v) => v == null || (Array.isArray(v) ? v.length === 0 : typeof v === 'object' ? Object.keys(v).length === 0 : false);

/** خطة الاستيراد (إضافة فقط): لكل مفتاح كم يُضاف وكم يُتخطّى، ودالة تطبّقها على المستند — دالة نقية */
export function tplPlan(org, tpl, partIds) {
  const rows = []; const patch = {};
  (partIds || []).filter(id => tpl && tpl.parts && tpl.parts[id]).forEach(id => {
    Object.entries(tpl.parts[id]).forEach(([k, v]) => {
      const cur = org ? org[k] : undefined;
      if (Array.isArray(v)) {
        const have = new Set((Array.isArray(cur) ? cur : []).map(x => keyOf(k, x)));
        const add = v.filter(x => { const kk = keyOf(k, x); if (have.has(kk)) return false; have.add(kk); return true; });
        rows.push({ part: id, key: k, add: add.length, skip: v.length - add.length });
        if (add.length) patch[k] = { mode: 'append', add };
      } else if (v && typeof v === 'object' && ['accCls', 'costClass'].includes(k)) {
        const c = cur && typeof cur === 'object' ? cur : {}; const add = {}; let skip = 0;
        Object.entries(v).forEach(([a, b]) => { if (Object.prototype.hasOwnProperty.call(c, a)) skip++; else add[a] = b; });
        rows.push({ part: id, key: k, add: Object.keys(add).length, skip });
        if (Object.keys(add).length) patch[k] = { mode: 'merge', add };
      } else {
        const take = isEmpty(cur) && !isEmpty(v);
        rows.push({ part: id, key: k, add: take ? 1 : 0, skip: take ? 0 : 1 });
        if (take) patch[k] = { mode: 'set', value: v };
      }
    });
  });
  const apply = (d) => { const n = { ...d };
    Object.entries(patch).forEach(([k, p]) => {
      if (p.mode === 'append') { const have = new Set((Array.isArray(n[k]) ? n[k] : []).map(x => keyOf(k, x))); n[k] = [...(Array.isArray(n[k]) ? n[k] : []), ...p.add.filter(x => !have.has(keyOf(k, x)))]; }
      else if (p.mode === 'merge') { const c = n[k] && typeof n[k] === 'object' ? n[k] : {}; const m = { ...c }; Object.entries(p.add).forEach(([a, b]) => { if (!Object.prototype.hasOwnProperty.call(m, a)) m[a] = b; }); n[k] = m; }
      else if (p.mode === 'set') { if (isEmpty(n[k])) n[k] = p.value; }
    });
    return n; };
  return { rows, total: rows.reduce((s, r) => s + r.add, 0), apply };
}
