import { sha256HexSync } from './att-srv.js';
/* v56.149 — التسوية البنكية المتقدمة (مفتاح org.bankRecV2.on، معطّل افتراضيًا). دوال نقية بلا React ولا Firestore.
   BK-01: البنود المعلّقة تُحمل من آخر تسوية سارية حتى تُطابق، والمطابَق يُحفظ (cleared) فلا يُطابق مرتين.
   BK-02: تسوية «تحتاج إعادة» إذا تغيّر رصيد الدفتر في تاريخها عمّا حُفظ (يلتقط أي مصدر قيد).
   BK-03: مطابقة يدوية بمجموع متساوٍ (سطر كشف ↔ عدة قيود أو العكس)، والآلية لا تلغي اليدوية.
   BK-04..06: الاستمرارية، وسبب الفرق، والاعتماد من غير المُعدّ، والإلغاء بسبب — قرارات المالك 2026-12-09. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const mEndOf = (m) => { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo, 0)); return d.toISOString().slice(0, 10); };
const addD = (d, k) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const dd = (a, b) => Math.abs((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);
export const brOn = (org) => !!(org && org.bankRecV2 && org.bankRecV2.on);
export const brLive = (r) => !!r && !r.void;
export const brAcc = (r) => (r && r.acc) || '1201';
export const brMonth = (r) => (r && (r.month || String(r.date || '').slice(0, 7))) || '';
/** رصيد حساب البنك في الدفاتر حتى تاريخ */
export function brBook(entries, bank, d) { let v = 0; (entries || []).forEach(e => { if (!d || String(e.date || '') <= d) (e.lines || []).forEach(l => { if (l.code === bank) v += (Number(l.debit) || 0) - (Number(l.credit) || 0); }); }); return r2(v); }
/** التسويات السارية للحساب قبل الشهر (الأحدث أولًا) */
export const brPrior = (recs, bank, month) => (recs || []).filter(r => brLive(r) && brAcc(r) === bank && brMonth(r) < month).sort((a, b) => brMonth(b).localeCompare(brMonth(a)) || String(b.at || '').localeCompare(String(a.at || '')));
/** التسوية السارية للحساب في الشهر نفسه (للاستبدال) */
export const brSame = (recs, bank, month) => (recs || []).find(r => brLive(r) && brAcc(r) === bank && brMonth(r) === month) || null;
/** مفاتيح أسطر الكشف: التاريخ|المبلغ|البيان#الترتيب (سطران متطابقان لا يحجب أحدهما الآخر) */
export function brKeys(lines, pre = '') { const seen = {}; return (lines || []).map(x => { const b = pre + [x.date, r2(x.amount).toFixed(2), String(x.desc || '').replace(/\s+/g, ' ').trim().toLowerCase()].join('|'); seen[b] = (seen[b] || 0) + 1; return { ...x, key: b + '#' + seen[b] }; }); }
const bookOf = (e, bank) => r2((e.lines || []).filter(l => l.code === bank).reduce((t, l) => t + (Number(l.debit) || 0) - (Number(l.credit) || 0), 0));
/** سياق التسوية من التسويات السابقة: ما حُمل من آخر تسوية، وما طوبق قبلُ. البند القديم بلا معرّف يُطابق بالتاريخ والمبلغ (والبيان إن وُجد). */
export function brContext(recs, entries, bank, month) {
  const P = brPrior(recs, bank, month), last = P[0] || null, cleared = new Set();
  P.forEach(r => (r.cleared || []).forEach(id => cleared.add(id)));
  const E = (entries || []).filter(e => (e.lines || []).some(l => l.code === bank)), used = new Set(), book = [], gone = [];
  ((last && last.outstanding && last.outstanding.book) || []).forEach(b => {
    let e = b.id ? E.find(x => x.id === b.id) : null;
    if (!e && !b.id) e = E.find(x => !used.has(x.id) && !cleared.has(x.id) && String(x.date) === b.date && Math.abs(bookOf(x, bank) - b.amount) < 0.01 && (!b.title || x.title === b.title)) || E.find(x => !used.has(x.id) && !cleared.has(x.id) && String(x.date) === b.date && Math.abs(bookOf(x, bank) - b.amount) < 0.01);
    if (!e || cleared.has(e.id) || used.has(e.id)) { if (!e) gone.push(b); return; }
    used.add(e.id); const a = bookOf(e, bank); if (Math.abs(a) > 0.004) book.push({ id: e.id, date: String(e.date), title: e.title, amount: a, carried: true });
  });
  const bank0 = brKeys(((last && last.outstanding && last.outstanding.bank) || []).map(x => ({ date: x.date, desc: x.desc, amount: r2(x.amount), carried: true })), 'c|').map((x, k) => ({ ...x, i: 'c' + k }));
  return { last, cleared, book, bank: bank0, gone, lastMonth: last ? brMonth(last) : '', lastStmt: last ? r2(last.stmtBalance) : null };
}
/** المطابقة: lines أسطر كشف الشهر ({date, amount, desc, i})، ctx من brContext، manual [{bank: [keys], book: [ids]}].
 *  الشكل متوافق مع stFullMatch (matched/bankUn/bookUn/bookEnd/expStmt) مع groups (اليدوية) وcleared ومؤشرات المحمول. */
export function brMatch(entries, lines, month, bank, ctx = {}, manual = []) {
  const mStart = month + '-01', mEnd = mEndOf(month), lo = addD(mStart, -5), hi = addD(mEnd, 5), cl = ctx.cleared || new Set();
  const bankL = brKeys((lines || []).filter(x => x.date >= mStart && x.date <= mEnd)).concat((ctx.bank || []).map(x => ({ ...x }))).map(x => ({ ...x, used: false }));
  const carriedIds = new Set((ctx.book || []).map(b => b.id));
  const book = (entries || []).filter(e => !cl.has(e.id) && !carriedIds.has(e.id) && String(e.date || '') >= lo && String(e.date || '') <= hi && (e.lines || []).some(l => l.code === bank))
    .map(e => ({ id: e.id, date: String(e.date), title: e.title, amount: bookOf(e, bank), used: false })).filter(b => Math.abs(b.amount) > 0.004)
    .concat((ctx.book || []).map(b => ({ ...b, used: false })));
  const groups = [], bad = [];
  (manual || []).forEach(g => { const X = bankL.filter(x => !x.used && (g.bank || []).includes(x.key)), B = book.filter(b => !b.used && (g.book || []).includes(b.id));
    if (X.length !== (g.bank || []).length || B.length !== (g.book || []).length || !X.length || !B.length || Math.abs(r2(X.reduce((t, x) => t + x.amount, 0)) - r2(B.reduce((t, b) => t + b.amount, 0))) > 0.009) { bad.push(g); return; }
    X.forEach(x => { x.used = true; }); B.forEach(b => { b.used = true; }); groups.push({ bank: X, book: B, amount: r2(X.reduce((t, x) => t + x.amount, 0)) }); });
  const matched = [], pick = (x, pool, ok) => { let best = null; pool.forEach(b => { if (b.used || Math.abs(b.amount - x.amount) > 0.009 || !ok(b)) return; if (!best || dd(b.date, x.date) < dd(best.date, x.date)) best = b; }); return best; };
  bankL.filter(x => !x.carried).forEach(x => { if (x.used) return; const b = pick(x, book.filter(b => !b.carried), (b) => dd(b.date, x.date) <= 5); if (b) { b.used = true; x.used = true; matched.push({ bank: x, book: b }); } });
  bankL.filter(x => !x.carried).forEach(x => { if (x.used) return; const b = pick(x, book.filter(b => b.carried), (b) => b.date <= addD(x.date, 5)); if (b) { b.used = true; x.used = true; matched.push({ bank: x, book: b, carry: 'book' }); } });
  bankL.filter(x => x.carried).forEach(x => { if (x.used) return; const b = pick(x, book.filter(b => !b.carried), (b) => b.date >= addD(x.date, -5)); if (b) { b.used = true; x.used = true; matched.push({ bank: x, book: b, carry: 'bank' }); } });
  const bankUn = bankL.filter(x => !x.used), bookUn = book.filter(b => !b.used && (b.carried || (b.date >= mStart && b.date <= mEnd)));
  const bookEnd = brBook(entries, bank, mEnd), expStmt = r2(bookEnd + bankUn.reduce((t, x) => t + x.amount, 0) - bookUn.reduce((t, b) => t + b.amount, 0));
  const cleared = [...matched.map(m => m.book.id), ...groups.flatMap(g => g.book.map(b => b.id))];
  return { month, bank: bankL.filter(x => !x.carried).length, matched, groups, bad, bankUn, bookUn, bookEnd, expStmt, cleared, carriedBook: (ctx.book || []).length, carriedBank: (ctx.bank || []).length, gone: ctx.gone || [] };
}
/** BK-02: التسوية تحتاج إعادة إذا تغيّر رصيد الدفتر في تاريخها عمّا حُفظ */
// Compare a multiset of bank lines. Preserve duplicates, ignore display order.
export function brFingerprint(entries, bank, date) {
  const lines = [];
  for (const e of entries || []) {
    if (date && String(e.date || '') > date) continue;
    for (const l of e.lines || []) {
      if (l.code !== bank) continue;
      lines.push(JSON.stringify([e.id, e.date, e.branchId, l.branchId, e.status,
        !!e.void, Number(l.debit) || 0, Number(l.credit) || 0]));
    }
  }
  return sha256HexSync(JSON.stringify([1, bank, date, lines.sort()]));
}

export const brStale = (entries, r) => brLive(r) && r.bookBalance != null && (
  Math.abs(brBook(entries, brAcc(r), r.date) - r2(r.bookBalance)) > 0.009 ||
  (!!r.bookFingerprint && brFingerprint(entries, brAcc(r), r.date) !== r.bookFingerprint)
);
/** BK-04: استمرارية الكشف — الافتتاحي مقابل ختام آخر تسوية للشهر السابق مباشرة (null = لا مقارنة) */
export function brOpenGap(ctx, month, open) {
  if (open === '' || open == null || !ctx || ctx.lastStmt == null) return null; const [y, m] = month.split('-').map(Number), pm = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  return ctx.lastMonth === pm ? r2(Number(open) - ctx.lastStmt) : null;
}
/** BK-05: خطأ الحفظ (سبب الفرق إلزامي) */
export const brSaveErr = (diff, reason) => Math.abs(Number(diff) || 0) > 0.009 && String(reason || '').trim().length < 3 ? 'التسوية فيها فرق ' + r2(diff).toFixed(2) + ' — اكتب سببه (3 أحرف على الأقل)' : '';
/** حالة التسوية للعرض */
export const brStatus = (r, entries) => r.void ? 'void' : brStale(entries, r) ? 'stale' : r.status === 'pending' ? 'pending' : r.status === 'approved' ? 'approved' : 'legacy';
export const BR_ST = { void: 'ملغاة', stale: 'تحتاج إعادة', pending: 'بانتظار الاعتماد', approved: 'معتمدة', legacy: 'محفوظة' };

/** v56.150 (BK-08): الشيكات المفتوحة في سجل الشيكات التي تطابق بند التسوية — مقبوض لإيداع، ومصدَر لسحب؛ رقم الشيك في بيان الكشف يرجّح. قراءة فقط. */
const CHQ_OPEN = { in: ['registered', 'deposited'], out: ['issued'] };
export function brChqHint(cheques, x) {
  const a = Number(x && x.amount) || 0, dir = a > 0 ? 'in' : 'out', t = String((x && (x.desc || x.title)) || '');
  const c = (cheques || []).filter(q => q && q.dir === dir && CHQ_OPEN[dir].includes(q.status) && Math.abs(r2(q.amount) - Math.abs(r2(a))) < 0.01);
  const byNo = c.filter(q => q.no && t.includes(String(q.no)));
  return byNo.length ? byNo : c;
}
