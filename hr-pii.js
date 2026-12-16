// v56.236 — حجب بيانات الموظفين الحساسة (قرار المالك 2026-12-13) — المرحلة H1: النموذج والدوال النقية فقط.
//   كل عنصر حساس صلاحية مستقلة تُمنح لأي دور مركزي، ويُحفظ في مستند مستقل platform/rms8_hrp_<عنصر>
//   (قواعد الحماية تحجب المستند كاملًا ولا تحجب جزءًا منه). صلاحيات الأدوار في platform/hrperm يكتبها مسؤول النظام وحده.
//   البطاقة المختصرة الباقية في مستند المنشأة: الاسم والرمز والفرع والمسمى والقسم والحالة وتاريخ انتهاء الخدمة
//   وتواريخ انتهاء المستندات (بلا أرقام ولا صور). الميزة مطفأة افتراضيًا (org.hrPii.on) — بلا تفعيل لا يتغير شيء.

export const HRP_ELS = ['id', 'iban', 'sal', 'mob', 'nat'];

// حقول بطاقة الموظف لكل عنصر. «id» يضم كذلك رقم المستند وصورته من كل مستند مرفق (docs[].number / docs[].file).
export const HRP_FIELDS = {
  id: ['idNumber', 'iqamaNo', 'nationalId', 'needsHealth'],
  iban: ['iban', 'bankName'],
  sal: ['baseSalary', 'housingAllowance', 'transportAllowance', 'otherAllowance', 'gosiSubject', 'gosiSystem', 'gosiWage', 'ticketValue', 'ticketMonths'],
  mob: ['phone'],
  nat: ['nationality']
};
const DOC_FIELDS = ['number', 'file'];

export const HRP_LABEL = {
  id: { ar: 'الهوية والمستندات (الأرقام والصور)', en: 'ID & documents (numbers, images)' },
  iban: { ar: 'الآيبان والبنك', en: 'IBAN & bank' },
  sal: { ar: 'الرواتب والبدلات والتأمينات', en: 'Salaries, allowances & GOSI' },
  mob: { ar: 'الجوال', en: 'Mobile' },
  nat: { ar: 'الجنسية', en: 'Nationality' }
};

// الأدوار التي يجوز منحها الصلاحية: الأدوار المركزية وحدها (الدور الفرعي لا يقرأ مستند المنشأة أصلًا اليوم) — مسؤول النظام يملكها كلها.
export const HRP_ROLES = ['general_management', 'finance_department', 'head_office', 'accountant', 'accountant_view', 'cost_controller'];

export const hrpDocId = el => 'rms8:hrp_' + el;   // مفتاح طبقة التخزين ⇒ المستند platform/rms8_hrp_<عنصر>
export const hrpOn = org => !!(org && org.hrPii && org.hrPii.on === true);

// العناصر الممنوحة لدور: مسؤول النظام كلها؛ غيره من platform/hrperm {roles:{role:[el]}}
export function hrpElsFor(perm, role, isAdmin) {
  if (isAdmin) return HRP_ELS.slice();
  const l = perm && perm.roles && Array.isArray(perm.roles[role]) ? perm.roles[role] : [];
  return HRP_ELS.filter(e => l.includes(e) && HRP_ROLES.includes(role));
}

// تنظيف مستند الصلاحيات قبل الحفظ: أدوار مسموحة وعناصر معروفة فقط، بلا تكرار
export function hrpPermClean(roles) {
  const out = {};
  for (const r of HRP_ROLES) {
    const l = roles && Array.isArray(roles[r]) ? HRP_ELS.filter(e => roles[r].includes(e)) : [];
    if (l.length) out[r] = l;
  }
  return out;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// فصل: يعيد البطاقات المختصرة + أجزاء كل عنصر {el: {empId: {...حقول}}}. لا يغيّر المدخلات.
export function hrpSplit(employees) {
  const parts = Object.fromEntries(HRP_ELS.map(e => [e, {}]));
  const short = (employees || []).map(emp => {
    if (!emp || !emp.id) return emp;
    const s = { ...emp };
    for (const el of HRP_ELS) {
      const p = {};
      for (const f of HRP_FIELDS[el]) if (has(s, f)) { p[f] = s[f]; delete s[f]; }
      if (el === 'id' && Array.isArray(emp.docs)) {
        const dd = {};
        s.docs = emp.docs.map(d => {
          if (!d || !d.id) return d;
          const x = { ...d }; const dp = {};
          for (const f of DOC_FIELDS) if (has(x, f)) { dp[f] = x[f]; delete x[f]; }
          if (Object.keys(dp).length) dd[d.id] = dp;
          return x;
        });
        if (Object.keys(dd).length) p.docs = dd;
      }
      if (Object.keys(p).length) parts[el][emp.id] = p;
    }
    if (emp.iban) s.ibanMask = maskIban(emp.iban);   // v56.241 (H2b): قرار المالك — الآيبان مقنّعًا (أول 4 وآخر 4) في البطاقة المختصرة
    return s;
  });
  return { short, parts };
}

// دمج: يعيد البطاقات كاملة بما توفر من أجزاء (العنصر غير الممنوح يبقى غائبًا). لا يغيّر المدخلات.
export function hrpMerge(short, parts) {
  const P = parts || {};
  return (short || []).map(emp => {
    if (!emp || !emp.id) return emp;
    let e = emp;
    for (const el of HRP_ELS) {
      const p = P[el] && P[el][emp.id];
      if (!p) continue;
      const { docs, ...flat } = p;
      e = { ...e, ...flat };
      if (el === 'id' && docs && Array.isArray(e.docs)) e = { ...e, docs: e.docs.map(d => (d && docs[d.id]) ? { ...d, ...docs[d.id] } : d) };
    }
    if (e.iban && 'ibanMask' in e) { const { ibanMask: _m, ...rest } = e; e = rest; }   // الآيبان الكامل محمّل ⇒ لا حاجة للقناع (الدمج الكامل = الأصل تمامًا)
    return e;
  });
}

// هل حمّل هذا الجهاز ما يلزم لحساب الرواتب وترحيلها؟ (الرواتب + الجنسية، لأن نسب التأمينات تعتمد على الجنسية)
//   مطفأ أو نسخ مزدوج ⇒ دائمًا نعم (كما كان)؛ وضع الفصل فقط يشترطهما.
let _hrpModeUnknown = false;   // تعذّرت قراءة مستند الوضع قبل أي قراءة ناجحة (المرحلة الثانية)
export function hrpPayrollReady(org, loaded) {
  if (org && org.hrPii && (org.hrPii.incon || (_hrpModeUnknown && org.hrPii.on !== undefined))) return false;   // غير متسق أو وضع مجهول ⇒ لا رواتب (مدقق الأمن، المرحلة الثانية)
  if (hrpMode(org) !== 'split') return true;   // مطفأ أو نسخ مزدوج: مستند المنشأة ما زال كاملًا (كما كان)
  const l = loaded || [];
  return l.includes('sal') && l.includes('nat');
}

// الآيبان مقنّعًا: أول 4 وآخر 4
export function maskIban(v) {
  const s = String(v || '').replace(/\s+/g, '');
  if (s.length <= 8) return s ? s.slice(0, 2) + '••' : '';
  return s.slice(0, 4) + '•'.repeat(Math.min(12, s.length - 8)) + s.slice(-4);
}

/* ===== v56.239 (H2a) — مسار البيانات: أوضاع التشغيل والتحميل والحفظ =====
   off   : كما كان تمامًا (الافتراضي).
   dual  : مستند المنشأة يبقى كاملًا كما هو، وتُكتب نسخة من كل عنصر في مستنده المحمي (فترة النسخ المزدوج — دورة رواتب).
   split : مستند المنشأة يحمل البطاقة المختصرة فقط، والعناصر تُقرأ من مستنداتها حسب صلاحية الدور وتُدمج عند التحميل. */
export function hrpMode(org) {
  if (!hrpOn(org)) return 'off';
  return org.hrPii.mode === 'split' ? 'split' : 'dual';
}

// تحميل العناصر المسموحة: يعيد {els: العناصر المحمّلة فعلًا, parts, denied}. tryGet(key) ⇒ {ok, value, denied, failed}
export async function hrpLoadParts(tryGet, els) {
  const out = { els: [], parts: {}, denied: [] };
  const res = await Promise.all((els || []).map(el => tryGet(hrpDocId(el)).catch(() => ({ ok: false }))));
  (els || []).forEach((el, i) => {
    const r = res[i] || {};
    if (r.denied) { out.denied.push(el); return; }
    if (!r.ok || r.failed) return;   // فشل قراءة ≠ مستند فارغ: لا يُعدّ محمّلًا (لا نبني عليه حفظًا)
    out.parts[el] = (r.value && r.value.e && typeof r.value.e === 'object') ? r.value.e : {};
    out.els.push(el);
  });
  return out;
}

export const hrpAllLoaded = (els) => HRP_ELS.every(e => (els || []).includes(e));

// عرض المنشأة على الجهاز: وضع الفصل ⇒ دمج ما حُمّل؛ غيره ⇒ كما هي
export function hrpView(org, parts) {
  if (hrpMode(org) !== 'split' || !org) return org;
  return hrpMergeOrg(org, parts || {});
}

const sameJ = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});

// تحضير الحفظ: next = المنشأة بعد التعديل (مدموجة). loaded = {els, parts} المحمّلة.
//   يعيد {store: ما يُكتب في مستند المنشأة, writes: [{el, value}], err}
//   - dual  : المنشأة كما هي، والعناصر المتغيرة تُكتب نسخًا (يلزم تحميل كل العناصر، وإلا لا نسخ ولا خطأ: المنشأة الكاملة هي المرجع)
//   - split : المنشأة مختصرة؛ أي تغيير في عنصر غير محمّل أو بلا تحميل كامل ⇒ رفض (لا يُفقد تعديل حساس بصمت)
export function hrpPrepareSave(next, loaded) {
  const mode = hrpMode(next);
  if (mode === 'off') return { store: next, writes: [] };
  const L = loaded || { els: [], parts: {} };
  const { org: shortOrg, parts } = hrpSplitOrg(next);
  const changed = HRP_ELS.filter(el => !sameJ(parts[el], L.parts && L.parts[el]));
  if (mode === 'dual') {
    if (!hrpAllLoaded(L.els)) return { store: next, writes: [] };
    return { store: next, writes: changed.map(el => ({ el, value: { e: parts[el] } })) };
  }
  if (changed.length && !hrpAllLoaded(L.els)) return { err: 'hrp-not-loaded', store: null, writes: [] };
  return { store: shortOrg, writes: changed.map(el => ({ el, value: { e: parts[el] } })) };
}

/* v56.239 (H2a، مدقق صحة العمليات المحاسبية): الحارس الإلزامي — قيود الرواتب والمخصصات والخصومات تُحسب من بطاقات الموظفين، فإن
   غابت بياناتها على هذا الجهاز (وضع الفصل بلا صلاحية) تُحسب صفرًا: استحقاق ناقص، أو عكس المخصص كله بالسالب، أو غرامة/خصم إجازة
   بصفر، أو حذف عمل إضافي قائم. لذا يُرفض أي حفظ **يغيّر** (يضيف أو يعدّل أو يحذف) سجلًا من هذه الأنواع على جهاز لم يحمّل الرواتب
   والجنسية. المطفأ والنسخ المزدوج ⇒ لا فحص ولا كلفة. */
export const HRP_PAY_KINDS = ['salary_accrual', 'salary_payout', 'eos_open', 'eos_accrual', 'eos_pay', 'eos_agree', 'eos_agree_ok', 'lv_open', 'lv_accrual', 'tk_accrual'];
export const HRP_ADV_TYPES = ['overtime', 'unpaid_leave', 'sick_leave_cut', 'discipline_penalty'];
const HRP_WATCH = {
  ledgerEntries: x => HRP_PAY_KINDS.includes(x.kind),
  advances: x => HRP_ADV_TYPES.includes(x.type),
  hrSignDocs: x => x.docType === 'payslip',
  hrCorrective: x => x.penaltyType === 'fine',
  leaveRequests: () => true   // اعتماد الإجازة يحسب خصمها من الأجر اليومي — أي تغيير فيها يتطلب البيانات
};
// v56.258 (H3b، مدقق صحة العمليات المحاسبية 9): توقيع القسيمة في الكشك يغيّر حقول التوقيع وحدها — لا يُعدّ تغييرًا ماليًا
const SIGN_FIELDS = ['status', 'signedAt', 'signedVia', 'signedOnBy', 'signedOnByName', 'pinVerified', 'witnessName', 'sig', 'sigHash', 'srv'];
// مدقق الأمن 6: الاستثناء للانتقال «معلّق ⇒ موقّع» وحده — الإلغاء (voided) يبقى تغييرًا مُراقبًا
const strip = (k, x) => { if (k !== 'hrSignDocs') return x; const o = Object.fromEntries(Object.entries(x).filter(([f]) => !SIGN_FIELDS.includes(f) || f === 'status'));
  if (o.status === 'signed') o.status = 'pending'; return o; };
const pick = (o, k) => JSON.stringify(((o && o[k]) || []).filter(x => x && HRP_WATCH[k](x)).map(x => strip(k, x)));
export function hrpPayAdds(before, after) {
  if (!after) return false;
  return Object.keys(HRP_WATCH).some(k => (after[k] !== (before && before[k])) && pick(before, k) !== pick(after, k));
}
export const HRP_PAY_MSG = 'لم يُحفظ: قيود الرواتب والمخصصات والخصومات تُحسب من بيانات الموظفين المحمية، ولم تُحمَّل كاملة على هذا الجهاز — ينفّذها من يملك صلاحية الرواتب والجنسية بدخول التحقق بخطوتين';

/* حالة الجهاز الحالية للحارس في الوحدات (مثل مخالصة نهاية الخدمة التي تحفظ المنشأة قبل القيد) — على نمط grrSetOn */
let _hrpEls = [];
export const hrpSetLoaded = (els) => { _hrpEls = Array.isArray(els) ? els.slice() : []; };
// مدقق الأمن (المرحلة الثانية 3): تعذّرت قراءة مستند الوضع على جهاز يحمل مرآة ⇒ لا جاهزية للرواتب حتى قراءة ناجحة (لا افتراض)
export const hrpSetModeUnknown = (v) => { _hrpModeUnknown = !!v; };
export const hrpReadyNow = (org) => hrpPayrollReady(org, _hrpEls);

// v56.239: نسخة المنشأة لما يُحفظ على الجهاز (اللقطات اليومية ولقطات ما قبل التفريغ) — وضع الفصل ⇒ البطاقة المختصرة فقط
export function hrpStrip(org) {
  if (hrpMode(org) !== 'split' || !org) return org;
  return hrpSplitOrg(org).org;
}

/* ===== v56.241 (H2b) — طلبات المنشأة الحساسة: طلبات آيبان الموظفين (org.ibanReqs بـ ent «emp:») وطلبات تعديل الرواتب (org.salaryReqs)
   تنتقل مع عنصريهما (مدقق الأمن، التقرير الأول)، تحت المفتاح «__reqs» في جزء العنصر. طلبات آيبان الموردين تبقى في المنشأة. */
const REQ_OF = { iban: { k: 'ibanReqs', is: r => !!(r && typeof r.ent === 'string' && r.ent.startsWith('emp:')) }, sal: { k: 'salaryReqs', is: () => true } };
export function hrpSplitOrg(org) {
  const { short, parts } = hrpSplit((org && org.employees) || []);
  const o = { ...org, employees: short };
  for (const el of Object.keys(REQ_OF)) {
    const { k, is } = REQ_OF[el]; const arr = (org && org[k]) || [];
    const mine = arr.filter(is);
    if (mine.length) { parts[el] = { ...parts[el], __reqs: mine }; }
    if (k in (org || {})) o[k] = arr.filter(r => !is(r));
  }
  return { org: o, parts };
}
export function hrpMergeOrg(org, parts) {
  const P = parts || {};
  const o = { ...org, employees: hrpMerge((org && org.employees) || [], P) };
  for (const el of Object.keys(REQ_OF)) {
    const rq = P[el] && P[el].__reqs;
    if (Array.isArray(rq) && rq.length) o[REQ_OF[el].k] = [...((org && org[REQ_OF[el].k]) || []), ...rq];
  }
  return o;
}
// هل يملك هذا الجهاز العنصر؟ مطفأ ⇒ نعم (كما كان)؛ غيره ⇒ حسب ما حُمّل فعلًا (المنح + التحقق بخطوتين)
export const hrpCan = (org, el) => hrpMode(org) === 'off' || _hrpEls.includes(el);
export const hrpCanAll = (org, els) => (els || []).every(el => hrpCan(org, el));

/* ===== v56.241 (H2b) — إجماليات الرواتب بلا أسماء (قرار المالك: التوقع النقدي بإجمالي واحد) =====
   تُحسب على جهاز يملك الرواتب والجنسية معًا عند حفظ المنشأة، وتُخزَّن في org.hrPii.tot مع تاريخها، فيستعملها التوقع النقدي وربحية
   الفروع وتخطيط الساعات ومؤشر الموارد البشرية على الأجهزة بلا صلاحية. مدقق صحة العمليات المحاسبية: كل رقم مخزّن يطابق **معادلة شاشته
   الأصلية حرفيًا** (المرشّح والبنود والتقريب) فلا يختلف الرقم بين جهاز مخوّل وغير مخوّل:
     fc  — التوقع النقدي: كل من ليس isActive=false؛ الإجمالي (بالبدلات الأخرى) + حصة المنشأة مقرّبة Math.round(base*er)/100
     cost/n — تخطيط الساعات وربحية الفروع (لكل فرع): النشط غير المنتهي؛ الإجمالي + base*er/100 بلا تقريب؛ n = من تكلفته > 0
     hr  — مؤشر الموارد البشرية (لكل فرع): كل الموظفين؛ الأساسي + السكن + النقل (بلا البدلات الأخرى) */
const gross4 = (e) => (Number(e.baseSalary) || 0) + (Number(e.housingAllowance) || 0) + (Number(e.transportAllowance) || 0) + (Number(e.otherAllowance) || 0);
export function hrpTotals(employees, erShare) {
  const er = typeof erShare === 'function' ? erShare : () => 0;   // (e) => base*er/100 بلا تقريب (0 لغير المشترك)
  const byBr = {}; let fc = 0;
  for (const e of employees || []) {
    if (!e) continue;
    const b = byBr[e.branchId || ''] || (byBr[e.branchId || ''] = { cost: 0, n: 0, hr: 0 });
    b.hr += (Number(e.baseSalary) || 0) + (Number(e.housingAllowance) || 0) + (Number(e.transportAllowance) || 0);
    if (e.isActive === false) continue;
    const sh = Number(er(e)) || 0;
    fc += gross4(e) + Math.round(sh * 100) / 100;
    if (e.status === 'terminated') continue;
    const c = gross4(e) + sh; b.cost += c; if (c > 0) b.n++;
  }
  // مدقق الأمن: فرع بأقل من HRP_MIN_N موظفين (ومنه موظفو المركز '') يكشف راتب الشخص — لا يُخزَّن، ويُعرض «غير متاح»
  const small = [];
  for (const k of Object.keys(byBr)) if (byBr[k].n < HRP_MIN_N) small.push(k);
  // إخفاء مكمّل: «الإجمالي ناقص الفروع الظاهرة» يكشف المخفي إن كان مجموعه أقل من الحد ⇒ يُخفى معه أصغر الظاهر حتى يبلغه
  let hidN = small.reduce((a, k) => a + byBr[k].n, 0);
  if (small.length && hidN < HRP_MIN_N) {
    const vis = Object.keys(byBr).filter(k => !small.includes(k)).sort((a, b) => byBr[a].n - byBr[b].n || a.localeCompare(b));
    for (const k of vis) { if (hidN >= HRP_MIN_N) break; small.push(k); hidN += byBr[k].n; }
  }
  for (const k of small) delete byBr[k];
  // مدقق صحة العمليات المحاسبية: منشأة كلها بأقل من الحد ⇒ الإجمالي نفسه يكشف الراتب — لا يُخزَّن (غير متاح)
  if (Object.values(byBr).reduce((a, b) => a + b.n, 0) + hidN < HRP_MIN_N) fc = null;
  return { fc, byBr, small: small.sort() };
}
export const HRP_MIN_N = 3;   // حد الإخفاء (قابل لتعديل المالك)
// الإجماليات المخزّنة لجهاز بلا صلاحية الرواتب — null ⇒ «غير متاح» (لا صفر صامت)
export function hrpTot(org) {
  const t = org && org.hrPii && org.hrPii.tot;
  return t && typeof t.fc === 'number' && t.byBr ? t : null;
}
export const hrpBrTot = (org, brId) => { const t = hrpTot(org); if (!t || (t.small || []).includes(brId || '')) return null; return t.byBr[brId || ''] || { cost: 0, n: 0, hr: 0 }; };
// هل يحسب هذا الجهاز تكلفة الرواتب بنفسه؟ يلزم الرواتب والجنسية معًا (نسب التأمينات بالجنسية) — مطفأ ⇒ نعم
export const hrpCalc = (org) => hrpCanAll(org, ['sal', 'nat']);
// عمر الإجمالي المخزّن: «محسوب في» + تنبيه إن مضى أكثر من 30 يومًا
export function hrpTotAge(org, nowMs) {
  const at = org && org.hrPii && org.hrPii.totAt; if (!at) return null;
  const days = Math.floor(((nowMs || Date.now()) - Date.parse(at)) / 86400000);
  return { at: String(at).slice(0, 10), days, stale: days > 30 };
}

/* ===== v56.303 (H4، قرار المالك 2026-12-15: «موافق على التوصيات») — فحص الجاهزية قبل التحويل إلى وضع الفصل =====
   لا تحويل إلا بعد اكتمال كل البنود: النسخ المزدوج مُفعّل، والمستندات المحمية مطابقة لمستند المنشأة، وكل الأجهزة على إصدار يدعم الفصل
   (التحديث الإجباري — توصية مدقق الأمن: التجريد في الواجهة)، ودورة رواتب كاملة بعد بدء النسخ المزدوج، والخادم مضبوط، ونقل المستندات القائمة نُفّذ. */
/** مدقق الأمن H4-1: الخروج من الفصل (إلى مزدوج أو مطفأ) يُخزّن المنشأة مدموجةً كاملةً — فلا يُسمح إلا وكل العناصر محمّلة فعلًا،
 *  وإلا خُزّن مستند ناقص ثم كُتب الناقص فوق المستندات المحمية */
export const hrpLeaveSplitBlocked = (prevOrg, nextOrg, loadedEls) => hrpMode(prevOrg) === 'split' && hrpMode(nextOrg) !== 'split' && !hrpAllLoaded(loadedEls);
export const HRP_SPLIT_CV = 586200;   // v56.262 — أول إصدار يجرّد نسخ الفروع
const nextMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0'); };
/** أول شهر كامل بعد بدء النسخ المزدوج (إن بدأ يوم 1 فهو شهره) */
export function hrpFullMonth(dualAt) {
  const s = String(dualAt || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return '';
  return s.slice(8, 10) === '01' ? s.slice(0, 7) : nextMonth(s.slice(0, 7));
}
export function hrpSplitChecks({ org, parts, els, release, ledgerEntries, srvReady, migrated }) {
  const H = (org && org.hrPii) || {};
  const all = hrpAllLoaded(els);
  const want = all ? hrpSplitOrg(org).parts : {};
  const diff = all ? HRP_ELS.filter(el => !sameJ(want[el], (parts || {})[el])) : HRP_ELS.slice();
  const fm = hrpFullMonth(H.dualAt);
  const paid = !!fm && (ledgerEntries || []).some(e => e && e.kind === 'salary_payout' && e.status !== 'void' && String(e.month || '') >= fm);
  return [
    { k: 'dual', ok: hrpMode(org) === 'dual', ar: 'النسخ المزدوج مُفعّل' },
    { k: 'sync', ok: all && !diff.length, ar: 'المستندات المحمية مطابقة لبيانات الموظفين', why: !all ? 'لم تُحمَّل كل العناصر على هذا الجهاز' : diff.length ? 'تختلف: ' + diff.map(e => HRP_LABEL[e].ar).join('، ') : '' },
    { k: 'release', ok: ((release && release.minCv) || 0) >= HRP_SPLIT_CV, ar: 'كل الأجهزة ملزمة بإصدار يدعم الفصل (v56.262 فأحدث)' },
    { k: 'cycle', ok: paid, ar: 'دورة رواتب كاملة بعد بدء النسخ المزدوج', why: fm ? 'يلزم صرف رواتب شهر ' + fm + ' أو بعده' : 'لم يبدأ النسخ المزدوج' },
    { k: 'server', ok: srvReady === true, ar: 'خادم التوقيع مضبوط (مفتاح الخادم)' },
    { k: 'migrate', ok: !!migrated, ar: 'نُقلت المستندات القائمة إلى السجل المحمي' }
  ];
}

/* ===== v56.29x (H4 المرحلة الثانية، قرار المالك 2026-12-16) — المرجع مستند platform/hrmode (تفرضه القواعد: مسؤول بخطوتين، انتقال خطوة واحدة) =====
   md: { mode, dualAt, splitAt } كما قُرئ (التواريخ نص ISO)، أو null = المستند غائب ⇒ مطفأ، أو undefined = تعذّرت القراءة ⇒ النسخة المخزّنة في المنشأة كما هي
   (لا يُفترض «مطفأ» عند انقطاع لحظي: جهاز مركزي في الفصل يظن الحجب مطفأ قد يحسب الرواتب ببطاقات مختصرة). */
export function hrModeApply(org, md) {
  if (!org || md === undefined) return org;
  const docMode = md && ['dual', 'split'].includes(md.mode) ? md.mode : 'off';
  const cur = org.hrPii || {}; const { incon: _i, ...base } = cur;
  // مدقق الأمن (إعادة المراجعة 1/2): مرآة «فصل» والمرجع غير الفصل ⇒ «غير متسق»: لا تُمنح المرآة سلطة التفعيل، ولا يُحفظ شيء من المنشأة
  //   إلا «المزامنة» الصريحة (مسؤول بخطوتين)؛ والعرض «فصل» مقيّد (لا جاهزية رواتب) — فلا حبس ولا تفعيل بتعديل المرآة
  if (hrpMode(org) === 'split' && docMode !== 'split') {
    const nx = { ...base, on: true, mode: 'split', slipSrv: docMode !== 'off', incon: docMode };
    return { ...org, hrPii: nx };
  }
  const nx = docMode === 'off' ? { ...base, on: false, slipSrv: false }
    : { ...base, on: true, mode: docMode, slipSrv: true, ...(md && md.dualAt ? { dualAt: String(md.dualAt).slice(0, 10) } : {}) };
  return (!('incon' in cur) && cur.on === nx.on && cur.mode === nx.mode && cur.slipSrv === nx.slipSrv && cur.dualAt === nx.dualAt) ? org : { ...org, hrPii: nx };
}
/** جسم المنشأة المخزّن خالٍ من البيانات الحساسة (مختصر فعلًا) — يُدمج بالعناصر عند المزامنة؛ وإلا فهو كامل ولا يُدمج فوقه (أجزاء قد تكون قديمة) */
export function hrpBodyShort(org) { const p = hrpSplitOrg(org || {}).parts || {}; return !Object.values(p).some(x => x && Object.keys(x).some(k => k !== '__reqs')); }
/** المستند المخزّن مختصر إن كانت نسخته أو الوضع الفعلي «فصلًا» (تأخر المرآة لحظة الانتقال) ⇒ يُدمج بالعناصر دائمًا قبل العرض والحفظ */
export const hrpSplitAny = (raw, eff) => hrpMode(raw) === 'split' || hrpMode(eff) === 'split';
export const hrpAsSplit = (o) => (o ? { ...o, hrPii: { ...(o.hrPii || {}), on: true, mode: 'split' } } : o);
export function hrpViewAny(raw, eff, parts) {
  if (!eff || !hrpSplitAny(raw, eff)) return hrpView(eff, parts);
  return { ...hrpView(hrpAsSplit(eff), parts), hrPii: eff.hrPii };
}
