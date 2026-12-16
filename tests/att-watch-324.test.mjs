/**
 * v56.324 — R1 المرحلة 1 (الخيار «ج»): مؤشرات أحداث الحضور قبل اعتماد الرواتب — كشف فقط (docs/design/ATT_WRITE_GUARD_DESIGN.md، قرارات المالك 2026-12-16).
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import { recRecord } from '../rec-core.js';

let E;
before(async () => { E = await buildEngine(); });

const ev = (id, at, type, x = {}) => ({ id, branchId: 'b1', employeeId: 'e1', employeeName: 'موظف تجريبي', type, at, via: 'pin', lat: 24.7, lng: 46.7, distanceMeters: 12, ...x });
// سجل محمي كما يكتبه opsrPayload: الحقول المرفوعة + المحتوى + البصمة، ووقت الخادم at (ms هنا، Timestamp في Firestore)
const recOf = (x, srvAt, more = {}) => { const S = E.OPSH_SPECS.attendanceEvents; return { id: S.key(x), ...recRecord(S, x), rev: 1, by: 'c@x.test', at: srvAt == null ? Date.parse(x.at) : srvAt, ...more }; };
const base = () => [ev('a1', '2026-11-04T05:00:00.000Z', 'in'), ev('a2', '2026-11-04T14:00:00.000Z', 'out'), ev('a3', '2026-11-05T05:00:00.000Z', 'in', { employeeId: 'e2', employeeName: 'موظف ثان' })];
const ind = (r) => r.rows.map(x => x.ind + ':' + x.id).sort();

test('كل شيء متطابق ⇒ لا مؤشرات، والإجمالي = أحداث الشهر', () => {
  const L = base(), R = L.map(x => recOf(x));
  const r = E.attWatchScan(L, R, { month: '2026-11' });
  assert.deepEqual(r.rows, []); assert.equal(r.suspicious, 0); assert.equal(r.total, 3); assert.equal(r.skewOn, false);
  assert.deepEqual(Object.keys(r.counts), E.ATT_WATCH_IND);
});

test('deleted: سجل محمي نشط بلا حدث في الملف ⇒ «حُذف من ملف الفرع» ببيانات السجل (الموظف واليوم والوقت)', () => {
  const L = base(), R = L.map(x => recOf(x));
  const r = E.attWatchScan(L.filter(x => x.id !== 'a2'), R, { month: '2026-11' });
  assert.deepEqual(ind(r), ['deleted:a2']);
  const row = r.rows[0]; assert.equal(row.employeeId, 'e1'); assert.equal(row.day, '2026-11-04'); assert.equal(row.at, '2026-11-04T14:00:00.000Z'); assert.equal(row.type, 'out');
  assert.equal(row.key, 'attendanceEvents_a2'); assert.equal(r.counts.deleted, 1); assert.equal(r.suspicious, 1);
  assert.equal(E.ATT_WATCH_AR.deleted, 'حُذف من ملف الفرع');
});

test('السجل الملغى (حذف مشروع بصلاحية الإلغاء) لا يُعد حذفًا ولا يدخل فرق الوقت', () => {
  const L = base(), R = L.map(x => x.id === 'a2' ? recOf(x, Date.parse(x.at) + 5 * 3600e3, { status: 'void' }) : recOf(x));
  const r = E.attWatchScan(L.filter(x => x.id !== 'a2'), R, { month: '2026-11', skewMin: 30 });
  assert.deepEqual(r.rows, []); assert.equal(r.suspicious, 0);
});

test('modified: الحدث في الملف عُدّل بعد تسجيله (الوقت أو النوع) ⇒ «عُدّل بعد تسجيله»', () => {
  const L = base(), R = L.map(x => recOf(x));
  const L2 = L.map(x => x.id === 'a2' ? { ...x, at: '2026-11-04T18:00:00.000Z' } : x.id === 'a1' ? { ...x, type: 'out' } : x);
  const r = E.attWatchScan(L2, R, { month: '2026-11' });
  assert.deepEqual(ind(r), ['modified:a1', 'modified:a2']); assert.equal(r.counts.modified, 2);
  // الموقع الدقيق (lat/lng) لا يدخل السجل أصلًا ⇒ تغييره ليس «تعديلًا»
  const r2 = E.attWatchScan(L.map(x => ({ ...x, lat: 1, lng: 2 })), R, { month: '2026-11' }); assert.deepEqual(r2.rows, []);
});

test('unmirrored مقابل mirrorFail مقابل premirror (ش7: الإخفاق المعروف وما قبل التفعيل ليسا شبهة)', () => {
  const L = [...base(), ev('a4', '2026-11-06T05:00:00.000Z', 'in'), ev('a5', '2026-11-07T05:00:00.000Z', 'in'), ev('a0', '2026-11-01T05:00:00.000Z', 'in')];
  const R = base().map(x => recOf(x));
  const r = E.attWatchScan(L, R, { month: '2026-11', mirrorFailIds: ['attendanceEvents_a5'], since: '2026-11-03T00:00:00Z' });
  assert.deepEqual(ind(r), ['mirrorFail:a5', 'premirror:a0', 'unmirrored:a4']);
  assert.equal(r.suspicious, 1, 'unmirrored وحده شبهة');
  assert.deepEqual([r.counts.unmirrored, r.counts.mirrorFail, r.counts.premirror], [1, 1, 1]);
  // معرّف الحدث الخام يكفي أيضًا
  assert.deepEqual(ind(E.attWatchScan(L, R, { month: '2026-11', mirrorFailIds: ['a4'] })), ['mirrorFail:a4', 'unmirrored:a0', 'unmirrored:a5']);
  assert.equal(E.ATT_WATCH_AR.mirrorFail, 'تعذّر النسخ (انقطاع أو خطأ)');
});

test('skew: لا يُحسب إطلاقًا دون عتبة (فارغ/صفر/سالب/نص غير رقمي) — لا قيمة افتراضية', () => {
  const L = base(), R = L.map(x => recOf(x, Date.parse(x.at) + 6 * 3600e3));   // كلها أُرسلت بعد 6 ساعات
  for (const s of [undefined, null, '', 0, -5, 'abc', true]) {
    const r = E.attWatchScan(L, R, { month: '2026-11', skewMin: s });
    assert.equal(r.skewOn, false, String(s)); assert.equal(r.counts.skew, 0, String(s));
  }
  assert.equal(E.attWatchSkew('45'), 45); assert.equal(E.attWatchSkew(''), null);
});

test('skew: فوق العتبة فقط، بالاتجاهين، ويقبل Timestamp من Firestore ونص ISO', () => {
  const L = base();
  const R = [recOf(L[0], { toMillis: () => Date.parse(L[0].at) + 61 * 60000 }),   // تأريخ رجعي 61 دقيقة
    recOf(L[1], { seconds: Date.parse(L[1].at) / 1000 + 59 * 60, nanoseconds: 0 }),   // 59 دقيقة ⇒ تحت العتبة
    recOf(L[2], new Date(Date.parse(L[2].at) - 90 * 60000).toISOString())];   // ساعة جهاز متقدمة 90 دقيقة
  const r = E.attWatchScan(L, R, { month: '2026-11', skewMin: 60 });
  assert.equal(r.skewOn, true); assert.deepEqual(ind(r), ['skew:a1', 'skew:a3']);
  assert.deepEqual(r.rows.map(x => x.diffMin), [61, -90]);
  assert.equal(r.rows[0].srvAt, new Date(Date.parse(L[0].at) + 61 * 60000).toISOString());
  assert.equal(E.attWatchScan(L, R, { month: '2026-11', skewMin: 120 }).counts.skew, 0, 'عتبة أعلى ⇒ لا مؤشر');
});

test('skew: حدث قبل تفعيل النسخ (سجله من «نسخ القائم» بوقت البذر) لا يُعدّ فرق وقت', () => {
  const L = base(), R = L.map(x => recOf(x, Date.parse('2026-11-20T00:00:00Z')));
  assert.equal(E.attWatchScan(L, R, { month: '2026-11', skewMin: 60, since: '2026-11-19T00:00:00Z' }).counts.skew, 0);
  assert.equal(E.attWatchScan(L, R, { month: '2026-11', skewMin: 60 }).counts.skew, 3);
});

test('الشهر = شهر يوم الوردية بعد الإقران (انصراف بعد منتصف الليل في أول الشهر يتبع دخول آخر يوم من الشهر السابق)', () => {
  const L = [ev('n1', '2026-10-31T19:00:00.000Z', 'in'), ev('n2', '2026-10-31T23:30:00.000Z', 'out'), ev('d1', '2026-12-02T05:00:00.000Z', 'in')];   // n2 = 02:30 الرياض 1 نوفمبر
  const r = E.attWatchScan(L, [], { month: '2026-10' });
  assert.deepEqual(ind(r), ['unmirrored:n1', 'unmirrored:n2']); assert.ok(r.rows.every(x => x.day === '2026-10-31')); assert.equal(r.total, 2);
  assert.deepEqual(E.attWatchScan(L, [], { month: '2026-11' }).rows, []);
  assert.deepEqual(ind(E.attWatchScan(L, [], { month: '2026-12' })), ['unmirrored:d1']);
  // الحدث المحذوف يُقرن أيضًا بأحداث الملف: انصراف محذوف بعد منتصف الليل يتبع شهر الدخول
  const R = L.map(x => recOf(x));
  assert.deepEqual(ind(E.attWatchScan(L.filter(x => x.id !== 'n2'), R, { month: '2026-10' })), ['deleted:n2']);
});

test('فلتر الفروع، وسجلات الأنواع الأخرى تُتجاهل، والمدخل الفارغ آمن', () => {
  const L = [...base(), ev('b2e', '2026-11-04T05:00:00.000Z', 'in', { branchId: 'b2' })];
  const r = E.attWatchScan(L, [{ id: 'pointsEntries_x', kind: 'pointsEntries', status: 'active', branchId: 'b1', date: '2026-11-04' }], { month: '2026-11', branchIds: ['b2'] });
  assert.deepEqual(ind(r), ['unmirrored:b2e']); assert.equal(r.total, 1);
  const z = E.attWatchScan(null, null, null); assert.deepEqual(z.rows, []); assert.equal(z.total, 0);
});

test('attWatchFailIds: معرّفات الحضور من سطور تدقيق نسخ الموارد البشرية وحدها', () => {
  const ent = [{ actionType: 'mirror', targetId: 'ops_rec', title: 'نسخ سجلات الموارد البشرية إلى السجلات المحمية: إخفاق', details: 'تعذّر 2 (unavailable) · المعرّفات: attendanceEvents_a4، pointsEntries_p1، attendanceEvents_a5' },
    { actionType: 'mirror', targetId: 'ops_rec', title: 'نسخ سجلات المخزون إلى السجلات المحمية: إخفاق', details: 'تعذّر 1 · المعرّفات: attendanceEvents_zz' },
    { actionType: 'settings', targetId: 'ops_rec', title: 'الموارد البشرية', details: 'المعرّفات: attendanceEvents_yy' }, null];
  assert.deepEqual(E.attWatchFailIds(ent), ['attendanceEvents_a4', 'attendanceEvents_a5']);
});

test('المفتاح مطفأ افتراضيًا، والحفظ لا يضع قيمة افتراضية للعتبة', () => {
  assert.equal(E.attWatchOn({}), false); assert.equal(E.attWatchOn({ attWatch: {} }), false); assert.equal(E.attWatchOn(null), false);
  let o = E.attWatchSetOrg({ name: 'x' }, { on: true }); assert.deepEqual(o.attWatch, { on: true }); assert.equal(E.attWatchOn(o), true);
  o = E.attWatchSetOrg(o, { skewMin: '30' }); assert.deepEqual(o.attWatch, { on: true, skewMin: 30 });
  o = E.attWatchSetOrg(o, { skewMin: '' }); assert.deepEqual(o.attWatch, { on: true }, 'فارغ ⇒ يُحذف الحقل');
  o = E.attWatchSetOrg(o, { on: false }); assert.equal(E.attWatchOn(o), false); assert.equal(o.name, 'x');
});
