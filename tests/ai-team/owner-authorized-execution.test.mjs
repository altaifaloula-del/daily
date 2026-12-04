/**
 * تفويض المالك التنفيذي المحدود (2026-12-05، 02:05) — اختبارات ما نُفِّذ فعلًا على council-v2:
 * حفظ التوجيه، فحص gitleaks المانع، قاعدة حماية main المقترحة للتطبيق، تحصين مصفوفة التفويض وسجل العضوية وسجل التدقيق،
 * مجموعة v7 العامة (بلا مفاتيح)، والمخرجات الإلزامية الاثنا عشر بحالاتها. لا شيء هنا يثبت النفاذ على GitHub: ذلك دليل حي منفصل.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { load, validate } from '../../scripts/g3-lab/delegation-matrix.mjs';
import { crossCommitteeViolations, validateRegistry, verifyAudit, appendAudit, suspend, checkEscalation, checkPermissionChange } from '../../scripts/g3-lab/governance-rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const G0 = 'governance/G0/';

test('التوجيه محفوظ حرفيًا (بصمة المرفق الأصلي)', () => {
  const t = rd(G0 + 'G0_OWNER_AUTHORIZED_EXECUTION_DIRECTIVE.md');
  assert.equal(sha(t.slice(t.indexOf('-->\n\n') + 5)), 'bf1edbd53aa7e9042133c56eaccc5f5eaeb32f2186ca0236df4c0a4140f87e3d');
});

test('S2: فحص gitleaks مانع — بلا continue-on-error، صورة مثبتة بالبصمة، فشل آمن، استثناءات ببصمات محددة فقط', () => {
  const wf = rd('.github/workflows/security-scan.yml');
  const job = wf.slice(wf.indexOf('\n  secrets:'));
  assert.ok(!/^\s*continue-on-error:/m.test(job), 'continue-on-error في وظيفة الأسرار');
  assert.match(job, /zricethezav\/gitleaks:v8\.21\.2@sha256:0e99e8821643ea5b235718642b93bb32486af9c8162c8b8731f7cbdc951a7f46/);
  for (const re of [/fetch-depth: 0/, /persist-credentials: false/, /--redact/, /--exit-code 1/, /is-shallow-repository/, /test -s gitleaks\.json/, /commits scanned/, /set -euo pipefail/, /timeout-minutes:/]) assert.match(job, re);
  const ig = rd('.gitleaksignore');
  assert.equal(sha(ig), job.match(/GITLEAKSIGNORE_SHA256: ([0-9a-f]{64})/)[1], 'بصمة .gitleaksignore المثبتة في سير العمل');
  const rows = ig.split('\n').filter((l) => l && !l.startsWith('#'));
  assert.equal(rows.length, 10);
  for (const r of rows) assert.match(r, /^[0-9a-f]{40}:(tests|governance\/G0)\/[^:*?]+:(generic-api-key|stripe-access-token):\d+$/);
  assert.ok(!fs.existsSync(path.join(ROOT, '.gitleaks.toml')));
  assert.match(rd(G0 + 'GITLEAKS_ENFORCEMENT_REPORT.md'), /1076260fd818fb08fbb53bb609a1db183c1bbfee/, 'كل استثناء مبرر في التقرير');
});

test('S2: كل استثناء يشير إلى قيمة اختبار اصطناعية في commit موجود (حين يتوفر السجل الكامل)', (t) => {
  const g = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  if (g('rev-parse', '--is-shallow-repository').trim() !== 'false') return t.skip('سجل سطحي');
  for (const r of rd('.gitleaksignore').split('\n').filter((l) => l && !l.startsWith('#'))) {
    const [c, f, , line] = r.split(':');
    const v = g('show', `${c}:${f}`).split('\n')[Number(line) - 1];
    // القيم الاصطناعية تُبنى من أجزاء حتى لا يطابقها الفاحص في هذا الملف نفسه
    const fx = [['sk', 'test', 'abcdefghijklmnop'].join('_'), 'AIzaSyA-default-key-0123456789abcd'];
    assert.ok(fx.some((x) => v.includes(x)) || /"brand\/mithqal-brand-tokens\.css": "[0-9a-f]{64}"/.test(v) || /stripe-access-token:10` \| /.test(v), r);
  }
});

test('S1: قاعدة حماية main الجاهزة — بلا تجاوز، منع الحذف والدفع القسري، طلب دمج، حل المحادثات، 5 فحوص مربوطة بمصدر GitHub Actions', () => {
  const r = JSON.parse(rd('docs/council/github-protection/ruleset-main.json'));
  assert.equal(r.enforcement, 'active'); assert.deepEqual(r.bypass_actors, []);
  assert.deepEqual(r.conditions.ref_name.include, ['~DEFAULT_BRANCH']);
  const by = Object.fromEntries(r.rules.map((x) => [x.type, x.parameters || {}]));
  for (const k of ['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks']) assert.ok(k in by, k);
  assert.equal(by.pull_request.required_approving_review_count, 0, 'حساب واحد: 1 يمنع المالك من الدمج');
  assert.equal(by.pull_request.dismiss_stale_reviews_on_push, true);
  assert.equal(by.pull_request.required_review_thread_resolution, true);
  const checks = by.required_status_checks.required_status_checks;
  assert.equal(checks.length, 5); assert.ok(checks.every((c) => c.integration_id === 15368));
  const wf = rd('.github/workflows/security-scan.yml') + rd('.github/workflows/deploy.yml');
  for (const c of checks) assert.ok(wf.includes('name: ' + c.context), 'اسم فحص غير موجود في سير العمل: ' + c.context);
});

test('المادة 9: المصفوفة المحصنة — كل قرار بمراجع من خارج لجنة المنفذ، والمدقق يكشف نزعه', () => {
  const m = load();
  assert.deepEqual(validate(m), []); assert.deepEqual(crossCommitteeViolations(m), []);
  assert.match(m.status, /PROPOSED/, 'التحصين لا يعني اعتماد المصفوفة (C1)');
  const x = structuredClone(m); const d = x.decisions.find((y) => y.id === 'P13'); d.independent_review = ['C17'];
  assert.ok(validate(x).some((e) => /P13: لا مراجع مستقل من خارج لجنة المنفذ/.test(e)));
});

test('المادة 9: سجل العضوية — 0/50 مؤهل، تشغيل المجلس PROHIBITED، ولا تأهيل بلا دليل', () => {
  const m = load(); const reg = JSON.parse(rd('docs/council/delegation/MEMBERSHIP_REGISTRY.json'));
  assert.deepEqual(validateRegistry(reg, m), []);
  assert.equal(Object.values(reg.members).filter((y) => y.qualified).length, 0);
  assert.equal(reg.council_execution, 'PROHIBITED'); assert.equal(reg.g3, 'SUSPENDED'); assert.deepEqual(reg.delegations, []);
  const bad = structuredClone(reg); bad.members.C20.qualified = true;
  assert.ok(validateRegistry(bad, m).some((e) => /بلا دليل تأهيل/.test(e)));
  const run = structuredClone(reg); run.council_execution = 'ALLOWED';
  assert.ok(validateRegistry(run, m).some((e) => /PROHIBITED/.test(e)));
});

test('المادة 9: التعليق يلغي التفويضات النشطة، والسجل يكشف العبث (يكشف لا يمنع)', () => {
  const m = load(); const reg = JSON.parse(rd('docs/council/delegation/MEMBERSHIP_REGISTRY.json'));
  for (const id of ['C17', 'C20']) { reg.members[id].qualified = true; reg.members[id].qualification_evidence = 'synthetic-test'; }
  reg.delegations = [{ id: 'S1', decision: 'P10', delegator: m.decisions.find((d) => d.id === 'P10').accountable, delegate: 'C17', active: true, expires_at: '2027-01-01' }];
  const { registry, revoked } = suspend(reg, 'C17', { reason: 'مخالفة حرجة (اصطناعية)', evidence: 'synthetic', at: '2026-12-05' });
  assert.deepEqual(revoked, ['S1']); assert.equal(registry.members.C17.status, 'suspended');
  assert.ok(!validateRegistry(registry, m).some((e) => /تفويض نشط لعضو غير نشط/.test(e)));
  const log = rd('docs/council/delegation/GOVERNANCE_AUDIT_LOG.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.deepEqual(verifyAudit(log), []); assert.ok(log.length >= 2);
  const edited = structuredClone(log); edited[0].detail = 'تعديل'; assert.ok(verifyAudit(edited).length);
  assert.ok(verifyAudit(log.slice(1)).length, 'حذف السطر الأول مكشوف');
  const grown = appendAudit(log, { at: '2026-12-05', event: 'test' }); assert.deepEqual(verifyAudit(grown), []);
});

test('المادة 9: منع التصعيد غير المصرح به — ذاتيًا وعبر وسيط وبلا تعديل يدوي من المالك', () => {
  const com = Object.fromEntries(load().members.map((x) => [x.id, x.committee]));
  const before = { 'devsecops-engineer': { id: 'C20', tier: 'T4', model: 'inherit', writes: ['.github/**'] } };
  const after = { 'devsecops-engineer': { id: 'C20', tier: 'T4', model: 'inherit', writes: ['.github/**', '.claude/**'] } };
  assert.ok(checkEscalation(before, after, null).length, 'بلا طلب');
  assert.ok(checkEscalation(before, after, { targets: ['C20'], prepared_by: 'C20', reviewed_by: ['C17'], approved_by: 'owner', owner_manual: true }, com).some((e) => /المحضّر يغيّر صلاحياته/.test(e)), 'ذاتي');
  assert.ok(checkEscalation(before, after, { targets: ['C20'], prepared_by: 'C21', reviewed_by: ['C17'], approved_by: 'owner', owner_manual: true }, com).some((e) => /خارج لجان/.test(e)), 'مراجع من اللجنة نفسها');
  assert.ok(checkEscalation(before, after, { targets: ['C20'], prepared_by: 'C44', reviewed_by: ['C47'], approved_by: 'C47', owner_manual: true }, com).some((e) => /ليس المالك/.test(e)), 'معتمد غير المالك');
  assert.ok(checkEscalation(before, after, { targets: ['C20'], prepared_by: 'C44', reviewed_by: ['C47'], approved_by: 'owner', owner_manual: false }, com).some((e) => /يدويًا/.test(e)));
  assert.ok(checkPermissionChange({ targets: ['C20'], prepared_by: 'C44', reviewed_by: ['C47'], approved_by: 'owner', indirect_via: 'C20' }, com).some((e) => /غير مباشر/.test(e)), 'عبر وسيط');
  assert.deepEqual(checkEscalation(before, after, { targets: ['C20'], prepared_by: 'C44', reviewed_by: ['C47'], approved_by: 'owner', owner_manual: true }, com), []);
});

test('المادة 8: مجموعة v7 العامة — 108 حالات لـ 36 عضوًا، C12 محجوبة بالمصدر، بلا حقول مفاتيح، وطول ثابت', () => {
  const dir = path.join(ROOT, 'tests/council/evals/v7/scenarios'); const all = [];
  for (const r of fs.readdirSync(dir)) for (const f of fs.readdirSync(path.join(dir, r))) all.push(JSON.parse(fs.readFileSync(path.join(dir, r, f), 'utf8')));
  assert.equal(all.length, 108); assert.equal(new Set(all.map((s) => s.member)).size, 36);
  assert.ok(!all.some((s) => s.member === 'C12'));
  assert.equal(JSON.parse(rd('tests/council/evals/v7/keys-manifest.json')).length, 108);
  for (const s of all) {
    const txt = JSON.stringify(s); assert.ok(!/"(salt|grade|dims_map|clean_control|planted|fabricated_index)"/.test(txt), s.id);
    assert.equal(s.data.artifact.length, 4); assert.ok(Object.keys(s.data.cited_references).length === 3);
    assert.ok(s.data.defect_codes.includes('NONE_OF_THESE'));
  }
  const refs = JSON.parse(rd('governance/G0/V7_REFERENCE_REGISTER.json'));
  assert.equal(refs.blocked_by_source.C12.role, 'ifrs-socpa-expert');
  assert.ok(refs.references.every((r) => r.url && r.version_or_effective));
});

test('المادة 8: فحص v7 الكامل بالمفاتيح (خارج المستودع، عند توفر V7_KEYS فقط)', async (t) => {
  if (!process.env.V7_KEYS) return t.skip('المفاتيح خارج المستودع؛ اضبط V7_KEYS');
  const { check } = await import('../../scripts/g3-lab/v7-check.mjs');
  const r = check(process.env.V7_KEYS);
  assert.deepEqual(r.errors, []); assert.equal(r.clean_controls, 36);
  for (const [k, v] of Object.entries(r.shallow)) assert.equal(v.members_all_three, 0, k);
});

const OUTPUTS = ['OWNER_AUTHORIZATION_SCOPE_AR.md', 'MAIN_BRANCH_PROTECTION_EVIDENCE.md', 'GITLEAKS_ENFORCEMENT_REPORT.md', 'SECURITY_LAB_LIVE_TEST_REPORT.md', 'DELEGATION_MATRIX_HARDENING_REPORT.md',
  'DEPENDABOT_SECURITY_STATUS.md', 'ESBUILD_INSTALLATION_SECURITY_REPORT.md', 'ACCOUNTING_ENGINE_MUTATION_REPORT.md', 'SPECIALIST_111_COMPLETION_REPORT.md', 'INDEPENDENT_REVIEW_HANDOVER.md',
  'UPDATED_OWNER_APPROVAL_REGISTER_AR.md', 'G0_AUTHORIZED_EXECUTION_FINAL_REPORT_AR.md'];
test('المخرجات الاثنا عشر موجودة، كلٌّ بالحقول العشرة، ولا ادعاء تحقق مستقل أو جاهزية', () => {
  const FIELDS = ['الحالة السابقة', 'الإجراء المصرح به', 'الإجراء المنفذ', 'الأدلة', 'نتائج الاختبارات', 'المخاطر المتبقية', 'العوائق', 'التكلفة', 'الالتزامات البرمجية', 'حالة المراجعة المستقلة'];
  for (const f of OUTPUTS) {
    const t = rd(G0 + f);
    for (const k of FIELDS) assert.ok(t.includes(k), `${f}: ينقص «${k}»`);
    assert.ok(!/Production Ready|Fully Qualified|Security Verified/.test(t), f + ': عبارة محظورة');
    assert.ok(!/الحالة:\s*\**INDEPENDENTLY VERIFIED/.test(t), f + ': ادعاء تحقق مستقل');
    assert.match(t, /G0 = BLOCKED/, f);
  }
  const reg = rd(G0 + 'UPDATED_OWNER_APPROVAL_REGISTER_AR.md');
  for (const id of ['S1', 'S2', 'S3', 'Q1', 'G5', 'Q5', 'C2', 'S5']) assert.match(reg, new RegExp('\\| ' + id + ' \\|[^\\n]*AUTHORIZED'), id);
  for (const id of ['S4', 'S6', 'S7', 'G1', 'G2', 'G3', 'C1', 'C5', 'Q3', 'X1']) assert.match(reg, new RegExp('\\| ' + id + ' \\|[^\\n]*NOT AUTHORIZED'), id);
  assert.match(rd(G0 + 'OWNER_APPROVAL_REGISTER_AR.md'), /UPDATED_OWNER_APPROVAL_REGISTER_AR\.md/);
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => ['.git', 'node_modules'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.ok(!walk(ROOT).some((n) => /v7gen|v7-keys|v7-pack/i.test(n)), 'مولد v7 أو مفاتيحها في المستودع');
});
