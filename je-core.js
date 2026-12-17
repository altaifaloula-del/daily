/* v56.140 — فحص سطور القيد اليدوي (JE-01). دالة نقية: يُفحص ما سيُحفظ فعلًا، فلا يدخل في التوازن سطر يُسقطه الحفظ. */
const num = (v) => Number(v) || 0;
const hal = (v) => Math.round(num(v) * 100);
const amt = (l) => num(l && l.debit) + num(l && l.credit);
export const jeKept = (lines) => (lines || []).filter(l => l && l.code && amt(l) > 0);
/** سبب عدم صلاحية السطور أو '' */
export function jeLinesErr(lines) {
  const L = lines || [];
  for (let i = 0; i < L.length; i++) { const l = L[i] || {}, at = 'السطر ' + (i + 1) + ': ';
    if ([l.debit, l.credit].some(v => { const s = String(v ?? '').trim(); return s !== '' && !(Number.isFinite(Number(s)) && Number(s) >= 0); })) return at + 'مبلغ غير صالح';
    if ([l.debit, l.credit].some(v => Math.abs(num(v) * 100 - hal(v)) > 1e-6)) return at + 'المبلغ بأكثر من هللتين';   // v56.141 (JE-10)
    if (amt(l) > 0 && !l.code) return at + 'مبلغ بلا حساب';
    if (num(l.debit) && num(l.credit)) return at + 'مدين ودائن معًا'; }
  const K = jeKept(L), d = K.reduce((t, l) => t + hal(l.debit), 0), c = K.reduce((t, l) => t + hal(l.credit), 0);
  if (K.length < 2 || !(d > 0)) return 'أكمل البيانات';
  return d === c ? '' : 'فرق ' + (Math.abs(d - c) / 100).toFixed(2);
}
/** v56.141 (JE-08): سبب رفض تصحيح القيد على أحدث نسخة محفوظة، أو ''. was: حالته حين فُتح النموذج */
export function jeEditRace(list, id, was) {
  const j = (list || []).find(x => x && x.id === id); if (!j) return 'حُذف القيد الأصلي — أعد فتح السجل';
  if ((j.status || 'posted') !== (was || 'posted')) return 'تغيّرت حالة القيد أثناء التعديل — أعد فتح السجل';
  return (list || []).some(x => x && x.reverses === id && x.status !== 'rejected') ? 'عُكس القيد أثناء التعديل — أعد فتح السجل' : '';
}
/* v56.142 — دفعة الرقابة. org.jeCtl.on (معطّل افتراضيًا): رقم ثابت للقيد اليدوي (JE-03)، وبيان إلزامي، وسبب العكس وتاريخه (JE-09). */
export const jeCtlOn = (org) => !!(org && org.jeCtl && org.jeCtl.on === true);
/* v56.143 — سياسة الترقيم المعتمدة (قرار المالك 2026-12-09): رمز-سنة المستند-تسلسل من 6 خانات، يبدأ من 1 كل سنة،
   ويُعطى عند الترحيل لا عند الإنشاء (فالمعلّق المحذوف لا يترك فجوة)، ولا يُعاد ترقيم القديم ولا استعمال رقم.
   الدورة سنوية (y، الافتراض) أو شهرية (m): JV-2026-000123 أو JV-2026-03-0001. الصيغتان لا تتصادمان عند التحويل بينهما. */
export const docNoRe = (p) => new RegExp('^' + p + '-(\\d{4})(?:-(\\d{2}))?-(\\d{4,9})$');
export const docNoFmt = (p, key, n) => p + '-' + key + '-' + String(n).padStart(key.length > 4 ? 4 : 6, '0');
/** يرقّم ids المرحّلة بلا رقم في list، بترتيب التاريخ، بعد أعلى رقم لدورة كل منها. يُستدعى داخل الحفظ على أحدث نسخة */
export function docStamp(list, ids, p = 'JV', field = 'jeNo', per = 'y', any = false, alias = '') {
  const re = docNoRe(alias ? '(?:' + p + '|' + alias + ')' : p), top = {}, L = list || [], want = new Set(ids || []), m = per === 'm';
  L.forEach(j => { const x = re.exec(String((j && j[field]) || '')); if (x && !!x[2] === m) { const k = x[1] + (x[2] ? '-' + x[2] : ''); top[k] = Math.max(top[k] || 0, +x[3]); } });
  const go = L.filter(j => j && want.has(j.id) && (any || j.status === 'posted') && !j[field] && /^\d{4}-\d{2}-/.test(String(j.date || ''))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!go.length) return L;
  const no = {}; go.forEach(j => { const k = String(j.date).slice(0, m ? 7 : 4); top[k] = (top[k] || 0) + 1; no[j.id] = docNoFmt(p, k, top[k]); });
  return L.map(j => j && no[j.id] ? { ...j, [field]: no[j.id] } : j);
}
export const jeNoPer = (org) => org && org.jeCtl && org.jeCtl.per === 'm' ? 'm' : 'y';
/** يضيف recs إلى أول القائمة ويرقّم المرحّل منها */
export const jeStamp = (list, recs, per, org) => docStamp([...recs, ...(list || [])], recs.map(r => r.id), jePre(org), 'jeNo', per, false, jeAlias(org)).slice(0, recs.length);
/** JE-04: معرّفات القيود المعلّقة المرتبطة (تصحيح = عكس + مصحّح) تُعتمد أو تُرفض أو تُحذف معًا. يدعم القديم بلا حقل pair */
export function jePairIds(list, j) {
  const L = (list || []).filter(x => x && x.status === 'pending'), ids = new Set([j.id]);
  if (j.pair) L.forEach(x => { if (x.pair === j.pair) ids.add(x.id); });
  else if (j.replaces) L.forEach(x => { if (x.reverses === j.replaces && /^عكس للتصحيح/.test(x.title || '')) ids.add(x.id); });
  else if (j.reverses && /^عكس للتصحيح/.test(j.title || '')) L.forEach(x => { if (x.replaces === j.reverses) ids.add(x.id); });
  return ids;
}
/** JE-09: خطأ سبب العكس أو تاريخه، أو '' */
export function jeRevErr(reason, date, orig) {
  if (String(reason || '').trim().length < 5) return 'اكتب سبب العكس (5 أحرف على الأقل)';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || isNaN(Date.parse(date))) return 'تاريخ العكس غير صالح (سنة-شهر-يوم)';
  return orig && date < String(orig.date || '') ? 'تاريخ العكس قبل تاريخ القيد الأصلي' : '';
}
/* v56.144 — تعميم سياسة الترقيم (قرار المالك 2026-12-09): org.docNo = { on, per } معطّل افتراضيًا.
   السندات RV/PV/OV/TV، وقيد فاتورة المورد BILL، وأمر الشراء PO، والقيد اليدوي JV: رمز-السنة(-الشهر)-تسلسل.
   نقطة البيع: رقم فاتورة متسلسل مستمر لكل جهاز من عدّاد الفواتير (ICV) INV-فرع-جهاز-00000001، ويبقى رقم الطلب اليومي. */
export const docNoOn = (org) => !!(org && org.docNo && (org.docNo.on === true || org.docNo.codes === true));   // v56.338: الرموز الموحّدة تشمل سياسة الترقيم
/* v56.338 (قرار المالك 2026-12-16): مع الرموز الموحّدة الدورة شهرية افتراضيًا لغير المبيعات «لمتابعة كل شهر بشهره» (يبقى اختيار «سنوية» صريحًا ممكنًا)؛ المبيعات سنوية دائمًا (siStamp). */
export const docNoPer = (org) => org && org.docNo && (org.docNo.per === 'm' || (org.docNo.codes === true && org.docNo.per !== 'y')) ? 'm' : 'y';
/** الرقم التالي لمستند واحد بتاريخ date */
export function docNoNext(list, field, p, date, per) {
  const k = String(date || '').slice(0, per === 'm' ? 7 : 4), re = docNoRe(p); let top = 0;
  (list || []).forEach(x => { const g = re.exec(String((x && x[field]) || '')); if (g && g[1] + (g[2] ? '-' + g[2] : '') === k) top = Math.max(top, +g[3]); });
  return docNoFmt(p, k, top + 1);
}
/* v56.338 — رموز موحّدة (طلب المالك 2026-12-16: «MISC للقيود، BILL للمشتريات، INV للمبيعات»)، org.docNo.codes معطّل افتراضيًا.
   للمستندات الجديدة فقط: القيد اليدوي MISC-سنة-تسلسل (يكمل عدّ JV في الدورة نفسها فلا يبدأ من 1 في منتصف السنة)،
   وقيد فاتورة المورد BILL-سنة-تسلسل ولو كانت سياسة الترقيم مطفأة، والرقم الآلي لفاتورة المورد بلا رقم BILL-يوم-تسلسل بدل INV-،
   وفاتورة المبيعات INV-سنة-تسلسل بعدّاد الفواتير نفسه (فيكمل من آخر «فاتورة-سنة-…»). القديم لا يُعاد ترقيمه، وسلسلة فاتورة (ICV/PIH) لا تتغير.
   قرار المالك اللاحق: مرتجع المبيعات RINV والإشعار المدين DINV (سنوي مع المبيعات)، ومرتجع المشتريات RBILL، والتحويل المخزني TRF، وغير المبيعات شهري. */
export const docCodesOn = (org) => !!(org && org.docNo && org.docNo.codes === true);
export const jePre = (org) => docCodesOn(org) ? 'MISC' : 'JV';
export const jeAlias = (org) => docCodesOn(org) ? 'JV' : '';
/** ترقيم القيد اليدوي مفعّل؟ (سياسة الترقيم أو رقابة القيود أو الرموز الموحّدة) */
export const jeNumOn = (org) => docNoOn(org) || jeCtlOn(org);
/** دورة ترقيم القيد اليدوي */
export const jeNumPer = (org) => docNoOn(org) ? docNoPer(org) : jeNoPer(org);
export const posInvNo = (bi, dev, icv) => 'INV-' + bi + '-' + dev + '-' + String(icv).padStart(8, '0');
export const posCrnNo = (bi, dev, icv) => 'CRN-' + bi + '-' + dev + '-' + String(icv).padStart(8, '0');
/* v56.145 — دفعة الاستعمال (ضمن org.jeCtl.on): استيراد سطور من Excel (JE-12)، وفحص القيود عالية المخاطر (JE-13). */
const HD = { code: /^(الحساب|رمز الحساب|رقم الحساب|account|code)$/i, debit: /^(مدين|debit)$/i, credit: /^(دائن|credit)$/i, memo: /^(البيان|بيان|الوصف|memo|description)$/i };
/** شبكة Excel/CSV ← سطور القيد. accounts: حسابات الدليل. يرجع { lines, errs } ولا يحفظ شيئًا */
export function jeGridLines(grid, accounts) {
  const G = (grid || []).map(r => (r || []).map(c => String(c ?? '').trim())), errs = [], lines = [];
  const h = G.findIndex(r => r.some(c => HD.code.test(c)) && r.some(c => HD.debit.test(c)) && r.some(c => HD.credit.test(c)));
  if (h < 0) return { lines, errs: ['لم أجد صف العناوين: الحساب، مدين، دائن (والبيان اختياري)'] };
  const col = (k) => G[h].findIndex(c => HD[k].test(c)), ci = { code: col('code'), debit: col('debit'), credit: col('credit'), memo: col('memo') };
  const ok = new Set((accounts || []).filter(a => !a.susp && !a.off).map(a => String(a.code)));
  G.slice(h + 1).forEach((r, k) => { const at = 'الصف ' + (h + k + 2) + ': ';
    if (!r.some(Boolean)) return; if (lines.length >= 200) { if (errs.length < 20) errs.push(at + 'أكثر من 200 سطر'); return; }
    const code = (/^[0-9A-Za-z-]+/.exec(r[ci.code] || '') || [''])[0], n = (v) => String(v || '').replace(/[,\s]/g, '');
    const d = n(r[ci.debit]), c = n(r[ci.credit]);
    if (!code || !ok.has(code)) { if (errs.length < 20) errs.push(at + 'حساب غير موجود «' + (r[ci.code] || '') + '»'); return; }
    if ([d, c].some(v => v && !(Number.isFinite(+v) && +v >= 0))) { if (errs.length < 20) errs.push(at + 'مبلغ غير صالح'); return; }
    lines.push({ code, debit: +d ? d : '', credit: +c ? c : '', projectId: '', deptId: '', ...(ci.memo >= 0 && r[ci.memo] ? { memo: r[ci.memo].slice(0, 200) } : {}) }); });
  return { lines, errs };
}
export const JE_RISK = { noDesc: 'بلا بيان واضح', round: 'مبلغ مدوّر', monthEnd: 'آخر أيام الشهر', late: 'أُدخل بعد انتهاء شهره', weekend: 'أُدخل في عطلة نهاية الأسبوع', self: 'أدخله ورحّله الشخص نفسه', rare: 'منشئ نادر الإدخال', large: 'مبلغ أعلى من المعتاد' };
/** مؤشرات ISA 240 للقيود اليدوية — للمراجعة لا للحكم. list: القيود اليدوية غير المرفوضة */
export function jeRisk(list) {
  const L = (list || []).filter(j => j && j.status !== 'rejected' && Array.isArray(j.lines)), tot = (j) => Math.round(j.lines.reduce((t, l) => t + (Number(l.debit) || 0), 0) * 100) / 100;
  const by = {}; L.forEach(j => { by[j.by || ''] = (by[j.by || ''] || 0) + 1; });
  const amts = L.map(tot).sort((a, b) => a - b), p95 = amts.length >= 20 ? amts[Math.floor(amts.length * 0.95) - 1] : Infinity;
  const ksa = (iso) => { const t = Date.parse(iso || ''); return isNaN(t) ? null : new Date(t + 3 * 3600e3); };
  return L.map(j => { const t = tot(j), f = [], d = String(j.date || ''), c = ksa(j.createdAt);
    if (String(j.title || '').trim().length < 6 || /^قيد (يدوي|افتتاحي)$/.test(String(j.title || '').trim())) f.push('noDesc');
    if (t >= 1000 && t % 1000 === 0) f.push('round');
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && +d.slice(8) >= new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate() - 2) f.push('monthEnd');
    if (c && c.toISOString().slice(0, 7) > d.slice(0, 7)) f.push('late');
    if (c && [5, 6].includes(c.getUTCDay())) f.push('weekend');
    if (j.approvedBy && j.approvedBy === j.by && !j.recurId) f.push('self');
    if (L.length >= 20 && by[j.by || ''] / L.length < 0.05) f.push('rare');
    if (t > p95) f.push('large');
    return { j, total: t, flags: f }; }).filter(x => x.flags.length).sort((a, b) => b.flags.length - a.flags.length || b.total - a.total);
}
export const jeDraftKey = (me) => 'mizan:jeDraft:' + ((me && (me.id || me.name)) || '');
/* v56.338 — قرار المالك 2026-12-16: «كل شيء يحتاج ترقيم تسلسلي اقترح له رمز حتى المدفوعات» — يُستدعى مركزيًا عند الحفظ (على أحدث نسخة) مع الرموز الموحّدة.
   السجل الجديد فقط (معرّف لم يكن في القائمة قبل الحفظ) في المجموعات أدناه يأخذ رمزه الحالي (الحروف قبل أول «-») بصيغة رمز-سنة-شهر-تسلسل
   إن لم يكن بها، ودفعة المورد الجديدة PAY-سنة-شهر-تسلسل، وتحصيل فاتورة المبيعات الجديد RCPT-سنة-تسلسل (سنوي كالمبيعات).
   لا يُمس سجل قديم ولا سجل موقَّع (توقيعه على محتواه)، ولا يُعاد استعمال رقم. */
export const CODE_COLS = ['whTransfers', 'purchaseReqs', 'invWd', 'eclDocs', 'impairDocs', 'prepaids', 'priorFixes', 'reserveDocs', 'zakatDocs', 'rfqs'];
const codedRe = /^[A-Z]{2,6}-\d{4}(-\d{2})?-\d{4,9}$/;
const isSigned = (x) => Object.keys(x || {}).some(k => /^sig/.test(k));
const dateOf = (x, td) => (/^\d{4}-\d{2}-\d{2}/.test(String((x && x.date) || '')) ? String(x.date) : td);
/** يرقّم الجديد في مجموعة واحدة؛ يرجع القائمة نفسها إن لم يتغير شيء */
export function codesStampList(prevList, list, per, td) {
  if (!Array.isArray(list)) return list;
  const had = new Set((prevList || []).map(x => x && x.id)); let L = list, ch = false;
  list.forEach((x, i) => { if (!x || had.has(x.id) || isSigned(x) || codedRe.test(String(x.no || ''))) return;
    const p = (/^([A-Z]{2,6})-/.exec(String(x.no || '')) || [])[1]; if (!p) return;
    const no = docNoNext(L, 'no', p, dateOf(x, td), per); if (!ch) { L = list.slice(); ch = true; } L[i] = { ...x, no }; });
  return L;
}
/** يرقّم الدفعات/التحصيلات الجديدة داخل المستندات (arr = 'payments' أو 'receipts') */
export function codesStampSub(prevList, list, arr, p, per, td) {
  if (!Array.isArray(list)) return list;
  const old = new Set(); (prevList || []).forEach(d => ((d && d[arr]) || []).forEach(y => y && y.id != null && old.add(d.id + '|' + y.id)));
  const flat = () => { const a = []; (L || []).forEach(d => ((d && d[arr]) || []).forEach(y => a.push(y))); return a; };
  let L = list, ch = false;
  list.forEach((d, i) => { const ys = (d && d[arr]) || []; if (!ys.length) return; let ys2 = ys, c2 = false;
    ys.forEach((y, j) => { if (!y || y.no || y.id === 'legacy' || old.has(d.id + '|' + y.id) || !(Number(y.amount) || 0)) return;
      const no = docNoNext(flat(), 'no', p, dateOf(y, dateOf(d, td)), per); if (!c2) { ys2 = ys.slice(); c2 = true; } ys2[j] = { ...y, no };
      if (!ch) { L = list.slice(); ch = true; } L[i] = { ...d, [arr]: ys2 }; });
  });
  return L;
}
/** الطبقة المركزية: prev/next = ملف العمليات قبل الحفظ وبعده. بلا الرموز: next نفسه حرفيًا */
export function codesStamp(prev, next, org, td) {
  if (!docCodesOn(org) || !next) return next; const per = docNoPer(org); let r = next;
  CODE_COLS.forEach(k => { if (Array.isArray(r[k]) && r[k] !== (prev || {})[k]) { const s = codesStampList((prev || {})[k], r[k], per, td); if (s !== r[k]) r = { ...r, [k]: s }; } });
  if (Array.isArray(r.invoices) && r.invoices !== (prev || {}).invoices) { const s = codesStampSub((prev || {}).invoices, r.invoices, 'payments', 'PAY', per, td); if (s !== r.invoices) r = { ...r, invoices: s }; }
  if (Array.isArray(r.salesInvoices) && r.salesInvoices !== (prev || {}).salesInvoices) { const s = codesStampSub((prev || {}).salesInvoices, r.salesInvoices, 'receipts', 'RCPT', 'y', td); if (s !== r.salesInvoices) r = { ...r, salesInvoices: s }; }
  return r;
}

/* v56.344 — طلب المالك 2026-12-17: «رمز الفواتير الخاصة بنقاط البيع كل فرع وله رمز معين، وعند إنشاء أي فرع يتولد الرمز تلقائيًا».
   رمز الفرع posCode (حروف لاتينية كبيرة وأرقام، 2–6) يُعطى تلقائيًا للفرع الجديد B01، B02… (بعد أعلى رقم مستعمل، لا يُعاد) ويُعدَّل من نموذج الفرع.
   مع الرموز الموحّدة: فاتورة نقطة البيع INV-<رمز الفرع>-<الجهاز>-<عدّاد الجهاز> ومرتجعها RINV-…؛ العدّاد (ICV) نفسه بلا تغيير. */
export const POS_CODE_RE = /^[A-Z0-9]{2,6}$/;
export function brCodeNext(branches) {
  let mx = 0; (branches || []).forEach((b, i) => { const g = /^B(\d{2,4})$/.exec(String((b && b.posCode) || '')); mx = Math.max(mx, g ? +g[1] : 0); });
  return 'B' + String(mx + 1).padStart(2, '0');
}
/** يملأ رمز كل فرع بلا رمز (بالترتيب) — يرجع القائمة نفسها إن لم يتغير شيء */
export function brCodesFill(branches) {
  if (!Array.isArray(branches) || branches.every(b => !b || b.posCode)) return branches;
  const L = branches.slice(); L.forEach((b, i) => { if (b && !b.posCode) L[i] = { ...b, posCode: brCodeNext(L) }; }); return L;
}
/** خطأ رمز الفرع أو '' (الصيغة والتكرار) */
export function brCodeErr(branches, b) {
  const c = String((b && b.posCode) || '');
  if (!c) return ''; if (!POS_CODE_RE.test(c)) return 'رمز الفرع: من 2 إلى 6 حروف لاتينية كبيرة أو أرقام (مثل B01 أو RYD)';
  return (branches || []).some(x => x && x.id !== b.id && x.posCode === c) ? 'رمز الفرع «' + c + '» مستعمل لفرع آخر' : '';
}
/** رمز الفرع في الفاتورة: المحفوظ، وإلا ترتيب الفرع (كما كان) */
export const brPosCode = (org, br) => (br && br.posCode) || ('B' + String(Math.max(1, ((org && org.branches) || []).findIndex(b => b && br && b.id === br.id) + 1)).padStart(2, '0'));
export const posInvNoOf = (org, br, bi, dev, icv) => docCodesOn(org) ? 'INV-' + brPosCode(org, br) + '-' + dev + '-' + String(icv).padStart(8, '0') : posInvNo(bi, dev, icv);
export const posRetNoOf = (org, br, bi, dev, icv) => docCodesOn(org) ? 'RINV-' + brPosCode(org, br) + '-' + dev + '-' + String(icv).padStart(8, '0') : posCrnNo(bi, dev, icv);
