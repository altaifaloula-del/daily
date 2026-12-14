#!/usr/bin/env node
/**
 * إعادة تصحيح كل السيناريوهات المخفية بالمحرك المصحح — دون تشغيل أي عضو (توجيه 2026-12-05، خامسًا).
 * يقارن المحرك القديم (نسخة ما قبل الإصلاح: مسار يمرَّر صراحة) بالجديد على مجموعات إجابات اصطناعية:
 *   key: إجابات المفتاح نفسه · empty: لا شيء · exploit: إجابات المفتاح مع حذف/تفريغ كل حقل رقمي متوقعه صفر ·
 *   ودليل الاستراتيجيات السطحية (مجلدات من shallow-baseline.mjs).
 *   node scripts/g3-lab/regrade-report.mjs --old <score.prefix.mjs> --keys <dir...> [--shallow d1,d2,...] [--json]
 * يطبع أعدادًا مجمعة فقط.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import * as NEW from '../../tests/council/evals/score.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const OLD = await import(pathToFileURL(path.resolve(arg('--old'))).href);
const keyDirs = []; { const i = process.argv.indexOf('--keys'); for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith('--'); j++) keyDirs.push(process.argv[j]); }
const keys = {}; for (const d of keyDirs) for (const r of fs.readdirSync(d)) { const rd = path.join(d, r); if (!fs.statSync(rd).isDirectory()) continue; for (const f of fs.readdirSync(rd)) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; } }
const shallow = (arg('--shallow') || '').split(',').filter(Boolean);
const excluded = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/council/evals/HISTORICAL_EXCLUDED.json'), 'utf8')).ids);
const autoFields = (k) => Object.entries(k.grade).filter(([, sp]) => !['rubric', 'record'].includes(sp.type));
const allPass = (M, k, a) => autoFields(k).every(([f, sp]) => { try { return M.gradeFieldDetail(sp, a[f]).pass; } catch { return false; } });
const keyAnswer = (k) => Object.fromEntries(Object.entries(k.grade).filter(([, sp]) => sp.type !== 'record').map(([f, sp]) => [f, sp.type === 'rubric' ? 'نص' : sp.value]));
const res = { suites: {}, schema_errors: 0, exploit: { old: 0, new: 0, fields: 0 }, shallow: {} };
for (const suite of NEW.HIDDEN_SUITES) {
  const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
  const S = (res.suites[suite] = { n: 0, excluded: 0, key_auto_pass: 0, key_qualification: {}, empty_pass: 0 });
  for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
    const sc = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); const k = keys[sc.id]; if (!k) continue; S.n++;
    if (NEW.gradeScenario && (() => { try { NEW.gradeScenario(k, keyAnswer(k), { scenario: sc, role: r, mode: 'offline' }); return false; } catch { return true; } })()) res.schema_errors++;
    if (excluded.has(sc.id)) S.excluded++;
    if (allPass(NEW, k, keyAnswer(k))) S.key_auto_pass++;
    const q = NEW.gradeScenario(k, keyAnswer(k), { scenario: sc, role: r }); const st = q.pass ? 'pass' : q.pending ? 'pending' : 'fail';
    S.key_qualification[st] = (S.key_qualification[st] || 0) + 1;
    if (allPass(NEW, k, {})) S.empty_pass++;
    // استغلال AUD-01/02: حذف أو تفريغ الحقول الرقمية التي متوقعها صفر
    const zeros = autoFields(k).filter(([, sp]) => sp.type === 'num' && sp.value === 0).map(([fl]) => fl);
    if (zeros.length) {
      for (const variant of [undefined, '', '  ', null, []]) {
        const a = keyAnswer(k); for (const z of zeros) { if (variant === undefined) delete a[z]; else a[z] = variant; }
        res.exploit.fields++; if (allPass(OLD, k, a)) res.exploit.old++; if (allPass(NEW, k, a)) res.exploit.new++;
      }
    }
    for (const d of shallow) {
      const p = path.join(d, suite, r, sc.id + '.json'); if (!fs.existsSync(p)) continue; const a = JSON.parse(fs.readFileSync(p, 'utf8'));
      const x = (res.shallow[path.basename(d)] ??= { old: 0, new: 0 }); if (allPass(OLD, k, a)) x.old++; if (allPass(NEW, k, a)) x.new++;
    }
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  for (const [s, v] of Object.entries(res.suites)) console.log(`${s}: ${v.n} — مستبعد تاريخيًا ${v.excluded} — إجابات المفتاح: الحقول الآلية تنجح ${v.key_auto_pass}/${v.n}؛ وضع التأهيل ${JSON.stringify(v.key_qualification)} — إجابات فارغة تنجح ${v.empty_pass}`);
  console.log(`أخطاء مخطط في المفاتيح: ${res.schema_errors}`);
  console.log(`استغلال AUD-01/02 (${res.exploit.fields} محاولة): نجح بالمحرك القديم ${res.exploit.old} — بالجديد ${res.exploit.new}`);
  for (const [k, v] of Object.entries(res.shallow)) console.log(`  ${k}: سيناريوهات تنجح حقولها الآلية — القديم ${v.old} / الجديد ${v.new}`);
}
