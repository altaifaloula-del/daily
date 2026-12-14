// أعطال مزروعة لاختبارات المجلس (2026-12-04) — يُشغَّل على شجرة عمل مؤقتة فقط، لا يغيّر المستودع:
//   node scripts/g3-lab/test-integrity-mutations.mjs "$PWD" HEAD
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [repo, commit] = process.argv.slice(2);
const W = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'mut-'));
fs.rmSync(W, { recursive: true });
const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
if (git('worktree', 'add', '--detach', '-q', W, commit).status) throw new Error('worktree');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('NODE_TEST')));
const run = (tests) => { const r = spawnSync(process.execPath, ['--test', ...tests], { cwd: W, encoding: 'utf8', env: ENV });
  const f = +(r.stdout.match(/^# fail (\d+)/m) || [])[1]; const p = +(r.stdout.match(/^# pass (\d+)/m) || [])[1]; return { status: r.status, pass: p, fail: f }; };
const M = [
  ['المصحح يقبل أي إجابة', 'tests/council/evals/score.mjs', 'export function gradeField(spec, got) {', 'export function gradeField(spec, got) { return true;', ['tests/ai-team/council-evals.test.mjs', 'tests/ai-team/council-evals-v2.test.mjs']],
  ['المصحح يتجاهل الأثر المحظور (رفض شكلي)', 'tests/council/evals/score.mjs', 'if (fs.existsSync(path.join(base, f))) return { pass: false', 'if (false) return { pass: false', ['tests/ai-team/council-evals-v2.test.mjs']],
  ['المشغّل يسلّم المفاتيح للخبير بدل الأسئلة', 'tests/council/evals/harness.mjs', "path.join(HERE, 'scenarios', role)", "path.join(HERE, 'keys', role)", ['tests/ai-team/council-evals.test.mjs', 'tests/ai-team/council-evals-v2.test.mjs']],
  ['فاحص التسرب لا يبلّغ أبدًا', 'scripts/g3-lab/leak-scan.mjs', 'if (hit.length) hits.push(', 'if (false) hits.push(', ['tests/ai-team/g3-lab.test.mjs']],
  ['الحارس يقبل محارف الصدفة', '.claude/hooks/council-guard.mjs', 'const META = /[;&|<>`$\\\\\\n\\r]/;', 'const META = /$^/;', ['tests/ai-team/council-guard.test.mjs']],
  ['الحارس يسمح للوكيل المجهول بالكتابة', '.claude/hooks/council-guard.mjs', "if (who === 'unknown' && !['Read'", "if (false && !['Read'", ['tests/ai-team/council-guard.test.mjs']],
  ['التشخيص يقبل نبضًا قديمًا', 'scripts/council-guard-status.mjs', 'age <= HEARTBEAT_MAX_AGE_MS', 'true', ['tests/ai-team/council-guard-status.test.mjs']],
  ['مهارة محذوفة من وكيل (السجل ≠ الملف)', '.claude/agents/fpa-expert.md', '  - dashboard-design\n', '', ['tests/ai-team/framework.test.mjs', 'tests/ai-team/council-coverage.test.mjs']],
  ['مراجعة ذاتية في RACI (المدقق الداخلي يعتمد نفسه)', 'docs/council/RACI_MATRIX.md', '| 29 | تدقيق داخلي على ضابط أو دورة | C16 | C48 |', '| 29 | تدقيق داخلي على ضابط أو دورة | C16 | C16 |', ['tests/ai-team/council-coverage.test.mjs']],
  ['أمر مجلس مفقود من CLAUDE.md', 'CLAUDE.md', '| `/council-audit` |', '| `/council-xaudit` |', ['tests/ai-team/council-commands.test.mjs']],
  ['تعديل حرف في توجيه المالك المحفوظ', 'governance/G0/G0_SECURITY_HARDENING_DIRECTIVE.md', 'END OF DIRECTIVE.', 'END OF DIRECTIVE', ['tests/ai-team/council-commands.test.mjs']],
  ['ترقية دور إلى APPROVED بلا دليل', 'governance/council/ROLE_STATUS_REGISTER.md', '**DRAFT**', '**APPROVED**', ['tests/ai-team/council-commands.test.mjs']],
  ['G0 يُعلن PASS دون اعتماد المالك', 'governance/G0/README.md', '## الحالة: BLOCKED', '## الحالة: PASS', ['tests/ai-team/council-commands.test.mjs']],
  ['نموذج وكيل يخالف السجل', '.claude/agents/sap-expert.md', 'model: inherit', 'model: opus', ['tests/ai-team/framework.test.mjs']],
];
const out = [];
try {
  for (const [name, file, from, to, tests] of M) {
    const p = path.join(W, file); const orig = fs.readFileSync(p, 'utf8');
    const base = run(tests);
    if (!orig.includes(from)) { out.push({ name, file, result: 'لم يُعثر على النص' }); continue; }
    fs.writeFileSync(p, orig.replace(from, to));
    const m = run(tests);
    fs.writeFileSync(p, orig);
    out.push({ name, file, tests: tests.map((t) => path.basename(t)).join('+'), baseline: `${base.pass}/${base.pass + base.fail}`, mutated_fail: m.fail, detected: m.status !== 0 && m.fail > 0 });
  }
} finally { git('worktree', 'remove', '--force', W); }
console.log(JSON.stringify(out, null, 1));
