/**
 * تغطية الفجوات الخمس بتوسيع أدوار قائمة (قرار المالك 2026-12-04، توجيه G0 Security Hardening — رابعًا).
 * يتحقق: لا وكلاء جدد، لكل اختصاص مسؤول أساسي ومراجع مستقل مختلفان، المراجع من اللجنة 7،
 * صفوف RACI مطابقة (R = الأساسي، A = المراجع)، ولا تضارب (المدقق الداخلي لا يراجعه مصمم الضوابط).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const REG = rd('docs/council/COUNCIL_REGISTRY.md');
const ID = Object.fromEntries([...REG.matchAll(/^\| (C\d\d) \| `([a-z0-9-]+)` \|/gm)].map((m) => [m[2], m[1]]));
const RACI = [...rd('docs/council/RACI_MATRIX.md').matchAll(/^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$/gm)].map((m) => ({ n: +m[1], task: m[2], R: m[3], A: m[4] }));
const COMMITTEE7 = ['C46', 'C47', 'C48', 'C49', 'C50'];

const DOMAINS = [
  { name: 'تحليل الأعمال', primary: 'erp-architect', reviewer: 'quality-assurance-director', skill: 'erp-gap-analysis', raci: 28 },
  { name: 'التدقيق الداخلي', primary: 'forensic-accountant', reviewer: 'accounting-validation-agent', skill: 'fraud-analytics', raci: 29 },
  { name: 'ذكاء الأعمال', primary: 'fpa-expert', reviewer: 'accounting-validation-agent', skill: 'dashboard-design', raci: 30 },
  { name: 'التوثيق المؤسسي', primary: 'customer-success', reviewer: 'quality-assurance-director', skill: 'customer-success-ops', raci: 31 },
  { name: 'المقارنة العالمية', agentLabel: 'مقارنة الأنظمة العالمية', primary: 'market-intelligence', reviewer: 'quality-assurance-director', skill: 'erp-gap-analysis', raci: 32 },
];

test('لا وكلاء ولا مهارات جديدة: 50 و44 كما هي (44 = 43 المجلس + competitive-parity القائمة من main)', () => {
  assert.equal(Object.keys(ID).length, 50);
  assert.equal(fs.readdirSync(path.join(ROOT, '.claude/agents')).filter((f) => f.endsWith('.md')).length, 50);
  assert.equal(fs.readdirSync(path.join(ROOT, '.claude/skills')).filter((d) => fs.existsSync(path.join(ROOT, '.claude/skills', d, 'SKILL.md'))).length, 44);
});

for (const d of DOMAINS) test(`الاختصاص «${d.name}»: أساسي ومراجع مستقل ومهارة وصف RACI`, () => {
  const P = ID[d.primary], V = ID[d.reviewer];
  assert.ok(P && V, 'دور غير موجود في السجل');
  assert.notEqual(P, V, 'المراجع هو المنفذ');
  assert.ok(COMMITTEE7.includes(V), 'المراجع ليس من اللجنة 7');
  const agent = rd(`.claude/agents/${d.primary}.md`);
  assert.match(agent, new RegExp('اختصاص مُوسَّع بقرار المالك.*' + (d.agentLabel || d.name)));
  assert.ok(agent.includes('`' + d.reviewer + '`'), 'ملف الوكيل لا يسمّي المراجع المستقل');
  assert.match(rd(`.claude/skills/${d.skill}/SKILL.md`), new RegExp('### ' + d.name + ' \\(' + P));
  const row = RACI.find((r) => r.n === d.raci);
  assert.ok(row, 'صف RACI مفقود');
  assert.equal(row.R.trim(), P); assert.equal(row.A.trim(), V);
});

test('لا تضارب: مصمم الضوابط (C11) ليس معتمدًا لأي مهمة تدقيق داخلي، ولا اختصاص بمسؤولَين أساسيين', () => {
  for (const r of RACI.filter((x) => /تدقيق داخلي/.test(x.task))) assert.ok(!r.A.includes('C11') && !r.R.includes('C11'));
  const prim = DOMAINS.map((d) => d.name);
  assert.equal(new Set(prim).size, prim.length);
  for (const r of RACI) assert.ok(!r.A.split(/[،,]/).map((s) => s.trim()).includes(r.R.trim()), `RACI ${r.n}: A = R`);
});
