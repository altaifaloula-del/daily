/**
 * v56.365 — قالب منشأة جديدة (المرحلة 2 من خطة «نسخة مستقلة لكل منشأة»، طلب المالك «ثم التالي»).
 * تصدير «تعريفات» عامة من منشأة إلى ملف، واستيرادها في نسخة منشأة أخرى (مشروع Firebase آخر) — حتى تبدأ المنشأة الجديدة
 * بالرموز نفسها (شرط التقرير الموحّد لاحقًا).
 * التعريفات فقط: الحسابات المضافة وتصنيفها، بنود المصروف، التصنيفات، تطبيقات التوصيل، الأقسام والوظائف.
 * لا يُنقل أي مفتاح تشغيل ولا سياسة (الدليل المتقدم، نهاية الخدمة، الإجازات، الدوام، العمولات، الترقيم)، ولا بيانات منشأة
 * ولا فروع ولا موظفين ولا مستخدمين ولا أطراف ولا حركة ولا أرصدة. لكل مفتاح قائمة سماح بالحقول.
 * الاستيراد إضافة فقط: الموجود يبقى كما هو، والتعارض يُعرض ولا يُستورد، والتصنيف لا يُضاف إلا لرمز أضافه القالب نفسه.
 * مراجعة v56.365: رئيس المحاسبين + مدقق الأمن (مشروط ← هذه الصيغة).
 */
import { catAccCode, freezeCats } from './coa-core.js';
import { appAccCode, freezeAppCodes } from './delivery-core.js';

export const TPL_KIND = 'mq-entity-template';
export const TPL_V = 1;
export const TPL_MAX_BYTES = 2 * 1024 * 1024;
export const TPL_PARTS = Object.freeze([
  { id: 'coa', ar: 'الحسابات المضافة للدليل وتصنيفها', keys: ['customAccounts', 'accCls', 'costClass'] },
  { id: 'cats', ar: 'بنود المصروف والتصنيفات وتطبيقات التوصيل', keys: ['expenseCats', 'catList', 'deliveryApps'] },
  { id: 'hr', ar: 'الأقسام والوظائف', keys: ['departments', 'positions'] }
]);
export const TPL_KEY_AR = Object.freeze({ customAccounts: 'الحسابات المضافة للدليل', accCls: 'تصنيف الحسابات (مشتريات/مصروف/أصول)', costClass: 'تصنيف التكلفة (ثابتة/متغيرة)',
  expenseCats: 'بنود المصروف', catList: 'التصنيفات', deliveryApps: 'تطبيقات التوصيل', departments: 'الأقسام', positions: 'الوظائف' });

const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const PART_IX = new Map(TPL_PARTS.map(p => [p.id, p]));
const KINDS = ['asset', 'liab', 'equity', 'rev', 'exp'];
const CODE_RX = /^[0-9A-Za-z-]{2,12}$/;
const ID_RX = /^[0-9A-Za-z_-]{1,60}$/;
const CLS_OK = { accCls: ['pur', 'exp', 'asset'], costClass: ['fixed', 'variable'] };
const str = (v, n = 200) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : '';   // ومحارف الاتجاه الخفية

/* قائمة سماح لكل مفتاح: دالة تعيد عنصرًا نظيفًا أو null (يُسقط) */
const ITEM = {
  customAccounts: (x) => { const code = str(x.code, 12), name = str(x.name, 120), kind = str(x.kind, 10);
    return CODE_RX.test(code) && name && KINDS.includes(kind) ? { code, name, kind } : null; },
  expenseCats: (x) => { const id = str(x.id, 60), n = str(x.n, 120), acc = str(x.acc, 12);
    return ID_RX.test(id) && n && /^(1401|51\d{2,3})$/.test(acc) ? { id, n, acc, taxable: x.taxable === true } : null; },
  catList: (x) => { const id = str(x.id, 60), name = str(x.name, 120), f = str(x.for, 10);
    return ID_RX.test(id) && name ? { id, name, for: ['inv', 'exp', 'both'].includes(f) ? f : 'both' } : null; },
  deliveryApps: (x) => { const id = str(x.id, 60), n = str(x.n, 120), acc = str(x.acc, 12);
    return ID_RX.test(id) && n && /^13(0[1-9]|[1-6]\d|7\d)$/.test(acc) ? { id, n, acc } : null; },
  departments: (x) => { const id = str(x.id, 60), name = str(x.name, 120);
    return ID_RX.test(id) && name ? { id, name, active: x.active !== false } : null; },
  positions: (x) => { const id = str(x.id, 60), title = str(x.title, 120); if (!ID_RX.test(id) || !title) return null;
    const dep = str(x.departmentId, 60); const o = { id, title, departmentId: ID_RX.test(dep) ? dep : '', active: x.active !== false };
    ['code', 'grade', 'level'].forEach(k => { o[k] = str(x[k], 40); });
    ['reportsToId', 'backupPositionId'].forEach(k => { const v = str(x[k], 60); o[k] = ID_RX.test(v) ? v : ''; });   // معرّفات وظائف لا أشخاص
    ['summary', 'duties', 'qualifications', 'competencies', 'authorities', 'restrictions'].forEach(k => { o[k] = str(x[k], 2000); });
    return o; }
};
const ARR_MAX = 2000;
const cleanArr = (k, v) => (Array.isArray(v) ? v : []).slice(0, ARR_MAX).filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(ITEM[k]).filter(Boolean);
const cleanMap = (k, v) => { const o = {}; if (!v || typeof v !== 'object' || Array.isArray(v)) return o;
  Object.keys(v).slice(0, ARR_MAX).forEach(c => { if (CODE_RX.test(c) && CLS_OK[k].includes(v[c])) o[c] = v[c]; }); return o; };
/** تنظيف قيمة مفتاح بقائمة السماح (مصفوفة عناصر نظيفة أو خريطة تصنيف) — undefined لمفتاح غير مسموح */
export const tplClean = (k, v) => hasOwn(ITEM, k) ? cleanArr(k, v) : hasOwn(CLS_OK, k) ? cleanMap(k, v) : undefined;

/** يبني القالب من إعدادات المنشأة الحالية للأجزاء المختارة — دالة نقية. رموز البنود والتطبيقات تُثبَّت قبل التصدير */
export function tplBuild(org, partIds, meta = {}) {
  const src = { ...(org || {}), expenseCats: freezeCats((org && org.expenseCats) || []), deliveryApps: freezeAppCodes((org && org.deliveryApps) || []) };
  const parts = {};
  (partIds || []).filter(id => PART_IX.has(id)).forEach(id => { const o = {};
    PART_IX.get(id).keys.forEach(k => { o[k] = tplClean(k, src[k]); });
    parts[id] = o; });
  return { kind: TPL_KIND, v: TPL_V, ver: str(meta.ver, 20), from: str(meta.from, 40), at: str(meta.at, 30), parts };
}

/** يقرأ ملف القالب ويتحقق منه — يعيد { tpl } أو { error } ولا يرمي استثناءً */
export function tplParse(text) {
  const s = String(text == null ? '' : text);
  if (s.length > TPL_MAX_BYTES) return { error: 'الملف أكبر من الحد المسموح (2 ميغابايت)' };
  let j; try { j = JSON.parse(s); } catch { return { error: 'الملف ليس قالب منشأة صالحًا' }; }
  if (!j || typeof j !== 'object' || j.kind !== TPL_KIND) return { error: 'الملف ليس قالب منشأة من مُكتسَب' };
  if (j.v !== TPL_V) return { error: 'إصدار القالب غير مدعوم' };
  if (!j.parts || typeof j.parts !== 'object' || Array.isArray(j.parts)) return { error: 'القالب فارغ' };
  const parts = {};
  for (const id of Object.keys(j.parts)) { if (!PART_IX.has(id)) continue; const o = j.parts[id]; if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    const q = {}; PART_IX.get(id).keys.forEach(k => { if (hasOwn(o, k)) q[k] = tplClean(k, o[k]); }); parts[id] = q; }
  if (!Object.keys(parts).length) return { error: 'لا يوجد في القالب جزء معروف' };
  return { tpl: { kind: TPL_KIND, v: TPL_V, ver: str(j.ver, 20), from: str(j.from, 40), at: str(j.at, 30), parts } };
}

/** المعرّفات المذكورة في الحركات السابقة التي يوجّهها الدفتر بالمعرّف (الإغلاقات: deliverySales[].appId وexpenses[].categoryId، وتسويات التطبيقات)
 *  — بند أو تطبيق حُذف من الإعداد وبقيت حركاته لا يُعاد بمعرّفه، حتى لا تنتقل حركاته القديمة من 1399/5199 إلى رمز جديد بلا قيد. دالة نقية بلا سقف عدد */
export function tplHistoryIds(ops) { const ids = new Set();
  const walk = (v, d) => { if (!v || typeof v !== 'object' || d > 6) return;
    if (Array.isArray(v)) { v.forEach(x => walk(x, d + 1)); return; }
    for (const k of Object.keys(v)) { const x = v[k]; if ((k === 'appId' || k === 'categoryId') && (typeof x === 'string' || typeof x === 'number')) ids.add(String(x)); else if (x && typeof x === 'object') walk(x, d + 1); } };
  walk((ops && ops.closings) || [], 0); walk((ops && ops.appSettlements) || [], 0); return ids; }

/**
 * خطة الاستيراد (إضافة فقط) — دالة نقية. ctx = { accounts(org) → [{code,name,kind,custom}], clashes(org, accounts) → Map }
 * histIds: معرّفات في الحركات السابقة، histCodes: رموز في قيود سابقة غير معرّفة في الدليل (unknownCodes)، refs(code) → مواضع استعمال الرمز
 * في المستندات (acctRefs) — كلها تعارض. histErr: تعذّر فحص السجل ← يوقف الاستيراد (لا يُفتح عند الشك).
 * (في الواجهة: buildAccounting(o,{}).accounts وcoaClashes). يعيد
 * { rows:[{part,key,add,same,conflict}], conflicts:[{key,id,why}], added:[رموز], blocked, total, apply(d) }
 */
export function tplPlan(org, tpl, partIds, ctx = {}) {
  const o = org || {}; const ids = (partIds || []).filter(id => PART_IX.has(id) && tpl && tpl.parts && hasOwn(tpl.parts, id));
  const accs = ctx.accounts ? (ctx.accounts(o) || []) : []; const sysCode = new Map(accs.filter(a => !a.custom).map(a => [String(a.code), a]));
  const usedCodes = new Set(accs.map(a => String(a.code)));
  const bankRefs = new Set((o.branches || []).map(b => b && b.bankAcc).filter(Boolean).map(String));
  const custIx = new Map((o.customAccounts || []).filter(c => c && c.code != null).map(c => [String(c.code), c]));
  const histIds = ctx.histIds || new Set(), histCodes = ctx.histCodes || new Set();
  const inDocs = (c) => { if (histCodes.has(c)) return true; if (!ctx.refs) return false; try { return (ctx.refs(c) || []).length > 0; } catch { return true; } };
  const rows = [], conflicts = [], patch = {}, addedCodes = new Set();
  const srcOf = (k) => { for (const id of ids) if (PART_IX.get(id).keys.includes(k) && hasOwn(tpl.parts[id], k)) return { part: id, v: tpl.parts[id][k] || [] }; return null; };
  const row = (part, key) => { const r = { part, key, add: 0, same: 0, conflict: 0 }; rows.push(r); return r; };
  const clash = (r, key, id, why) => { r.conflict++; if (conflicts.length < 200) conflicts.push({ key, id: String(id), why }); };

  // ١) الحسابات المضافة
  const sA = srcOf('customAccounts');
  if (sA) { const r = row(sA.part, 'customAccounts'); const add = [];
    sA.v.forEach(a => { const c = a.code; const cur = custIx.get(c);
      if (cur) { if ((cur.kind || 'exp') === a.kind && String(cur.name || '').trim() === a.name) r.same++; else clash(r, 'customAccounts', c, 'الرمز موجود هنا باسم أو نوع مختلف: «' + str(cur.name, 60) + '»'); return; }
      if (sysCode.has(c)) { clash(r, 'customAccounts', c, 'الرمز تستعمله المنصة هنا: «' + str(sysCode.get(c).name, 60) + '»'); return; }
      if (bankRefs.has(c)) { clash(r, 'customAccounts', c, 'الرمز مربوط ببنك فرع هنا'); return; }
      if (inDocs(c)) { clash(r, 'customAccounts', c, 'الرمز مذكور في مستندات أو قيود سابقة هنا — يُعرَّف يدويًا بقرار'); return; }
      if (addedCodes.has(c)) return;
      add.push(a); addedCodes.add(c); r.add++; });
    if (add.length) patch.customAccounts = { by: 'code', add }; }
  // ٢) بنود المصروف وتطبيقات التوصيل: الرمز الثابت من المصدر؛ البند الموجود بمعرّفه يبقى، ويُذكر إن اختلف رمزه
  [['expenseCats', catAccCode], ['deliveryApps', appAccCode]].forEach(([k, codeAt]) => { const s = srcOf(k); if (!s) return; const r = row(s.part, k); const add = [];
    const curIx = new Map((o[k] || []).map((x, i) => [x && x.id, codeAt(x, i)]));
    s.v.forEach(x => { if (curIx.has(x.id)) { const tc = curIx.get(x.id); if (tc === x.acc) r.same++; else clash(r, k, x.n, 'موجود هنا برمز ' + tc + ' بدل ' + x.acc); return; }
      if (histIds.has(String(x.id))) { clash(r, k, x.n, 'له حركات سابقة هنا وقد حُذف من الإعداد — يُعاد يدويًا بقرار'); return; }
      if (usedCodes.has(x.acc) || addedCodes.has(x.acc) || inDocs(x.acc)) { clash(r, k, x.n, 'الرمز ' + x.acc + ' مستعمل هنا'); return; }
      add.push(x); addedCodes.add(x.acc); r.add++; });
    if (add.length) patch[k] = { by: 'id', add, freeze: k }; });
  // ٣) تعريفات بلا رموز: تُضاف بمعرّفها إن لم تكن موجودة
  ['catList', 'departments', 'positions'].forEach(k => { const s = srcOf(k); if (!s) return; const r = row(s.part, k);
    const have = new Set((o[k] || []).map(x => x && x.id)); const add = s.v.filter(x => { if (have.has(x.id)) { r.same++; return false; } have.add(x.id); r.add++; return true; });
    if (add.length) patch[k] = { by: 'id', add }; });
  // ٤) التصنيف: للرموز التي أضافها هذا القالب فقط — تصنيف حساب موجود قرار هذه المنشأة
  ['accCls', 'costClass'].forEach(k => { const s = srcOf(k); if (!s) return; const r = row(s.part, k); const cur = o[k] || {}; const add = {}; const v = s.v || {};
    Object.keys(v).forEach(c => { if (hasOwn(cur, c)) { if (cur[c] === v[c]) r.same++; else clash(r, k, c, 'مصنّف هنا بشكل مختلف'); return; }
      if (!addedCodes.has(c)) { if (usedCodes.has(c) || custIx.has(c)) clash(r, k, c, 'تصنيف حساب موجود هنا — يُقرَّر في هذه المنشأة'); return; }
      add[c] = v[c]; r.add++; });
    if (Object.keys(add).length) patch[k] = { merge: add }; });

  const apply = (d) => { const n = { ...(d || {}) };
    Object.entries(patch).forEach(([k, p]) => {
      if (p.merge) { const c = n[k] && typeof n[k] === 'object' ? n[k] : {}; const m = { ...c }; Object.entries(p.merge).forEach(([a, b]) => { if (!hasOwn(m, a)) m[a] = b; }); n[k] = m; return; }
      let base = Array.isArray(n[k]) ? n[k] : [];
      if (p.freeze === 'expenseCats') base = freezeCats(base); else if (p.freeze === 'deliveryApps') base = freezeAppCodes(base);   // تثبيت رموز الموجود كما هي قبل الإلحاق حتى لا يتغير رمز قائم
      const have = new Set(base.map(x => x && String(x[p.by]))); n[k] = [...base, ...p.add.filter(x => !have.has(String(x[p.by])))];
    });
    return n; };
  // ٥) فحص الرموز على النتيجة: أي تعارض جديد يوقف الاستيراد كله (الحارس المركزي سيرفضه أصلًا)
  let blocked = ctx.histErr ? 'تعذّر فحص الحركات السابقة' : '';
  if (!blocked && ctx.accounts && ctx.clashes && Object.keys(patch).length) { try {
    const before = ctx.clashes(o, accs); const next = apply(o); const after = ctx.clashes(next, ctx.accounts(next) || []);
    for (const [c, pair] of after) if (!before.has(c)) { blocked = 'الرمز ' + c + ' سيجمع حسابين: «' + str(pair[0], 60) + '» و«' + str(pair[1], 60) + '»'; break; }
  } catch { blocked = 'تعذّر فحص الرموز'; } }
  return { rows, conflicts, added: [...addedCodes], blocked, total: blocked ? 0 : rows.reduce((s, r) => s + r.add, 0), apply: blocked ? (d) => d : apply };
}
