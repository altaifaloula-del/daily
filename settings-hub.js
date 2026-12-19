/* v56.362 — شاشات الإعدادات بالنموذج «ب» (اختيار المالك 2026-12-18): صفحة إعدادات رئيسية ببطاقات وبحث، ولوحة إعدادات التطبيق
   أوسع بتبويبات وبحث وتصفية «المفعّل» و«المتغيّر عن الافتراضي».
   • عرض وتنظيم فقط: كل بند يقرأ ويكتب مفتاح المنشأة نفسه بالمكوّن نفسه وبوسم التدقيق نفسه — لا نقل بيانات ولا منطق محاسبي ولا صلاحية جديدة.
   • مُفعّل للجميع بطلب المالك الصريح («نفذ التوصية»)؛ org.uiCfg.setHub=false يعيد الشكل السابق كما كان.
   دوال نقية بلا React — تُختبر في tests/settings-hub-362.test.mjs. */

export const shOn = (org) => !(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.setHub === false);
export const shSet = (org, on) => {
  const u = (org && org.uiCfg && typeof org.uiCfg === 'object') ? org.uiCfg : {};
  const n = { ...u }; if (on) delete n.setHub; else n.setHub = false;
  return { ...org, uiCfg: n };
};

/** القيمة الافتراضية للبند: المفتاح بـ def، والبطاقة من نص افتراضيها («مُفعّل…» أو «النسخ مُفعّل…»)، وغير ذلك مُطفأ */
export const apsDefOn = (it) => {
  if (!it) return false;
  if (it.type === 'toggle') return it.def === true;
  return /^(مُفعّل|مفعل|النسخ مُفعّل)/.test(String(it.defAr || '').trim());
};
/** الحالة الحالية: true/false لبند له قراءة، وnull لبند بلا حالة (رابط أو بطاقة بلا قراءة) — والخطأ في القراءة لا يُسقط اللوحة */
export const apsCurOf = (it, org) => {
  if (!it || typeof it.get !== 'function') return null;
  try { return !!it.get(org); } catch { return null; }
};
export const apsChanged = (it, org) => { const c = apsCurOf(it, org); return c !== null && c !== apsDefOn(it); };

/** تطبيع عربي للبحث: بلا تشكيل ولا تطويل، والهمزات ألفًا، والتاء المربوطة هاءً، والألف المقصورة ياءً */
export const apsNorm = (s) => String(s == null ? '' : s).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
/** جذع تقريبي لكلمة البحث: بلا «ال» و«بال/وال» في أولها، وبلا «ات/ه/ين/ون» في آخرها — «الموازنة» تجد «الموازنات» */
export const apsStem = (w) => {
  let x = String(w || '');
  if (x.length > 4) x = x.replace(/^(وال|بال|فال|كال|ال)/, '');
  if (x.length > 4) x = x.replace(/(ات|ين|ون|ه)$/, '');
  return x;
};
/** كل كلمات البحث (بجذعها) موجودة في العنوان أو الشرح أو الاسم الإنجليزي */
export const apsMatch = (it, q) => {
  const w = apsNorm(q).split(' ').filter(Boolean).map(apsStem); if (!w.length) return true;
  const h = apsNorm([it && it.ar, it && it.en, it && it.help].join(' '));
  return w.every(x => h.includes(x));
};
/** التصفية: all | on (المفعّل) | changed (المتغيّر عن الافتراضي) */
export const APS_FILTERS = [{ id: 'all', ar: 'الكل', en: 'All' }, { id: 'on', ar: 'المفعّل', en: 'On' }, { id: 'changed', ar: 'المتغيّر عن الافتراضي', en: 'Changed from default' }];
export const apsPass = (it, org, q, f) => {
  if (!apsMatch(it, q)) return false;
  if (f === 'on') return apsCurOf(it, org) === true;
  if (f === 'changed') return apsChanged(it, org);
  return true;
};

/* تقسيم «عام» في المالية والمحاسبة (50 بندًا في قسم واحد) إلى مجموعات بالموضوع — ترتيب ثابت، والبند غير المذكور يبقى في «عام».
   بنود الموارد البشرية الأربعة مسجّلة اليوم في المالية؛ تُجمع تحت عنوان صريح إلى أن يقرر المالك نقلها (نقلها يغيّر وسم التدقيق). */
export const APS_SUB = {
  acct: { general: [
    { id: 'tax', ar: 'الضريبة والفترات', en: 'Tax & periods', keys: ['taxCfg', 'periodLock', 'openingBalances', 'ccAlloc', 'taxPlus', 'zakatJe', 'subledgerChk', 'priorFix', 'vatLockV2'] },
    { id: 'bank', ar: 'البنك والسندات', en: 'Bank & vouchers', keys: ['chequeV', 'stmtLink', 'stmtRulesV', 'cvCopy', 'docPlus', 'autoRev', 'printFix', 'bankRecV2'] },
    { id: 'ap', ar: 'الموردون والمدفوعات', en: 'Suppliers & payments', keys: ['apAgeDue', 'payVoid', 'payRun', 'apAdvV', 'apApprV', 'apDraftV', 'budAlert'] },
    { id: 'ar', ar: 'المبيعات والعملاء', en: 'Sales & customers', keys: ['arAdvV', 'siItems', 'siItemsNeg', 'soFlow', 'soAdv', 'loyV2'] },
    { id: 'bud', ar: 'الموازنات', en: 'Budgets', keys: ['budgetV', 'budPlus', 'budFlex', 'budXl'] },
    { id: 'fa', ar: 'الأصول والمخصصات', en: 'Assets & provisions', keys: ['faRev', 'faCat', 'faTrade', 'faCwip', 'invNrv', 'leasePp', 'prepaid', 'reserveV'] },
    { id: 'fs', ar: 'القوائم والرقابة', en: 'Statements & control', keys: ['fsNotesV', 'relParty', 'ndPack', 'mrBooks', 'coEnt', 'icCtl'] },
  ] },
  // v56.373: بنود الموظفين الخمسة نُقلت من المالية إلى الموارد البشرية (قرار المالك) — وتُجمع هنا بالموضوع
  hr: { general: [
    { id: 'pay', ar: 'الرواتب والتأمينات', en: 'Payroll & GOSI', keys: ['gosiCfg', 'payrollCfg', 'payrollNeg', 'ticketsV'] },
    { id: 'comp', ar: 'الامتثال والحضور', en: 'Compliance & attendance', keys: ['hrHealth', 'hrProb', 'hrSaudi', 'hrHours', 'lateRet'] },
  ] },
};
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** تبويبات اللوحة من الأقسام المجمّعة (apsGroup): القسم الذي له تقسيم يصير تبويبًا لكل مجموعة غير فارغة، والباقي تبويب للقسم.
   كل تبويب: { id, ar, en, items } — بالترتيب الثابت للأقسام، ولا تبويب فارغ. */
export function apsTabs(appId, groups) {
  const sub = own(APS_SUB, appId) ? APS_SUB[appId] : {};
  const out = [];
  (groups || []).forEach(g => {
    const S = own(sub, g.id) ? sub[g.id] : null;
    if (!S) { out.push({ id: g.id, ar: g.ar, en: g.en, items: g.items }); return; }
    const used = new Set();
    S.forEach(s => { const its = g.items.filter(it => s.keys.includes(it.key)); its.forEach(it => used.add(it.key)); if (its.length) out.push({ id: g.id + ':' + s.id, ar: s.ar, en: s.en, items: its }); });
    const rest = g.items.filter(it => !used.has(it.key));
    if (rest.length) out.push({ id: g.id, ar: g.ar, en: g.en, items: rest });
  });
  return out;
}

/** ملخص تطبيق لبطاقته: عدد البنود، والمفعّل منها، والمتغيّر عن الافتراضي */
export function apsSummary(items, org) {
  let on = 0, changed = 0; (items || []).forEach(it => { if (apsCurOf(it, org) === true) on++; if (apsChanged(it, org)) changed++; });
  return { total: (items || []).length, on, changed };
}

/* v56.370 — النموذج «1» (اختيار المالك 2026-12-19): لوحة إعدادات التطبيق بقائمة أقسام جانبية بدل التبويبات الأفقية،
   وعلى الجوال قائمة الأقسام ثم صفحة القسم بزر رجوع. عرض وتنظيم فقط — البنود نفسها بمكوّناتها ووسوم تدقيقها.
   يعمل حين يكون تصميم الإعدادات الجديد (setHub) مُفعّلًا؛ org.uiCfg.apsNav=false يعيد تبويبات النموذج «ب». */
export const navOn = (org) => shOn(org) && !(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.apsNav === false);
export const navSet = (org, on) => {
  const u = (org && org.uiCfg && typeof org.uiCfg === 'object') ? org.uiCfg : {};
  const n = { ...u }; if (on) delete n.apsNav; else n.apsNav = false;
  return { ...org, uiCfg: n };
};
/** أقسام لها عنوان فرعي في القائمة الجانبية: بنود مسجّلة في التطبيق ومقترح نقلها (تبقى تعمل كما هي حتى يقرر المالك) */
export const APS_NAV_MOVE = new Set();   // v56.373: لا بنود معلّقة النقل بعد نقل بنود الموظفين إلى الموارد البشرية

/* v56.379 — شريط «يحتاج انتباهك» أعلى صفحة الإعدادات: ملخص لفحوص «صيانة النظام» (integrityChecks نفسها، بلا كتابة)
   يُظهر الخلل (bad) ثم التنبيه (warn) بعنوان الفحص وتفصيله وطريقة علاجه، وزرًا يفتح «صيانة النظام».
   يعمل مع تصميم الإعدادات الجديد (setHub)؛ org.uiCfg.shAttn=false يخفيه. */
export const attnOn = (org) => shOn(org) && !(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.shAttn === false);
export const attnSet = (org, on) => {
  const u = (org && org.uiCfg && typeof org.uiCfg === 'object') ? org.uiCfg : {};
  const n = { ...u }; if (on) delete n.shAttn; else n.shAttn = false;
  return { ...org, uiCfg: n };
};
/** من نتائج الفحوص إلى ما يحتاج انتباهًا: الخلل أولًا ثم التنبيه، بترتيب الفحوص نفسه */
export function attnOf(checks) {
  const L = (checks || []).filter(c => c && (c.st === 'bad' || c.st === 'warn'));
  const items = [...L.filter(c => c.st === 'bad'), ...L.filter(c => c.st === 'warn')];
  return { bad: L.filter(c => c.st === 'bad').length, warn: L.filter(c => c.st === 'warn').length, total: (checks || []).length, items };
}

/* v56.380 — تبويب «بيانات المنشأة والنسخ الاحتياطي» بأقسام وقائمة جانبية (المنشأة، الأمان والجلسة، المستندات والتنبيهات،
   النسخ الاحتياطي، البيانات والحجم، ومنطقة الخطر آخرها منفصلة). نفس البطاقات ونفس الحفظ — ترتيب وعرض فقط.
   يعمل مع تصميم الإعدادات الجديد (setHub)؛ org.uiCfg.sysNav=false يعيد الصفحة الواحدة كما كانت. */
export const spNavOn = (org) => shOn(org) && !(org && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.sysNav === false);
export const spNavSet = (org, on) => {
  const u = (org && org.uiCfg && typeof org.uiCfg === 'object') ? org.uiCfg : {};
  const n = { ...u }; if (on) delete n.sysNav; else n.sysNav = false;
  return { ...org, uiCfg: n };
};
