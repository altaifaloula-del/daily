/**
 * وثائق قرارات المالك (توجيه 2026-12-05): جدول #344 الموحد (17 بندًا بأعمدته السبعة، بلا علامة اعتماد)،
 * ودليل حماية main متسق مع القاعدة الجاهزة (Required approvals = 0 لحساب واحد).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('#344: 17 بندًا في الجدول الموحد، بالأعمدة المطلوبة، ولا بند معلَّم معتمدًا', () => {
  const t = rd('governance/G0/ISSUE_344_ITEM_REVIEW.md');
  const sec = t.split('## الجدول الموحد')[1].split('## كيف تسجّل')[0];
  const head = sec.split('\n').find((l) => l.startsWith('| # |'));
  for (const c of ['نص القرار الأصلي', 'توصية المجلس', 'البدائل', 'المخاطر', 'التكلفة', 'الأثر على مكتسب', 'لماذا يحتاج موافقتك', 'قرارك']) assert.ok(head.includes(c), c);
  const rows = sec.split('\n').filter((l) => /^\| (\d+|R\d) \|/.test(l));
  assert.deepEqual(rows.map((l) => l.split('|')[1].trim()), ['1', '2', '3', '4', '5', '6', '8', '10', '11', '12', '13', '14', 'R1', 'R2', 'R3', 'R4', 'R5']);
  for (const r of rows) { assert.equal(r.split('|').length - 2, 9, r.slice(0, 20)); assert.ok(!/[☑☒✅]/.test(r), 'علامة اعتماد: ' + r.slice(0, 20)); }
});

test('حماية main: القاعدة الجاهزة والدليل يشترطان approvals = 0 (حساب واحد) وأربعة فحوص بأسمائها', () => {
  const j = JSON.parse(rd('docs/council/github-protection/ruleset-main.json'));
  assert.equal(j.rules.find((r) => r.type === 'pull_request').parameters.required_approving_review_count, 0);
  assert.deepEqual(j.bypass_actors, []);
  const checks = j.rules.find((r) => r.type === 'required_status_checks').parameters.required_status_checks.map((c) => c.context);
  const g = rd('governance/G0/G0_OWNER_EXECUTION_PACK/04_GITHUB_PROTECTION_TABLET.md');
  for (const c of checks) assert.ok(g.includes(c), c);
  assert.match(g, /altaifaloula-del\/daily/); assert.match(g, /council-v2/); assert.match(g, /PR #345/);
  const ex = rd('governance/G0/G0_EXIT_CRITERIA_AND_COSTS.md');
  assert.ok(!/Required approvals: 1\)/.test(ex), 'تعليمات قديمة خاطئة');
});
