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

test('وثيقة توجيه G0 محفوظة حرفيًا كما سلّمها المالك (بصمة SHA-256) وحالتها المرجعية موسومة بحدودها', async () => {
  const { createHash } = await import('node:crypto');
  const t = rd('governance/G0/G0_GOVERNANCE_DIRECTIVE.md');
  const head = t.indexOf('-->\n\n');
  assert.ok(head > 0, 'ترويسة الحالة مفقودة');
  assert.match(t.slice(0, head), /معتمدة من المالك مرجعيةً رسمية للحوكمة.*دون اعتماد الجاهزية التشغيلية/s, 'حالة الوثيقة يجب أن تذكر الاعتماد المرجعي وحدوده');
  const body = t.slice(head + 5);
  assert.equal(createHash('sha256').update(body, 'utf8').digest('hex'), '833c76ba324d8451deff77f9647f8a227f2c2d9a21ae0cc1f26aa355671d5af8', 'نص التوجيه تغيّر عن الأصل');
});

test('توجيه التحصين الأمني محفوظ حرفيًا (بصمة SHA-256)', async () => {
  const { createHash } = await import('node:crypto');
  const t = rd('governance/G0/G0_SECURITY_HARDENING_DIRECTIVE.md');
  const head = t.indexOf('-->\n\n'); assert.ok(head > 0);
  assert.equal(createHash('sha256').update(t.slice(head + 5), 'utf8').digest('hex'), '0d06737d4d778886a2dbbd84e3a48794a8d66ecbf6701deb6db16be851de0eec', 'نص التوجيه تغيّر عن الأصل');
});

test('توجيه قرارات المالك (Security Enforcement) محفوظ حرفيًا (بصمة SHA-256)', async () => {
  const { createHash } = await import('node:crypto');
  const t = rd('governance/G0/G0_OWNER_DECISION_DIRECTIVE.md');
  const head = t.indexOf('-->\n\n'); assert.ok(head > 0);
  assert.equal(createHash('sha256').update(t.slice(head + 5), 'utf8').digest('hex'), '084182e956afbcf4722cb256a5c09caa8974c28aa581485261a29aee07185640');
});

test('سجل حالة الأدوار: 50 دورًا مطابقة للسجل، ولا ترقية إلى TESTED/QUALIFIED/APPROVED بلا دليل', () => {
  const t = rd('governance/council/ROLE_STATUS_REGISTER.md');
  const rows = [...t.matchAll(/^\| (C\d+) \| `([a-z0-9-]+)` \|.*\*\*(REGISTERED|DRAFT|TESTED|QUALIFIED|APPROVED|SUSPENDED)\*\*/gm)];
  assert.equal(rows.length, 50);
  for (const [, , name] of rows) assert.ok(AGENTS.has(name), name);
  const ev = fs.readdirSync(path.join(ROOT, 'governance/evidence')).join(' ');
  for (const [, id, name, st] of rows)
    if (['TESTED', 'QUALIFIED', 'APPROVED'].includes(st)) assert.ok(ev.includes(name), `${id} ${st} بلا دليل في governance/evidence`);
  const granted = fs.readdirSync(path.join(ROOT, 'docs/approvals/granted')).join(' ');
  for (const [, id, name, st] of rows) if (st === 'APPROVED') assert.ok(granted.includes(name), `${id} APPROVED بلا موافقة المالك`);
});

test('بوابة G0 تبقى BLOCKED ما لم يكتب المالك ملف اعتماد G0 (لا عودة مبكرة بلا تحقق)', () => {
  // كانت نسخة سابقة تعود مبكرًا بعد حفظ وثيقة التوجيه فلا تتحقق من شيء (نجاح وهمي) — صُححت 2026-12-04
  const granted = fs.readdirSync(path.join(ROOT, 'docs/approvals/granted')).filter((f) => /^G0[-_]|g0-approval/i.test(f));
  const readme = rd('governance/G0/README.md');
  if (granted.length) return; // قرار المالك المكتوب يحكم؛ لا شيء يُفرض على الجلسات بعده
  assert.match(readme, /## الحالة: BLOCKED/, 'لا ملف اعتماد G0 من المالك ⇒ يجب أن تبقى الحالة BLOCKED');
  assert.ok(!/## الحالة: (PASS|APPROVED)/.test(readme));
  for (const f of ['G0_SECURITY_HARDENING_REPORT.md', 'G0_OWNER_EXECUTION_PACK/README.md']) assert.match(rd('governance/G0/' + f), /BLOCKED/, f);
});
