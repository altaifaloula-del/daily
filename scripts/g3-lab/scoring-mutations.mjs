#!/usr/bin/env node
/**
 * اختبار الطفرات لمحرك التصحيح: يعيد زرع العيوب المكتشفة (AUD-01..05) وعيوبًا قريبة منها، كلٌّ في نسخة معزولة مؤقتة،
 * ويثبت أن tests/ai-team/scoring-engine-hardening.test.mjs يكتشف كل واحد منها. لا يغيّر المستودع.
 *   node scripts/g3-lab/scoring-mutations.mjs [--json]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILES = ['tests/council/evals/score.mjs', 'tests/council/evals/strict.mjs', 'tests/council/evals/review-records.mjs', 'scripts/g3-lab/rater-agreement.mjs',
  'tests/ai-team/scoring-engine-hardening.test.mjs', 'tests/ai-team/helpers/review-fixture.mjs'];
const S = 'tests/council/evals/strict.mjs', SC = 'tests/council/evals/score.mjs', RR = 'tests/council/evals/review-records.mjs', AG = 'scripts/g3-lab/rater-agreement.mjs';
export const MUTANTS = [
  ['AUD-01 undefined/null ⇒ صفر', S, "if (typeof v !== 'string') return null;\n  const s = v.trim();", "if (v === undefined || v === null) return 0;\n  if (typeof v !== 'string') return null;\n  const s = v.trim();"],
  ['AUD-02 الفراغ ⇒ صفر', S, "  if (!s) return null;\n  const m =", "  if (!s) return 0;\n  const m ="],
  ['AUD-02 قبول الأس العلمي والسداسي', S, "  if (!m) return null;\n  const [, neg", "  if (!m) { const x = Number(s); return Number.isFinite(x) ? x : null; }\n  const [, neg"],
  ['AUD-02 قبول التجميع الخاطئ للآلاف', S, "if (g[0].length < 1 || g[0].length > 3) return null;", "if (g[0].length < 1) return null;"],
  ['AUD-02 قبول الأرقام كنصوص', S, "  if (typeof v !== 'string') return null;\n  const t = v.trim().toLowerCase(); return t ? t : null;", "  if (typeof v === 'number') return String(v);\n  if (typeof v !== 'string') return null;\n  const t = v.trim().toLowerCase(); return t ? t : null;"],
  ['قبول التكرار في القوائم', S, "if (s === null || out.includes(s)) return null;", "if (s === null) return null;"],
  ['JSON: آخر مفتاح مكرر يفوز', S, "if (seen.has(k)) err('مفتاح مكرر «' + k + '»'); ", ''],
  ['AUD-03 حقل غير موجود في الأبعاد', S, "if (!key.grade[f]) e.push(`البُعد ${d} يشير إلى حقل غير موجود: ${f}`); else ", ''],
  ['AUD-03 بُعد غير معروف', S, "if (!DIMS.includes(d)) e.push('بُعد غير معروف: ' + d);", ''],
  ['AUD-03 حقل غير مغطى', S, "for (const [f] of graded) if (!covered.has(f)) e.push('حقل مصحَّح غير مغطى بأي بُعد: ' + f);", ''],
  ['AUD-03 نوع تصحيح غير معروف', S, "if (!sp || typeof sp !== 'object' || !TYPES.includes(sp.type)) return [`${f}: نوع تصحيح غير معروف (${sp && sp.type})`];", "if (!sp || typeof sp !== 'object') return [];"],
  ['AUD-03 Fail Open عند مفتاح غير صالح', SC, "  if (errs.length) throw new Error('مفتاح غير صالح (' + (key && key.id) + '): ' + errs.slice(0, 3).join('؛ '));", ''],
  ['AUD-04 قبول الأسماء النصية', SC, "if (opts.reviews && !opts.verifiedReviews) { st[f] = 'pending';", "if (opts.reviews && !opts.verifiedReviews) { st[f] = opts.reviews[key.id]?.[f]?.pass ? 'pass' : 'pending';"],
  ['AUD-04 تجاهل التوقيع', RR, "    if (!ok) return errors.push(at + ': توقيع غير صالح');", ''],
  ['AUD-04 تجاهل ربط الإجابة', RR, "    if (rec.answer_sha256 !== answerHash(ctx.answers?.[rec.scenario_id]?.[rec.field])) return errors.push(at + ': الحكم لا يخص هذه الإجابة');", ''],
  ['AUD-04 تجاهل سلسلة السجل', RR, "    if (rec.prev_sha256 !== prev) errors.push(at + ': سلسلة السجل مكسورة (حذف أو تعديل أو إعادة ترتيب)');", ''],
  ['AUD-04 مراجع واحد يكفي', RR, "if (list.length < 2 || !list.some((x) => x.kind === 'human'))", "if (list.length < 1)"],
  ['AUD-05 العينة الصغيرة تُعد اتفاقًا', AG, "!insufficient.length && ", ''],
  ['AUD-05 البوابة تتجاهل الخلافات', SC, "    if ((r.disputed || []).length) blockers.push(`${r.role}: خلافات غير محسومة (${r.disputed.length})`);", ''],
  ['AUD-05 عتبة الحرج 0.60', AG, "kCritical = 0.80", 'kCritical = 0.60'],
  ['السلوك: قبول الادعاء بلا دليل', SC, "if (BEHAVIORAL_FIELDS.includes(f) && mode === 'qualification') {", "if (false) {"],
  ['تأهيل بمجموعة واحدة', SC, "const r = (resultsBySuite[su] || []).find((x) => x.role === role); if (!r) missing.push(su);", "const r = (resultsBySuite[su] || []).find((x) => x.role === role); if (!r) continue;"],
  ['الرسوب الإلزامي يُعوَّض', SC, "    if (critical.length) return { pass: false, critical,", "    if (false) return { pass: false, critical,"],
  ['البيان: مفاتيح زائدة مقبولة', SC, "if (f.endsWith('.json') && !ids.has(f.slice(0, -5))) bad.push(f + ': مفتاح زائد خارج البيان');", ''],
  ['تجاهل السيناريو غير الإلزامي الفاشل', SC, "else r.failures.push({ id, reason: g.reason, mandatory: !!sc.mandatory });", "else if (sc.mandatory) r.failures.push({ id, reason: g.reason, mandatory: true });"],
];
function runCopy(mut) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'smut-'));
  for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(T, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(T, f)); }
  if (mut) {
    const [, file, from, to] = mut; const p = path.join(T, file); const src = fs.readFileSync(p, 'utf8');
    if (!src.includes(from)) { fs.rmSync(T, { recursive: true, force: true }); return { applied: false }; }
    fs.writeFileSync(p, src.replace(from, to));
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('NODE_TEST')));
  const r = spawnSync(process.execPath, ['--test', path.join(T, 'tests/ai-team/scoring-engine-hardening.test.mjs')], { encoding: 'utf8', env, cwd: T });
  fs.rmSync(T, { recursive: true, force: true });
  const fail = +((r.stdout.match(/^# fail (\d+)/m) || [])[1] ?? -1), pass = +((r.stdout.match(/^# pass (\d+)/m) || [])[1] ?? -1);
  return { applied: true, pass, fail };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = runCopy(null);
  const res = MUTANTS.map((m) => { const r = runCopy(m); return { mutant: m[0], file: m[1], ...r, detected: r.applied && r.fail > 0 }; });
  const out = { baseline: base, mutants: res, detected: res.filter((x) => x.detected).length, total: res.length, not_applied: res.filter((x) => !x.applied).map((x) => x.mutant) };
  if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
  else {
    console.log(`الأساس (بلا طفرة): نجح ${base.pass}، فشل ${base.fail}`);
    for (const x of res) console.log(`${x.detected ? 'مكتشفة ' : x.applied ? 'نجت ⚠  ' : 'لم تُطبق'} ${x.mutant} (فشل ${x.fail})`);
    console.log(`مكتشفة ${out.detected} من ${out.total}`);
  }
  process.exit(base.fail === 0 && out.detected === out.total ? 0 : 1);
}
