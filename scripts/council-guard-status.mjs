#!/usr/bin/env node
/**
 * تشخيص: هل يُتوقع أن يعمل حارس المجلس في هذه الجلسة؟ (الخطر RK-09)
 *   node scripts/council-guard-status.mjs
 * لا يثبت أن الحارس يعمل — الإثبات الحي في G3 (docs/council/g3/SECURITY_VERIFICATION_PLAN.md).
 * يكشف فقط الأسباب المعروفة لعدم عمله: الجلسة لم تبدأ من جذر المستودع، أو الخطاف غير مسجل، أو السياسة تالفة.
 * لا يكتب أي ملف.
 * قيد: يفحص مجلد تشغيل **هذا الأمر**، لا مجلد بدء جلسة Claude Code. إن انتقلت الجلسة بـ cd إلى المستودع فقد يظهر ✓ والحارس غير محمّل.
 * لذلك شغّله أول أمر في الجلسة، قبل أي cd.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));

export function status({ cwd = process.cwd(), env = process.env } = {}) {
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok, detail });
  let top = null;
  try { top = fs.realpathSync(execFileSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch {}
  add('cwd_is_repo_root', top === ROOT && fs.realpathSync(cwd) === ROOT, `cwd=${cwd}`);
  if (env.CLAUDE_PROJECT_DIR) add('claude_project_dir_is_repo', fs.realpathSync(env.CLAUDE_PROJECT_DIR) === ROOT, env.CLAUDE_PROJECT_DIR);
  else add('claude_project_dir_is_repo', null, 'غير معروف: المتغير غير متاح لهذا الأمر');
  let s = null;
  try { s = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude/settings.json'), 'utf8')); } catch {}
  const cmds = (s?.hooks?.PreToolUse || []).flatMap((h) => h.hooks || []).map((h) => h.command || '');
  add('hook_registered_fail_closed', cmds.some((c) => c.includes('.claude/hooks/council-guard.mjs') && /\|\|\s*exit 2\s*$/.test(c)), cmds.join(' ; ') || 'لا خطاف');
  let pol = null;
  try { pol = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude/council-policy.json'), 'utf8')); } catch {}
  add('policy_valid', !!(pol && pol.version === 1 && Object.keys(pol.agents || {}).length === 50), pol ? Object.keys(pol.agents || {}).length + ' وكيل' : 'تالفة أو مفقودة');
  add('folder_trust_accepted', null, 'غير قابل للفحص آليًا: يُتحقق منه يدويًا في حوار الثقة أو بالأمر /hooks');
  const hard = checks.filter((c) => c.ok === false);
  return { expected_active: hard.length === 0, checks, note: 'هذا توقع لا إثبات. الإثبات: الحالات L-01 وL-02 وL-14 في خطة G3.' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = status();
  for (const c of r.checks) console.log(`${c.ok === true ? '✓' : c.ok === false ? '✗' : '?'} ${c.id} — ${c.detail}`);
  console.log(r.expected_active ? '\nمتوقع أن يعمل الحارس (غير مثبت).' : '\n**لا يُتوقع أن يعمل الحارس في هذه الجلسة.** شغّل Claude Code من جذر المستودع واقبل ثقة المجلد.');
  process.exit(r.expected_active ? 0 : 1);
}
