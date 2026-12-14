/**
 * مصفوفة التفويض المقترحة (توجيه «Independent Qualification» 2026-12-04):
 * التوجيه محفوظ حرفيًا، القواعد المفروضة سليمة، الوثيقة تطابق المولّد، وحقن أعطال يُكتشف.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { load, validate, markdown } from '../../scripts/g3-lab/delegation-matrix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const clone = () => JSON.parse(JSON.stringify(load()));

test('توجيه «Independent Qualification» محفوظ حرفيًا (بصمة المرفق الأصلي)', () => {
  const t = fs.readFileSync(path.join(ROOT, 'governance/G0/G0_INDEPENDENT_QUALIFICATION_DIRECTIVE.md'), 'utf8');
  const head = t.indexOf('-->\n\n'); assert.ok(head > 0);
  assert.equal(createHash('sha256').update(t.slice(head + 5), 'utf8').digest('hex'), '3745e00e8999c9ccc2a02a0673a57d474e83541c15b5e645095db415d8157170');
});

test('المصفوفة سليمة: 50 عضوًا، الفئات الست محجوزة للمالك، والمالك ليس الافتراضي', () => {
  const m = load();
  assert.deepEqual(validate(m), []);
  assert.equal(m.members.length, 50);
  const own = m.decisions.filter((d) => d.accountable === 'owner');
  assert.ok(own.length < m.decisions.length / 2, `${own.length}/${m.decisions.length}`);
  assert.ok(own.every((d) => d.owner_reserved));
  assert.match(m.status, /PROPOSED/);
});

test('المدقق يكشف الأعطال المزروعة', () => {
  const plant = (f) => { const m = clone(); f(m); return validate(m); };
  assert.ok(plant((m) => { m.decisions.find((d) => d.id === 'O02').accountable = 'C50'; }).some((e) => /محجوز/.test(e)), 'نشر إنتاجي بغير المالك');
  assert.ok(plant((m) => { m.decisions.find((d) => d.id === 'P01').accountable = 'owner'; }).some((e) => /ليس الافتراضي/.test(e)), 'المالك افتراضي');
  assert.ok(plant((m) => { const d = m.decisions.find((x) => x.id === 'P05'); d.accountable = d.responsible[0]; }).some((e) => /يعتمد عمله/.test(e)), 'اعتماد ذاتي');
  assert.ok(plant((m) => { const d = m.decisions.find((x) => x.id === 'P09'); d.independent_review = [...d.responsible]; }).some((e) => /المراجع هو المنفذ/.test(e)), 'مراجعة ذاتية');
  assert.ok(plant((m) => { m.members[3].stop_right = ''; }).some((e) => /stop_right/.test(e)), 'حقل ناقص');
  assert.ok(plant((m) => { m.status = 'APPROVED'; }).some((e) => /PROPOSED/.test(e)), 'اعتماد ذاتي للمصفوفة');
  assert.ok(plant((m) => { for (const d of m.decisions) if (!d.owner_reserved) { d.category = 'strategic'; d.owner_reserved = true; d.accountable = 'owner'; } }).some((e) => /أقل من النصف/.test(e)), 'كل القرارات للمالك');
});

test('الوثيقة المنشورة تطابق الجدول المولّد', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/council/delegation/DELEGATION_MATRIX.md'), 'utf8');
  const a = doc.split('<!-- BEGIN GENERATED -->')[1]?.split('<!-- END GENERATED -->')[0];
  assert.ok(a); assert.equal(a.trim(), markdown(load()).trim());
});
