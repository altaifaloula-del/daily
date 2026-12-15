/* v56.227 — الشريك على سطر القيد اليدوي (قرار المالك بعد مراجعة رئيس المحاسبين): مورد على 2101 وعميل على 1380 فقط، يدخل كشف الشريك ورصيده.
   الاختبارات المستقلة التي اشترطها رئيس المحاسبين: (1) الأستاذ = الدفتر الفرعي بعد قيد ثم عكسه، (2) لا أثر على القيود القديمة، (3) تغيير الشريك في شهر مقفل يُكتشف.
   أرقام وهمية محسوبة يدويًا. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const org = (x = {}) => ({ company: { name: 'منشأة تجريبية' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], suppliers: [{ id: 'S1', name: 'مورد أ' }, { id: 'S2', name: 'مورد ب' }], partners: [{ id: 'C1', name: 'عميل أ', type: 'customer' }], ...x });
const je = (id, date, lines, x = {}) => ({ id, date, title: 'قيد ' + id, status: 'posted', lines: lines.map(([code, debit, credit, partnerKey]) => ({ code, debit, credit, ...(partnerKey ? { partnerKey } : {}) })), ...x });
const bal = (o, d, key) => (E.buildPartners(o, d).find(p => p.key === key) || {}).balance || 0;
const gl = (o, d, code) => { let dr = 0, cr = 0; E.buildAccounting(o, d).entries.forEach(e => e.lines.forEach(l => { if (String(l.code) === code) { dr += l.debit || 0; cr += l.credit || 0; } })); return Math.round((cr - dr) * 100) / 100; };
const near = (a, b, m) => assert.ok(Math.abs((a || 0) - b) < 0.005, (m || '') + ` — المتوقع ${b} والفعلي ${a}`);

test('الحارس: مورد على 2101 وعميل على 1380 فقط', () => {
  assert.equal(E.jeLinePartnerOk('2101', 'sup:S1'), true); assert.equal(E.jeLinePartnerOk('1380', 'cust:C1'), true);
  assert.equal(E.jeLinePartnerOk('2101', 'cust:C1'), false, 'عميل على 2101'); assert.equal(E.jeLinePartnerOk('1380', 'sup:S1'), false, 'مورد على 1380');
  assert.equal(E.jeLinePartnerOk('1401', 'emp:E1'), false, 'الموظف لاحقًا'); assert.equal(E.jeLinePartnerOk('5101', 'sup:S1'), false); assert.equal(E.jeLinePartnerOk('2101', 'sup:'), false);
  assert.equal(E.jeMemoOf({}).partnerLine, false, 'مطفأ افتراضيًا'); assert.equal(E.jeMemoOf({ jeMemo: { partnerLine: 'true' } }).partnerLine, false);
});

test('(1) الأستاذ = الدفتر الفرعي: فاتورة مورد 1,000 ثم سداد بقيد يدوي 600 على 2101 بالمورد ثم عكسه', () => {
  const o = org();
  const inv = { id: 'I1', invoiceNo: 'F1', supplierId: 'S1', supplierName: 'مورد أ', branchId: 'b1', amount: 1000, date: '2026-05-01', dueDate: '2026-05-31', paidAmount: 0 };
  const d1 = { invoices: [inv], journalManual: [je('j1', '2026-05-10', [['2101', 600, 0, 'sup:S1'], ['1201', 0, 600]])] };
  near(bal(o, d1, 'sup:S1'), 400, 'رصيد المورد بعد السداد بالقيد'); near(gl(o, d1, '2101'), 400, 'الأستاذ 2101');
  const tx = E.buildPartners(o, d1).find(p => p.key === 'sup:S1').txns.find(t => t.src === 'jm');
  assert.ok(tx && tx.debit === 600 && tx.date === '2026-05-10' && tx.jeId === 'j1', 'حركة من القيد نفسه بنفس الجهة والمبلغ والتاريخ');
  // العكس بـ jeRevLines يحمل الشريك
  const rev = E.jeRevLines(d1.journalManual[0].lines); assert.equal(rev[0].partnerKey, 'sup:S1'); assert.equal(rev[0].credit, 600);
  const d2 = { ...d1, journalManual: [...d1.journalManual, je('j1r', '2026-05-12', [])] }; d2.journalManual[1].lines = rev;
  near(bal(o, d2, 'sup:S1'), 1000, 'بعد العكس'); near(gl(o, d2, '2101'), 1000, 'الأستاذ بعد العكس');
});

test('عميل على 1380: قيد تحصيل يخفض رصيد العميل، والمعلّق والمرفوض والافتتاحي لا يدخل الكشف', () => {
  const o = org();
  const d = { journalManual: [je('a', '2026-05-01', [['1380', 900, 0, 'cust:C1'], ['4102', 0, 900]]), je('b', '2026-05-05', [['1201', 300, 0], ['1380', 0, 300, 'cust:C1']]),
    je('p', '2026-05-06', [['1201', 50, 0], ['1380', 0, 50, 'cust:C1']], { status: 'pending' }), je('r', '2026-05-06', [['1201', 70, 0], ['1380', 0, 70, 'cust:C1']], { status: 'rejected' }),
    je('o', '2026-01-01', [['1380', 5000, 0, 'cust:C1'], ['3101', 0, 5000]], { opening: true })] };
  near(-bal(o, d, 'cust:C1'), 600, 'مدين على العميل = 900 − 300');
  const src = E.buildPartners(o, d).find(p => p.key === 'cust:C1').txns.filter(t => t.src === 'jm').map(t => t.jeId).sort();
  assert.deepEqual(src, ['a', 'b']);
});

test('شريك من النوع الخطأ أو على حساب آخر لا يدخل أي كشف', () => {
  const o = org();
  const d = { journalManual: [je('x', '2026-05-01', [['2101', 100, 0, 'cust:C1'], ['1380', 0, 100, 'sup:S1']]), je('y', '2026-05-02', [['5101', 50, 0, 'sup:S2'], ['1201', 0, 50]])] };
  near(bal(o, d, 'sup:S1'), 0); near(bal(o, d, 'sup:S2'), 0); near(bal(o, d, 'cust:C1'), 0);
});

test('شريك الفرع (branchPartners) على سطر القيد يدخل كشفه — ملاحظة التحقق المستقل', () => {
  const o = org(); const d = { branchPartners: [{ id: 'bp1', key: 'cust:bp1', name: 'عميل فرع', type: 'customer', branchId: 'b1' }],
    journalManual: [je('k', '2026-05-01', [['1380', 120, 0, 'cust:bp1'], ['4102', 0, 120]])] };
  near(-bal(o, d, 'cust:bp1'), 120, 'كشف عميل الفرع'); near(-gl(o, d, '1380'), 120, 'الأستاذ 1380');
});

test('(2) لا أثر على القيود القديمة: قيد بلا شريك = الكشف والبصمة كما كانا', () => {
  const o = org({ periodLocks: { lockedThrough: '2026-03' } });
  const d = { journalManual: [je('j1', '2026-03-10', [['2101', 500, 0], ['1201', 0, 500]])] };
  near(bal(o, d, 'sup:S1'), 0, 'القيد القديم لا يمس كشف أي مورد');
  const sig = E.lockedLedgerSig(o, d, '2026-03'); assert.ok(!/~/.test(sig.split('\n#')[0]), 'لا علامة شريك في بصمة القديم');
});

test('(3) تغيير الشريك على سطر في شهر مقفل يغيّر بصمة الإقفال فيُكتشف', () => {
  const o = org({ periodLocks: { lockedThrough: '2026-03' } });
  const mk = (k) => ({ journalManual: [je('j1', '2026-03-10', [['2101', 500, 0, k], ['1201', 0, 500]])] });
  assert.notEqual(E.lockedLedgerSig(o, mk('sup:S1'), '2026-03'), E.lockedLedgerSig(o, mk('sup:S2'), '2026-03'));
  assert.equal(E.lockedLedgerChanged(o, mk('sup:S1'), o, mk('sup:S2')), true);
  assert.equal(E.lockedLedgerChanged(o, mk('sup:S1'), o, mk('sup:S1')), false);
});

test('الواجهة: الحقل خلف المفتاح، وممنوع على الافتتاحي، والحفظ يتحقق بالحارس، وتنبيه الحركة اليدوية', () => {
  const a = rd('mods/acct/Accounting.jsx');
  // v56.266: القائمة نفسها ملفوفة بخانة البحث بالاسم (org.uiCfg.partyPick، مطفأ ⇒ القائمة حرفيًا) — الشرط نفسه
  assert.match(a, /\{JM\.partnerLine && !jm\.opening && JE_LINE_PARTNER\[l\.code\] && <PartyPick org=\{org\}[^\n]*><select className="sel" data-jm-partner/);
  assert.match(a, /\.\.\.\(JM\.partnerLine && !jm\.opening && jeLinePartnerOk\(l\.code, l\.partnerKey\) \? \{ partnerKey: l\.partnerKey \} : \{\}\)/);
  assert.match(rd('mods/inv/Partners.jsx'), /jeMemoOf\(org\)\.partnerLine && \(cur\.type === 'supplier' \|\| cur\.type === 'customer'\) && <div className="note" data-ledger-jmwarn/);
  assert.match(rd('mods/admin/SystemMaintenance.jsx'), /\['partnerLine', 'الشريك على سطر القيد اليدوي'/);
});

test('قرار المالك: حذف شريك له سطور قيد ممنوع — الحارس، ولا مسار حذف لبطاقة مورد/عميل في الواجهة دونه', () => {
  const d = { journalManual: [je('a', '2026-05-01', [['2101', 10, 0, 'sup:S1'], ['1201', 0, 10]]), je('p', '2026-05-02', [['2101', 5, 0, 'sup:S1'], ['1201', 0, 5]], { status: 'pending' })] };
  assert.match(E.partnerDelBlock(d, 'sup:S1'), /2 سطر قيد يدوي/); assert.equal(E.partnerDelBlock(d, 'sup:S2'), ''); assert.equal(E.partnerDelBlock({}, 'sup:S1'), '');
  // أي كتابة تُسقط بطاقة مورد أو عميل بمعرّفها يجب أن تمر بالحارس (اليوم: لا يوجد مسار حذف؛ البطاقات تُوقف فقط، وترقية شريك الفرع تحفظ المفتاح)
  const files = fs.readdirSync(path.join(root, 'mods'), { recursive: true }).filter(f => /\.jsx?$/.test(f)).map(f => 'mods/' + f);
  for (const f of files) { const s = rd(f);
    const hits = s.match(/(suppliers|partners): \(\w+\.(suppliers|partners) \|\| \[\]\)\.filter\(\w+ => \w+\.id !== /g) || [];
    if (hits.length) assert.match(s, /partnerDelBlock\(/, f + ': مسار حذف بطاقة شريك بلا حارس القيود'); }
});
