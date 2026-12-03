/**
 * سلامة الملفات المحمية للمجلس (G2) — قرار المالك 10: حماية الحارس وملفات السياسة من التعديل غير المصرح به.
 *   node --test tests/ai-team/council-integrity.test.mjs
 *
 * أي commit بتوقيع Claude بعد خط الأساس يمس ملفًا محميًا يجب أن يغطيه اعتماد كتبه المالك بنفسه
 * في docs/approvals/granted/*.md بسطر:
 *     council-protected-approved-through: <SHA كامل>
 * ومعناه: «راجعتُ واعتمدتُ كل التغييرات على الملفات المحمية حتى هذا الـ commit». أي commit لاحق يحتاج اعتمادًا جديدًا.
 * كاتب ملف الاعتماد نفسه يُفحص في framework.test.mjs (لا يكتبه Claude).
 * يحتاج سجل git كاملًا؛ في نسخة سطحية يفشل برسالة صريحة بدل أن ينجح دون فحص.
 *
 * ملاحظة صريحة: هذا الاختبار **يفشل عمدًا** على فرع التوسعة حتى يراجع المالك ويضيف سطر الاعتماد.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROTECTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/ai-team/protected-lists.json'), 'utf8'));
const BASE = PROTECTED.baselineCommit;
const PATHS = ['.claude/council-policy.json', '.claude/hooks', '.claude/settings.json', 'tests/ai-team/protected-lists.json', 'tests/council/evals/keys', 'tests/council/evals/gen'];
const CLAUDE_SIG = /noreply@anthropic\.com|Co-Authored-By:\s*Claude|Claude-Session:/i;
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

export function approvedThrough(root = ROOT) {
  const dir = path.join(root, 'docs/approvals/granted');
  const out = [];
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.md')) : [])
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^council-protected-approved-through:\s*([0-9a-f]{40})\s*$/gm)) out.push(m[1]);
  return out;
}

test('كل تغيير من Claude على الملفات المحمية بعد خط الأساس معتمد من المالك', () => {
  assert.equal(git('rev-parse', '--is-shallow-repository').trim(), 'false', 'سجل git سطحي — الفحص يحتاج السجل كاملًا');
  try { git('merge-base', '--is-ancestor', BASE, 'HEAD'); } catch { assert.fail('خط الأساس ' + BASE.slice(0, 7) + ' ليس من أسلاف HEAD'); }
  const log = git('log', '--format=%H%x01%ae%x01%B%x00', `${BASE}..HEAD`, '--', ...PATHS);
  const claude = log.split('\u0000').map((s) => s.trim()).filter(Boolean).map((s) => s.split('\u0001')).filter(([, ae, body]) => CLAUDE_SIG.test(ae + '\n' + body)).map(([h]) => h);
  if (!claude.length) return;
  const approved = approvedThrough();
  const covered = (h) => approved.some((a) => { try { git('merge-base', '--is-ancestor', h, a); return true; } catch { return false; } });
  const pending = claude.filter((h) => !covered(h));
  assert.deepEqual(pending.map((h) => h.slice(0, 7)), [],
    'تغييرات على ملفات محمية تنتظر اعتماد المالك. بعد المراجعة يضيف المالك بنفسه في docs/approvals/granted/ السطر:\n  council-protected-approved-through: ' + (pending[0] || ''));
});
