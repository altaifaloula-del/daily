/**
 * سلامة إطار فريق الذكاء الاصطناعي: الوكلاء، المهارات، الإعدادات، والوثائق.
 * بلا اعتماديات: node --test tests/ai-team/*.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** محلل بسيط لرأس YAML (مفاتيح نصية + قوائم بشرطة) */
export function frontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const o = {}; let last = null;
  for (const line of m[1].split('\n')) {
    const li = line.match(/^\s+-\s+(.+)$/);
    if (li && last) { (o[last] = Array.isArray(o[last]) ? o[last] : []).push(li[1].trim()); continue; }
    const kv = line.match(/^([A-Za-z-]+):\s*(.*)$/);
    if (kv) { last = kv[1]; let v = kv[2].trim(); if (v.startsWith('"')) v = JSON.parse(v); o[last] = v === '' ? [] : v; }
  }
  return o;
}

/* G2.2 (موافقة المالك 2026-12-03، المهمة #344): التوسعة إلى 50 وكيلًا و43 مهارة؛ ثم 44 بعد مزامنة main التي أضافت مهارة competitive-parity القائمة (لـ erp-architect).
   القوائم الأصلية (20 وكيلًا، 10 مراجعين، 24 مهارة، وقواعد deny/ask) محفوظة حرفيًا في لقطة محمية
   ولا يجوز أن يختفي منها شيء. القائمة الكاملة تُقرأ من السجل وحده ويجب أن تطابق الملفات بالمساواة التامة. */
const PROTECTED = JSON.parse(rd('tests/ai-team/protected-lists.json'));
const ORIGINAL_AGENTS = PROTECTED.agents20, READ_ONLY = PROTECTED.readOnly10, ORIGINAL_SKILLS = PROTECTED.skills24;
const POLICY = JSON.parse(rd('.claude/council-policy.json'));
const REGISTRY_SRC = rd('docs/council/COUNCIL_REGISTRY.md');
export const REGISTRY = [...REGISTRY_SRC.matchAll(/^\| (C\d\d) \| `([a-z0-9-]+)` \| (.+?) \| (.+?) \| (T\d) \| (\w+) \| (.+?) \| (.+?) \|$/gm)]
  .map((m) => ({ id: m[1], name: m[2], mandate: m[3].trim(), out: m[4].trim(), tier: m[5], model: m[6], skills: [...m[7].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]) }));
const AGENTS = REGISTRY.map((r) => r.name);
const SKILLS = [...REGISTRY_SRC.matchAll(/^\| `([a-z0-9-]+)` \| (قائمة|جديدة) \|/gm)].map((m) => m[1]);
const KNOWN_TOOLS = new Set(['Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'WebSearch', 'WebFetch', 'Agent', 'TodoWrite']);
const KNOWN_MODELS = new Set(['inherit', 'opus', 'sonnet', 'haiku']);
const tools = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map(s => s.trim()).filter(Boolean);

test('الوكلاء = 50 بأسماء السجل تمامًا، والعشرون الأصليون حاضرون دون حذف أو إعادة تسمية', () => {
  assert.equal(ORIGINAL_AGENTS.length, 20);
  assert.equal(REGISTRY.length, 50, 'السجل لا يحوي 50 دورًا');
  assert.equal(new Set(REGISTRY.map((r) => r.id)).size, 50, 'معرّف مكرر');
  assert.equal(new Set(AGENTS).size, 50, 'اسم مكرر');
  for (const a of ORIGINAL_AGENTS) assert.ok(AGENTS.includes(a), 'وكيل أصلي مفقود من السجل: ' + a);
  const files = fs.readdirSync(path.join(ROOT, '.claude/agents')).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)).sort();
  assert.deepEqual(files, [...AGENTS].sort());
  assert.deepEqual(Object.keys(POLICY.agents).sort(), [...AGENTS].sort(), 'السياسة لا تطابق السجل');
});

for (const a of AGENTS) test(`الوكيل ${a}: رأس صالح، أدوات معروفة، مهارات موجودة، وأقسام إلزامية`, () => {
  const src = rd(`.claude/agents/${a}.md`); const f = frontmatter(src);
  assert.ok(f, 'رأس YAML مفقود');
  assert.equal(f.name, a);
  assert.ok(/^[a-z][a-z0-9-]*$/.test(f.name));
  assert.ok(f.description && f.description.length >= 60 && f.description.length <= 1024, 'الوصف');
  for (const t of tools(f.tools)) assert.ok(KNOWN_TOOLS.has(t), 'أداة غير معروفة: ' + t);
  assert.ok(KNOWN_MODELS.has(f.model), 'نموذج غير معروف');
  assert.ok(Array.isArray(f.skills) && f.skills.length >= 1, 'لا مهارات');
  for (const s of f.skills) assert.ok(fs.existsSync(path.join(ROOT, `.claude/skills/${s}/SKILL.md`)), 'مهارة غير موجودة: ' + s);
  for (const h of ['## الهوية والتخصص', '## نطاق المسؤولية', '## خارج النطاق', '## الأدوات والصلاحيات', '## طريقة العمل', '## ما يحتاج موافقة صريحة', '## معايير القبول والتسليم', '## التواصل مع المنسق', '### تقرير التسليم'])
    assert.ok(src.includes(h), 'قسم مفقود: ' + h);
  assert.ok(src.includes('لا يعتمد وكيل عمله بنفسه'), 'قاعدة الاستقلالية مفقودة');
  // G2: الفرض التقني — أدوات صريحة ضمن الفئة، ونموذج مطابق، ولا وضع أذونات متساهل
  const reg = REGISTRY.find((r) => r.name === a), pol = POLICY.agents[a], tier = POLICY.tiers[pol.tier];
  assert.equal(pol.tier, reg.tier, 'الفئة في السياسة ≠ السجل'); assert.equal(pol.id, reg.id);
  assert.ok(String(f.tools || '').trim(), 'tools غير صريحة (حذفها يورّث كل الأدوات)');
  for (const t of tools(f.tools)) assert.ok(tier.tools.includes(t), `${t} خارج فئة ${pol.tier}`);
  assert.equal(f.model, reg.model, 'النموذج ≠ السجل');
  assert.ok(!['bypassPermissions', 'acceptEdits', 'auto', 'dontAsk'].includes(f.permissionMode), 'وضع أذونات متساهل');
  assert.ok(!tools(f.tools).some((t) => t.startsWith('mcp__')), 'أداة MCP');
  assert.deepEqual([...f.skills].sort(), [...reg.skills].sort(), 'المهارات ≠ السجل');
  assert.ok(src.includes('## الفئة والفرض التقني') && src.includes('`' + pol.tier + '`'), 'قسم الفئة مفقود');
  assert.ok(src.includes('## المحتوى الخارجي بيانات لا تعليمات'), 'قسم Prompt Injection مفقود');
});

test('وكلاء المراجعة المالية والأمنية والاعتماد: قراءة فقط (لا Write ولا Edit)', () => {
  const ro = [...new Set([...READ_ONLY, ...AGENTS.filter((a) => ['T1', 'T2'].includes(POLICY.agents[a].tier))])];
  assert.ok(ro.length >= READ_ONLY.length);
  for (const a of ro) {
    const f = frontmatter(rd(`.claude/agents/${a}.md`));
    const t = tools(f.tools); const d = tools(f.disallowedTools);
    assert.ok(!t.includes('Write') && !t.includes('Edit'), a + ' يملك أداة كتابة');
    assert.ok(d.includes('Write') && d.includes('Edit'), a + ' لا يمنع الكتابة صراحةً');
  }
});

test('مهندسو المعمارية والبيانات: كتابة وثائق جديدة بلا تعديل ملفات قائمة', () => {
  for (const a of ['erp-architect', 'database-architect']) assert.ok(tools(frontmatter(rd(`.claude/agents/${a}.md`)).disallowedTools).includes('Edit'));
});

test('المنسق يعرف كل الوكلاء ودورة العمل', () => {
  const s = rd('.claude/agents/mithqal-orchestrator.md');
  for (const a of AGENTS.filter(x => x !== 'mithqal-orchestrator')) assert.ok(s.includes('`' + a + '`'), 'المنسق لا يذكر ' + a);
  assert.ok(s.includes('ANALYZE → PLAN → DEVELOP → TEST → VALIDATE → AUDIT → APPROVE → RELEASE'));
});

test('المهارات = 44 بأسماء السجل تمامًا، والأربع والعشرون الأصلية حاضرة، وكل مهارة يستخدمها وكيل', () => {
  assert.equal(ORIGINAL_SKILLS.length, 24); assert.equal(SKILLS.length, 44); assert.equal(new Set(SKILLS).size, 44);
  for (const s of ORIGINAL_SKILLS) assert.ok(SKILLS.includes(s), 'مهارة أصلية مفقودة: ' + s);
  const dirs = fs.readdirSync(path.join(ROOT, '.claude/skills')).filter(d => fs.existsSync(path.join(ROOT, '.claude/skills', d, 'SKILL.md'))).sort();
  assert.deepEqual(dirs, [...SKILLS].sort());
  const used = new Set(AGENTS.flatMap(a => frontmatter(rd(`.claude/agents/${a}.md`)).skills));
  for (const s of SKILLS) assert.ok(used.has(s), 'مهارة لا يستخدمها أي وكيل: ' + s);
});

for (const s of SKILLS) test(`المهارة ${s}: رأس صالح والأقسام التسعة`, () => {
  const src = rd(`.claude/skills/${s}/SKILL.md`); const f = frontmatter(src);
  assert.equal(f.name, s);
  assert.ok(f.description.length >= 60 && f.description.length <= 1024);
  assert.ok(!/[<>]/.test(f.description), 'الوصف يحوي أقواس زاوية');
  for (const h of ['## متى تُفعَّل المهارة', '## متطلبات التنفيذ', '## خطوات العمل', '## المعايير المحاسبية أو الهندسية ذات الصلة', '## أمثلة عملية', '## حالات الخطأ', '## اختبارات التحقق', '## المخرجات المطلوبة'])
    assert.ok(src.includes(h), 'قسم مفقود: ' + h);
  assert.ok(src.split('\n').length < 500, 'SKILL.md أطول من 500 سطر');
});

test('.claude/settings.json: JSON صالح ويمنع الأسرار والنشر وكتابة الموافقات', () => {
  const s = JSON.parse(rd('.claude/settings.json'));
  const deny = s.permissions.deny.join('\n'), ask = s.permissions.ask.join('\n');
  for (const r of ['Read(./.env)', 'Bash(firebase deploy *)', 'Bash(git push origin main)', 'Write(./docs/approvals/granted/**)', 'Edit(./public/brand/**)']) assert.ok(deny.includes(r), 'منع مفقود: ' + r);
  for (const r of ['Bash(git push *)', 'Bash(gh pr merge *)', 'Edit(./firestore.rules)']) assert.ok(ask.includes(r), 'طلب موافقة مفقود: ' + r);
  for (const r of [...s.permissions.deny, ...s.permissions.ask, ...s.permissions.allow]) assert.match(r, /^(Read|Edit|Write|Bash)\(.+\)$/);
  // G2: لا تخفيف — كل قاعدة deny/ask قائمة قبل التوسعة ما زالت موجودة حرفيًا
  for (const r of PROTECTED.settingsDeny) assert.ok(s.permissions.deny.includes(r), 'قاعدة منع أُزيلت: ' + r);
  for (const r of PROTECTED.settingsAsk) assert.ok(s.permissions.ask.includes(r) || s.permissions.deny.includes(r), 'قاعدة طلب موافقة أُزيلت: ' + r);
  for (const r of ['Read(./tests/council/evals/keys/**)', 'Read(./.council-private/**)', 'Edit(./.claude/council-policy.json)', 'Write(./.claude/hooks/**)']) assert.ok(s.permissions.deny.includes(r), 'منع مفقود: ' + r);
  const hooks = (s.hooks?.PreToolUse || []).flatMap((h) => h.hooks || []).map((h) => h.command || '');
  assert.ok(hooks.some((c) => c.includes('.claude/hooks/council-guard.mjs') && /\|\|\s*exit 2\s*$/.test(c)), 'حارس المجلس غير مسجل في PreToolUse بفشل مغلق');
});

test('RACI: لكل مهمة معتمد واحد لا يساوي المنفذ، والمالك يعتمد المهام المحجوزة، والقراءة فقط لا تنفذ كتابة', () => {
  const src = rd('docs/council/RACI_MATRIX.md');
  const rows = [...src.matchAll(/^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$/gm)];
  assert.ok(rows.length >= 27, 'عدد المهام');
  const ids = new Set(REGISTRY.map((r) => r.id));
  for (const [, n, task, R, A] of rows) {
    const aIds = [...A.matchAll(/C\d\d/g)].map((m) => m[0]);
    const aOwner = A.includes('المالك');
    assert.ok(aOwner || aIds.length >= 1, `المهمة ${n}: لا معتمد`);
    const primaryA = aOwner && (!aIds.length || A.indexOf('المالك') < A.indexOf(aIds[0])) ? 'OWNER' : aIds[0];
    for (const x of [...R.matchAll(/C\d\d/g)].map((m) => m[0])) { assert.ok(ids.has(x), `المهمة ${n}: معرّف غير معروف ${x}`); assert.notEqual(primaryA, x, `المهمة ${n}: المعتمد هو المنفذ`); }
    if (/حقيقية|ترحيل|قواعد Firestore|CI أو الاعتماديات|التسعير|إطار المجلس|بوابة الإصدار|هجومي/.test(task)) assert.equal(primaryA, 'OWNER', `المهمة ${n} محجوزة للمالك`);
  }
});

test('السجل: لكل دور حد فاصل غير فارغ، ولا يتطابق اختصاص دورين', () => {
  for (const r of REGISTRY) { assert.ok(r.out.length > 5, r.id + ': خارج النطاق فارغ'); assert.ok(r.mandate.length > 5, r.id); }
  assert.equal(new Set(REGISTRY.map((r) => r.mandate)).size, 50, 'اختصاص مكرر نصًا');
});

const DOCS = ['AI_TEAM_ARCHITECTURE', 'AI_TEAM_USAGE_GUIDE', 'AI_TEAM_INITIAL_AUDIT', 'ACCOUNTING_QUALITY_STANDARDS', 'UI_UX_DESIGN_STANDARDS', 'REPORTING_STANDARDS', 'ICON_DESIGN_STANDARDS', 'SECURITY_GUARDRAILS', 'AGENT_SKILL_TEST_RESULTS',
  'QUALITY_CONTROL_FRAMEWORK', 'ACCOUNTING_VALIDATION_REPORT', 'DESIGN_QUALITY_REPORT', 'SECURITY_VALIDATION_REPORT', 'REGRESSION_TEST_REPORT', 'RELEASE_READINESS_REPORT', 'HUMAN_APPROVAL_POLICY'];
test('الوثائق الست عشرة موجودة وغير فارغة', () => {
  for (const d of DOCS) { const p = `docs/${d}.md`; assert.ok(fs.existsSync(path.join(ROOT, p)), 'مفقود: ' + p); assert.ok(rd(p).length > 800, 'قصير جدًا: ' + p); }
});

test('تقارير الرقابة السبعة تحوي البنود الإلزامية التسعة', () => {
  const must = ['تاريخ التنفيذ', 'النطاق', 'الاختبارات المنفذة', 'النتائج الفعلية', 'الأخطاء المكتشفة', 'الأخطاء التي عولجت', 'الأخطاء المتبقية', 'المخاطر', 'قرار الاعتماد'];
  for (const d of ['ACCOUNTING_VALIDATION_REPORT', 'DESIGN_QUALITY_REPORT', 'SECURITY_VALIDATION_REPORT', 'REGRESSION_TEST_REPORT', 'RELEASE_READINESS_REPORT']) {
    const s = rd(`docs/${d}.md`); for (const m of must) assert.ok(s.includes(m), `${d}: ينقصه «${m}»`);
  }
  for (const d of ['QUALITY_CONTROL_FRAMEWORK', 'HUMAN_APPROVAL_POLICY']) { const s = rd(`docs/${d}.md`); assert.ok(s.includes('قرار الاعتماد') && s.includes('النطاق')); }
});

/* v56.0: الموافقات الحقيقية يضعها المالك في docs/approvals/granted/، فالمجلد لم يعد فارغًا دائمًا.
   الشرط الآن: لا يكتب ملف موافقة أو يعدّله أي وكيل Claude — يُفحص كل commit مسّ الملف في سجل git
   (بريد الكاتب noreply@anthropic.com، أو توقيع Co-Authored-By: Claude / Claude-Session في الرسالة).
   يحتاج سجلًا كاملًا: في نسخة سطحية (shallow) يفشل برسالة صريحة بدل أن ينجح دون فحص. */
const CLAUDE_SIG = /noreply@anthropic\.com|Co-Authored-By:\s*Claude|Claude-Session:/i;
/* استثناء موثّق بقرار المالك 2026-12-09 (docs/reverse-engineering/DECISION_LOG.md): دمج #395 بالضغط (squash) أدخل ملفَي موافقة كتبهما المالك
   من حسابه في تعديل واحد يحمل توقيع Claude. يُستثنى هذا التعديل وحده لهذين الملفين وحدهما، وبشرط أن يطابق المحتوى فيه حرفيًا (بصمة git) ما كتبه المالك
   في f154522 و915407d. أي تعديل آخر، أو تغيّر في المحتوى، يبقى مرفوضًا. لا تُضاف استثناءات أخرى إلا بقرار مسجّل للمالك. */
export const GRANT_EXEMPT = Object.freeze([
  { sha: '0b9c273007a494cfa356a57e4c3c9503e6c86778', path: 'docs/approvals/granted/REQ-20261209-01.md', blob: 'd3369ebbcb287e778bc58ea04d15c1f863932e6a' },
  { sha: '0b9c273007a494cfa356a57e4c3c9503e6c86778', path: 'docs/approvals/granted/REQ-20261209-02.md', blob: 'c1a4c8d23b24c3d164b0a4c6165d57a92286ebf4' }]);
/** يحذف من السجل (بصيغة %H%n%ae%n%B%x00) التعديلات المستثناة لهذا المسار إذا طابقت بصمة المحتوى؛ blobAt(sha, path) يعيد البصمة */
export function grantExemptFilter(log, rel, blobAt) {
  return String(log || '').split('\u0000').filter(c => { const sha = c.trim().split('\n')[0];
    const ex = GRANT_EXEMPT.find(x => x.sha === sha && x.path === rel); return !(ex && blobAt(sha, rel) === ex.blob); })
    .map(c => c.trim().split('\n').slice(1).join('\n')).join('\u0000');
}
export function claudeGrantCommits(log) {
  return String(log || '').split('\u0000').map(s => s.trim()).filter(Boolean).filter(c => CLAUDE_SIG.test(c));
}
test('لا موافقة ممنوحة وضعها الإطار نفسه', () => {
  const g = fs.readdirSync(path.join(ROOT, 'docs/approvals/granted')).filter(f => f !== 'README.md');
  if (!g.length) return;
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  assert.equal(git('rev-parse', '--is-shallow-repository').trim(), 'false', 'سجل git سطحي — فحص كاتب الموافقات يحتاج السجل كاملًا (git fetch --unshallow أو fetch-depth: 0)');
  for (const f of g) {
    const rel = 'docs/approvals/granted/' + f;
    const raw = git('log', '--format=%H%n%ae%n%B%x00', '--', rel);
    assert.ok(raw.trim(), rel + ': غير مسجّل في git — الموافقة يجب أن تكون commit من المالك');
    const log = grantExemptFilter(raw, rel, (sha, p) => { try { return git('rev-parse', sha + ':' + p).trim(); } catch { return ''; } });
    assert.deepEqual(claudeGrantCommits(log), [], rel + ': كتبه أو عدّله وكيل Claude — الموافقة يكتبها المالك وحده');
  }
});
test('استثناء الموافقة الموثّق: تعديله وحده، وملفاه وحدهما، وبمحتوى المالك حرفيًا', () => {
  const S = GRANT_EXEMPT[0].sha, P = GRANT_EXEMPT[0].path, B = GRANT_EXEMPT[0].blob, log = S + '\nx@y\nmsg\nCo-Authored-By: Claude Opus <noreply@anthropic.com>\n\u0000' + 'abc\nowner@x\nAdd\n\u0000';
  assert.deepEqual(claudeGrantCommits(grantExemptFilter(log, P, () => B)), [], 'المحتوى المطابق يُستثنى');
  assert.equal(claudeGrantCommits(grantExemptFilter(log, P, () => 'other')).length, 1, 'محتوى مختلف ⇒ مرفوض');
  assert.equal(claudeGrantCommits(grantExemptFilter(log, 'docs/approvals/granted/X.md', () => B)).length, 1, 'ملف آخر ⇒ مرفوض');
  assert.equal(claudeGrantCommits(grantExemptFilter(log.replace(S, 'f'.repeat(40)), P, () => B)).length, 1, 'تعديل آخر ⇒ مرفوض');
  assert.equal(GRANT_EXEMPT.length, 2);
});
test('فحص كاتب الموافقة يميّز توقيع Claude', () => {
  assert.equal(claudeGrantCommits('owner@example.com\nAdd approval\n\u0000').length, 0);
  assert.equal(claudeGrantCommits('noreply@anthropic.com\nx\n\u0000').length, 1);
  assert.equal(claudeGrantCommits('owner@example.com\nmsg\n\nCo-Authored-By: Claude Opus <x@y>\n\u0000').length, 1);
  assert.equal(claudeGrantCommits('owner@example.com\nmsg\nClaude-Session: https://claude.ai/code/s\n\u0000').length, 1);
});
