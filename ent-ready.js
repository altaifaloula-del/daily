/**
 * v56.366 — جاهزية المنشأة (المرحلة 4 من خطة «نسخة مستقلة لكل منشأة»، طلب المالك «ادمج ثم التالي»).
 * تنبيه بالبيانات الناقصة في نسخة هذه المنشأة قبل أن تفشل لاحقًا (QR يختفي، موظف يُستبعد من الرواتب بصمت، مخصص صفر، ملف حماية أجور ناقص).
 * لا قاعدة جديدة: كل فحص حقل يقرؤه الكود اليوم أو يشترطه (التصميم docs/design/ENTITY_READINESS_DESIGN.md).
 * قراءة فقط: لا كتابة ولا تخزين ولا شبكة. بيانات الموظفين الحساسة: أعداد فقط، وما لا تملك صلاحيته يظهر «غير ظاهر لك» بلا عدد.
 * دالة نقية: الدوال الموجودة في App.jsx والواجهة تُحقن في opts حتى لا يتكرر منطقها.
 */
import { natKnown, payNatBlockOn } from './ibm-core.js';
import { grpOn } from './ent-group.js';

export const READY_TITLE = 'جاهزية المنشأة';
export const entReadyOn = (org) => grpOn(org) && !!(org && org.entReady && org.entReady.on === true);
export const READY_AREAS = Object.freeze({ id: 'هوية المنشأة', tax: 'الضريبة والفوترة', gosi: 'التأمينات الاجتماعية', wps: 'حماية الأجور', pay: 'الرواتب' });

const s = (v) => String(v == null ? '' : v).trim();
/** آيبان سعودي: SA و22 رقمًا ورقم تحقق ISO 13616 (mod 97) */
export const ibanSaOk = (v) => { const n = s(v).replace(/\s/g, '').toUpperCase(); if (!/^SA\d{22}$/.test(n)) return false;
  const r = n.slice(4) + n.slice(0, 4); let m = 0; for (const ch of r) { const d = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch; for (const x of d) m = (m * 10 + Number(x)) % 97; } return m === 1; };
const isActive = (e) => !!e && e.isActive !== false && e.status !== 'terminated';

/**
 * @param org مستند المنشأة كما يراه هذا الجهاز
 * @param ops العمليات (لإقرارات الضريبة فقط)
 * @param opts { can(el)→bool, vatNoOk, naMissing, sellerProblems, gosiSysAssumed, eosOpen:bool }
 * @returns { items:[{ id, area, st:'bad'|'warn'|'hidden', title, detail, n?, fix }], bad, warn, hidden }
 */
export function entReadiness(org, ops, opts = {}) {
  const o = org || {}, c = o.company || {}, items = [];
  const can = typeof opts.can === 'function' ? opts.can : () => true;
  const add = (x) => items.push(x);
  const need = (els) => els.every(el => { try { return !!can(el); } catch { return false; } });
  const hidden = (id, area, title, els) => add({ id, area, st: 'hidden', title, detail: 'غير ظاهر لك — يراه من يملك صلاحية ' + els.map(e => HRP_AR[e] || e).join(' و'), fix: '' });

  // ١) هوية المنشأة
  if (!s(c.name)) add({ id: 'I1', area: 'id', st: 'bad', title: 'اسم المنشأة فارغ', detail: 'الفاتورة وقسيمة الراتب تُطبع بلا اسم المنشأة', fix: 'الإدارة ← بيانات الشركة' });
  const taxOn = !!(o.taxCfg && o.taxCfg.enabled);
  if (taxOn && !(opts.vatNoOk ? opts.vatNoOk(c.taxNumber) : /^3\d{13}3$/.test(s(c.taxNumber).replace(/\s/g, ''))))
    add({ id: 'I2', area: 'id', st: 'bad', title: s(c.taxNumber) ? 'الرقم الضريبي غير صالح' : 'الرقم الضريبي فارغ والضريبة مفعّلة', detail: s(c.taxNumber) ? 'يُطبع داخل رمز QR كما هو (15 رقمًا يبدأ وينتهي بـ3)' : 'رمز QR يُحذف من الفاتورة والإيصال بصمت', fix: 'الإدارة ← بيانات الشركة' });
  if (!s(c.commercialReg)) add({ id: 'I3', area: 'id', st: 'warn', title: 'السجل التجاري فارغ', detail: 'قسيمة الراتب تطبع «—»، والفاتورة الإلكترونية تشترط 10 أرقام', fix: 'الإدارة ← بيانات الشركة' });
  // منشآت داخل هذه النسخة (coEnt.on): الفرع التابع لمنشأة غير رئيسية يطبع رقمها الضريبي (coBranchSeller) — فارغ ⇒ QR يُحذف لفروعها
  if (taxOn && o.coEnt && o.coEnt.on) { const vOk = opts.vatNoOk || ((v) => /^3\d{13}3$/.test(s(v).replace(/\s/g, '')));
    const used = new Set((o.branches || []).map(b => b && b.entityId).filter(Boolean));
    const badE = (o.entities || []).filter(e => e && used.has(e.id) && !vOk(e.taxNumber)).length;
    if (badE) add({ id: 'I2e', area: 'id', st: 'bad', n: badE, title: 'منشآت فرعية برقم ضريبي فارغ أو غير صالح', detail: 'فواتير فروعها وإيصالاتها بلا رمز QR أو برقم خاطئ', fix: 'الإدارة ← مركز المنشآت' }); }
  const naMiss = opts.naMissing ? opts.naMissing(c.na || {}) : [];
  if (naMiss.length && !s(c.address)) add({ id: 'I4', area: 'id', st: 'warn', title: 'العنوان الوطني ناقص', detail: 'ناقص: ' + naMiss.join('، '), fix: 'الإدارة ← بيانات الشركة' });

  // ٢) الضريبة والفاتورة الإلكترونية
  const cf = o.cashflowCfg || {};
  const jm = (ops && ops.journalManual) || [];
  const hasVatClose = jm.some(j => j && j.vatClose && j.vatClose.from && (opts.vatCloseLive ? opts.vatCloseLive(jm, j) : (j.status !== 'rejected' && !jm.some(u => u && u.vatUndo === j.id && (!u.status || u.status === 'posted')))));   // كما يرى vatStatus الإقرار الحي
  if (taxOn && cf.vatFreq !== 'monthly' && cf.vatFreq !== 'quarterly' && !hasVatClose)
    add({ id: 'V1', area: 'tax', st: 'warn', title: 'دورية إقرار الضريبة غير محددة', detail: 'لا يظهر تنبيه موعد الإقرار حتى تُحدد (شهرية أو ربع سنوية) أو يُقفل أول إقرار', fix: 'المالية ← التدفق النقدي (13 أسبوعًا) ← الإعداد' });
  const ec = o.einvCfg, egs = o.zatcaEgs;
  if ((ec && typeof ec === 'object' && Object.keys(ec).length) || (egs && typeof egs === 'object' && Object.keys(egs).length)) {
    const e = ec || {};
    const seller = { name: s(e.name) || s(c.name), vat: s(e.vat) || s(c.taxNumber), crn: s(e.crn) || s(c.commercialReg), address: e.address || {} };   // كما يرث الخادم (العنوان لا يُورث)
    const p = opts.sellerProblems ? opts.sellerProblems(seller) : [];
    if (p.length) add({ id: 'Z1', area: 'tax', st: 'bad', title: 'بيانات البائع للفاتورة الإلكترونية ناقصة', detail: 'الإصدار يُرفض. ناقص: ' + p.join('، '), fix: 'المالية ← الفوترة الإلكترونية ← التسجيل' });
    if (s(e.vat) && s(c.taxNumber) && s(e.vat) !== s(c.taxNumber).replace(/\s/g, ''))
      add({ id: 'Z2', area: 'tax', st: 'bad', title: 'الرقم الضريبي في الفاتورة الإلكترونية يخالف بيانات الشركة', detail: 'الملف الموقّع يحمل رقمًا، والمطبوع ورمز QR يحملان رقمًا آخر', fix: 'وحّد الرقم في بيانات الشركة والفوترة الإلكترونية' });
  }

  // ٣) الموظفون (أعداد فقط)
  const emps = (o.employees || []).filter(isActive);
  if (emps.length) {
    const brIds = new Set((o.branches || []).map(b => b && b.id));
    const cnt = (f) => emps.filter(f).length;
    const inPay = emps.filter(e => e.branchId && brIds.has(e.branchId));   // من يدخل المسير فعلًا (P1 يعدّ الباقين)
    const cntP = (f) => inPay.filter(f).length;
    // الرواتب: الفرع وتاريخ التعيين ليسا من البيانات الحساسة
    const p1 = cnt(e => !e.branchId || !brIds.has(e.branchId));
    if (p1) add({ id: 'P1', area: 'pay', st: 'bad', n: p1, title: 'موظفون بلا فرع صحيح', detail: 'يُستبعدون بصمت من الاستحقاق ومن شاشة المسير', fix: 'الموارد البشرية ← ملف الموظف' });
    const p3 = cnt(e => !s(e.hireDate));
    if (p3) add({ id: 'P3', area: 'pay', st: opts.eosOpen ? 'bad' : 'warn', n: p3, title: 'موظفون بلا تاريخ تعيين', detail: 'مخصص نهاية الخدمة لهم صفر' + (opts.eosOpen ? ' والمخصص مفعّل' : '') + '، والسعودي المشمول بالتأمينات بلا نظام محدد يُحسب له النظام القديم', fix: 'الموارد البشرية ← ملف الموظف' });
    if (need(['sal'])) { const p2 = cntP(e => !(Number(e.baseSalary) > 0));
      if (p2) add({ id: 'P2', area: 'pay', st: 'warn', n: p2, title: 'موظفون براتب أساسي صفر', detail: 'الأساسي ناقص من الاستحقاق ومن أجر نهاية الخدمة، ومن لا بدلات له يُستبعد من الاستحقاق', fix: 'الرواتب ← تعديل الراتب' }); }
    else hidden('P2', 'pay', 'الراتب الأساسي', ['sal']);
    // التأمينات
    const gosiOn = !!(o.gosiCfg && o.gosiCfg.enabled), block = payNatBlockOn(o);
    if (block ? need(['nat']) : need(['nat', 'sal'])) {   // مع المنع: الشهر كله يُمنع؛ بلاه: الأثر على المشمولين بالتأمينات فقط
      const g1 = block ? cntP(e => !natKnown(e)) : (gosiOn ? cntP(e => !!e.gosiSubject && !natKnown(e)) : 0);
      if (g1) add({ id: 'G1', area: 'gosi', st: block ? 'bad' : 'warn', n: g1, title: 'موظفون بلا جنسية محددة', detail: block ? 'ترحيل استحقاق الشهر ممنوع حتى تُحدد' : ('يُحسب اشتراكهم بالنسب العامة' + (o.gosiCfg && o.gosiCfg.legalBase === true ? '' : ' بلا سقف')), fix: 'الموارد البشرية ← ملف الموظف' }); }
    else hidden('G1', 'gosi', 'الجنسية', block ? ['nat'] : ['nat', 'sal']);
    if (need(['sal', 'nat'])) { const g2 = opts.gosiSysAssumed ? cntP(e => opts.gosiSysAssumed(e, o.gosiCfg)) : 0;
      if (g2) add({ id: 'G2', area: 'gosi', st: 'warn', n: g2, title: 'سعوديون مشمولون بلا نظام تأمينات محدد', detail: 'يُفترض «النظام الجديد» من تاريخ التعيين', fix: 'الرواتب ← تعديل الراتب' }); }
    else hidden('G2', 'gosi', 'نظام التأمينات', ['sal', 'nat']);
    if (need(['sal'])) { const g3 = (o.gosiCfg && o.gosiCfg.enabled) ? 0 : cntP(e => !!e.gosiSubject);
      if (g3) add({ id: 'G3', area: 'gosi', st: 'warn', n: g3, title: 'التأمينات مطفأة وفيها موظفون مشمولون', detail: 'لا تُحسب اشتراكات في الاستحقاق', fix: 'الرواتب ← إعداد التأمينات' }); }
    else hidden('G3', 'gosi', 'الاشتراك في التأمينات', ['sal']);
    // حماية الأجور
    if (need(['iban', 'id'])) { const w1 = cntP(e => !s(e.iban) || !(s(e.idNumber) || s(e.iqamaNo) || s(e.nationalId)));
      if (w1) add({ id: 'W1', area: 'wps', st: 'bad', n: w1, title: 'موظفون بلا آيبان أو بلا رقم هوية', detail: 'ملف حماية الأجور يخرج بخانات فارغة', fix: 'الرواتب ← تعديل الراتب' }); }
    else hidden('W1', 'wps', 'الآيبان ورقم الهوية', ['iban', 'id']);
  }
  // ٤) بيانات المنشأة لملف «مدد» والبنك (v56.367، طلب المالك «اجعل هذه الأمور ضمن الجاهزية») — تُفحص متى وُجد موظفون نشطون
  if (emps.length) {
    if (!s(c.gosiEstNo)) add({ id: 'E1', area: 'gosi', st: 'warn', title: 'رقم المنشأة في التأمينات الاجتماعية فارغ', detail: 'يُطلب خارج النظام عند التعامل مع التأمينات و«مدد»، والنظام لا يضعه في ملفاته بعد', fix: 'الإدارة ← بيانات الشركة' });
    if (!s(c.molEstNo)) add({ id: 'E2', area: 'wps', st: 'warn', title: 'رقم المنشأة في وزارة الموارد البشرية فارغ', detail: 'يُطلب خارج النظام عند رفع الرواتب في «مدد»، والنظام لا يضعه في ملفاته بعد', fix: 'الإدارة ← بيانات الشركة' });
    if (!ibanSaOk(c.iban)) add({ id: 'E3', area: 'wps', st: 'warn', title: s(c.iban) ? 'آيبان المنشأة غير صالح' : 'آيبان المنشأة فارغ', detail: 'حساب صرف الرواتب، يُطلب عند رفعها في «مدد» أو البنك خارج النظام، والنظام لا يضعه في ملفاته بعد', fix: 'الإدارة ← بيانات الشركة' });
  }
  const rank = { bad: 0, warn: 1, hidden: 2 };
  items.sort((a, b) => rank[a.st] - rank[b.st]);
  return { items, bad: items.filter(x => x.st === 'bad').length, warn: items.filter(x => x.st === 'warn').length, hidden: items.filter(x => x.st === 'hidden').length };
}
const HRP_AR = { id: 'الهوية', iban: 'الآيبان', sal: 'الرواتب', mob: 'الجوال', nat: 'الجنسية' };
