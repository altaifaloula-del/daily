/**
 * v56.337 — R1 المرحلة 1 (الخيار «ج»): مؤشرات أحداث الحضور قبل اعتماد الرواتب — كشف فقط (docs/design/ATT_WRITE_GUARD_DESIGN.md، قرارات المالك 2026-12-16).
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
  assert.deepEqual(ind(r), ['voided:a2'], 'يظهر للعلم فقط «حُذف بمسار معتمد»');
  assert.equal(r.suspicious, 0); assert.equal(r.uncertain, 0); assert.equal(r.info, 1); assert.equal(r.counts.skew, 0); assert.equal(E.attWatchVerdict(r), 'clean');
});

test('modified: الحدث في الملف عُدّل بعد تسجيله (الوقت أو النوع) ⇒ «عُدّل بعد تسجيله»', () => {
  const L = base(), R = L.map(x => recOf(x));
  const L2 = L.map(x => x.id === 'a2' ? { ...x, at: '2026-11-04T18:00:00.000Z' } : x.id === 'a1' ? { ...x, type: 'out' } : x);
  const r = E.attWatchScan(L2, R, { month: '2026-11' });
  assert.deepEqual(ind(r), ['modified:a1', 'modified:a2']); assert.equal(r.counts.modified, 2);
  // الموقع الدقيق (lat/lng) لا يدخل السجل أصلًا ⇒ تغييره ليس «تعديلًا»
  const r2 = E.attWatchScan(L.map(x => ({ ...x, lat: 1, lng: 2 })), R, { month: '2026-11' }); assert.deepEqual(r2.rows, []);
});

test('unmirrored مقابل mirrorFail مقابل premirror: الأخيران «غير مؤكد» لا نظيف (M2)، وسطر الإخفاق بوقت خادمه (M3)', () => {
  const L = [...base(), ev('a4', '2026-11-06T05:00:00.000Z', 'in'), ev('a5', '2026-11-07T05:00:00.000Z', 'in'), ev('a0', '2026-11-01T05:00:00.000Z', 'in')];
  const R = base().map(x => recOf(x));
  const fail = [{ id: 'attendanceEvents_a5', srvAt: Date.parse('2026-11-07T05:03:00.000Z'), branchId: '' }];
  const r = E.attWatchScan(L, R, { month: '2026-11', mirrorFailIds: fail, since: '2026-11-03T00:00:00Z' });
  assert.deepEqual(ind(r), ['mirrorFail:a5', 'premirror:a0', 'unmirrored:a4']);
  assert.equal(r.suspicious, 1, 'unmirrored وحده شبهة'); assert.equal(r.uncertain, 2, 'mirrorFail وpremirror غير مؤكد');
  assert.deepEqual([r.counts.unmirrored, r.counts.mirrorFail, r.counts.premirror], [1, 1, 1]);
  // المعرّف نصًّا بلا وقت خادم (أو المعرّف الخام) لا يُقبل ⇒ «غير منسوخ»
  assert.deepEqual(ind(E.attWatchScan(L, R, { month: '2026-11', mirrorFailIds: ['attendanceEvents_a5', 'a4'] })), ['unmirrored:a0', 'unmirrored:a4', 'unmirrored:a5']);
  assert.equal(E.ATT_WATCH_AR.mirrorFail, 'غير مؤكد — تعذّر النسخ (انقطاع أو خطأ)');
  assert.ok(E.ATT_WATCH_UNC.includes('mirrorFail') && E.ATT_WATCH_UNC.includes('premirror') && !E.ATT_WATCH_SUS.includes('premirror'));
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

test('skew قبل التفعيل (M1): الإعفاء لسجل «نسخ القائم» المثبت وحده، وغير المثبت «غير مؤكد» لا يُسقط', () => {
  const L = base(), seedAt = Date.parse('2026-11-20T00:10:00Z');
  const R = L.map(x => recOf(x, Date.parse('2026-11-20T00:00:00Z'), { by: 'adm@x.test' }));
  const hist = E.attWatchHrHist([{ id: 's1', actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: seedAt }]);
  const opt = { month: '2026-11', skewMin: 60, since: '2026-11-19T00:00:00Z' };
  assert.equal(E.attWatchScan(L, R, { ...opt, hrHist: hist }).counts.skew + E.attWatchScan(L, R, { ...opt, hrHist: hist }).counts.skewPre, 0, 'مثبت ⇒ معفى');
  const u = E.attWatchScan(L, R, opt);   // لا سطر «نسخ القائم» مقروء ⇒ غير مثبت
  assert.equal(u.counts.skewPre, 3); assert.equal(u.counts.skew, 0); assert.equal(u.uncertain, 3); assert.equal(E.attWatchVerdict(u), 'unc');
  // خارج نافذة الساعة قبل السطر، أو كاتب آخر ⇒ غير مثبت
  const far = E.attWatchHrHist([{ actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: seedAt + 2 * 3600e3 }]);
  assert.equal(E.attWatchScan(L, R, { ...opt, hrHist: far }).counts.skewPre, 3);
  // بلا since: الحدث بعد «التفعيل» ⇒ فرق وقت شبهة عادي
  assert.equal(E.attWatchScan(L, R.map(r => ({ ...r, by: 'c@x.test' })), { month: '2026-11', skewMin: 60 }).counts.skew, 3);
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

test('attWatchFailIds: معرّفات الحضور من سطور تدقيق نسخ الموارد البشرية وحدها، بوقت الخادم والفرع', () => {
  const ent = [{ actionType: 'mirror', targetId: 'ops_rec', srvAt: 1000, title: 'نسخ سجلات الموارد البشرية إلى السجلات المحمية: إخفاق', details: 'تعذّر 2 (unavailable) · المعرّفات: attendanceEvents_a4، pointsEntries_p1، attendanceEvents_a5' },
    { actionType: 'mirror', targetId: 'ops_rec', srvAt: 1000, title: 'نسخ سجلات المخزون إلى السجلات المحمية: إخفاق', details: 'تعذّر 1 · المعرّفات: attendanceEvents_zz' },
    { actionType: 'settings', targetId: 'ops_rec', title: 'الموارد البشرية', details: 'المعرّفات: attendanceEvents_yy' }, null,
    { actionType: 'mirror', targetId: 'ops_rec', branchId: 'b2', title: 'نسخ سجلات الموارد البشرية إلى السجلات المحمية: إخفاق', details: 'المعرّفات: attendanceEvents_b1' }];
  const f = E.attWatchFailIds(ent);
  assert.deepEqual(f.map(x => x.id), ['attendanceEvents_a4', 'attendanceEvents_a5', 'attendanceEvents_b1']);
  assert.equal(f[0].srvAt, 1000); assert.ok(isNaN(f[2].srvAt), 'بلا وقت خادم ⇒ NaN'); assert.equal(f[2].branchId, 'b2');
});

test('المفتاح مطفأ افتراضيًا، والحفظ لا يضع قيمة افتراضية للعتبة', () => {
  assert.equal(E.attWatchOn({}), false); assert.equal(E.attWatchOn({ attWatch: {} }), false); assert.equal(E.attWatchOn(null), false);
  let o = E.attWatchSetOrg({ name: 'x' }, { on: true }); assert.deepEqual(o.attWatch, { on: true }); assert.equal(E.attWatchOn(o), true);
  o = E.attWatchSetOrg(o, { skewMin: '30' }); assert.deepEqual(o.attWatch, { on: true, skewMin: 30 });
  o = E.attWatchSetOrg(o, { skewMin: '' }); assert.deepEqual(o.attWatch, { on: true }, 'فارغ ⇒ يُحذف الحقل');
  o = E.attWatchSetOrg(o, { on: false }); assert.equal(E.attWatchOn(o), false); assert.equal(o.name, 'x');
});

/* ══════ الجولة الثانية (مراجعة الأمن M1–M5): ثلاث ثغرات مثبتة بإثبات مفهوم (/tmp/awpoc/poc.test.mjs) — قبل الإصلاح كانت كلها «لا مؤشرات شبهة» ══════ */
const S_ = () => E.OPSH_SPECS.attendanceEvents;
const recBy = (x, srv, by) => ({ id: S_().key(x), ...recRecord(S_(), x), rev: 1, by, at: srv });
const since = '2026-11-15T00:00:00Z';

test('M1 (PoC 1): حدث منسوخ بتاريخ جهاز سابق للتفعيل كتبه كاشير بعده ⇒ ليس نظيفًا («غير مؤكد»)', () => {
  const a = ev('bk1', '2026-11-10T05:00:00.000Z', 'in');
  const R = [recBy(a, Date.parse('2026-11-28T10:00:00Z'), 'cashier@x.test')];
  const r1 = E.attWatchScan([a], R, { month: '2026-11', skewMin: 10, since });
  assert.notEqual(E.attWatchVerdict(r1), 'clean'); assert.equal(r1.counts.skewPre, 1); assert.equal(r1.rows[0].diffMin, Math.round((Date.parse('2026-11-28T10:00:00Z') - Date.parse(a.at)) / 60000));
  // سطر «نسخ القائم» إداري موجود لكن كاتب السجل غيره ⇒ لا إعفاء
  const hist = E.attWatchHrHist([{ actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: Date.parse('2026-11-28T10:05:00Z') }]);
  assert.equal(E.attWatchScan([a], R, { month: '2026-11', skewMin: 10, since, hrHist: hist }).counts.skewPre, 1);
  // الكاشير يزوّر سطر «نسخ القائم» باسمه: الدور في السطر تفرضه القواعد (cashier) ⇒ لا يُقبل إثباتًا
  const forged = E.attWatchHrHist([{ actionType: 'migrate', targetId: 'opsRecords.hr', email: 'cashier@x.test', role: 'cashier', srvAt: Date.parse('2026-11-28T10:05:00Z') }]);
  assert.deepEqual(forged.seeds, []); assert.equal(E.attWatchScan([a], R, { month: '2026-11', skewMin: 10, since, hrHist: forged }).counts.skewPre, 1);
});

test('M2 (PoC 2): حدث بتاريخ سابق كُتب في ملف الفرع مباشرة بلا سجل ⇒ «غير مؤكد» والملخص لا يقول «لا مؤشرات شبهة»', () => {
  const b = ev('bk2', '2026-11-11T05:00:00.000Z', 'in');
  const r2 = E.attWatchScan([b], [], { month: '2026-11', skewMin: 10, since });
  assert.deepEqual(ind(r2), ['premirror:bk2']); assert.equal(r2.suspicious, 0); assert.equal(r2.uncertain, 1); assert.equal(E.attWatchVerdict(r2), 'unc');
});

test('M3 (PoC 3): سطر إخفاق نسخ مزوّر ⇒ لا يُقبل بلا وقت خادم أو بوقت قبل الحدث أو بفرع آخر؛ وحتى المقبول «غير مؤكد»', () => {
  const c = ev('bk3', '2026-11-20T05:00:00.000Z', 'in');
  const line = (more) => ({ actionType: 'mirror', targetId: 'ops_rec', title: 'نسخ سجلات الموارد البشرية', details: 'المعرّفات: attendanceEvents_bk3', ...more });
  const run = (ent) => E.attWatchScan([c], [], { month: '2026-11', skewMin: 10, since, mirrorFailIds: E.attWatchFailIds(ent) });
  const r3 = run([line({})]);   // PoC حرفيًا: بلا وقت خادم
  assert.deepEqual(ind(r3), ['unmirrored:bk3']); assert.equal(r3.suspicious, 1); assert.equal(E.attWatchVerdict(r3), 'sus');
  assert.deepEqual(ind(run([line({ srvAt: Date.parse(c.at) - 60000 })])), ['unmirrored:bk3'], 'سطر أقدم من الحدث');
  assert.deepEqual(ind(run([line({ srvAt: Date.parse(c.at) + 60000, branchId: 'b9' })])), ['unmirrored:bk3'], 'سطر بفرع آخر');
  const ok = run([line({ srvAt: Date.parse(c.at) + 60000, branchId: 'b1' })]);
  assert.deepEqual(ind(ok), ['mirrorFail:bk3']); assert.equal(ok.suspicious, 0); assert.equal(ok.uncertain, 1); assert.notEqual(E.attWatchVerdict(ok), 'clean');
});

test('A1: الحذف بمسار معتمد عدّاد للعلم وصفوف بمن ألغاه ومتى والسبب من سطر التدقيق — لا شبهة ولا غير مؤكد', () => {
  const L = base();
  const R = L.map(x => x.id === 'a3' ? recOf(x, undefined, { status: 'void', updBy: 'bm@x.test', upd: { seconds: Date.parse('2026-11-06T08:00:00Z') / 1000, nanoseconds: 0 } }) : recOf(x));
  const reasons = E.attWatchReasons([{ actionType: 'delete', targetType: 'attendance', targetId: 'a3', details: 'موظف ثان · حضور · 5 نوفمبر — السبب: تسجيل بالخطأ' },
    { actionType: 'delete', targetType: 'points', targetId: 'a1', details: '— السبب: غير ذي صلة' }]);
  assert.deepEqual(reasons, { a3: 'تسجيل بالخطأ' });
  const r = E.attWatchScan(L.filter(x => x.id !== 'a3'), R, { month: '2026-11', voidReasons: reasons });
  assert.deepEqual(ind(r), ['voided:a3']); assert.equal(r.counts.voided, 1); assert.equal(r.info, 1); assert.equal(r.suspicious + r.uncertain, 0);
  const v = r.rows[0]; assert.equal(v.voidBy, 'bm@x.test'); assert.equal(v.voidAt, '2026-11-06T08:00:00.000Z'); assert.equal(v.reason, 'تسجيل بالخطأ'); assert.equal(v.day, '2026-11-05');
  assert.equal(E.ATT_WATCH_AR.voided, 'حُذف بمسار معتمد (بسبب مسجّل)');
  // بلا سطر السبب ⇒ سبب فارغ (اللوحة تحيل لسجل التدقيق)، وفي شهر آخر لا يظهر
  assert.equal(E.attWatchScan(L.filter(x => x.id !== 'a3'), R, { month: '2026-11' }).rows[0].reason, '');
  assert.equal(E.attWatchScan(L.filter(x => x.id !== 'a3'), R, { month: '2026-12' }).counts.voided, 0);
});

test('A2: «عُدّل» يحمل يوم السجل المحمي، والنقل بين شهرين يظهر في الشهرين', () => {
  const x = ev('m1', '2026-11-30T06:00:00.000Z', 'in'), R = [recOf(x)];
  const moved = { ...x, at: '2026-12-01T06:00:00.000Z' };
  const nov = E.attWatchScan([moved], R, { month: '2026-11' }), dec = E.attWatchScan([moved], R, { month: '2026-12' });
  assert.deepEqual(ind(nov), ['modified:m1']); assert.deepEqual(ind(dec), ['modified:m1']);
  assert.equal(nov.rows[0].day, '2026-12-01'); assert.equal(nov.rows[0].recDay, '2026-11-30'); assert.equal(nov.rows[0].recAt, x.at);
});

test('A3: فترة إيقاف النسخ من سطري تدقيق إداريين (إيقاف ثم تفعيل) ⇒ الحدث غير المنسوخ فيها «غير مؤكد»؛ بلا نهاية مثبتة لا تُفترض', () => {
  const g = ev('g1', '2026-11-22T05:00:00.000Z', 'in'), u = ev('g2', '2026-11-25T05:00:00.000Z', 'in');
  const off = { actionType: 'settings', targetId: 'opsRecords.hr', role: 'system_admin', details: 'مُفعّل ← مُطفأ', srvAt: Date.parse('2026-11-21T00:00:00Z') };
  const on = { actionType: 'settings', targetId: 'opsRecords.hr', role: 'system_admin', details: 'مُطفأ ← مُفعّل', srvAt: Date.parse('2026-11-23T00:00:00Z') };
  const h = E.attWatchHrHist([on, off]);
  assert.deepEqual(h.gaps, [{ from: off.srvAt, to: on.srvAt }]);
  assert.deepEqual(ind(E.attWatchScan([g, u], [], { month: '2026-11', since, hrHist: h })), ['offGap:g1', 'unmirrored:g2']);
  assert.deepEqual(E.attWatchHrHist([off]).gaps, [], 'إيقاف بلا تفعيل لاحق مقروء ⇒ لا فترة');
  assert.deepEqual(E.attWatchHrHist([{ ...off, role: 'cashier' }, { ...on, role: 'cashier' }]).gaps, [], 'سطور غير إدارية لا تُقبل');
});

test('M2: منطق الملخص — «clean» فقط والشبهة وغير المؤكد صفر', () => {
  assert.equal(E.attWatchVerdict({ suspicious: 0, uncertain: 0, info: 3 }), 'clean');
  assert.equal(E.attWatchVerdict({ suspicious: 0, uncertain: 2 }), 'unc');
  assert.equal(E.attWatchVerdict({ suspicious: 1, uncertain: 2 }), 'sus');
  assert.equal(E.attWatchVerdict(null), 'clean');
});

test('N1 (مراجعة أمنية 2): «نسخ القائم» المتأخر لا يبيّض حدثًا مدسوسًا — الإعفاء لأول نسخ خلال يومين من التفعيل ولحدث قبله فقط', () => {
  const seedAt = (iso) => E.attWatchHrHist([{ actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: Date.parse(iso) }]);
  // (أ) حدث بعد التفعيل كتبه الكاشير في الملف، ثم نسخه المسؤول لاحقًا بحسن نية ⇒ يبقى «فرق وقت» شبهة لا نظيف
  const a = ev('n1a', '2026-11-20T05:00:00.000Z', 'in');
  const ra = E.attWatchScan([a], [recBy(a, Date.parse('2026-11-28T10:00:00Z'), 'adm@x.test')], { month: '2026-11', skewMin: 10, since, hrHist: seedAt('2026-11-28T10:05:00Z') });
  assert.equal(ra.counts.skew, 1); assert.equal(E.attWatchVerdict(ra), 'sus');
  // (ب) حدث قبل التفعيل لكن «النسخ» بعد التفعيل بأكثر من يومين ⇒ «غير مؤكد» لا نظيف
  const b = ev('n1b', '2026-11-10T05:00:00.000Z', 'in');
  const rb = E.attWatchScan([b], [recBy(b, Date.parse('2026-11-28T10:00:00Z'), 'adm@x.test')], { month: '2026-11', skewMin: 10, since, hrHist: seedAt('2026-11-28T10:05:00Z') });
  assert.equal(rb.counts.skewPre, 1); assert.notEqual(E.attWatchVerdict(rb), 'clean');
  // (ج) البذر الحقيقي: أول نسخ خلال ساعات من التفعيل لحدث قبله ⇒ معفى (نظيف)
  const sMs = Date.parse(since) + 2 * 3600e3;
  const rc = E.attWatchScan([b], [recBy(b, sMs - 60000, 'adm@x.test')], { month: '2026-11', skewMin: 10, since, hrHist: E.attWatchHrHist([{ actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: sMs }]) });
  assert.equal(E.attWatchVerdict(rc), 'clean');
  // (د) إعادة نسخ ثانية لاحقة لا تمنح إعفاءً حتى مع وجود البذر الأول
  const two = E.attWatchHrHist([{ id: 's1', actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: sMs },
    { id: 's2', actionType: 'migrate', targetId: 'opsRecords.hr', email: 'adm@x.test', role: 'system_admin', srvAt: Date.parse('2026-11-28T10:05:00Z') }]);
  const rd = E.attWatchScan([b], [recBy(b, Date.parse('2026-11-28T10:00:00Z'), 'adm@x.test')], { month: '2026-11', skewMin: 10, since, hrHist: two });
  assert.equal(rd.counts.skewPre, 1);
});
