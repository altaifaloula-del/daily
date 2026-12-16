/* v56.276 — فحص «لا انحدار» لتغطية الترجمة الإنجليزية في بوابة الجودة (scripts/i18n-coverage.mjs + scripts/quality-gate.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, i18nVerdict, round4, readBaseline, BASELINE_FILE } from '../scripts/i18n-coverage.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = (cov, byFile = [['App.jsx', 5], ['mods/a.jsx', 3]]) => ({ total: 1000, translated: Math.round(cov * 1000), missing: 1000 - Math.round(cov * 1000), coverage: cov, byFile });

test('i18nVerdict: مساوٍ لخط الأساس أو أعلى ⇒ pass', () => {
  assert.equal(i18nVerdict(M(0.95), { coverage: 0.95 }).status, 'pass');
  assert.equal(i18nVerdict(M(0.97), { coverage: 0.95 }).status, 'pass');
});
test('i18nVerdict: أقل من خط الأساس ⇒ fail مع أكثر الملفات نقصًا', () => {
  const v = i18nVerdict(M(0.9499), { coverage: 0.95 });
  assert.equal(v.status, 'fail');
  assert.ok(v.detail[0].includes('انحدار'));
  assert.ok(v.detail.includes('App.jsx: 5') && v.detail.includes('mods/a.jsx: 3'));
});
test('i18nVerdict: حزمة غير مستوردة في index.js ⇒ fail ولو كانت التغطية أعلى', () => {
  const v = i18nVerdict({ ...M(0.99), unregistered: ['b99-x.js'] }, { coverage: 0.95 });
  assert.equal(v.status, 'fail'); assert.ok(v.detail.some(x => x.includes('b99-x.js')));
});
test('i18nVerdict: لا خط أساس ⇒ not-run (لا يُحسب نجاحًا)', () => {
  assert.equal(i18nVerdict(M(0.99), null).status, 'not-run');
  assert.equal(i18nVerdict(M(0.99), {}).status, 'not-run');
});
test('i18nVerdict: يعرض أعلى 10 ملفات فقط', () => {
  const bf = Array.from({ length: 15 }, (_, i) => ['f' + i, 20 - i]);
  const v = i18nVerdict(M(0.96, bf), { coverage: 0.95 });
  assert.equal(v.detail.filter(x => /^f\d+: /.test(x)).length, 10);
});
test('round4 يقطع ولا يقرّب للأعلى (لا تُرفع التغطية شكليًا)', () => {
  assert.equal(round4(0.94999), 0.9499);
  assert.equal(round4(0.95), 0.95);
});
test('القياس الحقيقي لا ينزل عن خط الأساس المُلتزَم', async () => {
  const base = readBaseline(ROOT);
  assert.ok(base && typeof base.coverage === 'number', BASELINE_FILE + ' مفقود');
  const m = await measure(ROOT);
  assert.ok(m.total > 10000, 'عدد النصوص المقيسة غير معقول: ' + m.total);
  assert.equal(m.translated + m.missing, m.total);
  assert.deepEqual(m.unregistered, [], 'كل حزم i18n-en/b*.js مستوردة في index.js');
  assert.ok(round4(m.coverage) >= base.coverage, `التغطية ${round4(m.coverage)} أقل من خط الأساس ${base.coverage}`);
  assert.ok(m.byFile.every((x, i, a) => i === 0 || a[i - 1][1] >= x[1]), 'الملفات مرتبة تنازليًا بعدد الناقص');
});
test('بوابة الجودة تضم فحص i18n-coverage حرجًا وإلزاميًا ويُشغَّل عبر --check', async () => {
  const { CHECKS, i18nCoverage } = await import('../scripts/quality-gate.mjs');
  const c = CHECKS.find(x => x.id === 'i18n-coverage');
  assert.ok(c && c.critical && c.mandatory.includes('change') && c.mandatory.includes('release'));
  const r = i18nCoverage(ROOT);
  assert.equal(r.status, 'pass', JSON.stringify(r));
  assert.ok(r.detail.some(x => x.startsWith('App.jsx: ') || /^mods\//.test(x)), 'يطبع أكثر الملفات نقصًا');
});
test('بوابة الجودة: خط أساس أعلى من القياس ⇒ fail (جذر مؤقت بنسخة من الملفات)', async () => {
  const { i18nCoverage } = await import('../scripts/quality-gate.mjs');
  const tmp = fs.mkdtempSync(path.join(ROOT, 'tests', '.i18n-gate-'));
  try {
    for (const f of ['App.jsx', 'i18n.js']) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
    for (const d of ['mods', 'i18n-en', 'scripts']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'docs', 'quality'), { recursive: true });
    fs.writeFileSync(path.join(tmp, BASELINE_FILE), JSON.stringify({ coverage: 0.9999 }));
    const r = i18nCoverage(tmp);
    assert.equal(r.status, 'fail');
    assert.ok(r.detail[0].includes('انحدار'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
