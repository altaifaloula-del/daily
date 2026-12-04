/** تشخيص تحميل الحارس (RK-09): node --test tests/ai-team/council-guard-status.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { status, defaultLedgerDir } from '../../scripts/council-guard-status.mjs';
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
test('النبض الحي (RK-09): غيابه أو قدمه ⇒ لا دليل؛ حداثته ⇒ دليل استدعاء', async () => {
  const fs = await import('node:fs');
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-'));
  try {
    const now = Date.parse('2026-12-04T12:00:00Z');
    const hb = (r) => r.checks.find((c) => c.id === 'live_heartbeat').ok;
    assert.equal(hb(status({ cwd: ROOT, env: {}, now, ledgerDir: D })), false, 'بلا نبض');
    fs.writeFileSync(path.join(D, 'heartbeat.json'), JSON.stringify({ t: '2026-12-04T11:00:00Z', tool: 'Bash' }));
    assert.equal(hb(status({ cwd: ROOT, env: {}, now, ledgerDir: D })), false, 'نبض قديم');
    fs.writeFileSync(path.join(D, 'heartbeat.json'), JSON.stringify({ t: '2026-12-04T11:58:00Z', tool: 'Bash' }));
    const r = status({ cwd: ROOT, env: {}, now, ledgerDir: D });
    assert.equal(hb(r), true); assert.equal(r.live, true); assert.equal(r.expected_active, true);
    fs.writeFileSync(path.join(D, 'heartbeat.json'), 'تالف');
    assert.equal(hb(status({ cwd: ROOT, env: {}, now, ledgerDir: D })), false, 'نبض تالف');
  } finally { fs.rmSync(D, { recursive: true, force: true }); }
});
test('مكان النبض قابل للتحديد للحارس المُدار خارج المستودع (COUNCIL_LEDGER_DIR)', () => {
  assert.equal(defaultLedgerDir({ COUNCIL_LEDGER_DIR: '/opt/muktasab-guard/.council-ledger' }), '/opt/muktasab-guard/.council-ledger');
  assert.match(defaultLedgerDir({}), /\.council-ledger$/);
});
