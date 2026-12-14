import test from 'node:test';
import assert from 'node:assert/strict';
import { HRP_ELS, HRP_FIELDS, hrpSplit, hrpMerge, hrpElsFor, hrpPermClean, hrpPayrollReady, maskIban, hrpOn, hrpDocId } from '../hr-pii.js';

const emp = { id: 'e1', code: 'EMP-001', name: 'موظف تجريبي', branchId: 'b1', jobTitle: 'طاهٍ', isActive: true,
  idNumber: '2000000000', phone: '0500000000', nationality: 'IN', iban: 'SA0000000000000000000001', baseSalary: 3000, housingAllowance: 750,
  transportAllowance: 300, otherAllowance: 0, gosiSubject: true, gosiSystem: 'new', needsHealth: true,
  docs: [{ id: 'd1', kind: 'iqama', title: 'إقامة', number: '2000000000', issueDate: '2026-01-01', expiryDate: '2027-01-01', file: 'data:image/png;base64,AAA' }] };

test('الفصل يترك البطاقة المختصرة فقط', () => {
  const { short, parts } = hrpSplit([emp]);
  const s = short[0];
  for (const el of HRP_ELS) for (const f of HRP_FIELDS[el]) assert.ok(!(f in s), f);
  assert.deepEqual(Object.keys(s).sort(), ['branchId', 'code', 'docs', 'ibanMask', 'id', 'isActive', 'jobTitle', 'name'].sort());
  assert.equal(s.ibanMask, 'SA00••••••••••••0001', 'v56.241: الآيبان مقنّعًا في البطاقة المختصرة');
  assert.deepEqual(s.docs[0], { id: 'd1', kind: 'iqama', title: 'إقامة', issueDate: '2026-01-01', expiryDate: '2027-01-01' });
  assert.equal(parts.id.e1.docs.d1.file, emp.docs[0].file);
  assert.equal(parts.sal.e1.baseSalary, 3000);
  assert.equal(parts.mob.e1.phone, '0500000000');
  assert.equal(emp.baseSalary, 3000, 'لا يغيّر المدخلات');
});

test('الدمج الكامل يعيد البطاقة كما كانت تمامًا', () => {
  const { short, parts } = hrpSplit([emp]);
  assert.deepEqual(hrpMerge(short, parts), [emp]);
});

test('دمج جزئي: العنصر غير الممنوح يبقى غائبًا', () => {
  const { short, parts } = hrpSplit([emp]);
  const m = hrpMerge(short, { mob: parts.mob })[0];
  assert.equal(m.phone, '0500000000');
  assert.equal(m.baseSalary, undefined);
  assert.equal(m.docs[0].number, undefined);
});

test('الصلاحيات: المسؤول كلها، والأدوار من المستند، والدور الفرعي لا شيء', () => {
  const perm = { roles: { accountant_view: ['iban', 'xx'], cashier: ['sal'] } };
  assert.deepEqual(hrpElsFor(perm, 'system_admin', true), HRP_ELS);
  assert.deepEqual(hrpElsFor(perm, 'accountant_view', false), ['iban']);
  assert.deepEqual(hrpElsFor(perm, 'cashier', false), []);
  assert.deepEqual(hrpElsFor(null, 'accountant', false), []);
  assert.deepEqual(hrpPermClean({ accountant: ['sal', 'sal', 'zz'], cashier: ['id'], head_office: [] }), { accountant: ['sal'] });
});

test('حارس الرواتب: مطفأ أو نسخ مزدوج ⇒ نعم؛ وضع الفصل ⇒ يلزم الرواتب والجنسية', () => {
  assert.equal(hrpPayrollReady({}, []), true);
  assert.equal(hrpPayrollReady({ hrPii: { on: true } }, []), true, 'النسخ المزدوج: المنشأة كاملة');
  const on = { hrPii: { on: true, mode: 'split' } };
  assert.equal(hrpOn(on), true);
  assert.equal(hrpPayrollReady(on, ['sal']), false);
  assert.equal(hrpPayrollReady(on, ['sal', 'nat']), true);
});

test('تقنيع الآيبان وأسماء المستندات', () => {
  assert.equal(maskIban('SA03 8000 0000 6080 1016 7519'), 'SA03••••••••••••7519');
  assert.equal(maskIban(''), '');
  assert.ok(!hrpDocId('sal').startsWith('rms8_org'));
});

import { hrpMode, hrpLoadParts, hrpView, hrpPrepareSave, hrpAllLoaded } from '../hr-pii.js';
test('H2a الأوضاع: مطفأ ⇒ off، والافتراضي عند التشغيل dual', () => {
  assert.equal(hrpMode({}), 'off'); assert.equal(hrpMode({ hrPii: { on: true } }), 'dual'); assert.equal(hrpMode({ hrPii: { on: true, mode: 'split' } }), 'split');
  assert.equal(hrpMode({ hrPii: { on: false, mode: 'split' } }), 'off');
});
test('H2a التحميل: المرفوض والفاشل لا يُعدّان محمّلين، والغائب فارغ', async () => {
  const docs = { 'rms8:hrp_sal': { e: { e1: { baseSalary: 1 } } } };
  const tg = async (k) => k === 'rms8:hrp_iban' ? { ok: false, denied: true } : k === 'rms8:hrp_mob' ? { ok: true, value: { e: { x: 1 } }, failed: true } : { ok: true, value: docs[k] };
  const r = await hrpLoadParts(tg, ['sal', 'iban', 'mob', 'nat']);
  assert.deepEqual(r.els, ['sal', 'nat']); assert.deepEqual(r.denied, ['iban']); assert.deepEqual(r.parts.nat, {}); assert.equal(r.parts.sal.e1.baseSalary, 1);
  assert.equal(hrpAllLoaded(r.els), false);
});
test('H2a الحفظ: off كما كان، وdual يبقي المنشأة كاملة وينسخ المتغير فقط، وsplit يختصر ويرفض بلا تحميل كامل', () => {
  const full = (x = {}) => ({ hrPii: { on: true, ...x }, employees: [emp] });
  assert.deepEqual(hrpPrepareSave({ employees: [emp] }, null), { store: { employees: [emp] }, writes: [] });
  const { parts } = hrpSplit([emp]); const all = { els: HRP_ELS.slice(), parts };
  const d = hrpPrepareSave(full(), all); assert.deepEqual(d.store.employees, [emp]); assert.deepEqual(d.writes, [], 'لا تغيير ⇒ لا كتابة');
  const changedEmp = { ...emp, baseSalary: 3500 };
  const d2 = hrpPrepareSave({ hrPii: { on: true }, employees: [changedEmp] }, all);
  assert.deepEqual(d2.writes.map(w => w.el), ['sal']); assert.equal(d2.writes[0].value.e.e1.baseSalary, 3500);
  assert.deepEqual(hrpPrepareSave({ hrPii: { on: true }, employees: [changedEmp] }, { els: ['sal'], parts }).writes, [], 'dual بلا تحميل كامل: المنشأة الكاملة هي المرجع');
  const s = hrpPrepareSave({ hrPii: { on: true, mode: 'split' }, employees: [changedEmp] }, all);
  assert.ok(!('baseSalary' in s.store.employees[0]) && !('idNumber' in s.store.employees[0])); assert.deepEqual(s.writes.map(w => w.el), ['sal']);
  assert.equal(hrpPrepareSave({ hrPii: { on: true, mode: 'split' }, employees: [changedEmp] }, { els: ['sal', 'nat'], parts }).err, 'hrp-not-loaded');
  const short = hrpSplit([emp]).short;
  const s2 = hrpPrepareSave({ hrPii: { on: true, mode: 'split' }, employees: [{ ...short[0], name: 'اسم جديد' }] }, { els: [], parts: {} });
  assert.ok(!s2.err, 'تعديل غير حساس بلا صلاحيات: مسموح'); assert.deepEqual(s2.writes, []);
  const v = hrpView({ hrPii: { on: true, mode: 'split' }, employees: short }, parts); assert.deepEqual(v.employees, [emp]);
  assert.deepEqual(hrpView({ employees: short }, parts).employees, short, 'off ⇒ بلا دمج');
});

import { hrpPayAdds, HRP_PAY_KINDS, HRP_ADV_TYPES, hrpStrip, hrpSetLoaded, hrpReadyNow } from '../hr-pii.js';
import fs from 'node:fs';
test('H2a حارس القيود: أي تغيير (إضافة أو تعديل أو حذف) في سجل رواتب/مخصص/خصم — لا غيره', () => {
  const b = { ledgerEntries: [{ id: 'a', kind: 'salary_accrual', amt: 1 }, { id: 'x', kind: 'expense' }], advances: [{ id: 'o', type: 'overtime', amount: 5 }, { id: 'l', type: 'loan' }], hrCorrective: [{ id: 'w', penaltyType: 'warning' }], hrSignDocs: [{ id: 's', docType: 'contract' }], leaveRequests: [] };
  const w = (k, arr) => ({ ...b, [k]: arr });
  assert.equal(hrpPayAdds(b, { ...b }), false, 'لا تغيير');
  assert.equal(hrpPayAdds(b, w('ledgerEntries', [...b.ledgerEntries, { id: 'y', kind: 'expense' }])), false, 'قيد عادي');
  for (const k of HRP_PAY_KINDS) assert.equal(hrpPayAdds(b, w('ledgerEntries', [...b.ledgerEntries, { id: 'n', kind: k }])), true, k);
  assert.equal(hrpPayAdds(b, w('ledgerEntries', [{ id: 'a', kind: 'salary_accrual', amt: 2 }, b.ledgerEntries[1]])), true, 'تعديل مبلغ قيد قائم');
  for (const t of HRP_ADV_TYPES) assert.equal(hrpPayAdds(b, w('advances', [...b.advances, { id: 'n', type: t }])), true, t);
  assert.equal(hrpPayAdds(b, w('advances', [b.advances[1]])), true, 'حذف عمل إضافي قائم');
  assert.equal(hrpPayAdds(b, w('advances', [...b.advances, { id: 'n', type: 'loan' }])), false, 'سلفة عادية');
  assert.equal(hrpPayAdds(b, w('hrCorrective', [...b.hrCorrective, { id: 'f', penaltyType: 'fine' }])), true, 'غرامة');
  assert.equal(hrpPayAdds(b, w('hrCorrective', [...b.hrCorrective, { id: 'v', penaltyType: 'warning' }])), false, 'إنذار');
  assert.equal(hrpPayAdds(b, w('hrSignDocs', [...b.hrSignDocs, { id: 'p', docType: 'payslip' }])), true, 'قسيمة');
  assert.equal(hrpPayAdds(b, w('leaveRequests', [{ id: 'r', status: 'approved' }])), true, 'اعتماد إجازة');
  assert.equal(hrpPayAdds({}, null), false);
});
test('H2a حالة الجهاز للوحدات، ونسخة اللقطات المحلية مختصرة في الفصل فقط', () => {
  const sp = { hrPii: { on: true, mode: 'split' } };
  hrpSetLoaded(['sal']); assert.equal(hrpReadyNow(sp), false); assert.equal(hrpReadyNow({}), true);
  hrpSetLoaded(['sal', 'nat']); assert.equal(hrpReadyNow(sp), true); hrpSetLoaded([]);
  assert.ok(!('baseSalary' in hrpStrip({ ...sp, employees: [emp] }).employees[0]));
  assert.deepEqual(hrpStrip({ hrPii: { on: true }, employees: [emp] }).employees, [emp], 'النسخ المزدوج: كما هي');
});
test('H2a انحدار: لا تعليق سطري يبتلع كودًا في سطر الترحيل التلقائي', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const line = src.split('\n').find(l => l.includes("PP.action === 'post' &&") && l.includes('hrpPayrollReady('));   // v56.250 (HR-02): الشرط صار عبر autoPayrollPlan
  assert.ok(line, 'السطر موجود');
  const at = line.indexOf('let seen'); assert.ok(at > 0, 'تعريف seen في السطر نفسه');
  assert.ok(!line.slice(0, at).includes('//'), 'لا // قبل let seen');
});

import { hrpSplitOrg, hrpMergeOrg, hrpCan, hrpCanAll } from '../hr-pii.js';
test('H2b طلبات الآيبان (الموظفين فقط) وطلبات الرواتب تنتقل مع عنصريهما، والدمج يعيدها', () => {
  const org = { hrPii: { on: true, mode: 'split' }, employees: [emp], ibanReqs: [{ id: 'r1', ent: 'emp:e1', iban: 'SA11' }, { id: 'r2', ent: 'sup:s1', iban: 'SA22' }], salaryReqs: [{ id: 's1', empId: 'e1', baseSalary: 5000 }] };
  const { org: o, parts } = hrpSplitOrg(org);
  assert.deepEqual(o.ibanReqs.map(r => r.id), ['r2'], 'طلب المورد يبقى'); assert.deepEqual(o.salaryReqs, []);
  assert.deepEqual(parts.iban.__reqs.map(r => r.id), ['r1']); assert.equal(parts.sal.__reqs[0].baseSalary, 5000);
  const m = hrpMergeOrg(o, parts);
  assert.deepEqual(m.employees, [emp]); assert.deepEqual(m.ibanReqs.map(r => r.id).sort(), ['r1', 'r2']); assert.deepEqual(m.salaryReqs, org.salaryReqs);
  const pm = hrpMergeOrg(o, { mob: parts.mob });
  assert.deepEqual(pm.ibanReqs.map(r => r.id), ['r2'], 'بلا صلاحية الآيبان: طلبات الموظفين غائبة'); assert.equal(pm.employees[0].ibanMask, 'SA00••••••••••••0001');
  const s = hrpPrepareSave(m, { els: HRP_ELS.slice(), parts }); assert.deepEqual(s.writes, [], 'لا تغيير ⇒ لا كتابة'); assert.deepEqual(s.store.salaryReqs, []);
});
test('H2b hrpCan: مطفأ ⇒ نعم؛ مفعّل ⇒ حسب المحمّل', () => {
  hrpSetLoaded([]); assert.equal(hrpCan({}, 'iban'), true);
  const on = { hrPii: { on: true } }; assert.equal(hrpCan(on, 'iban'), false);
  hrpSetLoaded(['iban', 'sal']); assert.equal(hrpCan(on, 'iban'), true); assert.equal(hrpCanAll(on, ['iban', 'id']), false); hrpSetLoaded([]);
});

import { hrpTotals, hrpTot, hrpBrTot, hrpTotAge } from '../hr-pii.js';
test('H2b الإجماليات المخزّنة تطابق معادلات الشاشات الأصلية حرفيًا (المرشّح والبنود والتقريب)', () => {
  // نسخ حرفية من المعادلات الأصلية (Accounting.jsx التوقع النقدي، App.jsx تخطيط الساعات/ربحية الفروع ومؤشر الموارد البشرية) ببديل لنسب التأمينات
  const gr = (e) => ({ base: (e.baseSalary || 0) + (e.housingAllowance || 0), er: e.nationality === 'SA' ? 11.75 : 2 });
  const gcfg = { enabled: true };
  const E = [{ id: 'a', branchId: 'b1', baseSalary: 3333.33, housingAllowance: 833.33, transportAllowance: 300, otherAllowance: 150, gosiSubject: true, nationality: 'SA' },
    { id: 'b', branchId: 'b1', baseSalary: 2000, gosiSubject: true, nationality: 'IN' }, { id: 'c', branchId: 'b2', baseSalary: 4000, status: 'terminated', gosiSubject: true, nationality: 'SA' },
    { id: 'd', branchId: 'b2', baseSalary: 9999, housingAllowance: 1, isActive: false }, { id: 'z', branchId: 'b2', baseSalary: 0 }];
  const E3 = [...E, ...E, ...E, ...[1, 2, 3].map(i => ({ id: 'x' + i, branchId: 'b3', baseSalary: 1000 }))].map((e, i) => ({ ...e, id: e.id + i }));
  const fcOrig = E3.filter(e => e.isActive !== false).reduce((a, e) => { const gross = (e.baseSalary || 0) + (e.housingAllowance || 0) + (e.transportAllowance || 0) + (e.otherAllowance || 0); const g = gr(e); return a + gross + ((gcfg.enabled && e.gosiSubject) ? Math.round(g.base * g.er) / 100 : 0); }, 0);
  const costOf = (e) => { const g = (e.baseSalary || 0) + (e.housingAllowance || 0) + (e.transportAllowance || 0) + (e.otherAllowance || 0); const r = gr(e); return g + (gcfg.enabled && e.gosiSubject ? r.base * r.er / 100 : 0); };
  const brOrig = (b) => { const emps = E.filter(e => e.isActive !== false && e.status !== 'terminated' && e.branchId === b); return { cost: emps.reduce((a, e) => a + costOf(e), 0), n: emps.filter(e => costOf(e) > 0).length, hr: E.filter(e => e.branchId === b).reduce((a, e) => a + (e.baseSalary || 0) + (e.housingAllowance || 0) + (e.transportAllowance || 0), 0) }; };
  const t = hrpTotals(E, e => { if (!(gcfg.enabled && e.gosiSubject)) return 0; const g = gr(e); return g.base * g.er / 100; });
  assert.equal(t.fc, null, 'منشأة كلها بأقل من 3 موظفين بتكلفة ⇒ الإجمالي نفسه لا يُخزَّن');
  const t3 = hrpTotals(E3, e => { if (!(gcfg.enabled && e.gosiSubject)) return 0; const g = gr(e); return g.base * g.er / 100; });
  assert.ok(Math.abs(t3.fc - fcOrig) < 1e-9, t3.fc + ' ≠ ' + fcOrig);
  for (const b of ['b1']) { const o = brOrig(b), x = t3.byBr[b]; assert.ok(Math.abs(x.cost - 3 * o.cost) < 1e-6 && x.n === 3 * o.n && Math.abs(x.hr - 3 * o.hr) < 1e-6, b + ' ' + JSON.stringify([x, o])); }
  // مدقق الأمن: فرع بأقل من 3 موظفين بتكلفة لا يُخزَّن (يكشف الراتب) ويُعرض «غير متاح»
  assert.deepEqual(t.small, ['b1', 'b2']); assert.equal(t.byBr.b1, undefined); assert.deepEqual(t3.small, ['b2', 'b3'], 'b2 بلا تكلفة ⇒ مخفي، ومعه أصغر ظاهر (b3) إخفاءً مكمّلًا');
  assert.equal(hrpTot({}), null); assert.equal(hrpBrTot({}, 'b1'), null);
  const o = { hrPii: { on: true, tot: t3, totAt: '2026-11-01T00:00:00Z' } }; assert.deepEqual(hrpBrTot(o, 'b9'), { cost: 0, n: 0, hr: 0 }); assert.equal(hrpBrTot(o, 'b2'), null, 'فرع صغير ⇒ غير متاح'); assert.equal(hrpTot({ hrPii: { tot: t } }), null, 'إجمالي منشأة صغيرة ⇒ غير متاح');
  assert.deepEqual(hrpTotAge(o, Date.parse('2026-12-13T00:00:00Z')), { at: '2026-11-01', days: 42, stale: true });
  assert.equal(hrpTotAge({}), null);
});

import { composeLogical } from '../scripts/backup-lib.mjs';
test('H2b النسخ الليلي يحفظ مستندات بيانات الموظفين المحمية منفصلة، وبدونها كما كان', () => {
  const L = composeLogical({ rms8_org: { employees: [] }, rms8_hrp_sal: { e: { e1: { baseSalary: 1 } } }, rms8_hrp_iban: { e: {} }, rms8_hrperm: { roles: {} } });
  assert.deepEqual(Object.keys(L.hrp).sort(), ['iban', 'sal']); assert.equal(L.hrp.sal.e.e1.baseSalary, 1);
  assert.equal('hrp' in composeLogical({ rms8_org: { employees: [] } }), false);
});

import { orphanChunks } from '../scripts/backup-lib.mjs';
test('H2b الأجزاء اليتيمة: كل جزء لا يشير إليه الرأس الحالي (نسخة أخرى أو قديم بلا نسخة أو رقم خارج العدد)، بالأحجام فقط', () => {
  const docs = { rms8_org: { parts: 2, ver: 'ab12', value: '' }, rms8_org__ab12_0: { chunk: 'xx' }, rms8_org__ab12_1: { chunk: 'y' }, rms8_org__ab12_2: { chunk: 'old' }, rms8_org__zz99_0: { chunk: 'سر' }, rms8_org__0: { chunk: '' }, rms8_core__ab12_5: { chunk: 'z' } };
  assert.deepEqual(orphanChunks(docs), [{ id: 'rms8_org__0', bytes: 0 }, { id: 'rms8_org__ab12_2', bytes: 3 }, { id: 'rms8_org__zz99_0', bytes: 4 }]);
  assert.deepEqual(orphanChunks({ rms8_org: { parts: 1, value: '{}' }, rms8_org__ab12_0: { chunk: 'a' } }).map(x => x.id), ['rms8_org__ab12_0'], 'رأس من جزء واحد: كل الأجزاء يتيمة');
});

import { orphanSafe } from '../scripts/backup-lib.mjs';
test('H2b أداة الأجزاء اليتيمة: لا يُحذف الحديث (قد يكون كتابة جارية) ولا ما يُجهل عمره', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  const r = orphanSafe([{ id: 'a', bytes: 1 }, { id: 'b', bytes: 2 }, { id: 'c', bytes: 3 }], { a: '2026-12-13T11:00:00Z', b: '2026-12-13T11:50:00Z' }, now, 15);
  assert.deepEqual(r.ok.map(x => x.id), ['a']); assert.deepEqual(r.young.map(x => x.id), ['b', 'c']);
});

test('H2b إخفاء مكمّل: طرح الفروع الظاهرة من الإجمالي لا يكشف فردًا', () => {
  const mk = (b, n, sal) => Array.from({ length: n }, (_, i) => ({ id: b + i, branchId: b, baseSalary: sal }));
  const E = [...mk('b1', 5, 3000), ...mk('b2', 4, 2500), ...mk('', 1, 9000)];   // موظف مركز واحد
  const t = hrpTotals(E, () => 0);
  assert.deepEqual(t.small, ['', 'b2'], 'المخفي وحده = موظف ⇒ يُخفى معه أصغر فرع ظاهر');
  const shown = Object.values(t.byBr).reduce((a, b) => a + b.cost, 0);
  assert.ok(t.fc - shown !== 9000, 'الطرح لا يعطي راتب الفرد');
  assert.equal(hrpTotals([...mk('b1', 3, 1), ...mk('b2', 3, 1)], () => 0).small.length, 0, 'لا مخفي ⇒ لا إخفاء مكمّل');
});

test('v56.258 الحارس: «معلّق ⇒ موقّع» وحده لا يُعدّ تغييرًا ماليًا، والإلغاء يبقى مُراقبًا', () => {
  const sd = { id: 'p1', docType: 'payslip', amount: 3500, status: 'pending' };
  const b = { hrSignDocs: [sd] };
  assert.equal(hrpPayAdds(b, { hrSignDocs: [{ ...sd, status: 'signed', sig: { s: [] }, signedAt: 'T', srv: true }] }), false, 'التوقيع');
  assert.equal(hrpPayAdds(b, { hrSignDocs: [{ ...sd, status: 'voided' }] }), true, 'الإلغاء');
  assert.equal(hrpPayAdds(b, { hrSignDocs: [{ ...sd, status: 'signed', amount: 3600 }] }), true, 'تغيير المبلغ مع التوقيع');
});
