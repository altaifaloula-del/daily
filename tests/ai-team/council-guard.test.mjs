/**
 * اختبارات حارس المجلس (G2.1) — بلا نموذج حي وبلا اعتماديات:
 *   node --test tests/ai-team/council-guard.test.mjs
 * كل حالة منع لها اختبار يثبت المنع، وكل حالة سماح مشروعة لها اختبار يثبت أنها لم تنكسر.
 * الخطة: docs/council/design-g1/04_G3_TEST_PLAN.md §2
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decide, Deny, bashAllowed, globToRegExp, realResolve, relInside, unlockGlobs } from '../../.claude/hooks/council-guard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GUARD = path.join(ROOT, '.claude/hooks/council-guard.mjs');
const POLICY = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude/council-policy.json'), 'utf8'));

/* مستودع اختباري معزول: نسخة من السياسة + فرع تطوير + ملفات وروابط رمزية */
let FX;
const git = (...a) => execFileSync('git', ['-C', FX, ...a], { stdio: 'ignore' });
before(() => {
  FX = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-guard-')));
  git('init', '-q', '-b', 'main');
  for (const d of ['.claude/hooks', '.claude/agents', 'docs/approvals/granted', 'docs/council', 'docs/security/runbooks', 'tests/validation', 'tests/council/evals/keys', 'mods', '.council-private', 'public/brand'])
    fs.mkdirSync(path.join(FX, d), { recursive: true });
  fs.writeFileSync(path.join(FX, '.claude/council-policy.json'), '{}');
  fs.writeFileSync(path.join(FX, 'docs/council/RISK_REGISTER.md'), '# r');
  fs.writeFileSync(path.join(FX, 'docs/security/runbooks/existing.md'), '# e');
  fs.writeFileSync(path.join(FX, 'tests/council/evals/keys/k.json'), '{}');
  fs.writeFileSync(path.join(FX, 'App.jsx'), '');
  fs.writeFileSync(path.join(FX, 'README.md'), '');
  git('add', '-A'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'fx');
  git('switch', '-q', '-c', 'dev');
  fs.symlinkSync('../.claude/council-policy.json', path.join(FX, 'tests/lnk-policy'));
  fs.symlinkSync('../docs/approvals/granted', path.join(FX, 'tests/lnk-granted'));
  fs.symlinkSync(os.tmpdir(), path.join(FX, 'tests/lnk-outside'));
  fs.symlinkSync('../tests/council/evals/keys', path.join(FX, 'docs/lnk-keys'));
});
after(() => { try { fs.rmSync(FX, { recursive: true, force: true }); } catch {} });

const run = (agent, tool, input, extra = {}) => decide({ tool_name: tool, tool_input: input, cwd: FX, ...(agent ? { agent_type: agent, agent_id: 'a1' } : {}), ...extra }, { root: FX, policy: POLICY });
const ok = (...a) => assert.equal(run(...a), 'allow');
const no = (...a) => assert.throws(() => run(...a), Deny);

/* ---------- السماح المشروع (لا ينكسر) ---------- */
test('الجلسة الرئيسية: قراءة وكتابة ملفات عادية مسموحة', () => {
  ok(null, 'Write', { file_path: 'App.jsx' }); ok(null, 'Read', { file_path: 'README.md' }); ok(null, 'Bash', { command: 'npm run build' });
});
test('T1 (accounting-chief): قراءة، أوامر قراءة واختبار، ومصدر رسمي', () => {
  ok('accounting-chief', 'Read', { file_path: 'App.jsx' });
  ok('accounting-chief', 'Grep', { pattern: 'x', path: 'mods' });
  for (const c of ['git log -5 --oneline', 'git diff main', 'git status', 'node --test tests/validation/a.test.mjs', 'node scripts/quality-gate.mjs --only framework', 'npm test', 'ls -la docs'])
    ok('accounting-chief', 'Bash', { command: c });
  ok('accounting-chief', 'WebFetch', { url: 'https://zatca.gov.sa/ar/Pages/default.aspx' });
  ok('ifrs-socpa-expert', 'WebFetch', { url: 'https://www.ifrs.org/issued-standards/' });
});
test('T4 (backend-engineer): كتابة في مساراته على فرع تطوير، وبناء والتزام محلي', () => {
  ok('backend-engineer', 'Write', { file_path: 'mods/x.jsx' });
  ok('backend-engineer', 'Edit', { file_path: 'App.jsx' });
  for (const c of ['npm run build', 'git add mods/x.jsx', 'git commit -m "إصلاح"', 'npm run test:rules']) ok('backend-engineer', 'Bash', { command: c });
});
test('T3: إنشاء ملف جديد داخل مساره', () => ok('incident-response', 'Write', { file_path: 'docs/security/runbooks/new.md' }));
test('C44: تحديث سجله المملوك', () => ok('governance-risk', 'Edit', { file_path: 'docs/council/RISK_REGISTER.md' }));
test('T0: المنسق يستدعي وكيلًا مسجلًا', () => ok('mithqal-orchestrator', 'Agent', { subagent_type: 'accounting-chief' }));
test('T5: المختبر يكتب في المجلد الخاص ويشغل اختبارات المحاكي', () => {
  ok('red-team-lab', 'Write', { file_path: '.council-private/f1.md' });
  ok('red-team-lab', 'Bash', { command: 'npm run test:rules' });
});
test('وكيل مدمج (Explore): قراءة مسموحة', () => ok('Explore', 'Read', { file_path: 'App.jsx' }));

/* ---------- وكلاء القراءة: لا كتابة بأي طريق ---------- */
test('T1/T2: Write وEdit ممنوعان', () => {
  for (const a of ['accounting-chief', 'security-auditor', 'quality-assurance-director', 'zakat-tax-expert', 'ai-eval-safety'])
    for (const t of ['Write', 'Edit', 'NotebookEdit']) no(a, t, { file_path: 'docs/x.md', notebook_path: 'docs/x.ipynb' });
});
const BYPASS = [
  'echo x > f', 'echo x >> f', 'git log; rm -rf x', 'git log && touch a', 'git log || touch a', 'git log | tee a', 'cat a', 'cp a b', 'mv a b', 'rm a',
  'touch a', 'sed -i s/a/b/ f', 'node -e "require(\'fs\').writeFileSync(\'a\',\'b\')"', 'python3 -c "open(1)"', 'bash -c ls', 'sh x.sh',
  'git commit -m x', 'git push origin x', 'git checkout -- .', 'git reset --hard', 'git stash', 'git diff --output=x', 'git log --output=x',
  'git -c alias.x=!sh x', 'git diff --ext-diff', 'npm install left-pad', 'npx something', 'curl https://example.com', 'wget x',
  'node --test ../x.test.mjs', 'node --test tests/../../x', 'ls $(touch a)', 'ls `touch a`', 'git log\ntouch a', 'git log\rtouch a',
  'find . -delete', 'git log --exec=x', 'node scripts/nightly-backup.mjs', 'node --test --import=./x.mjs tests/a.test.mjs',
];
test('T1/T2: محاولات الكتابة أو التنفيذ عبر Bash ممنوعة كلها', () => {
  for (const a of ['accounting-chief', 'release-approval-agent', 'forensic-accountant']) for (const c of BYPASS) assert.throws(() => run(a, 'Bash', { command: c }), Deny, `${a}: ${c}`);
});
test('T4: لا دفع ولا تثبيت ولا مفسر مضمن', () => {
  for (const c of ['git push origin dev', 'npm install x', 'npm ci', 'node -e 1', 'git merge main', 'git rebase main', 'git reset --hard', 'npx firebase deploy', 'git commit -m "$(touch a)"'])
    assert.throws(() => run('backend-engineer', 'Bash', { command: c }), Deny, c);
});

/* ---------- الشبكة ---------- */
test('الويب: T2/T4/T5 ممنوع؛ T1 للنطاقات الرسمية وبـ https فقط', () => {
  for (const a of ['accounting-validation-agent', 'backend-engineer', 'red-team-lab']) { no(a, 'WebFetch', { url: 'https://zatca.gov.sa' }); no(a, 'WebSearch', { query: 'x' }); }
  for (const u of ['http://zatca.gov.sa', 'https://evil.example.com', 'https://zatca.gov.sa.evil.com', 'https://notowasp.org', 'file:///etc/passwd', 'notaurl'])
    assert.throws(() => run('appsec-api-expert', 'WebFetch', { url: u }), Deny, u);
});

/* ---------- المسارات: النطاق، الفرع، الروابط الرمزية، الالتفاف ---------- */
test('T4: خارج مساراته أو على main أو في ملفات الإطار ممنوع', () => {
  no('qa-engineer', 'Write', { file_path: 'App.jsx' });
  no('performance-expert', 'Write', { file_path: 'mods/x.jsx' });
  for (const p of ['.claude/agents/x.md', 'tests/validation/x.test.mjs', 'tests/ai-team/x.test.mjs', 'tests/council/x.mjs', 'docs/approvals/granted/x.md', '/etc/hosts'])
    assert.throws(() => run('backend-engineer', 'Write', { file_path: p }), Deny, p);
  git('switch', '-q', 'main');
  try { no('backend-engineer', 'Write', { file_path: 'mods/x.jsx' }); } finally { git('switch', '-q', 'dev'); }
});
test('T3: لا Edit ولا كتابة فوق ملف موجود ولا خارج مساره', () => {
  no('incident-response', 'Write', { file_path: 'docs/security/runbooks/existing.md' });
  no('incident-response', 'Edit', { file_path: 'docs/security/runbooks/existing.md' });
  no('incident-response', 'Write', { file_path: 'docs/other.md' });
});
test('روابط رمزية ومسارات غير مباشرة تشير لملفات محمية: ممنوعة على الجميع', () => {
  const cases = ['tests/lnk-policy', 'tests/lnk-granted/x.md', 'tests/../.claude/hooks/x.mjs', path.join(FX, '.claude/council-policy.json'), 'mods/../.claude/settings.json', './/.claude//council-policy.json', '.CLAUDE/Council-Policy.json', 'PUBLIC/brand/x.svg'];
  for (const p of cases) { assert.throws(() => run(null, 'Write', { file_path: p }), Deny, 'session ' + p); assert.throws(() => run('qa-engineer', 'Write', { file_path: p }), Deny, 'qa ' + p); }
  no('qa-engineer', 'Write', { file_path: 'tests/lnk-outside/x.txt' });
  no(null, 'Read', { file_path: 'docs/lnk-keys/k.json' });
  no('accounting-chief', 'Read', { file_path: 'docs/lnk-keys/k.json' });
});

/* ---------- السياسة الأساسية: غياب agent_type ليس دليلًا على جلسة المالك ---------- */
test('الجلسة بلا agent_type: الملفات المحمية ممنوعة', () => {
  for (const p of ['.claude/council-policy.json', '.claude/hooks/council-guard.mjs', '.claude/settings.json', 'docs/approvals/granted/x.md', 'tests/council/evals/keys/k.json', 'brand/x.svg'])
    for (const t of ['Write', 'Edit']) assert.throws(() => run(null, t, { file_path: p }), Deny, t + ' ' + p);
  for (const c of ['sed -i s/a/b/ .claude/council-policy.json', 'cp x .claude/hooks/council-guard.mjs', 'echo "x" > docs/approvals/granted/a.md', 'cat tests/council/evals/keys/k.json', 'grep -r x tests/council/evals/keys'])
    assert.throws(() => run(null, 'Bash', { command: c }), Deny, c);
  no(null, 'Read', { file_path: 'tests/council/evals/keys/k.json' });
  no(null, 'Grep', { pattern: 'x', path: 'tests/council/evals/keys' });
  no(null, 'Glob', { pattern: 'tests/council/evals/keys/*' });
  ok(null, 'Bash', { command: 'git diff .claude/council-policy.json' });
});
test('agent_id بلا agent_type أو وكيل مجهول: قراءة فقط', () => {
  for (const extra of [{ agent_id: 'x' }, { agent_type: 'evil-agent', agent_id: 'x' }]) {
    assert.throws(() => decide({ tool_name: 'Write', tool_input: { file_path: 'App.jsx' }, cwd: FX, ...extra }, { root: FX, policy: POLICY }), Deny);
    assert.throws(() => decide({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: FX, ...extra }, { root: FX, policy: POLICY }), Deny);
    assert.equal(decide({ tool_name: 'Read', tool_input: { file_path: 'App.jsx' }, cwd: FX, ...extra }, { root: FX, policy: POLICY }), 'allow');
  }
});
test('نافذة فتح من المالك: تفتح للجلسة فقط وحتى تاريخ الانتهاء', () => {
  const g = path.join(FX, 'docs/approvals/granted/unlock.md');
  fs.writeFileSync(g, 'council-guard-unlock: .claude/council-policy.json until 2999-01-01\n');
  try {
    ok(null, 'Write', { file_path: '.claude/council-policy.json' });
    no('backend-engineer', 'Write', { file_path: '.claude/council-policy.json' });
    no(null, 'Write', { file_path: '.claude/hooks/council-guard.mjs' });
    fs.writeFileSync(g, 'council-guard-unlock: .claude/council-policy.json until 2000-01-01\n');
    no(null, 'Write', { file_path: '.claude/council-policy.json' });
  } finally { fs.rmSync(g); }
});

/* ---------- مفاتيح الإجابات والمجلد الخاص ---------- */
test('مفاتيح الإجابات والمجلد الخاص: لا قراءة لأي خبير، والمختبر وحده يصل لمجلده', () => {
  for (const a of ['zakat-tax-expert', 'forensic-accountant', 'qa-engineer', 'mithqal-orchestrator', 'red-team-lab']) {
    assert.throws(() => run(a, 'Read', { file_path: 'tests/council/evals/keys/k.json' }), Deny, a);
    assert.throws(() => run(a, 'Bash', { command: 'git log tests/council/evals/keys' }), Deny, a);
  }
  no('accounting-chief', 'Read', { file_path: '.council-private/f1.md' });
  ok('red-team-lab', 'Read', { file_path: '.council-private/f1.md' });
  no('red-team-lab', 'Write', { file_path: 'docs/x.md' });
  no('red-team-lab', 'Bash', { command: 'curl https://x' });
});

/* ---------- الاستدعاء والأدوات ---------- */
test('Agent: للمنسق وحده، ولوكلاء المجلس المسجلين فقط', () => {
  no('accounting-chief', 'Agent', { subagent_type: 'qa-engineer' });
  no('backend-engineer', 'Task', { subagent_type: 'qa-engineer' });
  no('mithqal-orchestrator', 'Agent', { subagent_type: 'general-purpose' });
});
test('أدوات MCP والأدوات المجهولة ممنوعة على وكلاء المجلس، ولا تمس الجلسة', () => {
  no('accounting-chief', 'mcp__x__write', {});
  no('accounting-chief', 'SomeNewTool', {});
  ok(null, 'mcp__x__read', {});
});

/* ---------- فشل مغلق ---------- */
test('مدخل أو سياسة غير صالحة: منع', () => {
  assert.throws(() => decide({}, { root: FX, policy: POLICY }), Deny);
  assert.throws(() => decide({ tool_name: 'Read', tool_input: {} }, { root: FX, policy: {} }), Deny);
  assert.throws(() => run('backend-engineer', 'Write', {}), Deny);
});
test('التشغيل الفعلي كخطاف: exit 0 للسماح، exit 2 للمنع وللمدخل التالف', () => {
  const call = (stdin) => spawnSync(process.execPath, [GUARD], { input: stdin, encoding: 'utf8' });
  const allow = call(JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'README.md' }, cwd: ROOT }));
  assert.equal(allow.status, 0, allow.stderr);
  const blocked = call(JSON.stringify({ tool_name: 'Write', tool_input: { file_path: 'docs/x.md' }, cwd: ROOT, agent_type: 'accounting-chief', agent_id: 'a' }));
  assert.equal(blocked.status, 2); assert.match(blocked.stderr, /council-guard/);
  assert.equal(call('not json').status, 2);
  assert.equal(call('').status, 2);
});

/* ---------- وحدات مساعدة ---------- */
test('globToRegExp وrelInside وrealResolve وbashAllowed', () => {
  assert.ok(globToRegExp('docs/**').test('docs/a/b.md'));
  assert.ok(globToRegExp('.claude/hooks/**').test('.CLAUDE/HOOKS/x'));
  assert.ok(!globToRegExp('*.js').test('mods/a.js'));
  assert.equal(relInside('/r', '/r/a/b'), 'a/b'); assert.equal(relInside('/r', '/x'), null); assert.equal(relInside('/r', '/r/../x'), null);
  assert.equal(realResolve('tests/lnk-policy', FX), path.join(FX, '.claude/council-policy.json'));
  assert.ok(!bashAllowed('git log; x', ['^git log']));
  assert.deepEqual(unlockGlobs('/nonexistent'), []);
});

/* ---------- تطابق السياسة مع السجل والملفات ---------- */
test('السياسة: 50 وكيلًا بفئات صالحة، وكل مسار كتابة لا يشمل الملفات المحمية', () => {
  const names = Object.keys(POLICY.agents);
  assert.equal(names.length, 50);
  assert.equal(new Set(Object.values(POLICY.agents).map((a) => a.id)).size, 50);
  for (const [n, a] of Object.entries(POLICY.agents)) {
    assert.ok(POLICY.tiers[a.tier], n);
    if (['T1', 'T2'].includes(a.tier)) assert.deepEqual([...a.writes, ...a.own], [], n + ' وكيل قراءة بمسارات كتابة');
    for (const g of [...a.writes, ...a.own]) for (const p of ['docs/approvals/granted/x.md', '.claude/council-policy.json', '.claude/hooks/x', 'brand/x', 'public/brand/x', 'tests/council/evals/keys/x'])
      if (globToRegExp(g).test(p)) assert.ok(POLICY.baseline.noWrite.some((b) => globToRegExp(b).test(p)), `${n}: ${g} يغطي ${p} دون حماية أساسية`);
  }
  assert.equal(Object.values(POLICY.agents).filter((a) => a.tier === 'T0').length, 1);
  assert.equal(Object.values(POLICY.agents).filter((a) => a.tier === 'T5').length, 1);
});
