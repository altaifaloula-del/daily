// v56.181 — الإيجارات الدفعة أ (LS-01، LS-03): إطفاء الإيجار المدفوع مقدمًا من العقد، وتنبيه الإقفال، وإيضاح التزامات الإيجار (20.16)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const prep = { id: 'u1', name: 'معدّ', role: 'accountant' }, appr = { id: 'u2', name: 'معتمد', role: 'finance_department' };
const yearly = { id: 'L1', type: 'lease', landlord: 'المؤجر أ', branchId: 'b1', rent: 120000, payEvery: 'yearly', firstPay: '2026-07-01', expiryDate: '2032-06-30' };
const monthly = { id: 'L2', type: 'lease', landlord: 'المؤجر ب', rent: 8000, payEvery: 'monthly', firstPay: '2026-01-05', expiryDate: '2027-12-31' };
const base = { branches: [{ id: 'b1', name: 'فرع 1' }], company: {}, prepaid: { on: true }, leasePp: { on: true }, documents: [yearly, monthly] };
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('المفتاح معطّل افتراضيًا، ولا يعمل بلا «المصروفات المدفوعة مقدمًا»', () => {
  assert.equal(E.lsOn({}), false);
  assert.equal(E.lsOn({ leasePp: { on: true } }), false);
  assert.deepEqual(E.lsDue({ ...base, leasePp: undefined }, {}, '2026-12-10'), []);
  assert.equal(E.lsOn(base), true);
});

test('الدفعة السنوية تُقترح، والشهرية لا، والمقفل لا', () => {
  const d = E.lsDue(base, {}, '2026-12-10');
  assert.equal(d.length, 1); assert.equal(d[0].date, '2026-07-01'); assert.equal(d[0].amount, 120000); assert.equal(d[0].months, 12);
  assert.equal(E.lsDue({ ...base, periodLocks: { lockedThrough: '2026-07' } }, {}, '2026-12-10').length, 0);
  assert.equal(E.lsDue(base, {}, '2026-06-30').length, 0, 'لا دفعة قبل أول دفعة');
});

test('المسودة من العقد تمر بالتحقق القائم، ولا يعتمدها معدّها، وبعد الاعتماد تخرج من القائمة ويُطفأ الإيجار شهريًا', () => {
  const due = E.lsDue(base, {}, '2026-12-10')[0];
  const f = E.lsDraft(base, {}, due);
  assert.equal(f.months, '12'); assert.equal(f.start, '2026-07'); assert.equal(f.branchId, 'b1'); assert.equal(f.leaseId, 'L1'); assert.equal(f.leasePay, '2026-07-01');
  const x = { id: 'p1', desc: f.desc, date: f.date, start: f.start, months: Number(f.months), amount: Number(f.amount), assetAcc: '1410', expAcc: '5601', branchId: f.branchId, leaseId: f.leaseId, leasePay: f.leasePay, status: 'pending', by: prep.name, byId: prep.id };
  assert.equal(E.ppCheck(base, { prepaids: [] }, x), '');
  assert.match(E.ppCheck(base, { prepaids: [{ ...x, id: 'p0', date: '2026-07-02' }] }, x), /عقد الإيجار/, 'دفعة العقد نفسها لا يكون لها مستندان');
  assert.match(E.ppApprove(base, { prepaids: [x] }, 'p1', prep).err, /من أنشأه/);
  const r = E.ppApprove(base, { prepaids: [x] }, 'p1', appr); assert.ok(r.next);
  assert.equal(E.lsDue(base, r.next, '2026-12-10').length, 0);
  assert.equal(E.lsDraft(base, r.next, due).assetAcc, '1410', 'الحسابان من آخر مستند إيجار');
  const A = E.buildAccounting(base, r.next);
  const posted = E.ppSchedule(x).filter(s => s.ym <= new Date().toISOString().slice(0, 7)).reduce((t, s) => t + s.amount, 0);
  assert.equal(bal(A, '1410'), Math.round((120000 - posted) * 100) / 100, 'الأصل = المبلغ ناقص المُطفأ حتى الشهر الجاري');
  assert.equal(bal(A, '5601'), Math.round((posted - 120000) * 100) / 100, 'إعادة تصنيف الدفعة ثم إطفاء شهري');
  assert.equal(E.ppSchedule(x)[0].amount, 10000);
});

test('تنبيه الإقفال لا يمنع القفل، ويختفي بعد إنشاء المستند وبلا مفتاح', () => {
  const A = E.buildAccounting(base, {});
  const c = E.closeAutoChecks(A, {}, '2026-07', base).find(k => k.k === 'lsdue');
  assert.ok(c); assert.equal(c.n, 1); assert.equal(c.soft, true); assert.equal(c.amt, 120000);
  assert.equal(E.closeAutoChecks(A, {}, '2026-06', base).some(k => k.k === 'lsdue'), false);
  assert.equal(E.closeAutoChecks(A, {}, '2026-07', { ...base, leasePp: { on: false } }).some(k => k.k === 'lsdue'), false);
  const ops = { prepaids: [{ id: 'p1', leaseId: 'L1', leasePay: '2026-07-01', status: 'pending' }] };
  assert.equal(E.closeAutoChecks(A, ops, '2026-07', base).some(k => k.k === 'lsdue'), false);
});

test('التزامات الإيجار المستقبلية (20.16): خلال سنة، من سنة إلى خمس، بعد خمس', () => {
  const L = E.lsCommit(base, '2026-12-31');
  // السنوي: 2027-07 (خلال سنة)، 2028–2031 (أربع)، و2032-07 بعد الانتهاء فلا يُحسب؛ الشهري: 12 دفعة في 2027
  assert.equal(L.y1, 120000 + 12 * 8000); assert.equal(L.y5, 4 * 120000); assert.equal(L.more, 0);
  assert.equal(L.total, 120000 + 96000 + 480000); assert.equal(L.noEnd, 0); assert.equal(L.n, 2);
  const L2 = E.lsCommit({ ...base, documents: [...base.documents, { id: 'L3', type: 'lease', rent: 5000, payEvery: 'monthly', firstPay: '2026-01-01' }] }, '2026-12-31');
  assert.equal(L2.noEnd, 1); assert.equal(L2.total, L.total, 'ما بلا تاريخ انتهاء يُعدّ ولا يُقدَّر');
});

test('حزمة الإيضاحات: إيضاح الإيجار بالمفتاح وحده، وبلا مفتاح كما كانت', () => {
  const A = E.buildAccounting(base, {});
  const n = E.notesPack(base, {}, A, '2026-01-01', '2026-12-31').notes.find(x => x.key === 'lease');
  assert.ok(n); assert.equal(n.kind, 'list'); assert.equal(n.rows.length, 4); assert.equal(n.rows[3].close, 696000); assert.equal(n.col, 'الدفعات غير المخصومة');
  const off = { ...base, leasePp: { on: false } };
  assert.equal(E.notesPack(off, {}, E.buildAccounting(off, {}), '2026-01-01', '2026-12-31').notes.some(x => x.key === 'lease'), false);
});
