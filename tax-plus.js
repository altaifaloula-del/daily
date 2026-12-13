/* v56.152 — أدوات ضريبية جاهزة عند الحاجة (مفتاح org.taxPlus.on، معطّل افتراضيًا). دوال نقية.
   TX-04: تصنيف ما بلا ضريبة (صفرية محلية، صادرات، معفاة، خارج النطاق) ← البنود 3 و4 و5 و10 و11 — قرار المالك: مؤجَّل حتى الحاجة.
   TX-05: مستند استيراد بضريبة مدفوعة في الجمارك ← البند 8 (قيد يدوي يحمل vat.imp).
   TX-06: مطابقة الإقرار مع ملف الفواتير المُصدَّر من منصة «فاتورة» (رقمًا رقمًا، ثم يومًا يومًا لما بلا رقم).
   TX-07: فحص سجل ضريبة الاستقطاع الشهري مع الدفتر (2107) وحساب كل سند.
   لا رقم نظامي مفترض: النسب من الإعداد والمستند، ولا مواعيد. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const taxPlusOn = (org) => !!(org && org.taxPlus && org.taxPlus.on);
export const VAT_CATS = Object.freeze({ Z: { ar: 'صفرية محلية', s: '3', p: '10' }, X: { ar: 'صادرات', s: '4', p: '' }, E: { ar: 'معفاة', s: '5', p: '11' }, O: { ar: 'خارج النطاق', s: '', p: '' } });
/** TX-04: بنود الإقرار لما بلا ضريبة من سجل الضريبة (rows = vatRegister().rows)، tags = ops.vatTags [{ id, cat }] */
export function vatCatBoxes(rows, tags) {
  const T = {}; (tags || []).forEach(t => { if (t && t.id && VAT_CATS[t.cat]) T[t.id] = t.cat; });
  const B = { 3: 0, 4: 0, 5: 0, 10: 0, 11: 0 }, un = [], out = []; let bad = 0;
  (rows || []).filter(r => !(Math.abs(Number(r.vat) || 0) > 0.004) && !r.rc && !r.cats).forEach(r => { const c = T[r.id];   // v56.238: المصنّف بفئات السطر لا يُوسم (الفئات أولًا — قرار المالك)
    if (!c) { un.push(r); return; } if (c === 'O') { out.push(r); return; }
    const box = r.k === 's' ? VAT_CATS[c].s : VAT_CATS[c].p; if (!box) { bad++; un.push({ ...r, why: 'تصنيف لا يناسب ' + (r.k === 's' ? 'المبيعات' : 'المشتريات') }); return; } B[box] = r2(B[box] + (Number(r.net) || 0)); });
  const sum = (k) => r2(out.filter(r => r.k === k).reduce((t, r) => t + (Number(r.net) || 0), 0));
  return { B, un, out, outS: sum('s'), outP: sum('p'), bad, tagged: Object.keys(T).length };
}
/** TX-05: قيد مستند الاستيراد — مدين 1501 بالضريبة المدفوعة في الجمارك / دائن حساب السداد. الوعاء للبند 8 فقط (قيمة البضاعة تُقيَّد بفاتورتها). */
export function vatImportErr(f) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f && f.date || ''))) return 'تاريخ البيان الجمركي غير صالح';
  if (!String(f.decl || '').trim()) return 'رقم البيان الجمركي مطلوب';
  const b = Number(f.base), v = Number(f.vat); if (!(b > 0)) return 'القيمة الخاضعة (الوعاء) مطلوبة'; if (!(v > 0) || v >= b) return 'الضريبة المدفوعة في الجمارك مطلوبة وأقل من الوعاء';
  if ([b, v].some(x => Math.abs(x * 100 - Math.round(x * 100)) > 1e-6)) return 'المبالغ بخانتين عشريتين على الأكثر'; if (!f.acc) return 'اختر حساب السداد'; return '';
}
export function vatImportRec(f, me, id, at) {
  const v = r2(f.vat), b = r2(f.base), decl = String(f.decl).trim().slice(0, 40);
  return { id, date: f.date, title: 'ضريبة استيراد مدفوعة في الجمارك — بيان ' + decl + (f.party ? ' — ' + String(f.party).trim().slice(0, 60) : ''), opening: false, by: (me && me.name) || '', byId: (me && me.id) || '', createdAt: at,
    vat: { out: 0, inn: v, netSales: 0, netPurch: b, imp: true, decl }, ...(f.branchId ? { branchId: f.branchId } : {}), lines: [{ code: '1501', debit: v, credit: 0 }, { code: String(f.acc), debit: 0, credit: v }] };
}
/** البند 8 من سجل الضريبة: صفوف الاستيراد (reg.imp) */
export const vatImpBox = (rows) => { const R = (rows || []).filter(r => r.imp); return { n: R.length, net: r2(R.reduce((t, r) => t + (Number(r.net) || 0), 0)), vat: r2(R.reduce((t, r) => t + (Number(r.vat) || 0), 0)) }; };

/* TX-06: ملف «فاتورة» — التعرف على الأعمدة من الترويسة (عربي/إنجليزي)، ثم المطابقة */
const H = { no: /رقم الفاتورة|invoice\s*(no|number|#)|^id$|رقم المستند/i, date: /التاريخ|تاريخ الإصدار|issue\s*date|date/i, vat: /ضريبة|vat|tax\s*amount/i, total: /الإجمالي|المبلغ الإجمالي|total|amount/i, type: /النوع|type|نوع/i };
export function fatooraMap(grid) {
  for (let r = 0; r < Math.min(10, (grid || []).length); r++) { const h = (grid[r] || []).map(x => String(x || '').trim()), m = {};
    Object.entries(H).forEach(([k, re]) => { const i = h.findIndex((x, j) => re.test(x) && !Object.values(m).includes(j) && !(k === 'total' && /ضريبة|vat|tax/i.test(x))); if (i >= 0) m[k] = i; });
    if (m.date != null && m.vat != null && (m.no != null || m.total != null)) return { ...m, start: r + 1 }; }
  return null;
}
const num = (x) => { const s = String(x == null ? '' : x).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s]/g, '').replace('٫', '.'); const n = Number(s.replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; };
const dt = (x) => { const s = String(x || '').trim(); let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); return ''; };
export function fatooraRows(grid, map) { const out = []; for (let r = map.start; r < grid.length; r++) { const g = grid[r] || []; const d = dt(g[map.date]); if (!d) continue;
  out.push({ no: map.no != null ? String(g[map.no] || '').trim() : '', date: d, vat: r2(num(g[map.vat])), total: map.total != null ? r2(num(g[map.total])) : 0 }); } return out; }
/** reg: صفوف المبيعات من سجل الضريبة في الفترة؛ file: صفوف الملف. يطابق بالرقم أولًا، ثم ما بلا رقم بمجموع اليوم. */
export function fatooraRecon(reg, file, from, to) {
  const inP = (d) => (!from || d >= from) && (!to || d <= to), R = (reg || []).filter(r => inP(r.date)), F = (file || []).filter(r => inP(r.date));
  const fByNo = {}; F.filter(x => x.no).forEach(x => { (fByNo[x.no] = fByNo[x.no] || []).push(x); });
  const noDiff = [], onlyBooks = [], used = new Set();
  R.filter(r => r.no).forEach(r => { const f = (fByNo[r.no] || []).find(x => !used.has(x)); if (!f) { onlyBooks.push(r); return; } used.add(f); if (Math.abs(r2(r.vat) - f.vat) > 0.009) noDiff.push({ no: r.no, date: r.date, books: r2(r.vat), file: f.vat, diff: r2(r.vat - f.vat) }); });
  const day = {}; const add = (d, k, v) => { (day[d] = day[d] || { books: 0, file: 0 })[k] = r2(day[d][k] + v); };
  R.filter(r => !r.no).forEach(r => add(r.date, 'books', Number(r.vat) || 0)); const numbered = R.some(r => r.no), onlyFile = F.filter(x => x.no && !used.has(x) && numbered);   // دفاتر مرقّمة: الرقم غير المطابق «في الملف فقط»؛ وإلا يُقارن بمجموع اليوم
  F.filter(x => !used.has(x) && !onlyFile.includes(x)).forEach(x => add(x.date, 'file', x.vat));
  const days = Object.entries(day).map(([d, v]) => ({ date: d, ...v, diff: r2(v.books - v.file) })).filter(x => Math.abs(x.diff) > 0.009).sort((a, b) => a.date.localeCompare(b.date));
  const tb = r2(R.reduce((t, r) => t + (Number(r.vat) || 0), 0)), tf = r2(F.reduce((t, x) => t + x.vat, 0));
  return { books: tb, file: tf, diff: r2(tb - tf), nBooks: R.length, nFile: F.length, noDiff, onlyBooks, onlyFile, days, ok: Math.abs(tb - tf) < 0.01 && !noDiff.length };
}
/* TX-07: فحص سجل الاستقطاع للشهر — rows/tot من whtRows، وحركة 2107 الدائنة في الشهر من القيود، والسندات */
export function whtCheck(W, entries, ym, acc = '2107', types = []) {
  const issues = [], led = r2((entries || []).filter(e => String(e.date || '').slice(0, 7) === ym).reduce((t, e) => t + (e.lines || []).filter(l => l.code === acc).reduce((s, l) => s + (Number(l.credit) || 0), 0), 0));
  if (Math.abs(led - W.tot.wht) > 0.009) issues.push({ sev: 'bad', t: 'مجموع السجل ' + W.tot.wht.toFixed(2) + ' ≠ المقيد دائنًا في ' + acc + ' خلال الشهر ' + led.toFixed(2) + ' — قيد يدوي على الحساب أو سند غير مرحّل' });
  const T = {}; (types || []).forEach(t => { T[t.name] = t; });
  W.rows.forEach(r => { const rate = Number(r.rate); if (!(rate > 0)) issues.push({ sev: 'bad', t: 'سند ' + (r.no || r.id) + ': بلا نسبة استقطاع' });
    else if (Math.abs(r2(Math.round(r.gross * rate) / 100) - r.wht) > 0.009) issues.push({ sev: 'bad', t: 'سند ' + (r.no || r.id) + ': الاستقطاع ' + r.wht.toFixed(2) + ' لا يساوي ' + rate + '% من ' + r.gross.toFixed(2) });
    if (!r.country) issues.push({ sev: 'warn', t: 'سند ' + (r.no || r.id) + ': دولة المورد غير محددة' });
    if (Math.abs(r2(r.gross - r.wht) - r.net) > 0.009) issues.push({ sev: 'bad', t: 'سند ' + (r.no || r.id) + ': الصافي لا يساوي الإجمالي ناقص الاستقطاع' }); });
  return { led, issues, ok: !issues.some(i => i.sev === 'bad') };
}

/** v56.238 (قرار المالك بعد المراجعة الضريبية): بنود المشتريات 7 و10 و11 و12 في «نموذج الإقرار» مع الأدوات الضريبية.
 *  F.p يجمع القيود ذات الضريبة فقط، فالموسوم بلا ضريبة ليس فيه: لا يُطرح من البند 7، ويُضاف صفريه ومعفاه للبند 12 (وخارج النطاق لا يدخل).
 *  كان (v56.152): 7 = F.p − الموسوم − الاستيراد، و12 = F.p + F.rc − خارج النطاق — فينقص البند 7 بالموسوم ولا يدخل الموسوم في 12.
 *  VC = فئات السطر (v56.238): الصفري والمعفى من فواتير الموردين المصنّفة. */
export function vatPurchBoxes(F, TPC, TPI, VC) {
  const B10 = r2(((TPC && TPC.B[10]) || 0) + ((VC && VC.z) || 0)), B11 = r2(((TPC && TPC.B[11]) || 0) + ((VC && VC.e) || 0)), imp = (TPI && TPI.net) || 0, impV = (TPI && TPI.vat) || 0;
  return { b7: r2(F.p - imp), b7v: r2(F.pV + F.pVAdj - impV), b8: imp, b8v: impV, b10: B10, b11: B11, b12: r2(F.p + F.rc + B10 + B11), b12v: r2(F.pV + F.pVAdj + F.rcIn) };
}

/** v56.243 (قرار المالك: توحيد مصدر الإقرار بين «سجل الضريبة» و«نموذج الإقرار») — تقسيم ما بلا ضريبة من صفوف السجل نفسه للشاشتين:
 *  فئات السطر (cats) أولًا، ثم وسوم الأدوات الضريبية (tags — تُمرَّر فقط إن كانت مفعّلة)، وما بقي «غير مصنف». خارج النطاق يُستبعد.
 *  الاحتساب العكسي له بنده (9) فلا يدخل هنا. rows = [...vatRegister().sales, ...vatRegister().purch] */
export function vatSplit(rows, tags) {
  const T = {}; (tags || []).forEach(t => { if (t && t.id && VAT_CATS[t.cat]) T[t.id] = t.cat; });
  const s = { 3: 0, 4: 0, 5: 0, un: 0, out: 0, unN: 0 }, p = { 10: 0, 11: 0, un: 0, out: 0, unN: 0, cS: 0 };
  (rows || []).forEach(r => { if (!r || r.rc) return; const n = Number(r.net) || 0;
    if (r.k === 'p' && r.cats) { p.cS = r2(p.cS + ((r.cats.S || {}).net || 0)); p[10] = r2(p[10] + ((r.cats.Z || {}).net || 0)); p[11] = r2(p[11] + ((r.cats.E || {}).net || 0)); p.out = r2(p.out + ((r.cats.O || {}).net || 0)); return; }
    if (Math.abs(Number(r.vat) || 0) > 0.004) return;
    const c = T[r.id], X = r.k === 's' ? s : r.k === 'p' ? p : null; if (!X) return;
    if (c === 'O') { X.out = r2(X.out + n); return; }
    const box = c ? (r.k === 's' ? VAT_CATS[c].s : VAT_CATS[c].p) : '';
    if (box) X[box] = r2(X[box] + n); else { X.un = r2(X.un + n); X.unN++; } });
  return { s, p, tagged: Object.keys(T).length };
}
