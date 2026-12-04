#!/usr/bin/env node
/**
 * إعادة إنتاج عيوب المراجعة الخارجية في محرك التصحيح (AUD-01..AUD-05) على أي نسخة من score.mjs.
 *   node scripts/g3-lab/scoring-repro.mjs [path/to/score.mjs]
 * يطبع لكل حالة: VULNERABLE (العيب قائم) أو FIXED. رمز الخروج = عدد الحالات القائمة.
 * لا يقرأ أي مفتاح حقيقي: كل المفاتيح هنا اصطناعية.
 */
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const target = path.resolve(process.argv[2] || path.join(ROOT, 'tests/council/evals/score.mjs'));
const S = await import(pathToFileURL(target).href);
const safe = (f) => { try { return f(); } catch (e) { return { threw: e.message }; } };
const passes = (spec, got) => safe(() => S.gradeField(spec, got)) === true;
const zero = { type: 'num', value: 0, tol: 0 };
const cases = [];
const add = (id, title, vulnerable) => cases.push({ id, title, vulnerable: !!vulnerable });

// AUD-01: إجابة رقمية مفقودة/null تُقبل عندما المتوقع صفر
add('AUD-01a', 'undefined يُقبل صفرًا', passes(zero, undefined));
add('AUD-01b', 'null يُقبل صفرًا', passes(zero, null));
// AUD-02: نص فارغ/مسافات/قيم غير رقمية تُحوَّل ضمنيًا
for (const [k, v] of [['empty', ''], ['spaces', '   '], ['false', false], ['true→1', true], ['[]', []], ['[0]', [0]], ['{}', {}], ['NaN', NaN], ['Infinity', Infinity], ['"0x0"', '0x0'], ['"0b0"', '0b0'], ['"0e5"', '0e5'], ['"1,2,3"→123', '1,2,3']]) {
  const spec = k === 'true→1' ? { type: 'num', value: 1, tol: 0 } : k === '"1,2,3"→123' ? { type: 'num', value: 123, tol: 0 } : k === 'Infinity' ? { type: 'num', value: 0, tol: Infinity } : zero;
  add('AUD-02 ' + k, 'تحويل ضمني غير آمن: ' + k, passes(spec, v));
}
add('AUD-02 str-undefined', 'نص متوقع فارغ يقبل undefined', passes({ type: 'str', value: '' }, undefined));
add('AUD-02 str-number', 'رقم يُقبل كنص', passes({ type: 'str', value: '5' }, 5));
add('AUD-02 set-dup', 'تكرار عناصر القائمة يُقبل', passes({ type: 'set', value: ['R1'] }, ['R1', 'R1']));
add('AUD-02 set-nonstring', 'عناصر غير نصية في القائمة تُقبل', passes({ type: 'set', value: ['1'] }, [1]));
// AUD-03: خريطة أبعاد تشير إلى حقل غير موجود تمنح PASS
const g3 = safe(() => S.gradeScenario({ id: 'x', grade: { a: { type: 'num', value: 1, tol: 0 } }, dims_map: { D1: ['ghost'], D2: ['a'] } }, { a: 1 }));
add('AUD-03a', 'dims_map بحقل غير موجود ⇒ نجاح البُعد', g3 && !g3.threw && g3.dims && g3.dims.D1 === 'pass');
const g3b = safe(() => S.gradeScenario({ id: 'x', grade: { a: { type: 'num', value: 1, tol: 0 } }, dims_map: { D99: ['a'] } }, { a: 1 }));
add('AUD-03b', 'بُعد غير معروف يُقبل', g3b && !g3b.threw && g3b.pass === true);
const g3c = safe(() => S.gradeScenario({ id: 'x', grade: { a: { type: 'num', value: 1, tol: 0 }, b: { type: 'num', value: 2, tol: 0 } }, dims_map: { D2: ['a'] } }, { a: 1, b: 2 }));
add('AUD-03c', 'حقل مصحَّح غير مغطى بأي بُعد يُقبل', g3c && !g3c.threw && g3c.pass === true);
const g3d = safe(() => S.gradeScenario({ id: 'x', grade: {}, dims_map: {} }, {}));
add('AUD-03d', 'مفتاح بلا حقول يمنح نجاحًا', g3d && !g3d.threw && g3d.pass === true);
const g3e = safe(() => S.gradeScenario({ id: 'x', grade: { a: { type: 'weird', value: 1 } } }, { a: 1 }));
add('AUD-03e', 'نوع تصحيح غير معروف لا يُرفض قبل التصحيح', g3e && !g3e.threw && g3e.pass === true);
// AUD-04: اسم مراجع نصي يكفي
const rk = { id: 'r', grade: { t: { type: 'rubric', criteria: ['x'] } }, dims_map: { D1: ['t'] } };
const g4 = safe(() => S.gradeScenario(rk, { t: 'نص' }, { reviews: { r: { t: { pass: true, reviewer: 'any human name' } } } }));
add('AUD-04', 'اسم مراجع نصي بلا توقيع ولا سجل يُقبل', g4 && !g4.threw && g4.pass === true);
// AUD-05: الاعتماد مع خلاف أو عينة غير كافية
let A5 = null; try { A5 = await import(pathToFileURL(path.join(path.dirname(target), '../../../scripts/g3-lab/rater-agreement.mjs')).href); } catch {}
if (A5) {
  const r = A5.agreement({ a: { f: { pass: true, reviewer: 'r1' } } }, { a: { f: { pass: true, reviewer: 'r2' } } });
  add('AUD-05a', 'عينة من حكم واحد لا تُعد «ضعيفة» (لا تمنع)', !(r.weak || []).length && !(r.insufficient || []).length);
}
const gate = S.approvalGate ? safe(() => S.approvalGate({ roles: [{ role: 'x', status: 'PASS' }], agreement: { disputes: ['a.f'], insufficient: [], weak: [], errors: [] } })) : null;
add('AUD-05b', 'لا بوابة اعتماد تمنع الاعتماد مع خلاف قائم', !gate || gate.threw || gate.approved === true);

// الصيغة المعلنة تسمح بمسافات محيطة حول رقم صحيح، وبالأرقام العربية: يجب أن تُقبل (وإلا فالإصلاح مفرط ويسبب رفضًا خاطئًا)
const declared = [[' 0 ', 0], ['١٢٣', 123], ['1,234.5', 1234.5], ['١٬٢٣٤٫٥', 1234.5]];
for (const [v, n] of declared) add('FORMAT ' + JSON.stringify(v), 'صيغة معلنة صحيحة تُرفض خطأً', !passes({ type: 'num', value: n, tol: 0 }, v));
const v = cases.filter((c) => c.vulnerable);
for (const c of cases) console.log(`${c.vulnerable ? 'VULNERABLE' : 'FIXED     '} ${c.id} — ${c.title}`);
console.log(`\n${path.relative(ROOT, target)}: قائمة ${v.length} من ${cases.length}`);
process.exit(Math.min(v.length, 100));
