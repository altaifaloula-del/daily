/**
 * v56.126 — إصلاحات «مطابقة كشف البنك»: الشهر خارج نطاق الكشف، رسائل الصفر، الشهر الفارغ، تعرّف الأعمدة، صيغ التاريخ، نوع الملف.
 * كل البيانات وهمية. لا اتصال خارجي.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
const E = await buildEngine();

const gridJanJun = () => { const g = [['التاريخ', 'الوصف', 'مدين', 'دائن', 'الرصيد']]; let bal = 10000;
  for (let d = new Date(Date.UTC(2026, 0, 1)); d <= new Date(Date.UTC(2026, 5, 30)); d.setUTCDate(d.getUTCDate() + 1)) { const iso = d.toISOString().slice(0, 10), day = d.getUTCDate();
    const cr = day % 2 === 0 ? 1000 + day : '', dr = day % 7 === 0 ? 250 : ''; bal += (cr || 0) - (dr || 0); g.push([iso, 'حركة ' + iso, dr, cr, bal]); }
  return g; };

test('ملف الاختبار (التاريخ | الوصف | مدين | دائن | الرصيد، 2026-01-01..06-30): أعمدته تُعرَف ولا سطر مرفوض', () => {
  const g = gridJanJun(), m = E.detectStmtMap(g);
  assert.deepEqual({ d: m.date, c: m.credit, db: m.debit, ds: m.desc }, { d: 0, c: 3, db: 2, ds: 1 });
  const sc = E.stDateScan(g, m); assert.equal(sc.bad.length, 0); assert.equal(sc.other.length, 0);
});

test('النطاق والشهر: الشهر الحالي خارج الكشف ⇒ آخر شهر فيه؛ والشهر الذي فيه حركات يبقى', () => {
  const g = gridJanJun(), m = { ...E.detectStmtMap(g), order: 'dmy' }, rg = E.stRange(g, m);
  assert.equal(rg.min, '2026-01-02'); assert.equal(rg.max, '2026-06-30'); assert.equal(Object.keys(rg.months).length, 6);
  assert.equal(E.stSuggestMonth(rg, '2026-12'), '2026-06'); assert.equal(E.stSuggestMonth(rg, '2026-03'), '2026-03');
  assert.equal(E.stSuggestMonth(E.stRange([], m), '2026-12'), '2026-12', 'كشف بلا حركات: لا يُغيَّر الشهر');
  assert.equal(E.stFullMatch([], E.stLinesOf(g, m), '2026-12', '1101').bank, 0, 'شهر خارج النطاق ⇒ صفر حركات (الشاشة تعرض تحذيرًا لا ✓)');
});

test('الشهر: صيغة صالحة فقط (كان الفارغ يرمي RangeError صامتًا)', () => {
  for (const ok of ['2026-01', '2026-12', '1900-05']) assert.equal(E.stMonthOk(ok), true, ok);
  for (const bad of ['', null, undefined, '2026-13', '2026-00', 'abc', '2026-1', '26-01', '2101-01']) assert.equal(E.stMonthOk(bad), false, String(bad));
  const g = gridJanJun(), m = { ...E.detectStmtMap(g), order: 'dmy' };
  assert.throws(() => E.stNetMatch({}, { closings: [] }, g, m, '', '1101'), RangeError, 'التحقق في الشاشة يمنع الوصول لهذه الحالة');
});

test('تعرّف الأعمدة: «تاريخ القيمة» ليست مبلغًا والمرادفات الجديدة', () => {
  const m1 = E.detectStmtMap([['تاريخ القيمة', 'البيان', 'مدين', 'دائن']]); assert.equal(m1.date, 0); assert.equal(m1.amount, -1); assert.equal(m1.credit, 3);
  const m2 = E.detectStmtMap([['Date', 'Particulars', 'Withdrawals', 'Deposits']]); assert.deepEqual([m2.date, m2.desc, m2.debit, m2.credit], [0, 1, 2, 3]);
  const m3 = E.detectStmtMap([['التاريخ', 'البيان', 'سحوبات', 'إيداعات']]); assert.deepEqual([m3.debit, m3.credit], [2, 3]);
  const m4 = E.detectStmtMap([['Date', 'Remarks', 'Debit', 'Credit']]); assert.deepEqual([m4.desc, m4.debit, m4.credit], [1, 2, 3]);
  // مراجعة المحاسب: الرصيد لا يُقرأ حركة أبدًا
  // قرار المالك: Cr = دائن (إيداع) وDr = مدين (سحب) بالتطابق التام للخلية، ولا يُقرأ الرصيد أبدًا
  const dc = E.detectStmtMap([['Date', 'Description', 'Dr', 'Cr', 'Balance']]); assert.deepEqual([dc.debit, dc.credit], [2, 3]);
  const dc2 = E.detectStmtMap([['التاريخ', 'البيان', 'DR', 'CR']]); assert.deepEqual([dc2.debit, dc2.credit], [2, 3]);
  const dc3 = E.detectStmtMap([['Date', 'Narration', 'Dr.', 'Cr.', 'Balance']]); assert.deepEqual([dc3.debit, dc3.credit], [2, 3], 'نقطة بعد الاختصار');
  assert.equal(E.detectStmtMap([['Date', 'Amount', 'Dr/Cr']]).credit, -1, 'مؤشر اتجاه (Dr/Cr معًا) ليس عمود إيداع');
  assert.equal(E.detectStmtMap([['Date', 'Amount', 'Dr/Cr']]).debit, -1);
  // v56.128 (توصية رئيس المحاسبين): مقبوضات/مدفوعات تُعرَّف لكن بعلامة ambig فتطلب الشاشة تأكيد الربط قبل المطابقة
  const rc = E.detectStmtMap([['التاريخ', 'البيان', 'مقبوضات', 'مدفوعات']]); assert.deepEqual([rc.credit, rc.debit, rc.ambig], [2, 3, ['credit', 'debit']]);
  const rc2 = E.detectStmtMap([['Date', 'Description', 'Receipts', 'Payments']]); assert.deepEqual([rc2.credit, rc2.debit, rc2.ambig], [2, 3, ['credit', 'debit']]);
  assert.equal(E.detectStmtMap([['التاريخ', 'مدين', 'دائن']]).ambig, undefined, 'الصريحة بلا علامة');
  assert.equal(E.detectStmtMap([['Date', 'Amount', 'Balance Payments']]).debit, -1, 'الرصيد لا يُعرَّف');
  const bal = E.detectStmtMap([['Date', 'Description', 'Amount', 'Balance Cr/Dr']]); assert.deepEqual([bal.amount, bal.credit, bal.debit], [2, -1, -1], 'عمود الرصيد لا يصير إيداعًا/سحبًا');
  for (const h of ['الرصيد دائن', 'الرصيد مدين', 'رصيد دائن', 'Balance Credit', 'Running Balance (Cr)', 'Balance Dr']) { const mm = E.detectStmtMap([['التاريخ', 'البيان', 'المبلغ', h]]); assert.deepEqual([mm.credit, mm.debit, mm.amount], [-1, -1, 2], h); }
  const bal2 = E.detectStmtMap([['Date', 'Description', 'Balance Cr', 'Debit', 'Credit']]); assert.deepEqual([bal2.debit, bal2.credit], [3, 4]);
  const vd = E.detectStmtMap([['التاريخ', 'تاريخ القيمة', 'البيان', 'مدين', 'دائن']]); assert.equal(vd.amount, -1, 'تاريخ القيمة بعد التاريخ لا يصير مبلغًا'); assert.deepEqual([vd.debit, vd.credit], [3, 4]);
  const vd2 = E.detectStmtMap([['التاريخ', 'تاريخ القيمة', 'المبلغ']]); assert.equal(vd2.amount, 2, 'عمود مبلغ واحد صحيح بعد تاريخ القيمة');
  const m5 = E.detectStmtMap([['التاريخ', 'مبلغ دائن', 'مبلغ مدين']]); assert.deepEqual([m5.credit, m5.debit], [1, 2]); assert.notEqual(m5.amount, m5.date, 'المبلغ ليس عمود التاريخ');
  const m6 = E.detectStmtMap([['Date', 'Amount', 'Narration']]); assert.deepEqual([m6.date, m6.amount, m6.desc], [0, 1, 2]);
  assert.equal(E.detectStmtMap([['x', 'y']]), null);
  const deep = Array.from({ length: 20 }, (_, i) => ['سطر تعريف ' + i]); deep.push(['التاريخ', 'دائن']); assert.equal(E.detectStmtMap(deep).start, 21, 'الترويسة في الصف 21 (حتى 30)');
});

test('صيغ التاريخ: النقطة وأسماء الأشهر الميلادية ووقت قبل التاريخ؛ وما يبقى مرفوضًا عمدًا', () => {
  const ok = { '01.01.2026': '2026-01-01', '2026.01.01': '2026-01-01', '01-Jan-2026': '2026-01-01', '1 Feb 2026': '2026-02-01', '15 March 2026': '2026-03-15', '1 يناير 2026': '2026-01-01', '5 أكتوبر 2026': '2026-10-05',
    '13:05 01/01/2026': '2026-01-01', '2026-01-01': '2026-01-01', '2026/1/1': '2026-01-01', '01/01/2026': '2026-01-01', '46023': '2026-01-01', '46023.5': '2026-01-01', '١٥/٠١/٢٠٢٦': '2026-01-15', '2026-01-01T00:00:00Z': '2026-01-01' };
  for (const [v, x] of Object.entries(ok)) assert.equal(E.stDate(v, 'dmy'), x, v);
  assert.equal(E.stDate(46023, 'dmy'), '2026-01-01', 'رقم Excel تسلسلي');
  for (const v of ['1/1/26', '1447/07/12', '31/04/2026', '2026-02-30', '31 Feb 2026', '1 Foo 2026', 'Opening Balance', '20260101', '', null, '0']) assert.equal(E.stDate(v, 'dmy'), '', String(v));
});

test('سطر الملخص (رصيد افتتاحي/إجمالي) ليس «تاريخًا غير صالح»: يُذكر بصيغة أدق ولا يُحتسب، والتاريخ الهجري يبقى مرفوضًا', () => {
  const g = [['التاريخ', 'الوصف', 'مدين', 'دائن'], ['الرصيد الافتتاحي', '', '', '5000'], ['2026-03-01', 'ok', '', '100'], ['1447/04/10', 'هجري', '', '70'], ['الإجمالي', '', '', '170']];
  const m = E.detectStmtMap(g), sc = E.stDateScan(g, m);
  assert.deepEqual(sc.bad.map(b => b.row), [4]); assert.deepEqual(sc.other.map(b => b.row), [2, 5]);
  const kinds = E.stDateNotes(sc).map(n => n.kind); assert.ok(kinds.includes('bad') && kinds.includes('other'));
  assert.equal(E.stLinesOf(g, { ...m, order: sc.order }).length, 1, 'حركة واحدة فقط تُحتسب');
});

test('نوع الملف من بايتاته: PDF وxls القديم وZIP والنص، والنص «الثنائي» يُكشف', () => {
  assert.equal(E.stFileKind(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2D])), 'pdf');
  assert.equal(E.stFileKind(Uint8Array.from([0x50, 0x4B, 0x03, 0x04])), 'zip');
  assert.equal(E.stFileKind(Uint8Array.from([0xD0, 0xCF, 0x11, 0xE0])), 'ole');
  assert.equal(E.stFileKind(new TextEncoder().encode('Date,Description')), 'text'); assert.equal(E.stFileKind(null), 'text'); assert.equal(E.stFileKind(new Uint8Array(0)), 'text');
  assert.equal(E.stBinaryText('Date,Description,Debit\n2026-01-01,x,1'), false);
  assert.equal(E.stBinaryText('��\u0000� abc'), true); assert.equal(E.stBinaryText(''), false);
});

test('حراسة المصدر: لا فشل صامت في الزرين، ولا نجاح عند الصفر، وPDF مرفوض صراحة', () => {
  const a = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8');
  assert.match(a, /const stGuard = \(\) =>/); assert.match(a, /console\.error\('\[مطابقة الشبكة\] فشلت'/); assert.match(a, /console\.error\('\[المطابقة الشاملة\] فشلت'/); assert.match(a, /console\.error\('\[كشف البنك\] تعذّرت قراءة الملف'/);
  assert.match(a, /kind === 'pdf'\) return say\('ملف PDF لا يمكن قراءته/); assert.match(a, /\{!!fullM\.bank && !fullM\.bankUn\.length && !fullM\.bookUn\.length/); assert.match(a, /!stMatch\.depCount && !stMatch\.sysTotal \? \(/);
  assert.match(a, /data-st-empty/);
});
