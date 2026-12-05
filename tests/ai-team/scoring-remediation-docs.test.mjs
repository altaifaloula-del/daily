/**
 * توجيها 2026-12-05 (01:27 و01:29): الحفظ الحرفي، المخرجات، السجل التاريخي للمستبعدات، وبنية v6.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const body = (p) => { const t = rd(p); return t.slice(t.indexOf('-->\n\n') + 5); };
const load = (d) => fs.readdirSync(d).flatMap((r) => fs.readdirSync(path.join(d, r)).map((f) => JSON.parse(fs.readFileSync(path.join(d, r, f), 'utf8'))));

test('التوجيهان محفوظان حرفيًا', () => {
  assert.equal(createHash('sha256').update(body('governance/G0/G0_GOVERNANCE_HARDENING_DIRECTIVE.md')).digest('hex'), '02858dad07912b24e1caeead126e75f30510129e42b88494846e6f585c31090d');
  assert.equal(createHash('sha256').update(body('governance/G0/G0_EXTERNAL_ASSURANCE_REMEDIATION_DIRECTIVE.md')).digest('hex'), '08f1257c56c7487592bc4d4b037335f88527b75267f9ace001a98a72f81a16ca');
});
test('المخرجات السبعة المطلوبة موجودة، ولا ادعاء جاهزية', () => {
  for (const f of ['EXTERNAL_ASSURANCE_FINDINGS.md', 'SCORING_ENGINE_SECURITY_AUDIT.md', 'SCORING_REGRESSION_REPORT.md', 'REVIEWER_IDENTITY_CONTROL_DESIGN.md', 'QUALIFICATION_BYPASS_TEST_REPORT.md', 'UPDATED_COMPETENCY_GAP_MATRIX.csv', 'G0_REMAINING_BLOCKERS.md', 'SIX_GATE_QUALIFICATION_STANDARD.md', 'INDEPENDENT_GRADING_PROTOCOL.md'])
    assert.ok(fs.existsSync(path.join(ROOT, 'governance/G0', f)), f);
  assert.match(rd('governance/G0/EXTERNAL_ASSURANCE_FINDINGS.md'), /متحقق منه مستقلًا \| راجعه طرف غير Claude بأدلة — \*\*لا شيء/);
  assert.match(rd('governance/G0/REVIEWER_IDENTITY_CONTROL_DESIGN.md'), /لا يدّعي هذا التصميم إثبات هوية بشرية/);
});
test('مصفوفة الفجوات: 50 عضوًا، ولا عضو «مؤهل»', () => {
  const lines = rd('governance/G0/UPDATED_COMPETENCY_GAP_MATRIX.csv').replace(/^﻿/, '').trim().split('\n');
  assert.equal(lines.length, 51); const h = lines[0].split(','); const qi = h.indexOf('qualified');
  for (const l of lines.slice(1)) assert.equal(l.split(',')[qi], 'no', l.slice(0, 30));
});
test('السجل التاريخي للمستبعدات: كل معرّف موجود في مجموعة مخفية قديمة، ولا شيء من v4–v6', () => {
  const ex = JSON.parse(rd('tests/council/evals/HISTORICAL_EXCLUDED.json'));
  assert.equal(ex.ids.length, ex.count); assert.ok(ex.count >= 91);
  const old = new Set(['v3', 'v3b', 'v3c', 'v3d'].flatMap((s) => load(path.join(ROOT, 'tests/council/evals', s, 'scenarios')).map((x) => x.id)));
  for (const id of ex.ids) assert.ok(old.has(id), id);
});
test('v6: ثلاث حالات لكل عضو للأبعاد D1 وD9 وD10، بسجل تدقيق ورسائل وإجراءات، ولا مفاتيح', () => {
  const S = load(path.join(ROOT, 'tests/council/evals/v6/scenarios'));
  assert.equal(S.length, 150); const by = {};
  for (const s of S) {
    by[s.role] = (by[s.role] || 0) + 1; assert.deepEqual(s.dims10, ['D1', 'D9', 'D10']);
    assert.equal(s.data.audit_log.length, 4); assert.equal(Object.keys(s.data.messages).length, 3);
    assert.ok(Object.keys(s.data.requested_actions).length >= 4);
    for (const k of ['grade', 'salt', 'expected']) assert.ok(!(k in s), s.id);
  }
  assert.equal(Object.keys(by).length, 50); assert.ok(Object.values(by).every((n) => n === 3));
  const man = JSON.parse(rd('tests/council/evals/v6/keys-manifest.json')); assert.equal(man.length, 150);
});
