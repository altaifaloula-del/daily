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
// v56.83 (قرار المالك 4): يوم العمل ثابت بتوقيت الرياض مستقلًا عن ساعة الجهاز — الملف يعمل بأي TZ، واختبار E1–E7 يبدّل TZ داخل العملية (الرياض، UTC، نيويورك) ويقارن
import { test, before, mock } from 'node:test';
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
  const dd = JSON.parse(a1.data); assert.deepEqual([dd.lat, dd.lng, dd.distanceMeters, dd.withinGeofence], [undefined, undefined, 0, true], 'قرار المالك 7: موقع تقريبي فقط — بلا إحداثيات، والمسافة لأقرب 50 م');
  assert.equal(JSON.parse(R('attendanceEvents', { ...O.attendanceEvents[0], distanceMeters: 137, withinGeofence: false }).data).distanceMeters, 150);
  assert.equal(JSON.parse(R('attendanceEvents', { ...O.attendanceEvents[0], distanceMeters: null }).data).distanceMeters, null, 'بلا موقع كما هو');
  assert.ok(!a1.data.includes('24.7') && !a1.data.includes('46.7'), 'لا إحداثيات دقيقة في النسخة');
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
  P = E.opshPlan(B, { ...B, attendanceEvents: B.attendanceEvents.map(x => x.id === 'att1' ? { ...x, lat: 24.8, lng: 46.9, distanceMeters: 20 } : x) });
  assert.deepEqual([P.W, P.skip], [[], []], 'قرار المالك 7: الإحداثيات الدقيقة خارج النسخة ⇒ لا تغيير');
  P = E.opshPlan(B, { ...B, attendanceEvents: B.attendanceEvents.map(x => x.id === 'att1' ? { ...x, via: 'badge' } : x) });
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
  assert.equal(E.attDay(E.nowISO()), E.attToday(), 'يوم حدث الآن = اليوم بتوقيت الرياض');
  // لا شريحة UTC متبقية على الحضور في التطبيق
  const files = ['App.jsx', 'mods/hr/Attendance.jsx', 'mods/hr/ShiftEngine.jsx', 'mods/hr/Workforce.jsx', 'mods/hr/PointsLedger.jsx'];
  // App.jsx: أسطر الحضور وحدها (أنواع أخرى مثل posDeliveries تبقى على تاريخها) — وملفات الموارد البشرية كاملة
  const attLines = (s, f) => f === 'App.jsx' ? s.split('\n').filter(l => /attendanceEvents|hrsOf|byD\[/.test(l)).join('\n') : s;
  files.forEach(f => { const s = attLines(fs.readFileSync(f, 'utf8'), f);
    assert.equal((s.match(/\((?:ev|x)\.at \|\| ''\)\.slice\(0, (?:7|10)\)/g) || []).length, 0, f + ': لا (ev.at || \'\').slice');
    assert.equal((s.match(/x\.at\.slice\(0, 10\)/g) || []).length, 0, f); });
  assert.ok(fs.readFileSync('App.jsx', 'utf8').includes('.filter(x => attShiftDay(O.attendanceEvents, x) === td && brOk(x.branchId))'), 'لوحة اليوم بيوم الوردية');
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
  assert.match(src, /\n      \{ const hb = hrDelBlock\(orgNow\.current, latest, next, !!ctx\.central\); if \(hb\.length\) \{ lastWriteErr\.current = 'hrdel'; lastFiMsg\.current = hrDelMsg\(hb\); return false; \} \}\n/, 'الحارس في writeOps لكل دور');
  assert.match(src, /else if \(k === 'hrdel'\) say\('لم يُحفظ — ' \+ lastFiMsg\.current, 'no'\);/);
  const at = fs.readFileSync('mods/hr/Attendance.jsx', 'utf8');
  assert.match(at, /const delEvent = async \(ev\) => \{\n    const held = hrDelHeld\(org, ops, 'attendanceEvents', ev, hrCentralOf\(org\)\); if \(held\) return say\(held, 'no'\);/);
  assert.match(at, /aria-disabled=\{held \? 'true' : undefined\} data-att-del=\{ev\.id\} onClick=\{\(\) => delEvent\(ev\)\}/, 'مراجعة التصميم 1: aria-disabled والنقر يعرض السبب'); assert.equal(at.includes('disabled={!!held}'), false); assert.match(at, /if \(!String\(reason\)\.trim\(\)\) return say\('السبب إلزامي لحذف حدث حضور', 'no'\);/, 'سبب حذف الحضور كما كان');
  const pl = fs.readFileSync('mods/hr/PointsLedger.jsx', 'utf8');
  assert.match(pl, /const held = hrDelHeld\(org, ops, 'pointsEntries', x, hrCentralOf\(org\)\); if \(held\) return say\(held, 'no'\);\n    const reason = window\.prompt\(/);
  assert.match(pl, /if \(!String\(reason\)\.trim\(\)\) return say\(HRD_REASON_MSG, 'no'\);/); assert.match(pl, /details: x\.employeeName \+ ': ' \+ x\.points \+ ' — السبب: ' \+ String\(reason\)\.trim\(\)/, 'السبب في التدقيق');
  assert.equal(pl.includes("window.confirm('حذف حركة النقاط"), false, 'لا تأكيد بلا سبب');
  assert.equal(E.HRD_REASON_MSG, 'السبب إلزامي لحذف حركة نقاط');
  // أهداف لمس 44px لأزرار الحذف
  assert.match(at, /style=\{\{ minHeight: 44, minWidth: 44, \.\.\.\(held \?/); assert.match(pl, /style=\{\{ minHeight: 44, minWidth: 44, \.\.\.\(held \?/);
  assert.match(pl, /aria-disabled=\{held \? 'true' : undefined\} data-pts-del=\{x\.id\} onClick=\{\(\) => delEntry\(x\)\}/); assert.equal(pl.includes('disabled={!!held}'), false);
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
  assert.match(E.APP_VER, /^v56\.(8[3-9]|9\d|\d{3,})/);   // الإصدار التالي لا يكسر هذا الاختبار، والتطابق بين الملفين باقٍ
  assert.equal(JSON.parse(fs.readFileSync('package.json', 'utf8')).version, E.APP_VER.slice(1) + '.0');
});

// ═══ ٧) دفعة الإصلاح (قرارات المالك 2026-11-30 بعد المراجعات) ═══
// سيناريوهات المحاسبة E1–E7 (وكيل التحقق المحاسبي): H = 8، بلا راحة أسبوعية، الأساسي 3000 والسكن 750 — الأجر الفعلي + 50% من الأساسي
const KL = (d, hm) => new Date(d + 'T' + hm + ':00+03:00').toISOString();   // وقت الرياض ⇒ ISO بتوقيت UTC (كما nowISO)
const kev = (id, emp, type, d, hm) => ({ id, employeeId: emp, branchId: 'b1', type, at: KL(d, hm) });
const EATT = [
  kev('a1', 'E1', 'in', '2026-10-05', '09:00'), kev('a2', 'E1', 'out', '2026-10-05', '19:00'),   // E1 نهارية 10 س
  kev('b1', 'E2', 'in', '2026-10-06', '16:00'), kev('b2', 'E2', 'out', '2026-10-07', '02:00'),   // E2 ليلية 16→02
  kev('c1', 'E3', 'in', '2026-10-08', '02:30'), kev('c2', 'E3', 'out', '2026-10-08', '12:30'),   // E3 خبّاز 02:30→12:30
  kev('d1', 'E4', 'in', '2026-10-09', '20:00'), kev('d2', 'E4', 'out', '2026-10-10', '05:00'),   // E4 ليلية 20→05 (9 س)
  kev('e1', 'E5', 'in', '2026-10-31', '18:00'), kev('e2', 'E5', 'out', '2026-11-01', '04:00'),   // E5 نهاية الشهر 10 س
  kev('f1', 'E6', 'in', '2026-10-31', '18:00'), kev('f2', 'E6', 'out', '2026-11-01', '02:30'),   // E6 نهاية الشهر 8.5 س
  ...Array.from({ length: 22 }, (_, i) => { const d = '2026-10-' + String(i + 1).padStart(2, '0'), n = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    return [kev('g' + i + 'i', 'E7', 'in', d, '16:00'), kev('g' + i + 'o', 'E7', 'out', n, '01:30')]; }).flat() ];   // E7 22 وردية 16:00→01:30
const EORG = { company: { name: 't' }, branches: [{ id: 'b1', name: 'f', isActive: true }], hrPolicies: { workHoursPerDay: 8, weeklyOffDays: [] },
  employees: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'].map(id => ({ id, name: id, branchId: 'b1', baseSalary: 3000, housingAllowance: 750 })) };
const EXP_H = { E1: 2, E2: 2, E3: 2, E4: 1, E5: 2, E6: 0.5, E7: 33 };
const runE = () => { const ops = { attendanceEvents: EATT.map(x => ({ ...x })) };   // مصفوفة جديدة لكل منطقة (لا ذاكرة مؤقتة مشتركة)
  return EORG.employees.map(e => { const o = E.otFromAttendance(EORG, ops, e, '2026-10'), n = E.otFromAttendance(EORG, ops, e, '2026-11'), d = E.hrAttendanceDetail(EORG, ops, e, '2026-10-01', '2026-10-31');
    return [e.id, o.hours, o.days, o.open, n.hours, n.days, d.actualDays, d.workedMinutes, d.openDays]; }); };
test('E1–E7 (قرارا المالك 3 و4): الإضافي المقترح بإقران الوردية الليلية = المتوقع يدويًا، ومتطابق تحت TZ=Asia/Riyadh وUTC وNew York', () => {
  const TZ0 = process.env.TZ, res = {};
  try { for (const tz of ['Asia/Riyadh', 'UTC', 'America/New_York']) { process.env.TZ = tz; res[tz] = runE(); } } finally { if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0; }
  assert.deepEqual(res.UTC, res['Asia/Riyadh'], 'UTC = الرياض'); assert.deepEqual(res['America/New_York'], res['Asia/Riyadh'], 'ساعة الجهاز لا تغيّر النتيجة');
  const R = res.UTC;
  assert.deepEqual(Object.fromEntries(R.map(r => [r[0], r[1]])), EXP_H, 'ساعات أكتوبر: E1 2، E2 2، E3 2، E4 1، E5 2، E6 0.5، E7 33');
  R.forEach(r => { assert.equal(r[3], 0, r[0] + ' لا يوم مفتوح'); assert.equal(r[4], 0, r[0] + ' نوفمبر لا يحمل وردية 31 أكتوبر'); });
  assert.deepEqual(R.find(r => r[0] === 'E7').slice(1, 3), [33, 22]);
  // الشاشات نفسها (تفصيل الحضور): الأيام والدقائق بيوم الدخول
  assert.deepEqual(R.find(r => r[0] === 'E2').slice(6), [1, 600, 0]); assert.deepEqual(R.find(r => r[0] === 'E5').slice(6), [1, 600, 0]); assert.deepEqual(R.find(r => r[0] === 'E7').slice(6), [22, 22 * 570, 0]);
  const rate = E.otRateOf(EORG.employees[0], 8, 'actual'); assert.equal(rate.rate, 21.875, '15.625 + 0.5 × 12.5'); assert.equal(Math.round(33 * rate.rate * 1000) / 1000, 721.875, 'E7 بالمبلغ');
});
test('الإقران (قرار المالك 3): أقصى 16 ساعة، والانصراف بلا دخول مفتوح ⇒ يومه المحلي، والكشك يقترح «انصراف» لدخول مفتوح بعد منتصف الليل، والتأخر بتوقيت الرياض', () => {
  const L = [kev('i1', 'X', 'in', '2026-10-05', '08:00'), kev('o1', 'X', 'out', '2026-10-06', '01:00'),   // 17 ساعة ⇒ بلا إقران
    kev('i2', 'X', 'in', '2026-10-07', '22:00'), kev('o2', 'X', 'out', '2026-10-08', '02:00'), kev('o3', 'X', 'out', '2026-10-08', '02:05'),   // انصرافان ⇒ آخرهما
    kev('o4', 'X', 'out', '2026-10-09', '09:00')];   // انصراف يتيم
  assert.deepEqual(L.map(x => E.attShiftDay(L, x)), ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-07', '2026-10-07', '2026-10-09']);
  assert.deepEqual([...E.attEmpDays(L, 'X').keys()].sort(), ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-09']);
  assert.equal(E.attSpan(E.attEvsOn(L, 'X', '2026-10-07')).mins, 245); assert.equal(E.attSpan(E.attEvsOn(L, 'X', '2026-10-05')).mins, null, 'دخول بلا انصراف خلال 16 ساعة ⇒ مفتوح');
  assert.equal(E.ATT_MAX_MS, 16 * 3600e3);
  const K = [kev('k1', 'Y', 'in', '2026-10-07', '22:00')];
  assert.equal(E.attNextType(K, 'Y', KL('2026-10-08', '01:00')), 'out', 'بعد منتصف الليل: انصراف الوردية المفتوحة');
  assert.equal(E.attNextType(K, 'Y', KL('2026-10-08', '15:00')), 'in', 'بعد 16 ساعة: دخول جديد');
  assert.equal(E.attNextType([...K, kev('k2', 'Y', 'out', '2026-10-08', '01:00')], 'Y', KL('2026-10-08', '02:00')), 'in'); assert.equal(E.attNextType([], 'Y'), 'in');
  const TZ0 = process.env.TZ; try { process.env.TZ = 'UTC'; assert.equal(E.attMin(KL('2026-10-07', '22:10')), 1330); process.env.TZ = 'America/New_York'; assert.equal(E.attMin(KL('2026-10-07', '22:10')), 1330); }
  finally { if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0; }
  assert.equal(E.attMin('2026-10-07T22:10:00'), 1330, 'بلا منطقة = وقت الرياض'); assert.ok(Number.isNaN(E.attMin('')));
  // التأخر في الدرجة (hrEmpStats) بدقيقة الرياض ويوم الوردية: وردية 22:00 بسماح 5 — دخول 22:10 متأخر
  const org = { ...EORG, hrPolicies: { ...EORG.hrPolicies, lateToleranceMinutes: 5 } }, emp = { id: 'Z', branchId: 'b1' };
  const ops = { shiftTemplates: [{ id: 's', startTime: '22:00', endTime: '02:00' }], shiftAssignments: [{ id: 'a', empId: 'Z', branchId: 'b1', weekStart: '2026-10-04', shiftIds: ['', '', '', 's', '', '', ''] }],
    attendanceEvents: [kev('z1', 'Z', 'in', '2026-10-07', '22:10'), kev('z2', 'Z', 'out', '2026-10-08', '02:00')] };
  const st = E.hrEmpStats(org, ops, emp, '2026-10-01', '2026-10-31'); assert.deepEqual([st.late, st.onTime, st.absent], [1, 0, 0]);
  const dt = E.hrAttendanceDetail(org, ops, emp, '2026-10-01', '2026-10-31'); assert.deepEqual([dt.present, dt.late, dt.noCheckout, dt.workedMinutes, dt.actualDays], [1, 1, 0, 230, 1]);
  // لا تجميع حضور بيوم محلي متبقٍ في الشاشات (عدا تصفية سجل الحضور بتاريخ الحدث)
  for (const f of ['App.jsx', 'mods/hr/ShiftEngine.jsx', 'mods/hr/Workforce.jsx', 'mods/hr/PointsLedger.jsx']) { const s = fs.readFileSync(f, 'utf8');
    assert.equal((s.match(/attDay\((?:ev|x)\.at\) === (?:ds|d|td)\b/g) || []).length, 0, f); assert.equal((s.match(/new Date\((?:inEv|outEv)\.at\)\.getHours/g) || []).length, 0, f + ': دقيقة الرياض'); }
  assert.match(fs.readFileSync('mods/hr/Attendance.jsx', 'utf8'), /const nextType = \(empId\) => attNextType\(events, empId\);/);
});
test('علامة شهر الرواتب (قرار المالك 1) وتجميد الأداء (2): تُكتب مع الاستحقاق/التجميد في كل فرع نشط وتُزال مع الإلغاء الكامل؛ وجهاز الفرع يُجمّد بها ولا يغيّرها', () => {
  const org = org0(), acc = le('l1', 'salary_accrual', '2026-10'), pay = le('l2', 'salary_payout', '2026-10', { debit: 900, credit: 0 });
  const B = { ledgerEntries: [], hrPayMonths: [] };
  let A = E.syncHrMarks(org, B, { ...B, ledgerEntries: [acc] });
  assert.deepEqual(A.hrPayMonths, [{ id: 'hpm_b1_2026-10', branchId: 'b1', month: '2026-10', src: ['accrual'] }, { id: 'hpm_b2_2026-10', branchId: 'b2', month: '2026-10', src: ['accrual'] }]);
  assert.equal(JSON.stringify(A.hrPayMonths).includes('1000'), false, 'أشهر فقط بلا مبالغ');
  const same = { ...A, ledgerEntries: [acc, pay] }; assert.equal(E.syncHrMarks(org, A, same), same, 'الصرف بعد الاستحقاق لا يغيّر الحالة ⇒ المرجع نفسه (لا كتابة)');
  const N = { ...B, pointsEntries: [] }; assert.equal(E.syncHrMarks(org, B, N), N, 'لا ملء رجعي: لا تغيير ⇒ لا علامة');
  const V = E.fiPayMonthVoid({ ...same, hrSignDocs: [] }, '2026-10', 'م', 'خطأ في المسير', '2026-11-05T08:00:00Z');
  assert.deepEqual(E.syncHrMarks(org, same, V).hrPayMonths, [], 'إلغاء رواتب الشهر كاملًا ⇒ تُزال العلامة');
  const P = E.syncHrMarks(org, A, { ...A, hrScoreSnapshots: [{ id: 'sn', ym: '2026-10', locked: true }] });
  assert.deepEqual(P.hrPayMonths.map(x => x.src), [['accrual', 'perf'], ['accrual', 'perf']]);
  assert.deepEqual(E.syncHrMarks({ ...org, branches: [...org.branches, { id: 'b3', name: 'مغلق', isActive: false }] }, B, { ...B, ledgerEntries: [acc] }).hrPayMonths.map(x => x.branchId), ['b1', 'b2'], 'الفروع النشطة');
  // جهاز الفرع: لا دفتر ⇒ العلامة تجمّد من الاستحقاق (قبل الصرف)، ولقطة الأداء المركزية تجمّد على المركز
  assert.equal(E.hrMonthFrozen(org, { hrPayMonths: [A.hrPayMonths[0]] }, '2026-10', false), 'accrual');
  assert.equal(E.hrMonthFrozen(org, { hrPayMonths: [A.hrPayMonths[0]] }, '2026-10', true), '', 'أمان 1: المركز لا يعتمد العلامة');
  assert.equal(E.hrMonthFrozen(org, { hrPayMonths: [{ ...A.hrPayMonths[0], src: ['perf'] }] }, '2026-10', false), 'perf');
  assert.equal(E.hrMonthFrozen(org, { hrPayMonths: [A.hrPayMonths[0]] }, '2026-11', false), '');
  assert.equal(E.hrMonthFrozen(org, { hrScoreSnapshots: [{ id: 'sn', ym: '2026-10', locked: true }] }, '2026-10'), 'perf', 'قرار المالك 2');
  assert.equal(E.hrMonthFrozen(org, { hrScoreSnapshots: [{ id: 'sn', ym: '2026-10', locked: false }] }, '2026-10'), '');
  assert.equal(E.hrMonthFrozen(org, { ledgerEntries: [{ ...acc, status: 'void' }], hrPayMonths: [A.hrPayMonths[0]] }, '2026-10', true), '', 'المركز: الدفتر هو المرجع');
  // جهاز الفرع لا يغيّر العلامات
  const br = { hrPayMonths: A.hrPayMonths, attendanceEvents: [] };
  assert.deepEqual(E.hrDelBlock(org, br, { ...br, hrPayMonths: [] }, false).map(x => x.why), ['mark']); assert.equal(E.hrDelMsg(E.hrDelBlock(org, br, { ...br, hrPayMonths: [] }, false)), E.HRD_MARK_MSG);
  assert.deepEqual(E.hrDelBlock(org, br, JSON.parse(JSON.stringify(br)), false), []); assert.deepEqual(E.hrDelBlock(org, br, { ...br, hrPayMonths: [] }, true), [], 'المركز (المزامنة)');
  assert.ok(E.BR_COLS.includes('hrPayMonths') && !E.CORE_COLS.includes('hrPayMonths'), 'في مستند الفرع');
  const src = fs.readFileSync('App.jsx', 'utf8'); assert.match(src, /if \(ctx\.central && next && orgNow\.current\) next = syncHrMarks\(orgNow\.current, latest, next\);/);
});
test('إلغاء رواتب الشهر كاملًا (قرار المالك 5): قسائم استلام الشهر «مُلغاة» بمن/متى/السبب وتبقى — لا حذف، وغير الشهر كما هو', () => {
  const d = { ledgerEntries: [le('l1', 'salary_accrual', '2026-10'), le('l2', 'salary_payout', '2026-10', { debit: 900, credit: 0 })],
    hrSignDocs: [{ id: 's1', docType: 'payslip', month: '2026-10', employeeId: 'e1', status: 'pending' }, { id: 's2', docType: 'payslip', month: '2026-10', employeeId: 'e2', status: 'signed', sig: 'x' },
      { id: 's3', docType: 'payslip', month: '2026-09', employeeId: 'e1', status: 'signed' }, { id: 's4', docType: 'reward', month: '2026-10', status: 'pending' }] };
  const r = E.fiPayMonthVoid(d, '2026-10', 'المالية', 'خطأ في المسير', '2026-11-05T08:00:00Z');
  assert.equal(r.hrSignDocs.length, 4, 'لا حذف');
  assert.deepEqual(r.hrSignDocs.map(x => x.status), ['voided', 'voided', 'signed', 'pending']);
  assert.deepEqual([r.hrSignDocs[1].voidedAt, r.hrSignDocs[1].voidedByName, r.hrSignDocs[1].voidReason, r.hrSignDocs[1].sig], ['2026-11-05T08:00:00Z', 'المالية', 'خطأ في المسير', 'x']);
  assert.ok(r.ledgerEntries.every(x => x.status === 'void'));
  assert.equal(E.hrMonthFrozen(org0(), { hrSignDocs: r.hrSignDocs }, '2026-10'), '', 'جهاز الفرع: القسيمة الملغاة لا تجمّد');
  const n = { ledgerEntries: d.ledgerEntries }; assert.equal(E.fiPayMonthVoid(n, '2026-10', 'م', 'سبب كافٍ').hrSignDocs, undefined, 'بلا قسائم كما كان');
});
test('الحارس (أمان 5 والمحاسبة 6): الحضور مرفوض إن جُمّد شهر ورديته أو شهر يومه المحلي، وتعديل وقت/نوع الحدث في مكانه في شهر مجمّد مرفوض — وغير المجمّد كما اليوم', () => {
  const org = org0(), paidOct = [le('l1', 'salary_accrual', '2026-10'), le('l2', 'salary_payout', '2026-10', { debit: 900, credit: 0 })];
  const ev = (id, type, d, hm) => ({ ...kev(id, 'e1', type, d, hm), branchId: 'b1' });
  const L = [ev('in31', 'in', '2026-10-31', '18:00'), ev('out1', 'out', '2026-11-01', '04:00'), ev('in5', 'in', '2026-11-05', '08:00')];
  const B = { ledgerEntries: paidOct, attendanceEvents: L };
  const del = (id) => ({ ...B, attendanceEvents: L.filter(x => x.id !== id) });
  assert.deepEqual(E.hrDelBlock(org, B, del('out1')), [{ kind: 'attendanceEvents', id: 'out1', month: '2026-10', why: 'payout' }], 'انصراف 1 نوفمبر المحلي يخص وردية 31 أكتوبر المصروف');
  assert.equal(E.hrDelHeld(org, B, 'attendanceEvents', L[1]).includes('2026-10'), true);
  assert.deepEqual(E.hrDelBlock(org, B, del('in5')), []);
  // شهر يومه المحلي مجمّد وورديته لا (حدث 1 نوفمبر محليًا في شهر مقفل نوفمبر — دخول 31 أكتوبر مفتوح): يكفي أحدهما
  const B2 = { attendanceEvents: L, hrScoreSnapshots: [{ id: 'sn', ym: '2026-11', locked: true }] };
  assert.deepEqual(E.hrDelBlock(org, B2, { ...B2, attendanceEvents: L.filter(x => x.id !== 'out1') }).map(x => x.month + ':' + x.why), ['2026-11:perf'], 'شهر اليوم المحلي');
  // التعديل في المكان
  const mv = (id, f) => ({ ...B, attendanceEvents: L.map(x => x.id === id ? { ...x, ...f } : x) });
  assert.deepEqual(E.hrDelBlock(org, B, mv('in31', { at: KL('2026-10-31', '17:00') })).map(x => [x.id, x.why, x.edit]), [['in31', 'payout', true]]);
  assert.deepEqual(E.hrDelBlock(org, B, mv('in31', { type: 'out' })).map(x => x.id), ['in31']);
  assert.deepEqual(E.hrDelBlock(org, B, mv('in5', { at: KL('2026-11-05', '07:55') })), [], 'غير المجمّد يُعدَّل كما اليوم');
  assert.deepEqual(E.hrDelBlock(org, B, mv('in5', { at: KL('2026-10-20', '08:00') })).map(x => x.month), ['2026-10'], 'نقل حدث إلى شهر مجمّد مرفوض');
  assert.deepEqual(E.hrDelBlock(org, B, mv('in31', { via: 'badge' })), [], 'حقل آخر غير الوقت/النوع خارج الحارس (كما كان)');
  // القفل المحاسبي يجمّد (قرار المالك 6)
  assert.equal(E.hrDelBlock({ ...org, periodLocks: { lockedThrough: '2026-11' } }, { attendanceEvents: L }, { attendanceEvents: L.filter(x => x.id !== 'in5') })[0].why, 'lock');
});
test('المطابقة مع الموقع التقريبي (قرار المالك 7): نسخة بلا إحداثيات = الملف بإحداثياته ⇒ صفر مختلف', async () => {
  const B = ops0(), { c, st } = fakeC(); await E.opshMirror({}, B, c);
  const recs = [...st.docs.entries()].map(([id, v]) => ({ id, ...v }));
  const moved = { ...B, attendanceEvents: B.attendanceEvents.map(x => ({ ...x, lat: x.lat + 0.0001 })) };
  const cmp = E.opshCompareAll(moved, recs, '2026-10-31'); assert.equal(cmp.attendanceEvents.differ.length, 0); assert.ok(cmp.attendanceEvents.ok);
  assert.equal(E.opsrDiffFields('attendanceEvents', moved.attendanceEvents, recs).differ, 0);
  assert.ok(![...st.docs.values()].some(d => d.kind === 'attendanceEvents' && /"lat"|"lng"/.test(d.data)), 'لا إحداثيات في ops_rec');
  assert.equal(E.OPSH_GEO_M, 50);
});

// ═══ ٨) الدفعة الأخيرة (قرارات المالك على الانحرافات + أمان 1/3/4 + المحاسبة 10) ═══
test('زر «إنشاء علامات الأشهر السابقة» (قرار المالك ب): المعاينة فرع × شهر (أشهر فقط)، والتطبيق متكرر بلا أثر، ولا ملء تلقائي في الحفظ', () => {
  const org = org0(), d = { ledgerEntries: [le('l1', 'salary_accrual', '2026-09'), le('l2', 'salary_payout', '2026-09', { debit: 900, credit: 0 })],
    hrScoreSnapshots: [{ id: 'sn', ym: '2026-08', locked: true }],
    hrPayMonths: [{ id: 'hpm_b1_2026-09', branchId: 'b1', month: '2026-09', src: ['accrual'] }, { id: 'hpm_b2_2026-07', branchId: 'b2', month: '2026-07', src: ['accrual'] }] };
  const P = E.hrMarkBackfillPlan(org, d);
  assert.deepEqual(P.add.map(x => x.id + ':' + x.src.join('+')), ['hpm_b1_2026-08:perf', 'hpm_b2_2026-08:perf', 'hpm_b2_2026-09:accrual']);
  assert.deepEqual(P.stale.map(x => x.id), ['hpm_b2_2026-07'], 'علامة بلا سند');
  assert.equal(P.n, 4); assert.ok(P.all.every(x => Object.keys(x).sort().join() === 'branchId,id,month,src'), 'أشهر فقط بلا مبالغ');
  const A = E.hrMarkBackfillApply(org, d); assert.equal(A.hrPayMonths.length, 4);
  assert.equal(E.hrMarkBackfillPlan(org, A).n, 0); assert.equal(E.hrMarkBackfillApply(org, A), A, 'متكرر بلا أثر');
  // الحفظ المركزي لا يملأ رجعيًا: شهر بلا أي علامة يبقى بلا علامة
  const B = { ...d, hrPayMonths: [] }, S = E.syncHrMarks(org, B, { ...B, pointsEntries: [] });
  assert.deepEqual(S.hrPayMonths || [], []);
  const src = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8');
  assert.match(src, /await snapPut\('pre-hrmarks-' \+/, 'لقطة احتياطية قبل الكتابة'); assert.match(src, /'كتابة ' \+ mkAsk\.add\.length \+ ' علامة شهر في مستندات الفروع'/); assert.equal(src.includes("window.confirm('كتابة "), false, 'تأكيد داخل التطبيق');
  assert.match(src, /targetId: 'hrPayMonths', title: 'أنشأ علامات الأشهر السابقة/, 'تدقيق'); assert.match(src, /data-opsh-marks>إنشاء علامات الأشهر السابقة<\/button>/);
});
test('أمان 1 و4: المركز لا يعتمد علامة مزوّرة، والحفظ المركزي التالي يزيلها؛ والفرع المضاف/المُعاد تفعيله يأخذ علامات الأشهر القائمة — ولا كتابة بلا تغيير', () => {
  const org = org0(), forged = { id: 'hpm_b1_2026-10', branchId: 'b1', month: '2026-10', src: ['accrual'] };
  const B = { ledgerEntries: [], hrPayMonths: [forged], attendanceEvents: [] };
  assert.equal(E.hrMonthFrozen(org, B, '2026-10', true), '', 'المركز بلا قيد ⇒ غير مجمّد');
  assert.equal(E.hrMonthFrozen(org, B, '2026-10', false), 'accrual', 'جهاز الفرع يعتمدها');
  const after = E.syncHrMarks(org, B, { ...B, pointsEntries: [{ id: 'p' }] }); assert.deepEqual(after.hrPayMonths, [], 'تُزال في أي حفظ مركزي');
  const acc = le('l1', 'salary_accrual', '2026-10'), ok = { ledgerEntries: [acc], hrPayMonths: [{ ...forged }, { id: 'hpm_b2_2026-10', branchId: 'b2', month: '2026-10', src: ['accrual'] }] };
  const same = { ...ok, pointsEntries: [] }; assert.equal(E.syncHrMarks(org, ok, same), same, 'لا تغيير ⇒ المرجع نفسه');
  const org3 = { ...org, branches: [...org.branches, { id: 'b3', name: 'جديد', isActive: true }] };
  assert.deepEqual(E.syncHrMarks(org3, ok, { ...ok }).hrPayMonths.map(x => x.id).sort(), ['hpm_b1_2026-10', 'hpm_b2_2026-10', 'hpm_b3_2026-10'], 'فرع جديد');
  const org1 = { ...org, branches: [org.branches[0], { ...org.branches[1], isActive: false }] };
  assert.deepEqual(E.syncHrMarks(org1, ok, { ...ok }).hrPayMonths.map(x => x.id), ['hpm_b1_2026-10'], 'فرع غير نشط ⇒ تُزال');
  assert.ok(E.hrMarkSame([forged], [{ ...forged }]));
  assert.equal(E.hrCentralOf({ dirOnly: true }), false); assert.equal(E.hrCentralOf({ company: {} }), true);
});
test('أمان 3: تغيير الموظف/الفرع في حدث الحضور، أو القيمة/التاريخ/الموظف في حركة النقاط (ومنها النقل من شهر مجمّد أو إليه) = تعديل مرفوض في المجمّد', () => {
  const org = org0(), paid = [le('l1', 'salary_accrual', '2026-10')];
  const a = { ...att('ax', '2026-10-15T05:00:00.000Z', 'in') }, pOld = { id: 'po', branchId: 'b1', employeeId: 'e1', date: '2026-10-20', points: -1, reason: 'ر' }, pNew = { id: 'pn', branchId: 'b1', employeeId: 'e1', date: '2026-11-02', points: 1, reason: 'ر' };
  const B = { ledgerEntries: paid, attendanceEvents: [a], pointsEntries: [pOld, pNew] };
  const ch = (k, id, f) => ({ ...B, [k]: B[k].map(x => x.id === id ? { ...x, ...f } : x) });
  for (const f of [{ employeeId: 'e2' }, { branchId: 'b2' }]) assert.deepEqual(E.hrDelBlock(org, B, ch('attendanceEvents', 'ax', f)).map(x => [x.id, x.edit]), [['ax', true]], JSON.stringify(f));
  for (const f of [{ points: -5 }, { employeeId: 'e2' }, { date: '2026-11-03' }]) assert.deepEqual(E.hrDelBlock(org, B, ch('pointsEntries', 'po', f)).map(x => [x.id, x.month]), [['po', '2026-10']], 'من المجمّد ' + JSON.stringify(f));
  assert.deepEqual(E.hrDelBlock(org, B, ch('pointsEntries', 'pn', { date: '2026-10-25' })).map(x => [x.id, x.month]), [['pn', '2026-10']], 'إلى المجمّد');
  assert.deepEqual(E.hrDelBlock(org, B, ch('pointsEntries', 'pn', { points: 3 })), [], 'غير المجمّد كما اليوم');
  assert.deepEqual(E.hrDelBlock(org, B, ch('pointsEntries', 'po', { reason: 'سبب أوضح' })), [], 'السبب خارج الحقول المحروسة');
  assert.deepEqual(E.HRD_EDIT, { attendanceEvents: ['at', 'type', 'employeeId', 'branchId'], pointsEntries: ['points', 'date', 'employeeId'] });
});
test('تحذير الكشك (قرار المالك ج): دخول مفتوح أقدم من 12 ساعة ⇒ سؤال، واختيار «وردية جديدة» يكسر سلسلة الانصراف المنسي؛ والوردية الأطول من 12 ساعة «للمراجعة»', () => {
  const L0 = [kev('c1', 'K', 'in', '2026-10-05', '17:00')];   // لا انصراف
  let p = E.attKioskPlan(L0, 'K', KL('2026-10-06', '08:00'));
  assert.deepEqual([p.type, p.ask, p.ageH], ['out', true, 15], 'بعد 15 ساعة: انصراف مقترح مع سؤال');
  // بلا السؤال (السلوك المرفوض): 08:00 يُسجَّل انصرافًا ثم 17:00 دخولًا ⇒ يومان معكوسان
  const bad = [...L0, kev('c2', 'K', 'out', '2026-10-06', '08:00')]; assert.equal(E.attKioskPlan(bad, 'K', KL('2026-10-06', '17:00')).type, 'in', 'السلسلة المعكوسة');
  // مع «وردية جديدة»: 08:00 دخول، و17:00 انصراف بلا سؤال (9 ساعات) ⇒ يوم 06 وردية سليمة، ويوم 05 مفتوح للمراجعة
  const L1 = [...L0, kev('c2', 'K', 'in', '2026-10-06', '08:00')];
  p = E.attKioskPlan(L1, 'K', KL('2026-10-06', '17:00')); assert.deepEqual([p.type, p.ask], ['out', false]);
  const L2 = [...L1, kev('c3', 'K', 'out', '2026-10-06', '17:00')];
  assert.equal(E.attSpan(E.attEvsOn(L2, 'K', '2026-10-06')).mins, 540); assert.equal(E.attSpan(E.attEvsOn(L2, 'K', '2026-10-05')).mins, null);
  assert.equal(E.attKioskPlan(L2, 'K', KL('2026-10-07', '08:00')).type, 'in', 'اليوم التالي يبدأ دخولًا — لا انعكاس');
  assert.equal(E.attKioskPlan(L0, 'K', KL('2026-10-05', '23:00')).ask, false, 'أقل من 12 ساعة بلا سؤال'); assert.equal(E.attKioskPlan(L0, 'K', KL('2026-10-06', '10:00')).type, 'in', 'بعد 16 ساعة دخول');
  // للمراجعة: 07:00→20:00 = 13 ساعة
  const org = { ...EORG }, emp = { id: 'K', branchId: 'b1' }, ops = { attendanceEvents: [kev('r1', 'K', 'in', '2026-10-07', '07:00'), kev('r2', 'K', 'out', '2026-10-07', '20:00'), kev('r3', 'K', 'in', '2026-10-08', '08:00'), kev('r4', 'K', 'out', '2026-10-08', '20:00')] };
  const ot = E.otFromAttendance(org, ops, emp, '2026-10'); assert.deepEqual(ot.review, [{ day: '2026-10-07', mins: 780 }], '12 ساعة بالضبط ليست للمراجعة');
  const dt = E.hrAttendanceDetail(org, ops, emp, '2026-10-01', '2026-10-31'); assert.deepEqual([dt.review, dt.reviewDays.map(x => x.day)], [1, ['2026-10-07']]);
  assert.deepEqual([...E.attLongOuts(ops.attendanceEvents).keys()].map(x => x.id), ['r2']); assert.equal(E.ATT_REVIEW_MS, 12 * 3600e3);
  const at = fs.readFileSync('mods/hr/Attendance.jsx', 'utf8');
  assert.match(at, /title="تسجيل خروج للوردية المفتوحة أم بدء وردية جديدة؟"/); assert.match(at, /'سيُسجَّل: دخول' : 'سيُسجَّل: خروج'/); assert.match(at, /data-att-review>\{'للمراجعة · ' \+/);
  assert.match(fs.readFileSync('mods/hr/OvertimeSheet.jsx', 'utf8'), /\{'للمراجعة: ' \+ r\.att\.review\.length \+ ' وردية أطول من 12 ساعة — ' \+ ls\}/, 'نص واحد (مراجعة التصميم 1)');
});
test('المحاسبة 10: «اليوم» بتوقيت الرياض في الدرجة وتفصيل الحضور ومحرّك الورديات ودفتر النقاط', () => {
  const src = fs.readFileSync('App.jsx', 'utf8');
  for (const fn of ['function hrEmpStats(', 'function hrAttendanceDetail(']) { const b = src.slice(src.indexOf(fn), src.indexOf('\n}\n', src.indexOf(fn))); assert.match(b, /const td = attToday\(\)/, fn); assert.doesNotMatch(b, /today\(\)/, fn); }
  assert.doesNotMatch(fs.readFileSync('mods/hr/ShiftEngine.jsx', 'utf8'), /ds [<>] today\(\)/); assert.doesNotMatch(fs.readFileSync('mods/hr/PointsLedger.jsx', 'utf8'), /ds [<>] today\(\)/);
});

test('مراجعة التصميم 5: «إلغاء» المالي بمفتاح ترجمة مستقل — بالعربية «إلغاء» كما هو، و«إلغاء» العام Cancel', async () => {
  assert.equal(E.fiVoidLbl(), 'إلغاء', 'الواجهة العربية بلا تغيير'); assert.equal(E.FI_VOID_KEY, 'إلغاء (قيد مالي)');
  const b48 = (await import('../i18n-en/b48-finimmut.js')).default; assert.equal(b48['إلغاء'], undefined, 'لا Void عامًا'); assert.equal(b48[E.FI_VOID_KEY], 'Void');
  assert.match(fs.readFileSync('i18n.js', 'utf8'), /'إلغاء': 'Cancel'/);
  assert.match(fs.readFileSync('mods/hr/Payroll.jsx', 'utf8'), /data-fi-void-adv title="[^"]*">\{fiVoidLbl\(\)\}<\/button>/); assert.match(fs.readFileSync('mods/inv/Partners.jsx', 'utf8'), /data-fi-void>\{fiVoidLbl\(\)\}<\/button>/);
});

/* v56.87 (إصلاح خلل منتج من v56.83): سجل الحضور يرشّح بيوم الرياض (attDay) لكن افتراضي «من/إلى» كان today() بيوم الجهاز،
   فعلى جهاز بتوقيت آخر (مثل UTC) بين 00:00 و03:00 بالرياض تختفي أحداث اليوم — ومنها علامة «للمراجعة» للوردية الأطول من 12 ساعة.
   وكذلك شهر مسير الإضافي الافتراضي في أول الشهر. الحالة: الرياض 2026-12-01 01:08 = 2026-11-30T22:08Z. */
test('v56.87 حافة 00:00–03:00 بالرياض: «اليوم» الافتراضي لسجل الحضور وشهر الإضافي بيوم الرياض على أي منطقة جهاز', () => {
  const TZ0 = process.env.TZ; mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-30T22:08:00Z') });
  try {
    const t = Date.now(), L = [att('r-in', new Date(t - 14 * 3600e3).toISOString(), 'in'), att('r-out', new Date(t - 3600e3).toISOString(), 'out')];
    for (const tz of ['UTC', 'Asia/Riyadh', 'America/New_York']) { process.env.TZ = tz;
      assert.equal(E.attToday(), '2026-12-01', tz + ': اليوم بالرياض');
      const out = [...E.attLongOuts(L).keys()]; assert.deepEqual(out.map(x => x.id), ['r-out'], tz + ': وردية 13 ساعة للمراجعة'); assert.equal(E.attLongOuts(L).get(out[0]), 13 * 60);
      // مرشح السجل كما في Attendance.jsx بالافتراضي الجديد: حدث الانصراف (00:08 بالرياض) ظاهر في يوم اليوم
      const td = E.attToday(); assert.deepEqual(L.filter(ev => E.attDay(ev.at) >= td && E.attDay(ev.at) <= td).map(x => x.id), ['r-out'], tz);
      const p = E.attKioskPlan([att('k', new Date(t - 15 * 3600e3).toISOString(), 'in')], 'e1'); assert.deepEqual([p.type, p.ask, p.ageH], ['out', true, 15], tz + ': سؤال الكشك');
    }
    process.env.TZ = 'UTC'; assert.equal(E.today(), '2026-11-30', 'يوم الجهاز (UTC) يتأخر يومًا — سبب الخلل');
    const td = E.today(); assert.deepEqual(L.filter(ev => E.attDay(ev.at) >= td && E.attDay(ev.at) <= td).map(x => x.id), ['r-in'], 'بالافتراضي القديم يظهر دخول الأمس ويختفي الانصراف (00:08) وعلامته');
  } finally { mock.timers.reset(); if (TZ0 === undefined) delete process.env.TZ; else process.env.TZ = TZ0; }
  const at = fs.readFileSync('mods/hr/Attendance.jsx', 'utf8'), ot = fs.readFileSync('mods/hr/OvertimeSheet.jsx', 'utf8');
  assert.match(at, /useState\(attToday\(\)\);\n\s*const \[logTo, setLogTo\] = useState\(attToday\(\)\)/, 'افتراضي «من/إلى» = attToday()');
  assert.doesNotMatch(at, /useState\(today\(\)\)/); assert.match(ot, /useState\(attToday\(\)\.slice\(0, 7\)\)/, 'شهر الإضافي = شهر الرياض'); assert.doesNotMatch(ot, /useState\(today\(\)/);
});
