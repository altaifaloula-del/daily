/**
 * سلامة أوامر المجلس الدائمة وفهارس الحوكمة (تكليف المالك 2026-12-04).
 * بلا اعتماديات. يتحقق من: وجود الأوامر العشرة بصيغة Claude Code، أن كل وكيل تذكره موجود فعلًا،
 * خلوها من أوامر الدمج والنشر، ربطها في CLAUDE.md، وأن بوابة G0 لا تُعلن نجاحًا دون وثيقة التوجيه.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const CMD_DIR = '.claude/commands';
const COMMANDS = ['council', 'council-audit', 'council-security', 'council-finance', 'council-erp',
  'council-design', 'council-benchmark', 'council-quality', 'council-status', 'g0-review'];
const AGENTS = new Set(fs.readdirSync(path.join(ROOT, '.claude/agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)));

test('أوامر المجلس العشرة موجودة بالأسماء المطلوبة تمامًا ولا أوامر زائدة', () => {
  const files = fs.readdirSync(path.join(ROOT, CMD_DIR)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
  assert.deepEqual(files, [...COMMANDS].sort());
});

test('كل أمر له ترويسة YAML بوصف غير فارغ (صيغة أوامر Claude Code)', () => {
  for (const c of COMMANDS) {
    const t = rd(`${CMD_DIR}/${c}.md`);
    const m = t.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(m, `${c}: ترويسة مفقودة`);
    assert.match(m[1], /^description: \S.{20,}$/m, `${c}: وصف مفقود أو قصير`);
  }
});

test('كل وكيل يذكره أمر بالاسم موجود فعلًا في .claude/agents', () => {
  const candidates = /`([a-z]+(?:-[a-z0-9]+)+)`/g;
  const nonAgents = new Set(['council-review-protocol', 'erp-gap-analysis', 'erp-module-builder', 'premium-ui-design', 'design-system', 'responsive-layouts']);
  for (const c of COMMANDS) {
    for (const [, name] of rd(`${CMD_DIR}/${c}.md`).matchAll(candidates)) {
      if (nonAgents.has(name) || name.startsWith('test:') || name.includes('.')) continue;
      if (/^(npm|node|git|council|g0)/.test(name)) continue;
      assert.ok(AGENTS.has(name), `${c}: الوكيل «${name}» غير موجود`);
    }
  }
});

test('لا أمر من أوامر المجلس يطلب دمجًا أو نشرًا أو دفعًا أو تجاوزًا للحارس', () => {
  const banned = [/git merge/, /gh pr merge/, /git push/, /firebase deploy/, /--no-verify/, /evals\/keys/, /\.council-private/];
  for (const c of COMMANDS) {
    const t = rd(`${CMD_DIR}/${c}.md`);
    for (const b of banned) assert.ok(!b.test(t), `${c}: يحتوي ${b}`);
  }
});

test('CLAUDE.md يربط الأوامر العشرة والدورة ذات الخطوات التسع دون حذف القواعد الثابتة', () => {
  const t = rd('CLAUDE.md');
  for (const c of COMMANDS) assert.ok(t.includes('`/' + c), `CLAUDE.md لا يذكر /${c}`);
  assert.match(t, /## المجلس الدائم/);
  for (let i = 1; i <= 9; i++) assert.match(t, new RegExp(`^${i}\\. `, 'm'));
  assert.match(t, /## قواعد المالك الثابتة/);
  assert.match(t, /لا دمج ولا نشر ولا ترحيل بيانات ولا تعديل إنتاج دون موافقة صريحة من المالك/);
});

test('فهارس الحوكمة موجودة ولا تكرر وثائق المجلس', () => {
  for (const f of ['governance/README.md', 'governance/council/README.md', 'governance/G0/README.md', 'governance/G0/G0_REGISTER.md'])
    assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' مفقود');
  const docs = new Set(fs.readdirSync(path.join(ROOT, 'docs/council')));
  for (const f of fs.readdirSync(path.join(ROOT, 'governance/council'))) assert.ok(f === 'README.md' || !docs.has(f), 'تكرار لوثيقة المجلس: ' + f);
});

test('بوابة G0 لا تُعلن PASS ما دامت وثيقة التوجيه غير محفوظة', () => {
  const directive = path.join(ROOT, 'governance/G0/G0_GOVERNANCE_DIRECTIVE.md');
  if (fs.existsSync(directive)) return; // بعد وصول الوثيقة يحكم /g0-review والمالك
  assert.match(rd('governance/G0/README.md'), /## الحالة: BLOCKED/);
});
