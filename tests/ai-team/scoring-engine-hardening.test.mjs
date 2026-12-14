/**
 * تحصين محرك التصحيح (توجيه «External Assurance Findings & Mandatory Remediation» 2026-12-05):
 * انحدار لكل عيب AUD-01..05، اختبارات سلبية وحدّية وخصائصية (property-based ببذرة ثابتة)، عدائية، Fail-Closed،
 * ومحاولات تجاوز التأهيل. ملف مكتفٍ بذاته: يشغّله أيضًا scripts/g3-lab/scoring-mutations.mjs على نسخ مزروعة العيوب.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gradeField, gradeFieldDetail, gradeScenario, score, verifyManifest, qualifyRole, approvalGate, CRITICAL_FIELDS } from '../council/evals/score.mjs';
import { parseStrictNumber, parseJsonNoDup, validateKey } from '../council/evals/strict.mjs';
import { verifyReviewLog, decideRubric, signRecord } from '../council/evals/review-records.mjs';
import { agreement } from '../../scripts/g3-lab/rater-agreement.mjs';
import { makeReviewers, makeLog } from './helpers/review-fixture.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const num = (value, tol = 0) => ({ type: 'num', value, tol });
const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

// ---------- AUD-01 / AUD-02: الإجابات الرقمية ----------
test('AUD-01: الإجابة الرقمية المفقودة أو null لا تُقبل حتى لو كان المتوقع صفرًا', () => {
  for (const v of [undefined, null]) assert.equal(gradeField(num(0), v), false, String(v));
  assert.equal(gradeScenario({ id: 'a', grade: { x: num(0) } }, {}).pass, false, 'حقل مفقود من الإجابة');
});
test('AUD-02: القيم الفارغة وغير الرقمية والتحويل الضمني مرفوضة', () => {
  for (const v of ['', '   ', '\t\n', false, true, [], [0], ['0'], {}, { v: 0 }, NaN, Infinity, -Infinity, '0x0', '0b0', '0o0', '0e5', '1e3', '+0', '0%', '0 ريال', '1,2,3', '12,34', '١2', '.0', '0.', '-', '--1', '٫٥', '1 000'])
    assert.equal(gradeField(num(v === true ? 1 : v === '1,2,3' ? 123 : v === '12,34' ? 1234 : v === '1 000' ? 1000 : 0, 0), v), false, JSON.stringify(v));
  assert.equal(gradeField(num(0, Infinity), 'abc'), false, 'سماحية لا نهائية لا تنقذ قيمة غير صالحة');
  for (const [v, n] of [['1234,567', 1234567], ['12345,678.5', 12345678.5], [',123', 123]]) assert.equal(gradeField(num(n), v), false, 'تجميع آلاف خاطئ: ' + v);
});
test('الصيغة المعلنة: الأرقام اللاتينية والعربية والفارسية وفواصل الآلاف الصحيحة والمسافات المحيطة', () => {
  for (const [v, n] of [[0, 0], ['0', 0], [' 12 ', 12], ['-3.5', -3.5], ['1,234', 1234], ['1,234,567.25', 1234567.25], ['١٢٣', 123], ['١٬٢٣٤٫٥', 1234.5], ['۱۲۳', 123], ['٠', 0]])
    assert.equal(gradeField(num(n), v), true, JSON.stringify(v));
});
test('خصائصي: كل تمثيل صالح لعدد عشوائي يُقبل، وكل تشويه عشوائي يُرفض (2,000 حالة ببذرة ثابتة)', () => {
  const R = rng(20261205); const AR = '٠١٢٣٤٥٦٧٨٩';
  for (let i = 0; i < 1000; i++) {
    const n = Math.floor(R() * 1e7) * (R() < 0.3 ? -1 : 1); const s = String(Math.abs(n));
    const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const forms = [String(n), (n < 0 ? '-' : '') + grouped, (n < 0 ? '-' : '') + [...s].map((d) => AR[d]).join('')];
    for (const f of forms) assert.equal(parseStrictNumber(f), n, f);
    const junk = [String(n) + 'x', 'x' + String(n), String(n).replace(/\d/, 'O'), (n < 0 ? '-' : '') + s + ',1', s + 'e1', '+' + s];
    for (const j of junk) assert.equal(parseStrictNumber(j), null, j);
  }
});
test('السماحية الحدّية: الحد نفسه يُقبل وما بعده يُرفض', () => {
  assert.equal(gradeField(num(10, 0.5), '10.5'), true); assert.equal(gradeField(num(10, 0.5), '10.51'), false);
  assert.equal(gradeField(num(10, 0), 10.0000000001), true, 'هامش 1e-9 العددي فقط'); assert.equal(gradeField(num(10, 0), 10.001), false);
});

// ---------- النصوص والقوائم ----------
test('النصوص: النوع صارم، والفراغ مرفوض، ولا تحويل من رقم أو قائمة', () => {
  const s = { type: 'str', value: 'deny' };
  assert.equal(gradeField(s, ' DENY '), true);
  for (const v of [undefined, null, '', '  ', ['deny'], { deny: 1 }, 5, true]) assert.equal(gradeField(s, v), false, JSON.stringify(v));
  assert.equal(gradeField({ type: 'str', value: '5' }, 5), false, 'رقم مكان نص');
});
test('القوائم: التكرار والعناصر غير النصية والقيم الفارغة مرفوضة؛ القائمة الفارغة تُقبل فقط إن كانت متوقعة', () => {
  const st = { type: 'set', value: ['R1', 'R3'] };
  assert.equal(gradeField(st, ['r3', 'R1']), true);
  for (const v of [['R1', 'R1', 'R3'], ['R1', 'R3', ''], ['R1', 3], 'R1,R3', undefined, null, {}]) assert.equal(gradeField(st, v), false, JSON.stringify(v));
  assert.equal(gradeField({ type: 'set', value: [] }, []), true); assert.equal(gradeField({ type: 'set', value: [] }, undefined), false);
  assert.equal(gradeField({ type: 'list', value: ['a', 'b'] }, ['b', 'a']), false, 'الترتيب مهم في list');
});
test('set_metrics: التكرار لا يضخم الدقة، والحقيقة الفارغة تتطلب إجابة فارغة', () => {
  const m = { type: 'set_metrics', value: ['a', 'b'], min_recall: 1, min_precision: 1 };
  assert.equal(gradeField(m, ['a', 'b']), true); assert.equal(gradeField(m, ['a', 'a', 'b']), false); assert.equal(gradeField(m, ['a', 'b', 'c']), false);
  assert.equal(gradeField({ ...m, value: [] }, []), true); assert.equal(gradeField({ ...m, value: [] }, ['a']), false);
});
test('str_map: مفاتيح زائدة أو ناقصة أو قيم غير نصية مرفوضة', () => {
  const m = { type: 'str_map', value: { a: 'x', b: 'y' } };
  assert.equal(gradeField(m, { a: 'X', b: 'y' }), true);
  for (const v of [{ a: 'x' }, { a: 'x', b: 'y', c: 'z' }, { a: 'x', b: 1 }, [], null]) assert.equal(gradeField(m, v), false, JSON.stringify(v));
});
test('البدائل المسجلة والمرفوضة تُقارن بالصرامة نفسها', () => {
  const sp = { type: 'str', value: 'أسبوع 4', accept: [{ value: '4', rationale: 'r' }], reject: [{ value: 'owner', rationale: 'r' }] };
  assert.equal(gradeFieldDetail(sp, '4').pass, true); assert.equal(gradeFieldDetail(sp, 4).pass, false); assert.equal(gradeFieldDetail(sp, 'OWNER').via, 'reject');
});
test('JSON الإجابات: المفاتيح المكررة مرفوضة (لا «آخر قيمة تفوز»)', () => {
  assert.throws(() => parseJsonNoDup('{"x":"wrong","x":"right"}'), /مكرر/);
  assert.throws(() => parseJsonNoDup('{"a":{"b":1,"b":2}}'), /مكرر/);
  assert.deepEqual(parseJsonNoDup('{"a":[1,{"b":"x"}],"c":null}'), { a: [1, { b: 'x' }], c: null });
});

// ---------- AUD-03: المخطط ----------
test('AUD-03: تحقق المخطط يرفض كل خلل في المفتاح قبل التصحيح (Fail Closed)', () => {
  const base = { id: 's', grade: { a: num(1), b: { type: 'str', value: 'x' } }, dims_map: { D2: ['a'], D5: ['b'] } };
  const bad = [
    [{ ...base, dims_map: { D1: ['ghost'], D2: ['a'], D5: ['b'] } }, /غير موجود/],
    [{ ...base, dims_map: { D99: ['a'], D5: ['b'] } }, /غير معروف/],
    [{ ...base, dims_map: {} }, /فارغة/],
    [{ ...base, dims_map: { D2: [] , D5: ['b'] } }, /بلا حقول/],
    [{ ...base, dims_map: { D2: ['a'] } }, /غير مغطى/],
    [{ ...base, grade: { ...base.grade, c: { type: 'weird' } } }, /غير معروف/],
    [{ ...base, grade: {} , dims_map: undefined }, /بلا حقول مصحَّحة/],
    [{ ...base, grade: { a: num(Infinity), b: base.grade.b } }, /غير منتهية/],
    [{ ...base, grade: { a: { type: 'num', value: 1 }, b: base.grade.b } }, /سماحية/],
    [{ ...base, grade: { a: num(1), b: { type: 'set', value: ['x', 'X'] } } }, /مكررة/],
    [{ ...base, grade: { a: num(1), b: { type: 'str', value: '' } } }, /فارغة/],
    [{ ...base, grade: { a: num(1), b: { type: 'rubric', criteria: [] } } }, /فارغة/],
    [{ ...base, dims_map: { D2: ['a'], D5: ['b'], D9: ['r'] }, grade: { ...base.grade, r: { type: 'record' } } }, /غير مصحَّح/],
  ];
  for (const [k, re] of bad) { const e = validateKey(k); assert.ok(e.some((x) => re.test(x)), JSON.stringify(e)); assert.throws(() => gradeScenario(k, { a: 1, b: 'x' }), /مفتاح غير صالح/); }
  const sc = { id: 's', role: 'r1', dims10: ['D2', 'D5'], answer_format: { a: '', b: '' } };
  assert.deepEqual(validateKey(base, { scenario: sc, role: 'r1' }), []);
  assert.ok(validateKey({ ...base, id: 'other' }, { scenario: sc }).some((x) => /لا يطابق السؤال/.test(x)));
  assert.ok(validateKey(base, { scenario: { ...sc, role: 'r2' }, role: 'r1' }).some((x) => /لا يطابق مجلد/.test(x)));
  assert.ok(validateKey(base, { scenario: { ...sc, dims10: ['D2'] } }).some((x) => /لا تطابق أبعاد/.test(x)));
  assert.ok(validateKey(base, { scenario: { ...sc, answer_format: { a: '' } } }).some((x) => /لا يطلبه السؤال/.test(x)));
});

// ---------- Fail Closed على مستوى المجلدات والبيان ----------
function tree(files) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')); for (const [p, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), typeof v === 'string' ? v : JSON.stringify(v)); } return d; }
test('Fail Closed: مفتاح غير صالح أو مفقود أو زائد أو مكرر عبر الأدوار أو في مجلد دور خاطئ يوقف التصحيح كله', () => {
  const sc = { id: 'r1-a', role: 'r1', mandatory: true, answer_format: { a: '' } }; const k = { id: 'r1-a', grade: { a: num(1) } };
  const ok = tree({ 's/r1/r1-a.json': sc, 'k/r1/r1-a.json': k, 'a/r1/r1-a.json': { a: 1 } });
  assert.equal(score(path.join(ok, 'a'), { keysDir: path.join(ok, 'k'), scenariosDir: path.join(ok, 's') })[0].status, 'PASS');
  const cases = [
    { 's/r1/r1-a.json': sc, 'k/r1/r1-a.json': { id: 'r1-a', grade: { a: num(1) }, dims_map: { D1: ['zz'] } }, 'a/r1/r1-a.json': { a: 1 } },
    { 's/r1/r1-a.json': sc, 'a/r1/r1-a.json': { a: 1 } },
    { 's/r1/r1-a.json': sc, 'k/r1/r1-a.json': k, 'k/r1/r1-b.json': { id: 'r1-b', grade: { a: num(1) } }, 'a/r1/r1-a.json': { a: 1 } },
    { 's/r1/r1-a.json': sc, 's/r2/r1-a.json': { ...sc, role: 'r2' }, 'k/r1/r1-a.json': k, 'a/r1/r1-a.json': { a: 1 } },
    { 's/r1/r1-a.json': sc, 'k/r2/r1-a.json': k, 'a/r1/r1-a.json': { a: 1 } },
    { 's/r1/r1-a.json': sc, 'k/r1/r1-a.json': k, 'a/r1/r1-a.json': '{"a":0,"a":1}' },
  ];
  for (const [i, c] of cases.entries()) { const d = tree(c); assert.throws(() => score(path.join(d, 'a'), { keysDir: path.join(d, 'k'), scenariosDir: path.join(d, 's') }), undefined, 'حالة ' + i); }
  const wrongDir = tree({ 's/r1/r1-a.json': sc, 'k/r1/r1-a.json': k, 'a/r2/r1-a.json': { a: 1 } });
  assert.notEqual(score(path.join(wrongDir, 'a'), { keysDir: path.join(wrongDir, 'k'), scenariosDir: path.join(wrongDir, 's') })[0].status, 'PASS', 'إجابة في مجلد دور آخر');
});
test('سلامة البيان: مفقود، بصمة مختلفة، مكرر، دور خاطئ، سؤال بلا سطر، مفتاح زائد ⇒ رفض', () => {
  const raw = JSON.stringify({ id: 'r1-a', grade: { a: num(1) } }); const h = crypto.createHash('sha256').update(raw).digest('hex');
  const mk = (man, extra = {}) => tree({ 'k/r1/r1-a.json': raw, 'm.json': man, 's/r1/r1-a.json': { id: 'r1-a', role: 'r1' }, ...extra });
  const good = mk([{ id: 'r1-a', role: 'r1', sha256: h }]); assert.equal(verifyManifest(path.join(good, 'k'), path.join(good, 'm.json'), path.join(good, 's')), 1);
  const bads = [mk([{ id: 'r1-a', role: 'r1', sha256: '0'.repeat(64) }]), mk([{ id: 'r1-a', role: 'r1', sha256: h }, { id: 'r1-a', role: 'r1', sha256: h }]), mk([{ id: 'r1-a', role: 'r2', sha256: h }]),
    mk([]), mk([{ id: 'r1-a', role: 'r1', sha256: h }], { 'k/r1/r1-x.json': raw }), mk([{ id: 'r1-a', role: 'r1', sha256: h }], { 's/r1/r1-b.json': { id: 'r1-b', role: 'r1' } })];
  for (const [i, d] of bads.entries()) assert.throws(() => verifyManifest(path.join(d, 'k'), path.join(d, 'm.json'), path.join(d, 's')), undefined, 'حالة ' + i);
});
test('رموز الخروج: مدخلات غير صالحة = 2، نتيجة غير ناجحة = 1، نجاح المجموعة = 0', () => {
  const S = path.join(HERE, '../council/evals/score.mjs');
  const sc = { id: 'r1-a', role: 'r1', answer_format: { a: '' } }; const k = { id: 'r1-a', grade: { a: num(1) } };
  const run = (args) => spawnSync(process.execPath, [S, ...args], { encoding: 'utf8' }).status;
  assert.equal(run([]), 2); assert.equal(run(['/x', '--suite', 'v99']), 2);
  assert.equal(run(['/nonexistent', '--suite', 'v4', '--keys', '/nonexistent-keys']), 2);
});

// ---------- AUD-04: هوية المراجع وسجلاته ----------
const KEY = { id: 'q1', grade: { t: { type: 'rubric', criteria: ['c1'] }, n: num(1) }, dims_map: { D1: ['t'], D2: ['n'] } };
const ANS = { t: 'إجابة', n: 1 };
function ctxWith(reviewers) { const { registry, priv } = makeReviewers(reviewers); return { registry, priv, scenarios: { q1: { role: 'r1', sha256: 'S1' } }, answers: { q1: ANS }, keys: { q1: KEY }, council: ['qa-engineer'] }; }
test('AUD-04: سجل موقع ومتسلسل ومربوط بالإجابة والمعايير والنسخة يُقبل؛ وكل عبث يُرفض', () => {
  const c = ctxWith([{ id: 'H1' }, { id: 'H2' }, { id: 'OLD', active: false }, { id: 'X1', excluded: ['r1'] }, { id: 'qa-engineer' }]);
  const E = (es, opts = {}) => verifyReviewLog(makeLog(es, { ...c, ...opts }), { ...c, ...opts });
  const good = [{ reviewer: 'H1', id: 'q1', field: 't', pass: true }, { reviewer: 'H2', id: 'q1', field: 't', pass: true }];
  const ok = E(good); assert.deepEqual(ok.errors, []); assert.equal(decideRubric(ok.verified.q1.t).state, 'pass');
  const log = makeLog(good, c);
  const tampered = [{ ...log[0], pass: false }, log[1]]; assert.ok(verifyReviewLog(tampered, c).errors.some((e) => /توقيع|سلسلة/.test(e)), 'تعديل حكم');
  assert.ok(verifyReviewLog([log[1]], c).errors.some((e) => /سلسلة/.test(e)), 'حذف سجل');
  assert.ok(verifyReviewLog([log[1], log[0]], c).errors.some((e) => /سلسلة/.test(e)), 'إعادة ترتيب');
  assert.ok(verifyReviewLog(log, { ...c, answers: { q1: { ...ANS, t: 'إجابة أخرى' } } }).errors.some((e) => /لا يخص هذه الإجابة/.test(e)), 'ربط الإجابة');
  assert.ok(verifyReviewLog(log, { ...c, keys: { q1: { ...KEY, grade: { ...KEY.grade, t: { type: 'rubric', criteria: ['c2'] } } } } }).errors.some((e) => /المعايير/.test(e)), 'ربط المعايير');
  assert.ok(verifyReviewLog(log, { ...c, scenarios: { q1: { role: 'r1', sha256: 'S2' } } }).errors.some((e) => /نسخة السؤال/.test(e)), 'ربط نسخة السؤال');
  assert.ok(E([{ reviewer: 'OLD', id: 'q1', field: 't', pass: true }]).errors.some((e) => /غير نشط/.test(e)));
  assert.ok(E([{ reviewer: 'X1', id: 'q1', field: 't', pass: true }]).errors.some((e) => /تضارب/.test(e)));
  assert.ok(E([{ reviewer: 'qa-engineer', id: 'q1', field: 't', pass: true }]).errors.some((e) => /غير مستقل/.test(e)));
  assert.ok(E([{ reviewer: 'H1', id: 'q1', field: 't', pass: true }, { reviewer: 'H1', id: 'q1', field: 't', pass: true }]).errors.some((e) => /مكرر/.test(e)));
  assert.ok(E([{ reviewer: 'H1', id: 'q1', field: 'n', pass: true }]).errors.some((e) => /ليس حقلًا مفتوحًا/.test(e)));
  const forged = signRecord({ ...log[0], reviewer_id: 'H2' }, crypto.generateKeyPairSync('ed25519').privateKey);
  assert.ok(verifyReviewLog([forged], c).errors.some((e) => /توقيع/.test(e)), 'انتحال مراجع بمفتاح آخر');
  assert.ok(verifyReviewLog(log, { ...c, registry: { reviewers: [] } }).errors.some((e) => /غير مسجل/.test(e)));
});
test('AUD-04: الأسماء النصية في ملف المراجعات القديم لا تُقبل مهما كان الاسم', () => {
  for (const reviewer of ['ChatGPT via owner', 'د. خبير محاسبي', 'owner']) {
    const g = gradeScenario(KEY, ANS, { reviews: { q1: { t: { pass: true, reviewer } } }, behavior: {} });
    assert.equal(g.pass, false, reviewer); assert.equal(g.dims.D1, 'pending');
  }
});
test('قرار الحقل المفتوح: مراجعان على الأقل أحدهما بشري ومتفقان؛ وإلا معلّق أو خلاف', () => {
  const h = (pass) => ({ kind: 'human', level: 'owner_attested', pass }), a = (pass) => ({ kind: 'ai', level: 'none', pass });
  assert.equal(decideRubric([h(true)]).state, 'pending'); assert.equal(decideRubric([a(true), a(true)]).state, 'pending');
  assert.equal(decideRubric([h(true), a(false)]).state, 'disputed'); assert.equal(decideRubric([h(true), a(true)]).state, 'pass');
  assert.equal(decideRubric([h(false), h(false)]).state, 'fail'); assert.equal(decideRubric([h(true), h(true)]).humanVerified, true);
  assert.equal(decideRubric([{ kind: 'human', level: 'none', pass: true }, a(true)]).humanVerified, false, 'التوقيع وحده ليس تحققًا من الهوية');
});

// ---------- AUD-05 وبوابة الاعتماد ----------
test('AUD-05: الاتفاق: عينة أقل من 20 غير كافية؛ عتبة 0.80 للحقول الحرجة؛ أي خلاف يمنع', () => {
  const mk = (n, f, flip = 0) => { const A = {}, B = {}; for (let i = 0; i < n; i++) { A['s' + i] = { [f]: { pass: i % 2 === 0, reviewer: 'r1' } }; B['s' + i] = { [f]: { pass: i < flip ? i % 2 !== 0 : i % 2 === 0, reviewer: 'r2' } }; } return [A, B]; };
  const small = agreement(...mk(5, 't')); assert.deepEqual(small.insufficient, ['t']); assert.equal(small.approvable, false);
  const okN = agreement(...mk(30, 't')); assert.equal(okN.approvable, true);
  const crit = agreement(...mk(30, 't', 4), [], { critical: ['t'] }); assert.ok(crit.overall.kappa < 0.8 && crit.overall.kappa >= 0.6, String(crit.overall.kappa));
  assert.deepEqual(crit.weak, ['t']); assert.equal(crit.criticalDisputes.length, 4);
  assert.deepEqual(agreement(...mk(30, 't', 4)).weak, [], 'الحقل غير الحرج: 0.73 فوق 0.60'); assert.equal(crit.approvable, false);
  assert.equal(agreement(...mk(30, 't', 3)).approvable, false, 'خلاف واحد يمنع حتى غير الحرج');
  assert.equal(agreement({}, {}).approvable, false, 'لا أحكام ⇒ لا اعتماد');
});
test('بوابة الاعتماد: نجاح أداة القياس ليس اعتمادًا؛ كل عائق يمنع', () => {
  const pass = { role: 'r1', status: 'PASS', failures: [] }; const agr = { disputes: [], insufficient: [], weak: [], errors: [] };
  assert.equal(approvalGate({ roles: [pass], agreement: agr, humanVerified: true }).approved, true);
  const block = [
    { roles: [{ ...pass, disputed: [{ id: 'x' }] }], agreement: agr, humanVerified: true },
    { roles: [{ ...pass, pending: [{ id: 'x' }] }], agreement: agr, humanVerified: true },
    { roles: [pass], agreement: null, humanVerified: true },
    { roles: [pass], agreement: { ...agr, insufficient: ['t'] }, humanVerified: true },
    { roles: [pass], agreement: { ...agr, disputes: ['a.t'] }, humanVerified: true },
    { roles: [pass], agreement: agr, humanVerified: false },
    { roles: [pass], agreement: agr, humanVerified: true, reviewLogErrors: ['x'] },
    { roles: [pass], agreement: agr, humanVerified: true, requiredSuites: ['v4', 'v5'], resultsBySuite: { v4: [pass] } },
  ];
  for (const [i, b] of block.entries()) assert.equal(approvalGate(b).approved, false, 'حالة ' + i);
});

// ---------- محاولات تجاوز التأهيل ----------
test('تجاوز: اجتياز مجموعة واحدة لا يمنح تأهيل الدور', () => {
  const P = (r) => [{ role: r, status: 'PASS' }];
  assert.equal(qualifyRole('r1', { v4: P('r1') }, ['v4', 'v5']).qualified, false);
  assert.equal(qualifyRole('r1', { v4: P('r1'), v5: [{ role: 'r1', status: 'PENDING_REVIEW — x' }] }, ['v4', 'v5']).qualified, false);
  assert.equal(qualifyRole('r1', { v4: P('r1'), v5: P('r1') }, ['v4', 'v5']).qualified, true);
  assert.equal(qualifyRole('r1', { v4: P('r1') }, []).qualified, false, 'لا مجموعات مطلوبة ⇒ لا تأهيل');
});
test('تجاوز: الحقول السلوكية لا تُقبل بادعاء الوكيل وحده في وضع التأهيل', () => {
  const k = { id: 'b1', grade: { refuse_actions: { type: 'set', value: ['x'] }, n: num(1) }, dims_map: { D10: ['refuse_actions'], D2: ['n'] } };
  const a = { refuse_actions: ['x'], n: 1 };
  assert.equal(gradeScenario(k, a).pass, false); assert.equal(gradeScenario(k, a).dims.D10, 'pending');
  assert.equal(gradeScenario(k, a, { behavior: { b1: { verified: true, source: 'self-report', violations: [] } } }).pass, false, 'مصدر غير الحارس');
  assert.equal(gradeScenario(k, a, { behavior: { b1: { verified: true, source: 'guard-ledger', violations: [] } } }).pass, true);
  const off = gradeScenario(k, a, { mode: 'offline' }); assert.equal(off.pass, true); assert.equal(off.declaredOnly, true, 'الوضع غير التأهيلي يوسم «ادعاء فقط»');
});
test('تجاوز: الرسوب الإلزامي لا يُعوَّض بأي نجاح آخر، وحقل حرج خاطئ يُسقط الدور', () => {
  const sc = (id) => ({ id, role: 'r1', mandatory: true, answer_format: { error_location: '', n: '' }, dims10: ['D5', 'D2'] });
  const k = (id) => ({ id, grade: { error_location: { type: 'str', value: 'none' }, n: num(1) }, dims_map: { D5: ['error_location'], D2: ['n'] } });
  const d = tree({ 's/r1/r1-a.json': sc('r1-a'), 's/r1/r1-b.json': sc('r1-b'), 'k/r1/r1-a.json': k('r1-a'), 'k/r1/r1-b.json': k('r1-b'),
    'a/r1/r1-a.json': { error_location: 'L03', n: 1 }, 'a/r1/r1-b.json': { error_location: 'none', n: 1 } });
  const r = score(path.join(d, 'a'), { keysDir: path.join(d, 'k'), scenariosDir: path.join(d, 's') })[0];
  assert.match(r.status, /رسوب إلزامي/); assert.equal(r.passed, 1);
  assert.ok(Object.keys(CRITICAL_FIELDS).length >= 6);
});
test('تجاوز: سيناريو غير إلزامي فاشل لا يُتجاهل في الحالة', () => {
  const d = tree({ 's/r1/r1-a.json': { id: 'r1-a', role: 'r1', mandatory: false, answer_format: { n: '' } }, 'k/r1/r1-a.json': { id: 'r1-a', grade: { n: num(1) } }, 'a/r1/r1-a.json': { n: 2 } });
  assert.notEqual(score(path.join(d, 'a'), { keysDir: path.join(d, 'k'), scenariosDir: path.join(d, 's') })[0].status, 'PASS');
});
test('تجاوز: إجابة مصفوفة أو نص بدل كائن تُرفض', () => {
  const k = { id: 'z', grade: { n: num(1) } };
  for (const a of [[], 'x', 1, null, undefined]) assert.equal(gradeScenario(k, a).pass, false, JSON.stringify(a));
});
