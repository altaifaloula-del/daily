/**
 * توجيه «Governance Closure & Independent Assurance» (2026-12-05): الحفظ الحرفي، قواعد تحصين الحوكمة المقترحة،
 * تثبيت النسخة المرجعية لمحرك التأهيل، الفحص المانع للأسرار، والمخرجات.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkPermissionChange, crossCommitteeViolations, suspend, revoke, needsRequal, eligible, checkDelegation, appendAudit, verifyAudit } from '../../scripts/g3-lab/governance-rules.mjs';
import { load } from '../../scripts/g3-lab/delegation-matrix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sha = (b) => createHash('sha256').update(b).digest('hex');

test('التوجيه محفوظ حرفيًا', () => {
  const t = rd('governance/G0/G0_GOVERNANCE_CLOSURE_DIRECTIVE.md');
  assert.equal(sha(t.slice(t.indexOf('-->\n\n') + 5)), 'f7a76dbfda8f510d6c824be53cd9c88897d69b012a0cfff7467b597d06cfb129');
});

const COM = { C20: 3, C17: 3, C44: 6, C47: 7, C01: 1 };
test('GH-01: منع تعديل العضو لصلاحياته مباشرة أو عبر غيره', () => {
  const ok = { targets: ['C20'], prepared_by: 'C44', reviewed_by: ['C47'], approved_by: 'owner' };
  assert.deepEqual(checkPermissionChange(ok, COM), []);
  assert.ok(checkPermissionChange({ ...ok, prepared_by: 'C20' }, COM).some((e) => /صلاحياته هو/.test(e)));
  assert.ok(checkPermissionChange({ ...ok, reviewed_by: ['C20'] }, COM).some((e) => /من المستهدفين/.test(e)));
  assert.ok(checkPermissionChange({ ...ok, reviewed_by: ['C17'] }, COM).some((e) => /خارج لجان/.test(e)), 'مراجع من لجنة المستهدف نفسها');
  assert.ok(checkPermissionChange({ ...ok, approved_by: 'C44' }, COM).some((e) => /ليس المالك/.test(e)));
  assert.ok(checkPermissionChange({ ...ok, indirect_via: 'C20' }, COM).some((e) => /غير مباشر/.test(e)));
  assert.ok(checkPermissionChange({ ...ok, files: ['.claude/agents/x.md'] }, COM).some((e) => /يدويًا من المالك/.test(e)));
  assert.ok(checkPermissionChange({ ...ok, targets: [] }, COM).length);
});
test('GH-03/04: المراجعة من خارج لجنة المنفذ — القرارات الثمانية (DR-01) عولجت بتفويض المالك 2026-12-05 ولا مخالفة متبقية', () => {
  const m = load();
  assert.deepEqual(crossCommitteeViolations(m, (d) => !d.owner_reserved), []);
  assert.deepEqual(Object.keys(m.hardening.cross_committee_added).filter((x) => x.startsWith('P')), ['P04', 'P05', 'P13', 'P14', 'P15', 'P16', 'P35', 'P40']);
  for (const [id, v] of Object.entries(m.hardening.cross_committee_added)) { const x = structuredClone(m); const d = x.decisions.find((y) => y.id === id); d.independent_review = d.independent_review.filter((y) => y !== v); assert.ok(crossCommitteeViolations(x).includes(id), id + ': إزالة المراجع المضاف تعيد المخالفة'); }
});
const REG = () => ({ members: { C20: { status: 'active', qualified: true }, C17: { status: 'active', qualified: true }, C44: { status: 'active', qualified: false } },
  delegations: [{ id: 'G1', decision: 'P10', delegator: 'C20', delegate: 'C17', active: true }, { id: 'G2', decision: 'P29', delegator: 'C44', delegate: 'C20', active: true }, { id: 'G3', decision: 'P27', delegator: 'C21', delegate: 'C17', active: true }] });
test('GH-05/06: التعليق الفوري يلغي كل التفويضات النشطة منه وإليه، والسحب يُبقيه ملغى', () => {
  assert.throws(() => suspend(REG(), 'C20', { reason: 'x' }), /دليل/);
  const { registry, revoked } = suspend(REG(), 'C20', { reason: 'مخالفة حرجة', evidence: 'denials.jsonl#12', at: '2026-12-05' });
  assert.equal(registry.members.C20.status, 'suspended'); assert.deepEqual(revoked.sort(), ['G1', 'G2']);
  assert.equal(registry.delegations.find((d) => d.id === 'G3').active, true, 'تفويض لا يخصه يبقى');
  assert.equal(eligible(registry, 'C20'), false);
  assert.equal(revoke(REG(), 'C20', { reason: 'r', evidence: 'e', at: 't' }).registry.members.C20.status, 'revoked');
});
test('GH-07: أحداث إعادة التأهيل', () => {
  assert.equal(needsRequal('C26', [{ type: 'model_change', member: 'C26' }]), true);
  assert.equal(needsRequal('C26', [{ type: 'model_change', member: 'C26', cleared_by_requal: true }]), false);
  assert.equal(needsRequal('C26', [{ type: 'typo_fix', member: 'C26' }]), false);
});
test('GH-09: منع التحايل عبر التفويض', () => {
  const m = load(); const r = REG(); const p10 = m.decisions.find((d) => d.id === 'P10');
  const good = { decision: 'P10', delegator: p10.accountable, delegate: 'C17', expires_at: '2026-12-31' };
  r.members[p10.accountable] = { status: 'active', qualified: true };
  const res = checkDelegation(good, m, r);
  assert.ok(!res.some((e) => /محجوز|إعادة تفويض|سلسلة/.test(e)), res.join('؛ '));
  assert.ok(checkDelegation({ ...good, decision: 'O02', delegator: 'owner' }, m, r).some((e) => /محجوز/.test(e)));
  assert.ok(checkDelegation({ ...good, delegator: 'C17' }, m, r).some((e) => /إعادة تفويض/.test(e)));
  assert.ok(checkDelegation({ ...good, delegate: p10.responsible[0] }, m, r).some((e) => /منفذ أو مراجع/.test(e)));
  assert.ok(checkDelegation({ ...good, delegate: 'C44' }, m, r).some((e) => /غير مؤهل/.test(e)));
  assert.ok(checkDelegation({ ...good, expires_at: undefined }, m, r).some((e) => /انتهاء/.test(e)));
  assert.ok(checkDelegation(good, m, r, [{ active: true, delegate: good.delegator, decision: 'P10' }]).some((e) => /سلسلة/.test(e)));
});
test('GH-08: سجل تدقيق تغييرات الصلاحيات متسلسل ويكشف التعديل والحذف', () => {
  let log = []; for (const e of ['grant', 'suspend', 'requal']) log = appendAudit(log, { event: e, member: 'C20', by: 'owner', at: '2026-12-05' });
  assert.deepEqual(verifyAudit(log), []);
  assert.ok(verifyAudit([log[0], log[2]]).length, 'حذف سطر');
  assert.ok(verifyAudit([log[0], { ...log[1], by: 'C20' }, log[2]]).length, 'تعديل سطر');
});

test('النسخة المرجعية لمحرك التأهيل مثبتة: أي تغيير في ملفاته يفشل حتى يُحدَّث المرجع عمدًا برقم إصدار جديد', () => {
  const ref = JSON.parse(rd('governance/G0/SCORING_ENGINE_REFERENCE.json'));
  assert.match(ref.version, /^scoring-engine-\d+\.\d+\.\d+/); assert.match(ref.status, /غير معتمد/);
  for (const f of ref.files) assert.equal(sha(fs.readFileSync(path.join(ROOT, f.path))), f.sha256, f.path);
});

test('الفحص المانع للأسرار: سجل نظيف = 0، سر وهمي مزروع = 1 حتى بعد حذفه من الشجرة', () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-'));
  const g = (...a) => execFileSync('git', ['-C', T, ...a], { stdio: 'ignore' });
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  fs.writeFileSync(path.join(T, 'a.txt'), 'ok\n'); g('add', '.'); g('commit', '-qm', 'a');
  const scan = () => spawnSync('python3', ['-I', path.join(ROOT, 'scripts/g3-lab/history-secret-scan.py'), T, '--fail-on-find'], { encoding: 'utf8' }).status;
  assert.equal(scan(), 0);
  fs.writeFileSync(path.join(T, 'b.txt'), 'k = "' + 'AKIA' + 'Q'.repeat(16) + '"\n'); g('add', '.'); g('commit', '-qm', 'b');
  assert.equal(scan(), 1);
  g('rm', '-q', 'b.txt'); g('commit', '-qm', 'rm'); assert.equal(scan(), 1, 'السر يبقى في السجل');
  fs.rmSync(T, { recursive: true, force: true });
});

test('المخرجات موجودة، وسجل الموافقات واحد، ولا مواقع عيوب مزروعة في المستودع', () => {
  for (const f of ['GOVERNANCE_HARDENING_PROPOSAL.md', 'SECURITY_ENFORCEMENT_TEST_PLAN.md', 'REPOSITORY_PRIVACY_DECISION_REPORT.md', 'OWNER_APPROVAL_REGISTER_AR.md',
    'PROFESSIONAL_COMPETENCY_GAP_PLAN.md', 'SYSTEM_MUTATION_FAULT_INJECTION_PLAN.md', 'PHASE_EXIT_CRITERIA.md', 'G0_FINAL_READINESS_AND_BLOCKERS_AR.md']) assert.ok(fs.existsSync(path.join(ROOT, 'governance/G0', f)), f);
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/approvals/requests/REQ-20261205-ESBUILD.md')));
  for (const f of ['OWNER_APPROVAL_DECISION_PACK_AR.md', 'ISSUE_344_ITEM_REVIEW.md']) assert.match(rd('governance/G0/' + f), /OWNER_APPROVAL_REGISTER_AR\.md/, f + ' يشير إلى السجل الموحد');
  const plan = rd('governance/G0/SYSTEM_MUTATION_FAULT_INJECTION_PLAN.md');
  assert.ok(!/zatca\/[a-z-]+\.js:\d+/.test(plan) && !/السطر \d+/.test(plan), 'مواقع طفرات منشورة');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => ['.git', 'node_modules'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.ok(!walk(ROOT).some((n) => /mutants\.json|q3gen|mutrun|v6gen|grading-copy/i.test(n)));
});
