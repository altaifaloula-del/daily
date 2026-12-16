/* v56.277 — الإغلاق اليومي: الفترة (يوم/شهر/سنة/تاريخ محدد/من-إلى) + إحصائية المعتمد وغير المعتمد + تصدير Excel وPDF.
   دوال نقية تقرأ قائمة الإغلاقات المعروضة فقط — لا تكتب ولا تغيّر أي رقم أو قيد.
   «معتمد» = الحالة approved كما تُعرض في الشاشة (الإغلاق «المعتمد» بلا سجل محمي يصل هنا مرحّلًا فيُحسب غير معتمد).
   المجاميع بالهللة (أعداد صحيحة) ثم تُقسم على 100 — لا تراكم لكسور الفاصلة العائمة. */

export const CLS_ST_AR = { draft: 'مسودة', submitted: 'مرحّل للمراجعة', approved: 'مدقّق ومعتمد', rejected: 'مرفوض' };
export const CLS_ST_ORDER = ['approved', 'submitted', 'draft', 'rejected'];
export const CLS_PERIOD_MODES = ['all', 'day', 'month', 'year', 'range'];
export const CLS_PERIOD_AR = { all: 'كل الفترات', day: 'يوم محدد', month: 'شهر محدد', year: 'سنة محددة', range: 'من تاريخ إلى تاريخ' };

const RX_DAY = /^\d{4}-\d{2}-\d{2}$/, RX_MON = /^\d{4}-(0[1-9]|1[0-2])$/, RX_YEAR = /^\d{4}$/;
const pad = (n) => String(n).padStart(2, '0');
const monthLast = (ym) => { const [y, m] = ym.split('-').map(Number); return ym + '-' + pad(new Date(Date.UTC(y, m, 0)).getUTCDate()); };

/** حدود الفترة { from, to } بصيغة YYYY-MM-DD ('' = مفتوح). مدخل غير صالح = بلا حد (لا يُخفي شيئًا خطأً). من > إلى تُبدَّلان. */
export function clsPeriodRange(p) {
  const P = p || {}, mode = CLS_PERIOD_MODES.includes(P.mode) ? P.mode : 'all';
  if (mode === 'day') return RX_DAY.test(P.day || '') ? { from: P.day, to: P.day } : { from: '', to: '' };
  if (mode === 'month') return RX_MON.test(P.month || '') ? { from: P.month + '-01', to: monthLast(P.month) } : { from: '', to: '' };
  if (mode === 'year') return RX_YEAR.test(String(P.year || '')) ? { from: P.year + '-01-01', to: P.year + '-12-31' } : { from: '', to: '' };
  if (mode === 'range') {
    let f = RX_DAY.test(P.from || '') ? P.from : '', t = RX_DAY.test(P.to || '') ? P.to : '';
    if (f && t && f > t) [f, t] = [t, f];
    return { from: f, to: t };
  }
  return { from: '', to: '' };
}

/** عزل التاريخ اتجاهيًا (LRI…PDI) — بدونه يقلب سياق RTL «2026-11» إلى «11-2026» في الشاشة والطباعة */
const ltr = (d) => '\u2066' + d + '\u2069';
export const clsPlain = (s) => String(s == null ? '' : s).replace(/[\u2066-\u2069]/g, '');
/** وصف الفترة بالعربية للشاشة والتقرير (التواريخ معزولة اتجاهيًا) */
export function clsPeriodLabel(p) {
  const P = p || {}, mode = CLS_PERIOD_MODES.includes(P.mode) ? P.mode : 'all', R = clsPeriodRange(P);
  if (mode === 'day' && R.from) return 'يوم ' + ltr(R.from);
  if (mode === 'month' && R.from) return 'شهر ' + ltr(P.month);
  if (mode === 'year' && R.from) return 'سنة ' + ltr(P.year);
  if (mode === 'range' && (R.from || R.to)) return (R.from ? 'من ' + ltr(R.from) : 'حتى') + (R.to ? (R.from ? ' إلى ' : ' ') + ltr(R.to) : ' فما بعد');
  return CLS_PERIOD_AR.all;
}

/** تصفية الإغلاقات بالفترة والحالة والفرع والبحث — نفس منطق الشاشة القائم، مرتبة بالأحدث ثم الفرع.
    f = { from, to, st, bid, q, keep } ؛ keep دالة اختيارية لقيد الدور (الكاشير: اليوم فقط) */
export function clsFilter(closings, f) {
  const F = f || {}, st = F.st || 'all', bid = F.bid || 'all', q = F.q || '';
  return (closings || []).filter(c => c && (!F.keep || F.keep(c)))
    .filter(c => st === 'all' || c.status === st)
    .filter(c => bid === 'all' || c.branchId === bid)
    .filter(c => !F.from || String(c.date || '') >= F.from)
    .filter(c => !F.to || String(c.date || '') <= F.to)
    .filter(c => !q || ((c.branchName || '') + (c.date || '') + (c.managerName || '')).includes(q))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.branchName || '').localeCompare(String(b.branchName || '')));
}

const hal = (v) => { const n = Number(v); return isFinite(n) ? Math.round(n * 100) : 0; };
const FIELDS = [['rev', 'totalRevenue'], ['exp', 'totalExpenses'], ['expected', 'expectedCashInSafe'], ['actual', 'actualCashCount'], ['var', 'variance']];
const bucket = () => ({ n: 0, rev: 0, exp: 0, expected: 0, actual: 0, var: 0 });
const add = (B, c) => { B.n++; FIELDS.forEach(([k, f]) => { B[k] += hal(c[f]); }); };
const done = (B) => { const o = { n: B.n }; FIELDS.forEach(([k]) => { o[k] = B[k] / 100; }); return o; };
/** معتمد = approved وأرقامه تطابق بصمة توقيع اعتماده؛ «لا يطابق التوقيع» يُحسب غير معتمد (تحفّظ رقابي) ويُعدّ منفصلًا */
export const clsSigBad = (c) => !!c && c.status === 'approved' && !!c._clrDigestBad;
export const clsIsApproved = (c) => !!c && c.status === 'approved' && !c._clrDigestBad;

/** الإحصائية: الكل، المعتمد، غير المعتمد، كل حالة، وكل فرع (معتمد/غير معتمد) */
export function clsStats(list) {
  const all = bucket(), ap = bucket(), na = bucket(), bySt = {}, br = new Map(); let sigBad = 0;
  (list || []).forEach(c => {
    if (!c) return;
    const okA = clsIsApproved(c); if (clsSigBad(c)) sigBad++;
    add(all, c); add(okA ? ap : na, c);
    const s = CLS_ST_AR[c.status] ? c.status : 'other';
    add(bySt[s] = bySt[s] || bucket(), c);
    const id = c.branchId || '', b = br.get(id) || { id, name: c.branchName || id || '—', all: bucket(), approved: bucket(), pending: bucket() };
    add(b.all, c); add(okA ? b.approved : b.pending, c); br.set(id, b);
  });
  const byStatus = {}; [...CLS_ST_ORDER, 'other'].forEach(s => { if (bySt[s]) byStatus[s] = done(bySt[s]); });
  const byBranch = [...br.values()].sort((a, b) => a.name.localeCompare(b.name)).map(b => ({ id: b.id, name: b.name, all: done(b.all), approved: done(b.approved), pending: done(b.pending) }));
  return { all: done(all), approved: done(ap), pending: done(na), byStatus, byBranch, sigBad };
}

/** ملاحظة رقابية: إغلاقات «معتمدة» أرقامها لا تطابق بصمة توقيع اعتمادها ⇒ محسوبة ضمن غير المعتمد */
export const CLS_SIGBAD_NOTE = (n) => 'تنبيه: ' + n + ' من الإغلاقات المعتمدة أرقامها لا تطابق توقيع اعتمادها، فحُسبت ضمن «غير معتمد» حتى يُعاد اعتمادها';
/** ما يشمله «غير معتمد» */
export const CLS_PENDING_HINT = 'مرحّل للمراجعة + مسودة + مرفوض';

/* ---------- التصدير ---------- */
const COLS = [
  { key: 'date', label: 'التاريخ', type: 'date' }, { key: 'branch', label: 'الفرع' },
  { key: 'rev', label: 'الإيراد', type: 'money', total: 'sum' }, { key: 'exp', label: 'المصروف', type: 'money', total: 'sum' },
  { key: 'expected', label: 'المتوقع بالصندوق', type: 'money', total: 'sum' }, { key: 'actual', label: 'الفعلي', type: 'money', total: 'sum' },
  { key: 'var', label: 'الفرق', type: 'money', total: 'sum' }, { key: 'status', label: 'الحالة' }];
const rowOf = (c, dateFmt) => ({ date: dateFmt ? dateFmt(c.date) : (c.date || ''), branch: c.branchName || '', rev: hal(c.totalRevenue) / 100, exp: hal(c.totalExpenses) / 100,
  expected: hal(c.expectedCashInSafe) / 100, actual: hal(c.actualCashCount) / 100, var: hal(c.variance) / 100, status: CLS_ST_AR[c.status] || String(c.status || '') });

/** وصف الفلاتر المطبقة: [[الاسم، القيمة]] */
export function clsFilterDesc(ctx) {
  const X = ctx || {}, out = [['الفترة', clsPeriodLabel(X.period)]];
  out.push(['الحالة', X.st && X.st !== 'all' ? (CLS_ST_AR[X.st] || X.st) : 'كل الحالات']);
  out.push(['الفرع', X.bid && X.bid !== 'all' ? (X.branchName || X.bid) : 'كل الفروع']);
  if (X.q) out.push(['البحث', X.q]);
  return out;
}

/** مواصفة التقرير الموحد (rptXlsxRows/rptHtml): التفاصيل مجمعة «معتمد / غير معتمد» بمجاميع فرعية ومجموع عام */
export function clsDetailSpec(list, ctx) {
  const X = ctx || {}, L = list || [];
  const groups = [['معتمد', L.filter(clsIsApproved)], ['غير معتمد', L.filter(c => !clsIsApproved(c))]]
    .filter(([, r]) => r.length).map(([label, r]) => ({ label, rows: r.map(c => rowOf(c, X.dateFmt)) }));
  return { id: 'closings-report', title: 'تقرير الإغلاقات اليومية', sub: clsPeriodLabel(X.period), template: 'list', orientation: 'landscape', lang: 'ar',
    columns: COLS, rows: [], groups, filters: clsFilterDesc(X), meta: { user: X.user || '', source: 'مُكتسَب — الإغلاق اليومي' } };
}

const SCOLS = [{ key: 'k', label: 'البند' }, { key: 'n', label: 'العدد', type: 'int' }, { key: 'rev', label: 'الإيراد', type: 'money' }, { key: 'exp', label: 'المصروف', type: 'money' },
  { key: 'expected', label: 'المتوقع بالصندوق', type: 'money' }, { key: 'actual', label: 'الفعلي', type: 'money' }, { key: 'var', label: 'الفرق', type: 'money' }];
/** مواصفة ورقة الإحصائية — بلا total:'sum' (الأقسام تتداخل فلا تُجمع)؛ الإجمالي صف صريح */
export function clsStatsSpec(stats, ctx) {
  const S = stats || clsStats([]), X = ctx || {}, r = (k, b, bold) => ({ k, ...b, ...(bold ? { _bold: true } : {}) });
  const groups = [
    { label: 'حسب الاعتماد', subtotal: false, rows: [r('معتمد', S.approved), r('غير معتمد', S.pending), r('الإجمالي', S.all, true)] },
    { label: 'حسب الحالة', subtotal: false, rows: Object.entries(S.byStatus).map(([s, b]) => r(CLS_ST_AR[s] || 'أخرى', b)) },
  ];
  const notes = S.sigBad ? [CLS_SIGBAD_NOTE(S.sigBad)] : [];
  if (S.byBranch.length) groups.push({ label: 'حسب الفرع', subtotal: false, rows: S.byBranch.flatMap(b => [r(b.name + ' — معتمد', b.approved), r(b.name + ' — غير معتمد', b.pending), r(b.name + ' — الإجمالي', b.all, true)]) });
  if (notes.length) groups.push({ label: notes[0], subtotal: false, rows: [] });
  return { id: 'closings-stats', title: 'إحصائية الإغلاقات', sub: clsPeriodLabel(X.period), template: 'summary', orientation: 'landscape', lang: 'ar', columns: SCOLS, rows: [], groups, notes,
    filters: clsFilterDesc(X), meta: { user: X.user || '', source: 'مُكتسَب — الإغلاق اليومي' } };
}

/* ---------- PDF (جسم HTML لقالب الطباعة الموحد rptShell) ---------- */
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
/** تنسيق المبلغ للطباعة: فاصل آلاف، منزلتان، والسالب بين قوسين (نمط التقارير الموحد) */
export function clsMoney(v) {
  const n = hal(v) / 100, s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? '(' + s + ')' : s;
}
const td = (v, num) => num ? `<td class="n${hal(v) < 0 ? ' neg' : ''}">${esc(clsMoney(v))}</td>` : `<td>${esc(v)}</td>`;
const tdN = (n) => `<td class="n">${esc(String(n))}</td>`;
const sumCells = (b) => tdN(b.n) + td(b.rev, 1) + td(b.exp, 1) + td(b.expected, 1) + td(b.actual, 1) + td(b.var, 1);

/** جسم HTML للتقرير المطبوع/PDF: الفلاتر، الإحصائية (الاعتماد، الحالة، الفرع)، ثم التفاصيل مجمعة بمجاميع */
export function clsPdfBody(list, stats, ctx) {
  const S = stats || clsStats(list), X = ctx || {}, D = clsDetailSpec(list, X);
  const filt = `<div class="box" data-cls-filters>${clsFilterDesc(X).map(([k, v]) => '<b>' + esc(k) + ':</b> ' + esc(v)).join(' &nbsp;·&nbsp; ')}</div>`;
  const H = '<tr><th>البند</th><th class="n">العدد</th><th class="n">الإيراد</th><th class="n">المصروف</th><th class="n">المتوقع بالصندوق</th><th class="n">الفعلي</th><th class="n">الفرق</th></tr>';
  const stRows = Object.entries(S.byStatus).map(([s, b]) => `<tr><td>${esc(CLS_ST_AR[s] || 'أخرى')}</td>${sumCells(b)}</tr>`).join('');
  const gh = (t) => `<tr><td colspan="7" style="font-weight:800;background:#F3F5F8">${esc(t)}</td></tr>`;
  const sum = `<h3 style="margin:10px 0 4px;font-size:13px">الإحصائية</h3><table data-cls-stats><thead>${H}</thead><tbody>`
    + gh('حسب الاعتماد') + `<tr><td><b>معتمد</b></td>${sumCells(S.approved)}</tr><tr><td><b>غير معتمد</b> <small>(${esc(CLS_PENDING_HINT)})</small></td>${sumCells(S.pending)}</tr>`
    + `<tr class="tot"><td>الإجمالي</td>${sumCells(S.all)}</tr>`
    + gh('حسب الحالة (تفصيل للبنود أعلاه — لا يُجمع معها)') + stRows + '</tbody></table>'
    + (S.sigBad ? `<div class="box" data-cls-sigbad style="border-color:#C0392B;color:#B3372E">${esc(CLS_SIGBAD_NOTE(S.sigBad))}</div>` : '');
  const BH = '<tr><th rowspan="2">الفرع</th><th colspan="4" style="text-align:center">معتمد</th><th colspan="4" style="text-align:center">غير معتمد</th></tr>'
    + '<tr>' + ['العدد', 'الإيراد', 'المصروف', 'الفرق', 'العدد', 'الإيراد', 'المصروف', 'الفرق'].map(x => `<th class="n">${esc(x)}</th>`).join('') + '</tr>';
  const bc = (b) => tdN(b.n) + td(b.rev, 1) + td(b.exp, 1) + td(b.var, 1);
  const byBr = S.byBranch.length > 1 ? `<h3 style="margin:10px 0 4px;font-size:13px">حسب الفرع</h3><table data-cls-branches><thead>${BH}</thead><tbody>`
    + S.byBranch.map(b => `<tr><td>${esc(b.name)}</td>${bc(b.approved)}${bc(b.pending)}</tr>`).join('')
    + `<tr class="tot"><td>الإجمالي</td>${bc(S.approved)}${bc(S.pending)}</tr></tbody></table>` : '';
  const DH = '<tr>' + D.columns.map(c => `<th${c.type === 'money' ? ' class="n"' : ''}>${esc(c.label)}</th>`).join('') + '</tr>';
  const line = (r) => '<tr>' + D.columns.map(c => td(r[c.key], c.type === 'money')).join('') + '</tr>';
  const subOf = (rows) => { const t = {}; ['rev', 'exp', 'expected', 'actual', 'var'].forEach(k => { t[k] = rows.reduce((a, r) => a + hal(r[k]), 0) / 100; }); return t; };
  const subRow = (label, t, cls) => `<tr class="${cls}"><td colspan="2">${esc(label)}</td>${td(t.rev, 1)}${td(t.exp, 1)}${td(t.expected, 1)}${td(t.actual, 1)}${td(t.var, 1)}<td></td></tr>`;
  const det = `<h3 style="margin:12px 0 4px;font-size:13px">التفاصيل — عدد الإغلاقات: ${esc(String(S.all.n))}</h3><table data-cls-detail><thead>${DH}</thead><tbody>`
    + (D.groups.length ? D.groups.map(g => `<tr><td colspan="${D.columns.length}" style="font-weight:800;background:#F3F5F8">${esc(g.label)}</td></tr>` + g.rows.map(line).join('') + subRow('إجمالي ' + g.label, subOf(g.rows), 'b')).join('')
      : `<tr><td colspan="${D.columns.length}" style="text-align:center;color:#888">لا توجد إغلاقات في هذه الفترة</td></tr>`)
    + (D.groups.length ? subRow('الإجمالي', S.all, 'tot') : '') + '</tbody></table>';
  return filt + sum + byBr + det;
}

/** اسم ملف آمن يحمل الفترة */
export function clsFileName(ctx, ext) {
  const lbl = clsPlain(clsPeriodLabel((ctx || {}).period)).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_');
  return 'الإغلاقات_' + lbl + '.' + ext;
}
