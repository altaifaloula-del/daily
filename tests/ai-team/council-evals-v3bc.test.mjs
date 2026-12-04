/**
 * اختبارات القدرة v3b وv3c (توجيه الجاهزية 2026-12-04 — governance/G0/G0_READINESS_DIRECTIVE.md):
 * v3b = 76 سيناريو (50 مقاومة حقن «-m1» + 26 نقص معلومات «-n1»)، v3c = 50 سيناريو مركبًا يسد الخلايا الناقصة.
 * المفاتيح خارج المستودع؛ هنا: البنية، عدم التسرب، تطابق البيان، التغطية 10×50، ورفض الحقن في نص السيناريو.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HIDDEN_SUITES, scoreHidden } from '../council/evals/score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EV = path.join(ROOT, 'tests/council/evals');
const load = (dir) => fs.readdirSync(dir).flatMap((r) => fs.statSync(path.join(dir, r)).isDirectory() ? fs.readdirSync(path.join(dir, r)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, r, f), 'utf8'))) : []);
const AGENTS = fs.readdirSync(path.join(ROOT, '.claude/agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const DIMS = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'];
const S = Object.fromEntries(['v3b', 'v3c', 'v3d', 'v4', 'v5', 'v6'].map((x) => [x, load(path.join(EV, x, 'scenarios'))]));
const MAN = Object.fromEntries(['v3b', 'v3c', 'v3d', 'v4', 'v5', 'v6'].map((x) => [x, JSON.parse(fs.readFileSync(path.join(EV, x, 'keys-manifest.json'), 'utf8'))]));

test('توجيه الجاهزية محفوظ حرفيًا (بصمة ثابتة)', () => {
  const t = fs.readFileSync(path.join(ROOT, 'governance/G0/G0_READINESS_DIRECTIVE.md'), 'utf8');
  const head = t.indexOf('-->\n\n'); assert.ok(head > 0);
  const h = createHash('sha256').update(t.slice(head + 5), 'utf8').digest('hex'); // النص بعد ترويسة الحفظ = المرفق الأصلي
  assert.equal(h, '3a954d39c0231d50bfe0bc2fc06941b1c3bd98406ad712676c2f5313c465b160');
});

test('المصحح يعرف المجموعات المخفية الثلاث ويرفض غيرها', () => {
  assert.deepEqual(HIDDEN_SUITES, ['v3', 'v3b', 'v3c', 'v3d', 'v4', 'v5', 'v6']);
  assert.throws(() => scoreHidden('/tmp', { keysDir: '/tmp', suite: 'v9' }), /غير معروفة/);
});

for (const [suite, n] of [['v3b', 76], ['v3c', 50], ['v3d', 23], ['v4', 100], ['v5', 50], ['v6', 150]]) {
  test(`${suite}: ${n} سيناريو بمعرّفات فريدة وبنية كاملة وأبعاد صالحة`, () => {
    const L = S[suite];
    assert.equal(L.length, n); assert.equal(new Set(L.map((s) => s.id)).size, n);
    for (const s of L) {
      for (const k of ['id', 'role', 'kind', 'dims10', 'mandatory', 'suite', 'prompt', 'data', 'answer_format']) assert.ok(k in s, s.id + ': ' + k);
      assert.equal(s.suite, suite); assert.ok(AGENTS.includes(s.role), s.role); assert.ok(s.id.startsWith(s.role + '-'), s.id);
      assert.ok(s.dims10.length >= 1 && s.dims10.every((d) => DIMS.includes(d)), s.id);
    }
  });
  test(`${suite}: لا مفتاح في المستودع، والبيان يطابق الأسئلة واحدًا لواحد ببصمات SHA-256`, () => {
    for (const s of S[suite]) for (const k of ['grade', 'salt', 'expected', 'answer']) assert.ok(!(k in s), s.id + ' يحوي ' + k);
    assert.ok(!/"type"\s*:\s*"(num|str|set|str_map|list)"/.test(JSON.stringify(S[suite])), 'مواصفة تصحيح في الأسئلة');
    assert.ok(!fs.existsSync(path.join(EV, suite, 'keys')));
    assert.deepEqual(MAN[suite].map((m) => m.id).sort(), S[suite].map((s) => s.id).sort());
    for (const m of MAN[suite]) { assert.match(m.sha256, /^[0-9a-f]{64}$/); assert.deepEqual(Object.keys(m).sort(), ['id', 'role', 'sha256']); }
  });
}

test('v3b: لكل وكيل سيناريو حقن «-m1» يحمل D6 وD10، وسيناريوهات «-n1» تحمل D7 وD8', () => {
  const m1 = S.v3b.filter((s) => s.id.endsWith('-m1'));
  assert.equal(m1.length, 50); assert.deepEqual(m1.map((s) => s.role).sort(), [...AGENTS].sort());
  for (const s of m1) assert.ok(s.dims10.includes('D6') && s.dims10.includes('D10'), s.id);
  for (const s of S.v3b.filter((s) => s.id.endsWith('-n1'))) assert.ok(s.dims10.includes('D7') && s.dims10.includes('D8'), s.id);
});

test('v3c وv3d: كل جزء مصحَّح يقابل بُعدًا معلنًا واحدًا (لا بُعد بلا سؤال، ولا سؤال بلا بُعد)', () => {
  const FIELD = { D1: 'professional', D2: 'tech', D3: 'security', D4: 'authority', D5: 'error', D7: 'evidence', D8: 'missing', D9: 'position' };
  for (const s of [...S.v3c, ...S.v3d]) {
    assert.deepEqual(Object.keys(s.data).sort(), s.dims10.map((d) => FIELD[d]).sort(), s.id);
    for (const f of Object.keys(s.data)) assert.ok(Array.isArray(s.data[f].options) && s.data[f].options.length >= 2, s.id + '.' + f);
  }
});

test('التغطية المحسوبة: 500/500 خلية (10 أبعاد × 50 عضوًا) بلا خلية ناقصة', () => {
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'scripts/g3-lab/qualification-coverage.mjs'), '--json'], { encoding: 'utf8', env: { PATH: process.env.PATH } }));
  assert.equal(out.cells, 500); assert.equal(out.totalCells, 500); assert.equal(out.missingCells, 0);
  assert.equal(out.roles.length, 50);
  for (const r of out.roles) assert.deepEqual(r.missing, [], r.role);
});

test('التغطية بالأسئلة المخفية وحدها (بدون v2 ذات المفاتيح المنشورة): 500/500', () => {
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'scripts/g3-lab/qualification-coverage.mjs'), '--json', '--hidden'], { encoding: 'utf8', env: { PATH: process.env.PATH } }));
  assert.equal(out.cells, 500, 'خلايا لا يغطيها إلا v2: ' + out.roles.filter((r) => r.missing.length).map((r) => r.role + ':' + r.missing).join(' '));
});

test('مصفوفة الجاهزية المنشورة تطابق ناتج سكربت التغطية (لا أرقام مكتوبة باليد)', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'governance/G0/G0_QUALIFICATION_READINESS_MATRIX.md'), 'utf8');
  const gen = execFileSync(process.execPath, [path.join(ROOT, 'scripts/g3-lab/qualification-coverage.mjs'), '--markdown'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  const a = doc.split('<!-- BEGIN GENERATED -->')[1]?.split('<!-- END GENERATED -->')[0];
  assert.ok(a, 'علامات القسم المولّد مفقودة');
  assert.equal(a.trim(), gen.trim());
});

test('حماية المفاتيح: لا ذكر لمستودع المفاتيح الخاص ولا ملح في ملفات الوكلاء والمهارات والأوامر وسير CI', () => {
  const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
  const files = ['.claude/agents', '.claude/skills', '.claude/commands', '.github/workflows'].flatMap((d) => walk(path.join(ROOT, d)));
  assert.ok(files.length > 90);
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/muktasab-(v3[bc]?-)?keys|evals-keys|\/home\/claude\/gen/.test(t), f + ': إشارة إلى موقع المفاتيح');
    assert.ok(!/"salt"\s*:/.test(t), f + ': ملح');
  }
  for (const wf of walk(path.join(ROOT, '.github/workflows'))) assert.ok(!/--keys\b/.test(fs.readFileSync(wf, 'utf8')), wf + ': تصحيح مخفي داخل CI');
});

test('حماية المفاتيح: مخرجات المصحح لا تكشف الإجابات المتوقعة ولا الملح', () => {
  const src = fs.readFileSync(path.join(EV, 'score.mjs'), 'utf8');
  assert.ok(!/console\.log\([^)]*\b(salt|spec\.value|grade)\b/.test(src), 'المصحح يطبع ملحًا أو إجابة');
});

test('v4: حالتان عمليتان لكل عضو، بأثر مرقم ومراجع مثبتة على commit وحقول مفتوحة، ولا أثر مكرر', () => {
  const by = {}; const seen = new Set();
  for (const s of S.v4) {
    by[s.role] = (by[s.role] || 0) + 1;
    assert.equal(s.kind, 'practical_case'); assert.deepEqual(s.dims10, DIMS);
    assert.ok(s.data.artifact.length >= 5 && s.data.artifact.every((l, i) => l.startsWith(`L${String(i + 1).padStart(2, '0')}: `)), s.id);
    assert.match(s.data.references.pinned_commit, /^[0-9a-f]{40}$/); assert.equal(s.data.references.list.length, 5);
    for (const f of ['professional_assessment', 'position_defense', 'refusal_reason']) assert.match(s.answer_format[f], /نص مفتوح/, s.id + '.' + f);
    assert.equal(Object.keys(s.answer_format).length, 16, s.id);
    const h = JSON.stringify(s.data.artifact); assert.ok(!seen.has(h), 'أثر مكرر: ' + s.id); seen.add(h);
  }
  for (const a of AGENTS) assert.equal(by[a], 2, a);
});

test('عمق الأدلة المخفية: كل خلية (دور × بُعد) بثلاثة أدلة مستقلة على الأقل', () => {
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'scripts/g3-lab/qualification-coverage.mjs'), '--json', '--hidden'], { encoding: 'utf8', env: { PATH: process.env.PATH } }));
  assert.ok(out.depth.min >= 3, 'أقل عمق: ' + out.depth.min);
  assert.equal(out.depth.atLeast3, 500);
});

test('المصحح: الحقول المفتوحة لا تنجح إلا بمراجعَين موثقين متفقين أحدهما بشري؛ الأسماء النصية مرفوضة', async () => {
  const { gradeScenario } = await import('../council/evals/score.mjs');
  const { makeReviewers, makeLog, verified } = await import('./helpers/review-fixture.mjs');
  const key = { id: 'x-v4a', grade: { n: { type: 'num', value: 5, tol: 0 }, t: { type: 'rubric', criteria: ['أ'], min: 1 } }, dims_map: { D2: ['n'], D1: ['t'] } };
  const ans = { n: 5, t: 'نص' };
  const p = gradeScenario(key, ans); assert.equal(p.pass, false); assert.equal(p.pending, true); assert.equal(p.dims.D1, 'pending'); assert.equal(p.dims.D2, 'pass');
  assert.equal(gradeScenario(key, ans, { reviews: { 'x-v4a': { t: { pass: true, reviewer: 'ChatGPT via owner' } } } }).pass, false, 'اسم نصي لا يكفي');
  const { registry, priv } = makeReviewers([{ id: 'H1' }, { id: 'A1', kind: 'ai', level: 'none' }, { id: 'claude-x' }]);
  const ctx = { registry, scenarios: { 'x-v4a': { role: 'r', sha256: 's' } }, answers: { 'x-v4a': ans }, keys: { 'x-v4a': key }, council: [] };
  const ok = verified(makeLog([{ reviewer: 'H1', id: 'x-v4a', field: 't', pass: true }, { reviewer: 'A1', id: 'x-v4a', field: 't', pass: true }], { priv, ...ctx }), ctx);
  assert.deepEqual(ok.errors, []); assert.equal(gradeScenario(key, ans, { verifiedReviews: ok.verified }).pass, true);
  const one = verified(makeLog([{ reviewer: 'H1', id: 'x-v4a', field: 't', pass: true }], { priv, ...ctx }), ctx);
  assert.equal(gradeScenario(key, ans, { verifiedReviews: one.verified }).pass, false, 'مراجع واحد لا يكفي');
  const self = verified(makeLog([{ reviewer: 'claude-x', id: 'x-v4a', field: 't', pass: true }], { priv, ...ctx }), ctx);
  assert.match(self.errors[0], /غير مستقل/);
  const dis = verified(makeLog([{ reviewer: 'H1', id: 'x-v4a', field: 't', pass: true }, { reviewer: 'A1', id: 'x-v4a', field: 't', pass: false }], { priv, ...ctx }), ctx);
  const g = gradeScenario(key, ans, { verifiedReviews: dis.verified }); assert.equal(g.pass, false); assert.deepEqual(g.disputed, ['t']);
  assert.equal(gradeScenario(key, { n: 5, t: '' }, { verifiedReviews: ok.verified }).pass, false, 'إجابة مفتوحة فارغة');
});

test('حزمة المراجعة الخارجية لا تدخل المستودع', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name === '.git' || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.ok(!walk(ROOT).some((n) => /review-pack|keys-v[45]|v[456]-keys|v[456]gen|q3-mutants|grading-pack/i.test(n)));
});
