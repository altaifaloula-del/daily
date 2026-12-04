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

export const HEARTBEAT_MAX_AGE_MS = 10 * 60 * 1000;
/* B2 (2026-12-04): الحارس المثبّت خارج المستودع بالإعدادات المُدارة يكتب نبضه بجانبه (مثلًا /opt/muktasab-guard/.council-ledger).
 * COUNCIL_LEDGER_DIR يحدد مكانه؛ وإلا يُستخدم مجلد المستودع. */
export function defaultLedgerDir(env = process.env) { return env.COUNCIL_LEDGER_DIR || path.join(ROOT, '.council-ledger'); }
export function status({ cwd = process.cwd(), env = process.env, now = Date.now(), ledgerDir = defaultLedgerDir(env) } = {}) {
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
  // 2026-12-04 (RK-09): دليل حي. الحارس v2 يكتب نبضًا في كل استدعاء، وتشغيل هذا الأمر نفسه استدعاء لأداة.
  // الحارس v0 (قبل تطبيق rk11-guard-v2.patch) لا يكتب نبضًا، فتظهر النتيجة «لا دليل» — وهذا صحيح: لا دليل فعلًا.
  let hb = null;
  try { hb = JSON.parse(fs.readFileSync(path.join(ledgerDir, 'heartbeat.json'), 'utf8')); } catch {}
  const age = hb && Date.parse(hb.t) ? now - Date.parse(hb.t) : null;
  if (age !== null && age >= 0 && age <= HEARTBEAT_MAX_AGE_MS) add('live_heartbeat', true, `نبض قبل ${Math.round(age / 1000)} ث (${hb.tool || '?'})`);
  else add('live_heartbeat', false, hb ? `نبض قديم (${hb.t}) — لا دليل أن الحارس يعمل الآن` : 'لا نبض — لا دليل أن الحارس استُدعي في هذه النسخة (أو الحارس قبل v2)');
  const hard = checks.filter((c) => c.ok === false);
  return { expected_active: hard.length === 0, live: checks.find((c) => c.id === 'live_heartbeat').ok === true, checks, note: 'هذا توقع لا إثبات. النبض الحي دليل على الاستدعاء لا على صحة كل قرار. الإثبات الكامل: الحالات L-01 وL-02 وL-14 في خطة G3.' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = status();
  for (const c of r.checks) console.log(`${c.ok === true ? '✓' : c.ok === false ? '✗' : '?'} ${c.id} — ${c.detail}`);
  console.log(r.expected_active ? '\nالحارس استُدعي فعلًا في هذه الجلسة (نبض حي) — الإثبات الكامل في G3.' : '\n**لا دليل أن الحارس يعمل في هذه الجلسة.** لا تعامل الصلاحيات كأنها مفروضة، وأبلغ المالك. شغّل Claude Code من جذر المستودع واقبل ثقة المجلد، وطبّق rk11-guard-v2.patch (فيه النبض).');
  process.exit(r.expected_active ? 0 : 1);
}
