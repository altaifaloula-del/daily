/** تشخيص تحميل الحارس (RK-09): node --test tests/ai-team/council-guard-status.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { status } from '../../scripts/council-guard-status.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
test('جلسة تبدأ خارج جذر المستودع ⇒ لا يُتوقع عمل الحارس', () => {
  const r = status({ cwd: os.tmpdir(), env: {} });
  assert.equal(r.expected_active, false);
  assert.equal(r.checks.find((c) => c.id === 'cwd_is_repo_root').ok, false);
});
test('من جذر المستودع: الخطاف مسجل بفشل مغلق والسياسة صالحة، والثقة غير قابلة للفحص آليًا', () => {
  const r = status({ cwd: ROOT, env: {} });
  assert.equal(r.checks.find((c) => c.id === 'hook_registered_fail_closed').ok, true);
  assert.equal(r.checks.find((c) => c.id === 'policy_valid').ok, true);
  assert.equal(r.checks.find((c) => c.id === 'folder_trust_accepted').ok, null);
  assert.match(r.note, /لا إثبات/);
});
test('CLAUDE_PROJECT_DIR يشير لمجلد آخر ⇒ لا يُتوقع عمل الحارس', () => {
  assert.equal(status({ cwd: ROOT, env: { CLAUDE_PROJECT_DIR: os.tmpdir() } }).expected_active, false);
});
