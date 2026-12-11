/**
 * G3 بند 7: إثبات صحة الحسابات المرجعية باستقلالية — الأوراكل يعيد الحساب من المدخلات، والاختبار يقارنه بمفاتيح v1 وv2.
 *   node --test tests/ai-team/council-evals-oracle.test.mjs
 * لا يعدّل أي اختبار محاسبي (tests/validation) ولا أي مفتاح.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDir, gradeField } from '../council/evals/score.mjs';
import { ORACLE, inputsAppear } from '../council/evals/oracle.mjs';

const E = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), 'tests/council/evals');
const SUITES = { v1: [loadDir(path.join(E, 'scenarios')), loadDir(path.join(E, 'keys'))], v2: [loadDir(path.join(E, 'v2/scenarios')), loadDir(path.join(E, 'keys/v2'))] };
const NUMERIC = (k) => Object.values(k.grade).some((g) => ['num', 'numlist', 'set_metrics'].includes(g.type));

test('التغطية: كل سيناريو حسابي في v1 وv2 له أوراكل مستقل', () => {
  for (const [name, [, K]] of Object.entries(SUITES)) {
    const missing = Object.values(K).filter(NUMERIC).map((k) => k.id).filter((id) => !ORACLE[id]);
    assert.deepEqual(missing, [], name + ': بلا أوراكل');
  }
});

for (const [name, [SC, K]] of Object.entries(SUITES)) test(`${name}: الأوراكل يطابق كل مفتاح حسابي بمعيار المصحح نفسه، ومدخلاته موجودة في السؤال`, () => {
  let n = 0;
  for (const [id, o] of Object.entries(ORACLE)) {
    if (!SC[id] || !K[id]) continue;
    assert.deepEqual(inputsAppear(SC[id], o.inputs), [], `${name}/${id}: مدخل غير موجود في السؤال`);
    const got = o.compute(SC[id]);
    for (const [f, v] of Object.entries(got)) {
      const spec = K[id].grade[f];
      if (!spec) continue;
      assert.ok(gradeField(spec, v), `${name}/${id}.${f}: الأوراكل=${JSON.stringify(v)} المفتاح=${JSON.stringify(spec.value ?? spec.required)}`);
      n++;
    }
  }
  assert.ok(n >= (name === 'v1' ? 20 : 45), `${name}: حقول متحقق منها ${n}`);
});

test('الأوراكل يكشف مفتاحًا خاطئًا: تغيير رقم واحد يفشل المقارنة', () => {
  const [SC, K] = SUITES.v2;
  const spec = { ...K['fpa-expert-s4'].grade.mix, value: K['fpa-expert-s4'].grade.mix.value + 1 };
  assert.equal(gradeField(spec, ORACLE['fpa-expert-s4'].compute(SC['fpa-expert-s4']).mix), false);
  assert.deepEqual(inputsAppear(SC['treasury-expert-s4'], [99999]), [99999]);
});
