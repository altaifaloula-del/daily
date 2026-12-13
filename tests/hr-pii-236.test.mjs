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
  assert.deepEqual(Object.keys(s).sort(), ['branchId', 'code', 'docs', 'id', 'isActive', 'jobTitle', 'name'].sort());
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

test('حارس الرواتب: مطفأة ⇒ نعم؛ مفعّلة ⇒ يلزم الرواتب والجنسية', () => {
  assert.equal(hrpPayrollReady({}, []), true);
  const on = { hrPii: { on: true } };
  assert.equal(hrpOn(on), true);
  assert.equal(hrpPayrollReady(on, ['sal']), false);
  assert.equal(hrpPayrollReady(on, ['sal', 'nat']), true);
});

test('تقنيع الآيبان وأسماء المستندات', () => {
  assert.equal(maskIban('SA03 8000 0000 6080 1016 7519'), 'SA03••••••••••••7519');
  assert.equal(maskIban(''), '');
  assert.ok(!hrpDocId('sal').startsWith('rms8_org'));
});
