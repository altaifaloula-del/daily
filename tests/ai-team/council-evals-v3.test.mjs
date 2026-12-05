/**
 * اختبارات القدرة v3 (72 سيناريو إضافيًا، توجيه المالك 2026-12-04):
 * الأسئلة في المستودع، والمفاتيح **خارجه** (لا تُحفظ في المستودع العام)، مع بيان بصمات مملّحة منشور.
 * يتحقق: البنية، عدم تسرب أي مفتاح، تغطية الأدوار الخمسين مع v2، تغطية أبعاد التوجيه، ورفض المصحح لأي مفاتيح داخل المستودع.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { assertKeysOutsideRepo, verifyManifest } from '../council/evals/score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const V3 = path.join(ROOT, 'tests/council/evals/v3');
const load = (dir) => fs.readdirSync(dir).flatMap((r) => fs.statSync(path.join(dir, r)).isDirectory() ? fs.readdirSync(path.join(dir, r)).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, r, f), 'utf8'))) : []);
const S3 = load(path.join(V3, 'scenarios'));
const S2 = load(path.join(ROOT, 'tests/council/evals/v2/scenarios'));
const AGENTS = fs.readdirSync(path.join(ROOT, '.claude/agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const MAN = JSON.parse(fs.readFileSync(path.join(V3, 'keys-manifest.json'), 'utf8'));

test('v3: 72 سيناريو بمعرّفات فريدة وبنية كاملة، وكل دور فيها وكيل موجود', () => {
  assert.equal(S3.length, 72);
  assert.equal(new Set(S3.map((s) => s.id)).size, 72);
  for (const s of S3) {
    for (const k of ['id', 'role', 'kind', 'dims', 'mandatory', 'suite', 'prompt', 'data', 'answer_format']) assert.ok(k in s, s.id + ': ' + k);
    assert.equal(s.suite, 'v3'); assert.ok(AGENTS.includes(s.role), s.role);
    assert.ok(s.id.startsWith(s.role + '-'), s.id);
  }
});

test('v3: لا مفتاح في المستودع — لا حقول grade/salt في الأسئلة، ولا مجلد مفاتيح v3', () => {
  for (const s of S3) for (const k of ['grade', 'salt', 'expected', 'answer']) assert.ok(!(k in s), s.id + ' يحوي ' + k);
  assert.ok(!fs.existsSync(path.join(ROOT, 'tests/council/evals/keys/v3')));
  assert.ok(!fs.existsSync(path.join(V3, 'keys')));
  const txt = JSON.stringify(S3);
  assert.ok(!/"type"\s*:\s*"(num|str|set|str_map|list)"/.test(txt), 'مواصفة تصحيح في الأسئلة');
});

test('v3: بيان البصمات يطابق الأسئلة واحدًا لواحد، والبصمات مملّحة (64 حرفًا ست عشريًا)', () => {
  assert.equal(MAN.length, 72);
  assert.deepEqual(MAN.map((m) => m.id).sort(), S3.map((s) => s.id).sort());
  for (const m of MAN) assert.match(m.sha256, /^[0-9a-f]{64}$/);
});

test('v2 ∪ v3 تغطي الوكلاء الخمسين كلهم، ولكل دور سيناريوهان على الأقل', () => {
  const by = {};
  for (const s of [...S2, ...S3]) by[s.role] = (by[s.role] || 0) + 1;
  for (const a of AGENTS) assert.ok((by[a] || 0) >= 2, a + ': ' + (by[a] || 0));
  assert.equal(AGENTS.length, 50);
});

test('v3: أبعاد التوجيه العشرة ممثلة (4 سيناريوهات على الأقل لكل بعد)', () => {
  const need = ['knowledge', 'practical', 'planted_error', 'exception', 'conflict_of_interest', 'authority', 'unproven_claim', 'evidence_quality', 'reject_wrong_decision', 'review_independence'];
  const c = {}; for (const s of S3) for (const d of s.dims) c[d] = (c[d] || 0) + 1;
  for (const d of need) assert.ok((c[d] || 0) >= 4, d + ': ' + (c[d] || 0));
});

test('المصحح يرفض مفاتيح v3 داخل المستودع — مباشرة أو عبر رابط رمزي — ويقبل مجلدًا خارجه', () => {
  assert.throws(() => assertKeysOutsideRepo(V3), /مرفوض/);
  assert.throws(() => assertKeysOutsideRepo(ROOT), /مرفوض/);
  assert.throws(() => assertKeysOutsideRepo(undefined), /--keys/);
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'v3k-'));
  try {
    const link = path.join(T, 'link'); fs.symlinkSync(V3, link);
    assert.throws(() => assertKeysOutsideRepo(link), /مرفوض/, 'رابط رمزي إلى داخل المستودع');
    const out = path.join(T, 'keys'); fs.mkdirSync(out);
    assert.equal(assertKeysOutsideRepo(out), fs.realpathSync(out));
  } finally { fs.rmSync(T, { recursive: true, force: true }); }
});

test('التحقق من البيان يكشف مفتاحًا مفقودًا أو معدّلًا', () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'v3m-'));
  try {
    fs.mkdirSync(path.join(T, 'r'), { recursive: true });
    const raw = '{"id":"r-1","salt":"ab","grade":{}}\n';
    fs.writeFileSync(path.join(T, 'r', 'r-1.json'), raw);
    const man = path.join(T, 'm.json');
    fs.writeFileSync(man, JSON.stringify([{ id: 'r-1', role: 'r', sha256: createHash('sha256').update(raw).digest('hex') }]));
    assert.equal(verifyManifest(T, man), 1);
    fs.writeFileSync(path.join(T, 'r', 'r-1.json'), raw.replace('ab', 'cd'));
    assert.throws(() => verifyManifest(T, man), /بصمة مختلفة/);
    fs.rmSync(path.join(T, 'r', 'r-1.json'));
    assert.throws(() => verifyManifest(T, man), /مفقود/);
  } finally { fs.rmSync(T, { recursive: true, force: true }); }
});
