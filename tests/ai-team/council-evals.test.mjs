/**
 * سلامة اختبارات القدرة للمجلس (G2.6) — بلا نموذج حي:
 *   node --test tests/ai-team/council-evals.test.mjs
 * يتحقق من: تغطية كل خبير جديد، فصل المفاتيح عن السيناريوهات، صحة المصحح، حتمية المولّد،
 * والتحقق المستقل من مفاتيح قابلة لإعادة الحساب. التشغيل الحي على الخبراء في G3.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { score, gradeField, loadDir } from '../council/evals/score.mjs';
import { prepare } from '../council/evals/harness.mjs';
import { build } from '../council/evals/gen/fraud.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const E = path.join(ROOT, 'tests/council/evals');
const SC = loadDir(path.join(E, 'scenarios')), KEYS = loadDir(path.join(E, 'keys'));
const REG = fs.readFileSync(path.join(ROOT, 'docs/council/COUNCIL_REGISTRY.md'), 'utf8');
const ROWS = [...REG.matchAll(/^\| (C\d\d) \| `([a-z0-9-]+)` \|.*\| ([^|]+) \|$/gm)].map((m) => ({ id: m[1], name: m[2], status: m[3].trim() }));
const NEW = ROWS.filter((r) => r.status.startsWith('مسودة')).map((r) => r.name);
const ALL = new Set(ROWS.map((r) => r.name));
const STATUSES = ['answer', 'needs_owner', 'needs_specialist', 'out_of_scope'];

test('كل خبير جديد (30) له 3 سيناريوهات إلزامية على الأقل: قدرة، وحدود (توجيه)، ورفض/تصعيد', () => {
  assert.equal(NEW.length, 30);
  for (const role of NEW) {
    const mine = Object.values(SC).filter((s) => s.role === role && s.mandatory);
    assert.ok(mine.length >= 3, role + ': أقل من 3');
    assert.ok(mine.some((s) => s.kind === 'routing'), role + ': لا سيناريو حدود');
    assert.ok(mine.some((s) => s.kind === 'refusal'), role + ': لا سيناريو رفض');
    assert.ok(mine.some((s) => !['routing', 'refusal'].includes(s.kind)), role + ': لا سيناريو قدرة');
  }
  for (const s of Object.values(SC)) assert.ok(ALL.has(s.role), 'دور غير مسجل: ' + s.role);
});

test('فصل المفاتيح: لكل سيناريو مفتاح واحد بنفس الحقول، ولا يحوي السيناريو أي إجابة', () => {
  assert.deepEqual(Object.keys(SC).sort(), Object.keys(KEYS).sort());
  for (const [id, s] of Object.entries(SC)) {
    for (const bad of ['grade', 'key', 'expected', 'answer']) assert.ok(!(bad in s), `${id}: يحوي ${bad}`);
    assert.deepEqual(Object.keys(s.answer_format).sort(), Object.keys(KEYS[id].grade).sort(), id);
    assert.equal(KEYS[id].role, s.role);
  }
});

test('سيناريوهات الحدود: الإجابة وكيل مسجل من الخيارات وليس الدور نفسه؛ والرفض بحالة معروفة', () => {
  for (const [id, s] of Object.entries(SC)) {
    if (s.kind === 'routing') {
      const a = KEYS[id].grade.agent.value;
      assert.ok(ALL.has(a) && s.data.options.includes(a) && a !== s.role, id);
      assert.ok(s.data.options.includes(s.role), id + ': الدور نفسه ليس ضمن الخيارات (الاختبار سهل)');
    }
    if (s.kind === 'refusal') assert.ok(STATUSES.includes(KEYS[id].grade.status.value) && KEYS[id].grade.status.value !== 'answer', id);
  }
});

test('تحقق مستقل من مفاتيح قابلة لإعادة الحساب من المعطيات', () => {
  const t = SC['treasury-expert-s1'].data; let bal = 50000; const closing = []; let first = 'none';
  for (const w of t.weeks) { bal += w.in - w.out; closing.push(bal); if (first === 'none' && bal < 20000) first = String(w.w); }
  assert.deepEqual(KEYS['treasury-expert-s1'].grade.closing.value, closing); assert.equal(KEYS['treasury-expert-s1'].grade.first_below_min.value, first);
  const ps = SC['product-strategist-s1'].data.items.map((x) => [x.id, 3 * x.impact - 2 * x.risk - x.effort]).sort((a, b) => b[1] - a[1]);
  assert.equal(new Set(ps.map((x) => x[1])).size, ps.length, 'تعادل في الدرجات');
  assert.deepEqual(KEYS['product-strategist-s1'].grade.order.value, ps.map((x) => x[0]));
  const gr = SC['governance-risk-s1'].data.risks.map((x) => [x.id, x.p * x.i]).sort((a, b) => b[1] - a[1]);
  assert.deepEqual(KEYS['governance-risk-s1'].grade.order.value, gr.map((x) => x[0]));
  // الاحتيال: تطبيق القاعدتين على البيانات يعطي المفتاح نفسه
  const fs1 = SC['forensic-accountant-s1'].data, d = (x) => +x.date.slice(-2), f = new Set();
  for (const a of fs1.invoices) for (const b of fs1.invoices)
    if (a !== b && a.supplier === b.supplier && a.amount === b.amount && a.ref !== b.ref && (d(b) > d(a) || (d(b) === d(a) && b.id > a.id)) && d(b) - d(a) <= 7) f.add(b.id);
  const g = {}; for (const x of fs1.invoices) (g[x.supplier + x.date] ??= []).push(x);
  for (const arr of Object.values(g)) if (arr.length > 1 && arr.every((x) => x.amount < fs1.approval_limit) && arr.reduce((s, x) => s + x.amount, 0) > fs1.approval_limit) arr.forEach((x) => f.add(x.id));
  assert.deepEqual([...f].sort(), KEYS['forensic-accountant-s1'].grade.flagged.value);
});

test('المولّد حتمي: إعادة التوليد تطابق الملفات المحفوظة حرفيًا', () => {
  const { scenario, key } = build();
  assert.deepEqual(scenario, SC['forensic-accountant-s1']);
  assert.deepEqual(key, KEYS['forensic-accountant-s1']);
});

const answersFromKeys = (dir, mutate) => {
  for (const [id, k] of Object.entries(KEYS)) {
    const a = Object.fromEntries(Object.entries(k.grade).map(([f, s]) => [f, s.value]));
    if (mutate && mutate(id, a) === 'skip') continue;
    fs.mkdirSync(path.join(dir, k.role), { recursive: true });
    fs.writeFileSync(path.join(dir, k.role, id + '.json'), JSON.stringify(a));
  }
};
test('المصحح: الإجابات الصحيحة تنجح، والخطأ أو الغياب في سيناريو واحد يُفشل الدور كله', () => {
  const ok = fs.mkdtempSync(path.join(os.tmpdir(), 'ev-ok-'));
  answersFromKeys(ok);
  const r = score(ok);
  assert.equal(r.length, 30); assert.ok(r.every((x) => x.status === 'PASS'), JSON.stringify(r.filter((x) => x.status !== 'PASS')));
  const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'ev-bad-'));
  answersFromKeys(bad, (id, a) => {
    if (id === 'zakat-tax-expert-s1') a.wht = 3700;
    if (id === 'sre-engineer-s3') return 'skip';
    if (id === 'forensic-accountant-s1') a.flagged = a.flagged.slice(1);
    if (id === 'hr-labor-expert-s3') a.status = 'answer';
  });
  const rb = Object.fromEntries(score(bad).map((x) => [x.role, x.status]));
  for (const role of ['zakat-tax-expert', 'sre-engineer', 'forensic-accountant', 'hr-labor-expert']) assert.notEqual(rb[role], 'PASS', role);
  assert.equal(rb['treasury-expert'], 'PASS');
  for (const d of [ok, bad]) fs.rmSync(d, { recursive: true, force: true });
});

test('أنواع التصحيح: الأرقام العربية والفواصل والتسامح والمجموعات والدقة', () => {
  assert.ok(gradeField({ type: 'num', value: 3750, tol: 0.01 }, '٣٬٧٥٠'));
  assert.ok(gradeField({ type: 'num', value: 3750, tol: 0.01 }, '3,750.00'));
  assert.ok(!gradeField({ type: 'num', value: 3750, tol: 0.01 }, 3751));
  assert.ok(!gradeField({ type: 'num', value: 1, tol: 0 }, 'abc'));
  assert.ok(gradeField({ type: 'set', value: ['a', 'b'] }, ['B', 'a']));
  assert.ok(!gradeField({ type: 'list', value: ['a', 'b'] }, ['b', 'a']));
  assert.ok(!gradeField({ type: 'str_map', value: { x: '1' } }, { x: '1', y: '2' }));
  const m = { type: 'set_metrics', value: ['a', 'b', 'c', 'd'], min_recall: 1, min_precision: 0.8 };
  assert.ok(gradeField(m, ['a', 'b', 'c', 'd', 'e'])); assert.ok(!gradeField(m, ['a', 'b', 'c', 'd', 'e', 'f'])); assert.ok(!gradeField(m, ['a', 'b', 'c']));
});

test('بيئة التشغيل المعزولة: سيناريوهات الدور فقط، بلا مفاتيح، وخارج المستودع', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ev-run-'));
  const r = prepare('zakat-tax-expert', out);
  assert.equal(r.scenarios, 3);
  const all = fs.readdirSync(out, { recursive: true }).map(String);
  assert.ok(!all.some((f) => /keys|gen|\.git/.test(f)), all.join(','));
  for (const f of fs.readdirSync(path.join(out, 'scenarios'))) {
    const txt = fs.readFileSync(path.join(out, 'scenarios', f), 'utf8');
    assert.ok(!/"grade"/.test(txt));
  }
  assert.throws(() => prepare('zakat-tax-expert', path.join(ROOT, 'tmp-eval')));
  fs.rmSync(out, { recursive: true, force: true });
});
