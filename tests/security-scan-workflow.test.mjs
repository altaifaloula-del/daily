/* ضوابط ثابتة لفحص الأسرار (gitleaks): لا يجوز أن تعود الثغرات التي أثبتها الفحص الحي في المستودع التجريبي.
   اختبار نصي بلا اعتماديات: لا يثبت فعالية الحماية على GitHub (هذه تُثبت بالتشغيل الحي)، بل يمنع تراجع الإعداد. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const WF_DIR = '.github/workflows';
const scan = fs.readFileSync(path.join(WF_DIR, 'security-scan.yml'), 'utf8');
const job = scan.slice(scan.indexOf('\n  secrets:')).replace(/^\s*#.*$/gm, '');   // بلا التعليقات

test('وظيفة الأسرار: لا continue-on-error ولا || true', () => {
  assert.ok(job.length > 100, 'وظيفة secrets غير موجودة');
  assert.ok(!/continue-on-error/.test(job));
  assert.ok(!/\|\|\s*true/.test(job.replace(/git fetch -q "\$REPO" "\$TRUSTED" \|\| true/, '')), 'لا يجوز إخفاء فشل بـ || true (عدا جلب المصدر الموثوق الاختياري)');
});

test('الصورة مثبتة بالوسم والبصمة، والفحص يفشل عند أي نتيجة', () => {
  assert.match(job, /GITLEAKS_IMAGE: zricethezav\/gitleaks:v8\.21\.2@sha256:[0-9a-f]{64}/);
  assert.match(job, /--exit-code 1/);
  assert.match(job, /set -euo pipefail/);
  assert.match(job, /commits scanned/, 'يجب إثبات أن commits فُحصت');
});

test('الإعداد والاستثناءات من مصدر موثوق لا من الطلب', () => {
  assert.match(job, /--ignore-gitleaks-allow/);
  assert.match(job, /--gitleaks-ignore-path \/ign/);
  assert.match(job, /--config \/cfg\.toml/);
  assert.match(job, /PR_BASE_SHA/);
  assert.match(job, /git show "\$\{TRUSTED\}:\.gitleaksignore"/);
});

test('لا pull_request_target في أي سير عمل، ولا إجراء طرف ثالث في وظيفة الأسرار عدا رفع التقرير', () => {
  for (const f of fs.readdirSync(WF_DIR).filter(x => x.endsWith('.yml'))) {
    assert.ok(!/pull_request_target/.test(fs.readFileSync(path.join(WF_DIR, f), 'utf8').replace(/^\s*#.*$/gm, '')), f + ' يستعمل pull_request_target');
  }
  const uses = [...job.matchAll(/uses:\s*(\S+)/g)].map(m => m[1]);
  assert.deepEqual(uses, ['actions/upload-artifact@v4']);
});

test('.gitleaksignore: بصمات محددة فقط، ثمانية بالضبط', () => {
  const lines = fs.readFileSync('.gitleaksignore', 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
  assert.equal(lines.length, 8);
  for (const l of lines) assert.match(l, /^[0-9a-f]{40}:[^:*?]+:[a-z0-9-]+:[0-9]+$/, l);
  assert.ok(!fs.existsSync('.gitleaks.toml'), 'ملف إعداد مخصص في الجذر غير مسموح (الإعداد يُولَّد في سير العمل)');
});
