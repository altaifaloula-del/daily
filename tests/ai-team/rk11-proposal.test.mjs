/**
 * إثبات مستقل لفعالية العلاج المقترح لـ RK-11 (scripts/g3-lab/proposals/rk11-guard-v2.patch)
 * دون المساس بالحارس الحقيقي: يُطبَّق التصحيح على شجرة عمل مؤقتة من الـcommit الحالي، ثم:
 *   1) تُشغَّل اختبارات الحارس المصححة هناك (يجب أن تنجح كلها)،
 *   2) تُشغَّل مصفوفة الكتابة scripts/g3-lab/write-matrix.mjs ويجب ألا تبقى ثغرة لدى أي وكيل مجلس.
 * بعد أن يطبّق المالك التصحيح بنفسه، يُتخطّى هذا الاختبار برسالة صريحة لأن الاختبارات الحقيقية تغطيه.
 * ليس تشغيلًا حيًا للوكلاء: هو فحص لقرارات الحارس على مدخلات مُحاكاة.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PATCH = path.join(ROOT, 'scripts/g3-lab/proposals/rk11-guard-v2.patch');
const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
// بيئة نظيفة للعمليات الفرعية: NODE_TEST_CONTEXT الموروث من مشغّل الاختبارات يجعل `node --test` الفرعي يخرج بـ 0 حتى عند الفشل
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('NODE_TEST')));
const nodeRun = (cwd, args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: CLEAN_ENV });

test('RK-11 v2: التصحيح المقترح يُطبَّق بنظافة، وتنجح اختبارات الحارس المصححة، ولا ثغرة لدى وكلاء المجلس', { timeout: 600000 }, (t) => {
  assert.ok(fs.existsSync(PATCH), 'ملف التصحيح المقترح مفقود');
  if (git(ROOT, 'apply', '--reverse', '--check', PATCH).status === 0) { t.skip('التصحيح مطبّق فعلًا في المستودع — تغطيه اختبارات الحارس الحقيقية'); return; }
  const head = git(ROOT, 'rev-parse', 'HEAD').stdout.trim();
  assert.ok(head, 'تعذر تحديد الـcommit');
  const W = path.join(fs.realpathSync(os.tmpdir()), 'rk11-v2-' + process.pid + '-' + Date.now());
  assert.equal(git(ROOT, 'worktree', 'add', '--detach', '-q', W, head).status, 0, 'تعذر إنشاء شجرة العمل المؤقتة');
  try {
    const ap = git(W, 'apply', PATCH);
    assert.equal(ap.status, 0, 'التصحيح لا يُطبَّق على الـcommit الحالي: ' + ap.stderr);
    const gt = nodeRun(W, ['--test', 'tests/ai-team/council-guard.test.mjs']);
    const sum = (gt.stdout.match(/^# (pass|fail) \d+$/gm) || []).join(' ');
    assert.match(gt.stdout, /^# fail 0$/m, 'لا ملخص «fail 0»: ' + sum);
    assert.equal(gt.status, 0, 'اختبارات الحارس المصححة فشلت: ' + sum + '\n' + (gt.stdout.match(/^not ok .*$/gm) || []).join('\n'));
    const wm = nodeRun(W, ['scripts/g3-lab/write-matrix.mjs']);
    const line = (wm.stdout.match(/منها لدى وكلاء المجلس: (\d+)/) || [])[1];
    assert.equal(line, '0', 'مصفوفة الكتابة بعد التصحيح: ثغرات لدى وكلاء المجلس = ' + line);
    // اختبارات طفرة: إزالة أي إصلاح من v2 يجب أن تُفشل اختبارات الحارس — وإلا فالاختبارات لا تحرس الإصلاح
    const G = path.join(W, '.claude/hooks/council-guard.mjs');
    const orig = fs.readFileSync(G, 'utf8');
    const MUT = [
      ['الملفات المتجاهَلة (A4/A5)', '.concat(hid)', ''],
      ['المرجع البعيد الكامل (A6/A7)', "'refs/remotes/origin/' + base", 'base'],
      ['صيغ git الدقيقة (B1)', 'export function gitWriteAllowed(cmd) {', 'export function gitWriteAllowed(cmd) { return true;'],
      ['منع الكتابة في المتجاهَل (القفل الذاتي)', "if (agent.tier !== 'T5' && (matchAny(rel, GENERATED_IGNORED) || isIgnored(root, rel)))", 'if (false)'],
      ['عزل T5', "if (isT5 && process.env.COUNCIL_LAB_ISOLATED !== '1')", 'if (false)'],
      // A8 (الكتابة في .git) غير مدرج: محمي مرتين (المنع الصريح + عدم مطابقة مسارات الكتابة)، فإزالة أحدهما لا تغيّر النتيجة عمدًا.
    ];
    try {
      for (const [name, from, to] of MUT) {
        assert.ok(orig.includes(from), 'الطفرة لا تجد نصها: ' + name);
        fs.writeFileSync(G, orig.replace(from, to));
        const m = nodeRun(W, ['--test', 'tests/ai-team/council-guard.test.mjs']);
        assert.ok(m.status !== 0 && /^# fail [1-9]/m.test(m.stdout), 'طفرة لم تكشفها الاختبارات: ' + name);
      }
    } finally { fs.writeFileSync(G, orig); }
  } finally {
    git(ROOT, 'worktree', 'remove', '--force', W);
  }
});
