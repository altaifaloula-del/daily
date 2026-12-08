/* v56.127 — لا رسالة نجاح قبل نجاح الحفظ (حراسة المصدر لكل الشاشات عدا نقطة البيع). السلوك نفسه في اختبارات الواجهة v56.126/v56.127. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = ['App.jsx', ...walk(path.join(root, 'mods')).map(f => path.relative(root, f))]
  .filter(f => f.endsWith('.jsx') && !f.startsWith('mods/pos/'));
// استثناء مقصود: نسخة الاحتياط نُزّلت فعلًا قبل الحفظ (الرسالة صادقة).
const ALLOW = [['mods/admin/SystemPanel.jsx', 'backupMeta']];   // v56.128: إعادة القفل في دمج ميزان صارت تفحص نتيجتها
test('لا حفظ في بداية سطر يُتجاهل ناتجه (خارج نقطة البيع والاستثناءات الموثّقة)', () => {
  const bad = [];
  for (const f of files) {
    fs.readFileSync(path.join(root, f), 'utf8').split('\n').forEach((ln, i) => {
      if (/^\s*await (commit|commitOrg|savePl)\(/.test(ln) && !ALLOW.some(([af, k]) => af === f && ln.includes(k))) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});
test('الاستثناءات الموثّقة ما زالت كما هي (لا تتوسع بصمت)', () => {
  for (const [f, k] of ALLOW) {
    const n = fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter(l => /^\s*await commitOrg\(/.test(l) && l.includes(k)).length;
    assert.equal(n, 1, f);
  }
});
test('savePl يعيد نتيجة الحفظ، والقفل/الفتح يتوقفان عند الفشل', () => {
  const s = fs.readFileSync(path.join(root, 'mods/acct/Accounting.jsx'), 'utf8');
  const i = s.indexOf('const savePl = async'); assert.ok(i > 0);
  assert.match(s.slice(i, i + 400), /return commitOrg\(/);
  assert.ok((s.match(/if \(await savePl\([\s\S]{0,400}?\) === false\) return;/g) || []).length >= 2);
});
test('أمثلة محددة: الصرف من الخزينة والسُّلف وجهات الاتصال تفحص النتيجة', () => {
  const app = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8');
  assert.ok((app.match(/if \(await commit\(/g) || []).length >= 2);
  assert.match(fs.readFileSync(path.join(root, 'mods/inv/Partners.jsx'), 'utf8'), /=== false\) return;/);
});
test('نقطة البيع لم تُمس في هذا الإصدار', () => {
  for (const f of walk(path.join(root, 'mods/pos'))) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /v56\.127/, f);
});
test('الإصدار v56.127 أو أحدث في App.jsx وpackage.json معًا', () => {
  const m = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8').match(/const APP_VER = 'v56\.(\d+)';/); assert.ok(m && +m[1] >= 127);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version, `56.${m[1]}.0`);
});
