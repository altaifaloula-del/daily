/* v56.102 — دورة حياة الشيك (سجل تتبّع تشغيلي): مقبوض: مسجَّل ← مودَع ← محصَّل | مرتجع من البنك؛ مصدَر: مصدَر ← محصَّل | موقوف | ملغى.
   مقابل «إدارة الشيكات» في SAP و«الشيكات المؤجلة PDC» في Odoo — مع فارق مقصود: هذا الإصدار **لا ينشئ قيودًا ولا يمس الأرصدة**؛
   الشيك يبقى طريقة دفع كما هو، والسجل يتتبّع حالته ويُظهر ما لم يُحصَّل بعد (يخدم التسوية البنكية). المعالجة المحاسبية (حسابات أوراق القبض/الدفع) قرار المحاسب.
   دوال نقية بلا React ولا تخزين — موضعها جذر المستودع كـrec-core.js. معطّل افتراضيًا خلف org.chequeV.on. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
export const chqDateOk = (s) => { const m = DATE.exec(String(s || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };

export const CHQ_DIR = Object.freeze({ in: 'مقبوض (من عميل)', out: 'مصدَر (لمورد)' });
export const CHQ_ST = Object.freeze({
  registered: { ar: 'مسجَّل', dir: 'in' }, deposited: { ar: 'مودَع بالبنك', dir: 'in' }, bounced: { ar: 'مرتجع من البنك', dir: 'in' }, returned: { ar: 'أُعيد للعميل', dir: 'in' },
  issued: { ar: 'مصدَر', dir: 'out' }, stopped: { ar: 'موقوف الصرف', dir: 'out' },
  cleared: { ar: 'محصَّل/مصروف', dir: 'both' }, cancelled: { ar: 'ملغى', dir: 'both' } });
export const CHQ_START = Object.freeze({ in: 'registered', out: 'issued' });
const NEXT = Object.freeze({
  in: { registered: ['deposited', 'returned', 'cancelled'], deposited: ['cleared', 'bounced'], bounced: ['deposited', 'returned'], cleared: [], returned: [], cancelled: [] },
  out: { issued: ['cleared', 'stopped', 'cancelled'], stopped: ['cancelled'], cleared: [], cancelled: [] } });
const NEED_NOTE = new Set(['bounced', 'returned', 'cancelled', 'stopped']);   // الأسباب المكتوبة لما يعكس مسار الشيك
export const chqNexts = (c) => ((c && NEXT[c.dir] && NEXT[c.dir][c.status]) || []).slice();
export const chqOpen = (c) => !!c && chqNexts(c).length > 0;
export const chqNeedsNote = (to) => NEED_NOTE.has(to);

/** تحقق من حقول الشيك الجديد؛ يُرجع نص الخطأ أو '' */
export function chqCheck(x, list = []) {
  if (!x || !['in', 'out'].includes(x.dir)) return 'حدّد اتجاه الشيك (مقبوض أو مصدَر)';
  const no = String(x.no || '').trim(); if (!no || no.length > 30) return 'رقم الشيك مطلوب (حتى 30 حرفًا)';
  const bank = String(x.bank || '').trim(); if (!bank) return 'اسم البنك المسحوب عليه مطلوب';
  const a = Number(x.amount); if (!(a > 0) || a > 1e9) return 'المبلغ يجب أن يكون أكبر من صفر';
  if (Math.abs(a * 100 - Math.round(a * 100)) > 1e-6) return 'المبلغ بأكثر من خانتين عشريتين';
  if (!chqDateOk(x.dueDate)) return 'تاريخ الاستحقاق غير صالح (YYYY-MM-DD)';
  if (!String(x.party || '').trim()) return x.dir === 'in' ? 'اسم العميل (الساحب) مطلوب' : 'اسم المورد (المستفيد) مطلوب';
  // التفرد: الاتجاه + البنك + الرقم؛ ويُسمح بإعادة الاستعمال بعد الإلغاء فقط
  if ((list || []).some(c => c.dir === x.dir && c.status !== 'cancelled' && String(c.no).trim() === no && String(c.bank).trim().toLowerCase() === bank.toLowerCase())) return 'شيك بالرقم والبنك نفسيهما مسجَّل مسبقًا';
  return '';
}
/** إنشاء سجل (لا يخزّن؛ المستدعي يحفظ) */
export function chqNew(x, me, id, at, list = []) {
  const err = chqCheck(x, list); if (err) return { err };
  const rec = { id, dir: x.dir, no: String(x.no).trim(), bank: String(x.bank).trim(), amount: r2(x.amount), dueDate: x.dueDate, party: String(x.party).trim(), branchId: String(x.branchId || ''),
    note: String(x.note || '').trim().slice(0, 300), ref: String(x.ref || '').trim().slice(0, 60), status: CHQ_START[x.dir], by: (me && me.name) || '', byId: (me && me.id) || '', at,
    hist: [{ at, by: (me && me.name) || '', byId: (me && me.id) || '', from: '', to: CHQ_START[x.dir], note: 'تسجيل' }] };
  return { rec };
}
/** نقل الحالة: انتقال مسموح فقط، وسبب مكتوب لما يعكس المسار، وتاريخ الحدث لا يسبق التسجيل */
export function chqMove(c, to, { by = '', byId = '', at = '', date = '', note = '' } = {}) {
  if (!c) return { err: 'الشيك غير موجود' };
  if (!chqNexts(c).includes(to)) return { err: 'انتقال غير مسموح من «' + ((CHQ_ST[c.status] || {}).ar || c.status) + '» إلى «' + ((CHQ_ST[to] || {}).ar || to) + '»' };
  const n = String(note || '').trim(); if (chqNeedsNote(to) && n.length < 3) return { err: 'اكتب السبب (3 أحرف على الأقل)' };
  const d = date || String(at).slice(0, 10); if (!chqDateOk(d)) return { err: 'تاريخ الحدث غير صالح' };
  if (d < String(c.at).slice(0, 10)) return { err: 'تاريخ الحدث قبل تاريخ تسجيل الشيك' };
  const ev = { at, by, byId, from: c.status, to, note: n, date: d };
  return { rec: { ...c, status: to, ...(to === 'cleared' ? { clearedAt: d } : {}), hist: [...(c.hist || []), ev] } };
}
/** ملخص التشغيل: المفتوح لكل اتجاه، المتأخر عن الاستحقاق، المستحق خلال days، وغير المحصَّل من المصدَر (للتسوية البنكية) */
export function chqSummary(list, today, days = 7) {
  const L = (list || []).filter(chqOpen); const lim = (() => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); })();
  const sum = (a) => r2(a.reduce((s, c) => s + (Number(c.amount) || 0), 0));
  const inOpen = L.filter(c => c.dir === 'in'), outOpen = L.filter(c => c.dir === 'out');
  const over = (a) => a.filter(c => c.dueDate < today), soon = (a) => a.filter(c => c.dueDate >= today && c.dueDate <= lim);
  return { in: { n: inOpen.length, amt: sum(inOpen), overdue: over(inOpen).length, overdueAmt: sum(over(inOpen)), soon: soon(inOpen).length, soonAmt: sum(soon(inOpen)) },
    out: { n: outOpen.length, amt: sum(outOpen), overdue: over(outOpen).length, overdueAmt: sum(over(outOpen)), soon: soon(outOpen).length, soonAmt: sum(soon(outOpen)) },
    bounced: sum((list || []).filter(c => c.status === 'bounced')), bouncedN: (list || []).filter(c => c.status === 'bounced').length };
}
