/**
 * v56.83 — المرحلة 3 الأولوية 5 (docs/architecture/PHASE3_HR_MIRROR_ANALYSIS.md — قرارات المالك 2026-11-30):
 *   ١) جدول السياسات: OPSH_POLICY في App.jsx = opsPolH(h) في firestore.rules وقواعد المنشآت حرفيًا، ويُبلغ بتوزيع واحد (k in [الأنواع]) في opsPol بعد المخزون وقبل الخزينة — هامش حد التقييم.
 *   ٢) المطفأ ⇒ لا كتابة إطلاقًا، ونسخ المخزون والخزينة لا يتأثر؛ والدليل لأجهزة الفروع يحمل opsRecords.hr.on وحده.
 *   ٣) خطة النسخ: إنشاء، حذف الحدث ⇒ إلغاء، الثابت (الحضور والنقاط) بمحتوى متغير ⇒ تخطٍّ، إعادة حفظ الأسبوع ⇒ تعديل + إلغاء الموظف المحذوف.
 *   ٤) يوم الحضور المحلي attDay (00:00–03:00 بتوقيت الرياض) والإضافي المقترح بعده.
 *   ٥) رقابة حذف الحضور والنقاط بعد ترحيل/صرف رواتب الشهر أو قفله — دائمة، والشهر غير المجمّد كما اليوم.
 *   ٦) التنفيذ والبذر والمطابقة بالمكتبة نفسها.
 * كل البيانات وهمية.
 */
process.env.TZ = 'Asia/Riyadh';   // أجهزة المنشأة بتوقيت السعودية (UTC+3 بلا توقيت صيفي) — attDay = اليوم المحلي كما today()
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
// opsPolH(h) في القواعد: سطر لكل نوع «h == '<النوع>' ? { … } :»
const rulesPolicyH = (file) => { const s = fs.readFileSync(file, 'utf8'), out = {};
  for (const m of s.matchAll(/^\s*h == '(\w+)' \? (\{.*\}) :$/gm)) out[m[1]] = JSON.parse(m[2].replace(/'/g, '"'));
  assert.ok(Object.keys(out).length, 'opsPolH(h) في ' + file); return out; };

const org0 = () => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }, { id: 'b2', name: 'الثاني', isActive: true }],
  employees: [{ id: 'e1', name: 'موظف', branchId: 'b1', baseSalary: 3600, isActive: true }], hrPolicies: { workHoursPerDay: 8, weeklyOffDays: [5] } });
const ON = (o) => ({ ...o, opsRecords: { hr: { on: true, since: '2026-11-30T00:00:00Z' } } });
const att = (id, at, type, x = {}) => ({ id, branchId: 'b1', branchName: 'الأول', employeeId: 'e1', employeeName: 'موظف', type, at, via: 'pin', recordedBy: 'u1', recordedByName: 'ك',
  lat: 24.7, lng: 46.7, distanceMeters: 12, withinGeofence: true, ...x });
const ops0 = () => ({
  attendanceEvents: [att('att1', '2026-11-04T21:30:00.000Z', 'in'), att('att2', '2026-11-05T07:40:00.000Z', 'out')],
  shiftAssignments: [{ id: 'shas1', weekStart: '2026-11-01', empId: 'e1', branchId: 'b1', shiftIds: ['s1', 's1', '', 's1', 's1', '', 's1'] },
    { id: 'shas2', weekStart: '2026-11-01', empId: 'e2', branchId: 'b1', shiftIds: ['', 's1', 's1', 's1', '', 's1', 's1'] }],
  taskCompletions: [{ id: 'tcomp1', templateId: 't1', branchId: 'b1', employeeId: 'e1', employeeName: 'موظف', date: '2026-11-05', doneAt: '2026-11-05T09:00:00.000Z', doneBy: 'u1', doneByName: 'ك' }],
  pointsEntries: [{ id: 'pt1', branchId: 'b1', employeeId: 'e1', employeeName: 'موظف', date: '2026-11-03', points: -2, reason: 'تأخير', source: 'manual', createdBy: 'u1', createdByName: 'م', createdAt: '2026-11-03T10:00:00.000Z' }] });
const R = (k, x) => E.recRecord(E.OPSH_SPECS[k], x);
/** SDK وهمي (نمط phase3-78): الإنشاء على موجود مرفوض، والتعديل لغير موجود not-found */
function fakeC() {
  const st = { docs: new Map(), writes: 0, commits: 0 };
  const val = (cur, d) => { const x = { ...(cur || {}) }; Object.entries(d).forEach(([k, v]) => { x[k] = v && v.__inc ? (Number(x[k]) || 0) + v.__inc : v && v.__ts ? 'T' : v; }); return x; };
  const apply = (op, r, d) => { if (op === 'set') { if (st.docs.has(r.id)) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); st.docs.set(r.id, val(null, d)); }
    else { if (!st.docs.has(r.id)) throw Object.assign(new Error('nf'), { code: 'not-found' }); st.docs.set(r.id, val(st.docs.get(r.id), d)); } st.writes++; };
  const f = { db: {}, doc: (db, col, id) => ({ col, id }), serverTimestamp: () => ({ __ts: 1 }), increment: (n) => ({ __inc: n }),
    writeBatch: () => { const L = []; return { set: (r, d) => L.push(['set', r, d]), update: (r, d) => L.push(['update', r, d]),
      commit: async () => { st.commits++; if (L.some(([op, r]) => (op === 'set') === st.docs.has(r.id))) throw Object.assign(new Error('denied'), { code: 'permission-denied' }); L.forEach(([op, r, d]) => apply(op, r, d)); } }; },
    setDoc: async (r, d) => apply('set', r, d), updateDoc: async (r, d) => apply('update', r, d),
    getDoc: async (r) => { const v = st.docs.get(r.id); return { id: r.id, exists: () => !!v, data: () => v }; } };
  return { c: { f, email: 'u@test.com', role: 'head_office' }, st };
}

// ═══ ١) جدول السياسات ═══
test('جدول السياسات: OPSH_POLICY = opsPolH(h) في القواعد وقواعد المنشآت حرفيًا، ويُبلغ بتوزيع واحد في opsPol بعد المخزون — وقرارات المالك (غير مالي، الثبات، أدوار الإلغاء)', () => {
  assert.deepEqual(rulesPolicyH('firestore.rules'), E.OPSH_POLICY);
  assert.deepEqual(rulesPolicyH('firestore.tenant.rules'), E.OPSH_POLICY);
  assert.deepEqual(Object.keys(E.OPSH_POLICY), E.OPSH_KINDS);
  assert.deepEqual(E.OPSH_KINDS, ['attendanceEvents', 'shiftAssignments', 'taskCompletions', 'pointsEntries'], 'قرار المالك 1: الأنواع الأربعة — تقييمات الجودة ووثائق التوقيع تنتظر');
  assert.ok(!E.OPSH_KINDS.includes('qualityReviews') && !E.OPSH_KINDS.includes('hrSignDocs'));
  assert.deepEqual(E.OPSH_KINDS.filter(k => E.OPSR_KINDS.includes(k) || E.OPST_KINDS.includes(k)), [], 'لا تداخل مع المخزون والخزينة');
  E.OPSH_KINDS.forEach(k => { const p = E.OPSH_POLICY[k];
    assert.ok(E.OPS_TIER.B.includes(k), k + ' في الطبقة B'); assert.ok(E.BR_COLS.includes(k), k + ' في ملف الفرع'); assert.equal(p.sc, 'any', k);
    assert.equal(p.fin, false, k + ' غير مالي (Q-H1)'); assert.equal(p.ev, false); assert.deepEqual(p.st, ['active', 'void']); assert.deepEqual(p.sh, []); assert.equal(p.apr, ''); assert.equal(p.sod, false);
    assert.deepEqual(p.vo, E.OPSH_VOID_ROLES, k); p.fz.forEach(s => assert.deepEqual(p.tr[s], [], k + ' ثابت'));
    assert.equal(E.opsPolOf(k), p); assert.equal(E.opsSpecOf(k), E.OPSH_SPECS[k]); });
  assert.deepEqual(E.OPSH_KINDS.filter(k => E.OPSH_POLICY[k].fz.length), ['attendanceEvents', 'pointsEntries'], 'ثابتة بعد الإنشاء: الحضور والنقاط (Q-H2/Q-H10)');
  assert.deepEqual(E.OPSH_POLICY.shiftAssignments.tr, { active: ['active'] }, 'الورديات تُعدَّل (Q-H8)'); assert.deepEqual(E.OPSH_POLICY.taskCompletions.fz, [], 'المهام تُعدَّل (Q-H9)');
  // Q-H3/Q-H10: أدوار الإلغاء = من يحذف في التطبيق اليوم (canFixLog/canManage): مدير الفرع + نطاق «all» الكاتب (المراجع المالي للعرض خارجها)
  const app = Object.keys(E.ROLES).filter(r => r === 'branch_manager' || (E.ROLES[r].scope === 'all' && !E.ROLES[r].readOnly));
  assert.deepEqual([...E.OPSH_VOID_ROLES].sort(), app.sort());
  assert.ok(!E.OPSH_VOID_ROLES.includes('cashier') && !E.OPSH_VOID_ROLES.includes('regional_manager') && !E.OPSH_VOID_ROLES.includes('accountant_view'));
  const r = fs.readFileSync('firestore.rules', 'utf8');
  // توزيع واحد في opsPol بعد أنواع المخزون (k in [الأنواع الأربعة]) — الإبلاغ من نهاية opsPolT أكل هامش حد 1000 عملية (مسبار ops-rec-headroom: 10 تمر و20 تُرفض)،
  // والتوزيع في رأس opsPol أكل هامش المخزون على قواعد المنشآت — فالمخزون يُقيَّم كما كان حرفيًا
  for (const f of ['firestore.rules', 'firestore.tenant.rules']) { const rf = fs.readFileSync(f, 'utf8'), m = rf.match(/      k == 'stockCounts' \? \{.*\} :\n      k in (\[[^\]]*\]) \? opsPolH\(k\) :[^\n]*\n      opsPolT\(k\); \}\n/);
    assert.ok(m, f + ': التوزيع بعد آخر نوع مخزون وقبل opsPolT');
    assert.match(rf, /function opsPol\(k\) \{ return\n      k == 'stockMoves'/, f + ': المخزون أولًا كما كان'); assert.deepEqual(JSON.parse(m[1].replace(/'/g, '"')), E.OPSH_KINDS, f + ': قائمة التوزيع = OPSH_KINDS');
    assert.equal((rf.match(/opsPolH\(/g) || []).length, 2, f + ': تعريف + إحالة واحدة'); }
  assert.match(r, /      t == 'productSales' \? \{.*\} :\n      null; \}/, 'opsPolT كما كان (نهايته null)');
  assert.match(r, /function opsPolH\(h\) \{ return\n(      h == '\w+' \? \{.*\} :\n){4}      null; \}/, 'نهاية الجدول null ⇒ نوع خارجه مرفوض');
  // القراءة بلا تغيير (Q-H5): orRead لا يذكر أنواع الموارد البشرية
  const rd = r.slice(r.indexOf('function orRead(d)'), r.indexOf('match /ops_rec/{id}')); E.OPSH_KINDS.forEach(k => assert.ok(!rd.includes(k), 'orRead بلا ' + k));
});

// ═══ ٢) المطفأ والدليل ═══
test('المطفأ (الافتراضي) ⇒ لا نسخ إطلاقًا، والمفاتيح مستقلة؛ والدليل لأجهزة الفروع يحمل opsRecords.hr.on وحده (قرار المالك 5)', () => {
  const org = org0(), B = ops0(), A = { ...B, attendanceEvents: [att('att9', '2026-11-06T05:00:00.000Z', 'in'), ...B.attendanceEvents] };
  for (const g of [org, { ...org, opsRecords: { on: true } }, { ...org, opsRecords: { hr: {} } }, { ...org, opsRecords: { hr: { on: false } } }, { ...org, opsRecords: { inv: { on: true }, trs: { on: true } } }]) {
    assert.equal(E.opshOn(g), false); assert.equal(E.opshHook(g, B, A), false); }
  assert.equal(E.opshHook(ON(org), B, A), true);
  assert.equal(E.opshHook(ON(org), B, { ...B }), false, 'المصفوفات نفسها ⇒ لا شيء');
  assert.equal(E.opshHook(ON(org), B, { ...B, advances: [] }), false, 'الخزينة خارج مفتاح الموارد البشرية');
  assert.equal(E.opstHook({ opsRecords: { trs: { on: true } } }, B, A), false, 'ومفتاح الخزينة لا ينسخ الموارد البشرية');
  assert.deepEqual(E.opsrPlan(B, A), { W: [], skip: [] }, 'خطة المخزون الافتراضية لا تمس أنواع الموارد البشرية'); assert.deepEqual(E.opstPlan(B, A), { W: [], skip: [] });
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /if \(ok && opshHook\(orgNow\.current, ohB, ohA\)\) opshQueue\(ohB, ohA\);/);
  assert.equal((src.match(/opshQueue\(/g) || []).length, 1, 'استدعاء واحد فقط — بعد نجاح الحفظ');
  assert.match(src, /OPSH_KINDS\.forEach\(k => \{ ohB\[k\] = d\[k\]; ohA\[k\] = r \? r\[k\] : undefined; \}\)/);
  // الدليل: on وحده منطقيًا — بلا تاريخ ولا حقل آخر
  assert.deepEqual(E.dirOf({ company: { name: 'م' } }).opsRecords.hr, { on: false });
  const d = E.dirOf({ company: { name: 'م' }, opsRecords: { hr: { on: 'yes', since: 's', offAt: 'o', read: true, x: 1 } } });
  assert.deepEqual(d.opsRecords, { inv: { on: false }, trs: { on: false }, hr: { on: true } });
  assert.equal(E.opshOn(d), true); assert.equal(E.opshHook(d, { attendanceEvents: [] }, { attendanceEvents: [att('a', '2026-11-06T05:00:00.000Z', 'in')] }), true, 'جهاز الفرع (الكشك) ينسخ الحضور');
  // التبديل: لا بوابة (غير مالي)، والإيقاف يحفظ since
  const t = E.opshToggleOrg(org, true, '2026-11-30T08:00:00Z'); assert.deepEqual(t.opsRecords, { hr: { on: true, since: '2026-11-30T08:00:00Z' } });
  assert.deepEqual(E.opshToggleOrg({ ...t, opsRecords: { ...t.opsRecords, trs: { on: true } } }, false, 'z').opsRecords, { hr: { on: false, since: '2026-11-30T08:00:00Z', offAt: 'z' }, trs: { on: true } });
  assert.deepEqual(E.opsRecMirrorOf(org, 'attendanceEvents'), { to: 'ops_rec', on: false, read: 'none', flag: 'opsRecords.hr' });
  assert.deepEqual(E.opsRecMirrorOf(ON(org), 'pointsEntries'), { to: 'ops_rec', on: true, read: 'none', flag: 'opsRecords.hr' });
  assert.equal(E.opsRecMirrorOf(ON(org), 'qualityReviews'), null, 'تقييمات الجودة تنتظر');
});

// ═══ ٣) خطة النسخ ═══
test('خطة النسخ: إنشاء الأنواع الأربعة بمفتاح <kind>_<src> بلا تاريخ، والموقع الجغرافي كما هو، وتاريخ الحضور يومه المحلي', () => {
  const { W, skip } = E.opshPlan({}, ops0());
  assert.deepEqual(W.map(w => w.kind + ':' + w.op + ':' + w.x.id), ['attendanceEvents:create:att1', 'attendanceEvents:create:att2', 'shiftAssignments:create:shas1', 'shiftAssignments:create:shas2',
    'taskCompletions:create:tcomp1', 'pointsEntries:create:pt1']);
  assert.deepEqual(skip, []);
  const O = ops0(), a1 = R('attendanceEvents', O.attendanceEvents[0]);
  assert.deepEqual({ ...a1, data: 0, digest: 0 }, { kind: 'attendanceEvents', src: 'att1', branchId: 'b1', date: '2026-11-05', ym: '2026-11', status: 'active', data: 0, digest: 0 }, '00:30 بتوقيت الرياض ⇒ يومه المحلي لا يوم UTC');
  assert.equal(E.OPSH_SPECS.attendanceEvents.key(O.attendanceEvents[0]), 'attendanceEvents_att1');
  const dd = JSON.parse(a1.data); assert.deepEqual([dd.lat, dd.lng, dd.distanceMeters, dd.withinGeofence], [24.7, 46.7, 12, true], 'قرار المالك 2: الموقع يُنسخ كما هو — النسخة = الملف');
  assert.equal(R('shiftAssignments', O.shiftAssignments[0]).date, '2026-11-01', 'الوردية ببداية أسبوعها'); assert.equal(R('shiftAssignments', O.shiftAssignments[0]).branchId, 'b1');
  assert.equal(R('taskCompletions', O.taskCompletions[0]).date, '2026-11-05'); assert.equal(R('pointsEntries', O.pointsEntries[0]).date, '2026-11-03');
  E.OPSH_KINDS.forEach(k => { const r = R(k, O[k][0]); assert.equal('eff' in r, false, k); assert.equal('sentH' in r, false, k); assert.equal('amtH' in r, false, k); });
  // سجل قديم بلا فرع (rms8_core) ⇒ مركزي '' كبقية الأنواع
  assert.equal(R('pointsEntries', { ...O.pointsEntries[0], branchId: '' }).branchId, '');
  // بيانات غير صالحة ⇒ تخطٍّ بلا كتابة
  const bad = E.opshPlan({}, { attendanceEvents: [att('x1', 'غير صالح', 'in')], shiftAssignments: [{ id: 'x2', empId: 'e1', branchId: 'b1' }] });
  assert.deepEqual(bad.W, []); assert.deepEqual(bad.skip.map(s => s.why), ['id', 'id']);
});
test('خطة النسخ: حذف حدث الحضور أو حركة النقاط أو إنجاز المهمة ⇒ إلغاء؛ تغيّر محتوى الثابت ⇒ تخطٍّ؛ إعادة حفظ الأسبوع ⇒ تعديل + إلغاء المحذوف + إنشاء الجديد', () => {
  const B = ops0();
  let P = E.opshPlan(B, { ...B, attendanceEvents: B.attendanceEvents.filter(x => x.id !== 'att1') });
  assert.deepEqual(P.W.map(w => w.op + ':' + w.x.id), ['void:att1']); assert.deepEqual(P.skip, []);
  P = E.opshPlan(B, { ...B, attendanceEvents: B.attendanceEvents.map(x => x.id === 'att1' ? { ...x, lat: 24.8 } : x) });
  assert.deepEqual(P.W, []); assert.deepEqual(P.skip.map(s => s.id + ':' + s.why), ['attendanceEvents_att1:frozen'], 'حدث الحضور ثابت بعد الإنشاء — لا يُعاد كتابته بصمت');
  P = E.opshPlan(B, { ...B, pointsEntries: B.pointsEntries.map(x => ({ ...x, points: -5 })) });
  assert.deepEqual(P.W, []); assert.deepEqual(P.skip.map(s => s.why), ['frozen']);
  P = E.opshPlan(B, { ...B, pointsEntries: [] }); assert.deepEqual(P.W.map(w => w.op + ':' + w.x.id), ['void:pt1']);
  // الكشك: إلغاء إنجاز اليوم (حذف) ⇒ إلغاء
  P = E.opshPlan(B, { ...B, taskCompletions: [] }); assert.deepEqual(P.W.map(w => w.op + ':' + w.x.id), ['void:tcomp1']);
  // «حفظ الأسبوع» يستبدل سجلات (الفرع، الأسبوع): الباقي بمعرّفه يُعدَّل، والمحذوف من الفرع يُلغى، والجديد يُنشأ
  const s1 = { ...B.shiftAssignments[0], shiftIds: ['s2', 's2', '', 's2', 's2', '', 's2'] }, s3 = { id: 'shas3', weekStart: '2026-11-01', empId: 'e3', branchId: 'b1', shiftIds: ['s1', '', '', '', '', '', ''] };
  P = E.opshPlan(B, { ...B, shiftAssignments: [s1, s3] });
  assert.deepEqual(P.W.map(w => w.op + ':' + w.x.id).sort(), ['create:shas3', 'upd:shas1', 'void:shas2']); assert.deepEqual(P.skip, []);
  // الملف بلا أنواع الموارد البشرية (قديم) ⇒ لا شيء
  assert.deepEqual(E.opshPlan({}, {}), { W: [], skip: [] });
});

// ═══ ٤) يوم الحضور المحلي ═══
test('attDay (قرار المالك 3): اليوم المحلي لحدث الحضور كما today() — 00:00–03:00 بتوقيت الرياض يخص اليوم نفسه لا السابق', () => {
  assert.equal(E.attDay('2026-11-04T20:59:59.000Z'), '2026-11-04', '23:59:59 الرياض');
  assert.equal(E.attDay('2026-11-04T21:00:00.000Z'), '2026-11-05', '00:00 الرياض = يوم جديد (كانت UTC تعطي 11-04)');
  assert.equal(E.attDay('2026-11-04T22:15:00.000Z'), '2026-11-05', '01:15');
  assert.equal(E.attDay('2026-11-04T23:59:59.999Z'), '2026-11-05', '02:59');
  assert.equal(E.attDay('2026-11-05T00:00:00.000Z'), '2026-11-05', '03:00 — هنا تتفق UTC والمحلي');
  assert.equal(E.attMonth('2026-10-31T21:30:00.000Z'), '2026-11', 'حدث 00:30 في أول الشهر المحلي يخص الشهر الجديد');
  assert.equal(E.attMonth('2026-12-31T21:00:00.000Z'), '2027-01', 'وأول السنة');
  assert.equal(E.attDay('2026-11-05T08:00:00'), '2026-11-05', 'وقت محلي بلا منطقة كما هو');
  assert.equal(E.attDay('2026-11-05'), '2026-11-05', 'نص بلا وقت كما هو'); assert.equal(E.attDay(''), ''); assert.equal(E.attDay(null), ''); assert.equal(E.attDay('غير صالح'), 'غير صالح'.slice(0, 10));
  assert.equal(E.attDay('2026-11-04T21:30:00+03:00'), '2026-11-04');
  assert.equal(E.attDay(E.nowISO()), E.today(), 'يوم حدث الآن = today() (الكشك: «آخر حدث اليوم»)');
  // لا شريحة UTC متبقية على الحضور في التطبيق
  const files = ['App.jsx', 'mods/hr/Attendance.jsx', 'mods/hr/ShiftEngine.jsx', 'mods/hr/Workforce.jsx', 'mods/hr/PointsLedger.jsx'];
  // App.jsx: أسطر الحضور وحدها (أنواع أخرى مثل posDeliveries تبقى على تاريخها) — وملفات الموارد البشرية كاملة
  const attLines = (s, f) => f === 'App.jsx' ? s.split('\n').filter(l => /attendanceEvents|hrsOf|byD\[/.test(l)).join('\n') : s;
  files.forEach(f => { const s = attLines(fs.readFileSync(f, 'utf8'), f);
    assert.equal((s.match(/\((?:ev|x)\.at \|\| ''\)\.slice\(0, (?:7|10)\)/g) || []).length, 0, f + ': لا (ev.at || \'\').slice');
    assert.equal((s.match(/x\.at\.slice\(0, 10\)/g) || []).length, 0, f); });
  assert.match(fs.readFileSync('App.jsx', 'utf8'), /attendanceEvents \|\| \[\]\)\.filter\(x => attDay\(x\.at\) === td && brOk\(x\.branchId\)\)/);
});
test('الإضافي المقترح من البصمة بعد الإصلاح: دخول 00:30 وخروج 10:40 في اليوم نفسه = يوم عمل واحد (كان «مفتوحًا» بتقسيم UTC)، وحدث أول الشهر المحلي لشهره', () => {
  const org = org0(), e = org.employees[0];
  // الخميس 2026-11-05: 00:30 → 10:40 الرياض = 610 دقيقة − 480 = 130 · الأحد 2026-11-01: 00:15 → 09:15 = 540 − 480 = 60 ⇒ 190 دقيقة ⇒ 3.0 ساعات (ربع ساعة للأسفل)
  const ops = { attendanceEvents: [att('a1', '2026-11-04T21:30:00.000Z', 'in'), att('a2', '2026-11-05T07:40:00.000Z', 'out'), att('a3', '2026-10-31T21:15:00.000Z', 'in'), att('a4', '2026-11-01T06:15:00.000Z', 'out')] };
  const N = E.otFromAttendance(org, ops, e, '2026-11');
  assert.deepEqual([N.hours, N.regH, N.offH, N.days, N.open], [3, 3, 0, 2, 0]);
  const O = E.otFromAttendance(org, ops, e, '2026-10');
  assert.deepEqual([O.hours, O.days, O.open], [0, 0, 0], 'أكتوبر لا يحمل حدث 00:15 من أول نوفمبر');
  // الإضافي المرحّل لا يتغير: المحرك المحاسبي لا يقرأ البصمة
  const A = { advances: [{ id: 'ot1', employeeId: 'e1', type: 'overtime', month: '2026-11', date: '2026-11-28', amount: 55, hours: 2 }] };
  const acc = (o) => JSON.stringify(E.buildAccounting(org, o).entries);
  assert.equal(acc({ ...A, ...ops }), acc(A), 'البصمة خارج القيود — الإضافي المرحّل كما هو');
});

// ═══ ٥) رقابة حذف الحضور والنقاط ═══
const le = (id, kind, month, x = {}) => ({ id, partnerKey: 'emp:e1', date: month + '-28', month, kind, src: 'salary', debit: 0, credit: 1000, ...x });
test('hrMonthFrozen: القفل المحاسبي، واستحقاق الرواتب المرحّل، وصرفها (وغير الملغى وحده)، وقسيمة الاستلام على جهاز الفرع — وإلا غير مجمّد', () => {
  const org = org0();
  assert.equal(E.hrMonthFrozen(org, {}, '2026-11'), '');
  assert.equal(E.hrMonthFrozen({ ...org, periodLocks: { lockedThrough: '2026-10' } }, {}, '2026-10'), 'lock');
  assert.equal(E.hrMonthFrozen({ ...org, periodLocks: { lockedThrough: '2026-10' } }, {}, '2026-11'), '');
  assert.equal(E.hrMonthFrozen(org, { ledgerEntries: [le('l1', 'salary_accrual', '2026-10')] }, '2026-10'), 'accrual', 'كما OvertimeSheet: الاستحقاق المرحّل يجمّد الشهر');
  assert.equal(E.hrMonthFrozen(org, { ledgerEntries: [le('l1', 'salary_accrual', '2026-10'), le('l2', 'salary_payout', '2026-10', { debit: 900, credit: 0 })] }, '2026-10'), 'payout', 'كما fiPaidMonth');
  assert.equal(E.hrMonthFrozen(org, { ledgerEntries: [le('l1', 'salary_accrual', '2026-10')] }, '2026-11'), '', 'شهر آخر');
  assert.equal(E.hrMonthFrozen(org, { ledgerEntries: [le('l1', 'eos_accrual', '2026-10')] }, '2026-10'), '', 'قيود أخرى لا تجمّد');
  // v56.79: «إلغاء رواتب الشهر» كاملًا ⇒ يعود غير مجمّد — ولو بقيت قسائم الاستلام (المركز يرى الدفتر)
  const voided = { ledgerEntries: [le('l1', 'salary_accrual', '2026-10', { status: 'void' }), le('l2', 'salary_payout', '2026-10', { status: 'void' })],
    hrSignDocs: [{ id: 'sd1', docType: 'payslip', month: '2026-10', employeeId: 'e1', branchId: 'b1', status: 'pending' }] };
  assert.equal(E.hrMonthFrozen(org, voided, '2026-10'), '');
  assert.equal(E.hrMonthFrozen(org, E.fiLive(voided), '2026-10'), '', 'ولو مرّ الملف بعرض fiLive (الملغى خارجه) — fiRaw');
  // جهاز الفرع: لا دفتر رواتب ⇒ قسيمة استلام غير ملغاة للشهر = صُرف
  assert.equal(E.hrMonthFrozen(org, { hrSignDocs: voided.hrSignDocs }, '2026-10'), 'payout');
  assert.equal(E.hrMonthFrozen(org, { hrSignDocs: [{ ...voided.hrSignDocs[0], status: 'voided' }] }, '2026-10'), '', 'القسيمة الملغاة لا تجمّد');
  assert.equal(E.hrMonthFrozen(org, { hrSignDocs: [{ ...voided.hrSignDocs[0], docType: 'reward' }] }, '2026-10'), '', 'وثيقة أخرى لا تجمّد');
  for (const m of ['', '2026-13', '2026-1', null, 'x']) assert.equal(E.hrMonthFrozen({ ...org, periodLocks: { lockedThrough: '2099-12' } }, {}, m), '', String(m));
});
test('hrDelBlock (قرار المالك 4): لا حذف لحدث حضور أو حركة نقاط في شهر مجمّد — دائمًا بلا مفتاح؛ الإضافة (التصحيح) مسموحة، والشهر غير المجمّد كما اليوم', () => {
  const org = org0(), paid = [le('l1', 'salary_accrual', '2026-10'), le('l2', 'salary_payout', '2026-10', { debit: 900, credit: 0 })];
  const B = { ledgerEntries: paid,
    attendanceEvents: [att('o1', '2026-10-15T05:00:00.000Z', 'in'), att('n0', '2026-10-31T21:30:00.000Z', 'in'), att('n1', '2026-11-03T05:00:00.000Z', 'in')],
    pointsEntries: [{ id: 'po', branchId: 'b1', employeeId: 'e1', date: '2026-10-20', points: -1, reason: 'ر' }, { id: 'pn', branchId: 'b1', employeeId: 'e1', date: '2026-11-02', points: 1, reason: 'ر' }] };
  const del = (k, id) => ({ ...B, [k]: B[k].filter(x => x.id !== id) });
  for (const g of [org, ON(org), { ...org, finImmut: { on: true } }, { ...org, opsRecords: { hr: { on: false } } }]) {
    assert.deepEqual(E.hrDelBlock(g, B, del('attendanceEvents', 'o1')), [{ kind: 'attendanceEvents', id: 'o1', month: '2026-10', why: 'payout' }], 'مستقل عن المفاتيح');
    assert.deepEqual(E.hrDelBlock(g, B, del('pointsEntries', 'po')), [{ kind: 'pointsEntries', id: 'po', month: '2026-10', why: 'payout' }]); }
  assert.deepEqual(E.hrDelBlock(org, B, del('attendanceEvents', 'n1')), [], 'شهر غير مجمّد ⇒ كما اليوم');
  assert.deepEqual(E.hrDelBlock(org, B, del('attendanceEvents', 'n0')), [], 'حدث 00:30 أول نوفمبر المحلي يخص نوفمبر (لا أكتوبر المصروف)');
  assert.deepEqual(E.hrDelBlock(org, B, del('pointsEntries', 'pn')), []);
  // التصحيح حركة جديدة: الإضافة في الشهر المجمّد لا تُرفض
  assert.deepEqual(E.hrDelBlock(org, B, { ...B, pointsEntries: [{ id: 'px', branchId: 'b1', employeeId: 'e1', date: '2026-10-20', points: 1, reason: 'تصحيح' }, ...B.pointsEntries] }), []);
  assert.deepEqual(E.hrDelBlock(org, B, { ...B, attendanceEvents: [att('ax', '2026-10-16T05:00:00.000Z', 'out'), ...B.attendanceEvents] }), []);
  assert.deepEqual(E.hrDelBlock(org, B, JSON.parse(JSON.stringify(B))), [], 'النسخة العميقة نفسها (مسار writeOps) ⇒ لا شيء');
  // الاستحقاق وحده يجمّد، والقفل يجمّد، والإلغاء الكامل للرواتب يفك التجميد
  assert.equal(E.hrDelBlock(org, { ...B, ledgerEntries: [paid[0]] }, { ...del('attendanceEvents', 'o1'), ledgerEntries: [paid[0]] })[0].why, 'accrual');
  assert.equal(E.hrDelBlock({ ...org, periodLocks: { lockedThrough: '2026-10' } }, { ...B, ledgerEntries: [] }, { ...del('attendanceEvents', 'o1'), ledgerEntries: [] })[0].why, 'lock');
  const V = paid.map(x => ({ ...x, status: 'void' })); assert.deepEqual(E.hrDelBlock(org, { ...B, ledgerEntries: V }, { ...del('attendanceEvents', 'o1'), ledgerEntries: V }), []);
  // الرسائل (عربية — والإنجليزية في i18n-en/b49)
  const L = E.hrDelBlock(org, B, { ...B, attendanceEvents: B.attendanceEvents.filter(x => x.id === 'n1') });
  assert.equal(L.length, 1, 'n0 في نوفمبر لا يُرفض');
  assert.equal(E.hrDelMsg(E.hrDelBlock(org, B, del('attendanceEvents', 'o1'))), 'حدث حضور في شهر 2026-10 (صُرفت رواتبه) لا يُحذف — صحّح بحركة جديدة بسبب مكتوب (الإضافي المرحّل يُسوّى في مسير الشهر التالي)');
  assert.equal(E.hrDelMsg([...E.hrDelBlock(org, B, del('pointsEntries', 'po')), { kind: 'pointsEntries', id: 'p2', month: '2026-10', why: 'payout' }]), 'حركة نقاط في شهر 2026-10 (صُرفت رواتبه) لا تُحذف — سجّل حركة نقاط معاكسة بسبب مكتوب (+1 أخرى)');
  assert.equal(E.hrDelHeld(org, B, 'attendanceEvents', B.attendanceEvents[0]), E.hrDelMsg(E.hrDelBlock(org, B, del('attendanceEvents', 'o1'))));
  assert.equal(E.hrDelHeld(org, B, 'attendanceEvents', B.attendanceEvents[2]), '');
  const H = E.hrDelHeldFn(org, B); assert.equal(H('pointsEntries', B.pointsEntries[0]), E.hrDelHeld(org, B, 'pointsEntries', B.pointsEntries[0])); assert.equal(H('pointsEntries', B.pointsEntries[1]), '');
  assert.deepEqual(E.hrDelBlock(org, {}, {}), []); assert.equal(E.hrDelMsg([]), '');
  // أنواع أخرى خارج الحارس (الورديات والمهام تُعدَّل كما اليوم)
  assert.deepEqual(E.hrDelBlock(org, { ...B, taskCompletions: [{ id: 't', date: '2026-10-10' }] }, { ...B, taskCompletions: [] }), []);
});
test('مسار الحفظ والشاشات: الحارس بلا مفتاح في writeOps، وحذف الحضور/النقاط يفحص الشهر قبل الحفظ، وحذف النقاط بسبب مكتوب إلزامي', () => {
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /\n      \{ const hb = hrDelBlock\(orgNow\.current, latest, next\); if \(hb\.length\) \{ lastWriteErr\.current = 'hrdel'; lastFiMsg\.current = hrDelMsg\(hb\); return false; \} \}\n/, 'الحارس في writeOps لكل دور');
  assert.match(src, /else if \(k === 'hrdel'\) say\('لم يُحفظ — ' \+ lastFiMsg\.current, 'no'\);/);
  const at = fs.readFileSync('mods/hr/Attendance.jsx', 'utf8');
  assert.match(at, /const delEvent = async \(ev\) => \{\n    const held = hrDelHeld\(org, ops, 'attendanceEvents', ev\); if \(held\) return say\(held, 'no'\);/);
  assert.match(at, /disabled=\{!!held\} data-att-del=\{ev\.id\}/); assert.match(at, /if \(!String\(reason\)\.trim\(\)\) return say\('السبب إلزامي لحذف حدث حضور', 'no'\);/, 'سبب حذف الحضور كما كان');
  const pl = fs.readFileSync('mods/hr/PointsLedger.jsx', 'utf8');
  assert.match(pl, /const held = hrDelHeld\(org, ops, 'pointsEntries', x\); if \(held\) return say\(held, 'no'\);\n    const reason = window\.prompt\(/);
  assert.match(pl, /if \(!String\(reason\)\.trim\(\)\) return say\(HRD_REASON_MSG, 'no'\);/); assert.match(pl, /details: x\.employeeName \+ ': ' \+ x\.points \+ ' — السبب: ' \+ String\(reason\)\.trim\(\)/, 'السبب في التدقيق');
  assert.equal(pl.includes("window.confirm('حذف حركة النقاط"), false, 'لا تأكيد بلا سبب');
  assert.equal(E.HRD_REASON_MSG, 'السبب إلزامي لحذف حركة نقاط');
  // أهداف لمس 44px لأزرار الحذف
  assert.match(at, /style=\{\{ minHeight: 44, minWidth: 44 \}\}/); assert.match(pl, /style=\{\{ minHeight: 44, minWidth: 44 \}\}/);
});

// ═══ ٦) التنفيذ والبذر والمطابقة ═══
test('النسخ والبذر والمطابقة بالمكتبة نفسها: دفعة واحدة، والإلغاء بالحالة، والبذر للفترة المفتوحة وحدها، والمطابقة نظيفة ثم تكشف الناقص', async () => {
  const B = ops0(), { c, st } = fakeC();
  let r = await E.opshMirror({}, B, c); assert.deepEqual([r.ok, r.fail, r.writes, r.commits], [6, 0, 6, 1]);
  assert.deepEqual([...st.docs.keys()].sort(), ['attendanceEvents_att1', 'attendanceEvents_att2', 'pointsEntries_pt1', 'shiftAssignments_shas1', 'shiftAssignments_shas2', 'taskCompletions_tcomp1']);
  const d = st.docs.get('attendanceEvents_att1'); assert.deepEqual([d.kind, d.src, d.branchId, d.date, d.ym, d.status, d.rev, d.by], ['attendanceEvents', 'att1', 'b1', '2026-11-05', '2026-11', 'active', 1, 'u@test.com']);
  const A = { ...B, taskCompletions: [] }; r = await E.opshMirror(B, A, c); assert.equal(r.ok, 1);
  assert.deepEqual([st.docs.get('taskCompletions_tcomp1').status, st.docs.get('taskCompletions_tcomp1').rev], ['void', 2]);
  assert.match(st.docs.get('taskCompletions_tcomp1').voidData, /"why":"src-del"/);
  const recs = [...st.docs.entries()].map(([id, v]) => ({ id, ...v }));
  let cmp = E.opshCompareAll(A, recs, '2026-10-31'); assert.ok(E.OPSH_KINDS.every(k => cmp[k].ok && cmp[k].open.ok), 'متطابقة');
  assert.equal(cmp.taskCompletions.voided, 1, 'الملغى لا يُعد زائدًا');
  cmp = E.opshCompareAll({ ...A, pointsEntries: [...A.pointsEntries, { id: 'pt2', branchId: 'b1', employeeId: 'e1', date: '2026-11-04', points: 1, reason: 'م' }] }, recs, '2026-10-31');
  assert.deepEqual([cmp.pointsEntries.missing.length, cmp.pointsEntries.open.missing.length, cmp.pointsEntries.ok], [1, 1, false]);
  // البذر: الفترة المفتوحة وحدها (قرار المالك — Q-H6)
  const { c: c2, st: st2 } = fakeC();
  const L = [att('old', '2026-10-15T05:00:00.000Z', 'in'), att('edge', '2026-10-31T21:30:00.000Z', 'in'), att('new', '2026-11-03T05:00:00.000Z', 'in')];
  const s = await E.opsrSeed('attendanceEvents', L, '2026-10-31', null, c2);
  assert.deepEqual([s.ok, s.locked, s.total], [2, 1, 3], 'حدث 00:30 في أول نوفمبر المحلي مفتوح');
  assert.deepEqual([...st2.docs.keys()].sort(), ['attendanceEvents_edge', 'attendanceEvents_new']);
  for (const k of E.OPSH_KINDS) { const x = await E.opsrSeed(k, [], '2026-10-31', null, c2); assert.equal(x.err, undefined, k); }
  // تشخيص المختلف: تسمية النوع بالعربية في صفوف Excel
  const bad = recs.map(x => x.id === 'pointsEntries_pt1' ? { ...x, status: 'void' } : x);
  const diag = { pointsEntries: E.opsrDiffFields('pointsEntries', A.pointsEntries, bad) };
  assert.equal(E.opsrDiagRows(diag)[0][0], 'حركات النقاط اليدوية');
});
test('الإصدار ≥ v56.83 في App.jsx وpackage.json معًا', () => {
  assert.match(E.APP_VER, /^v56\.(8[3-9]|9\d)/);   // الإصدار التالي لا يكسر هذا الاختبار، والتطابق بين الملفين باقٍ
  assert.equal(JSON.parse(fs.readFileSync('package.json', 'utf8')).version, E.APP_VER.slice(1) + '.0');
});
