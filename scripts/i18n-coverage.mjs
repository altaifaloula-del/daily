/* v50.2 — قياس تغطية الترجمة الإنجليزية: node scripts/i18n-coverage.mjs $PWD [ملف] — النصوص المتعمَّد بقاؤها عربية (المطبوعات الرسمية، كلمات البحث، مرادفات الوحدات) في scripts/i18n-skip.txt
   v56.276 — صار قابلًا للاستيراد (measure/i18nVerdict) لفحص «لا انحدار» في بوابة الجودة، وصار العدّ صارمًا: الترجمة الجزئية التي يبقى فيها عربي لا تُحسب.
     node scripts/i18n-coverage.mjs $PWD --json             القياس JSON
     node scripts/i18n-coverage.mjs $PWD --check            حكم «لا انحدار» JSON مقابل خط الأساس (تستعمله بوابة الجودة: فحص i18n-coverage)
     node scripts/i18n-coverage.mjs $PWD --write-baseline   يكتب docs/quality/i18n-baseline.json بالقياس الحالي (رفع خط الأساس يدوي ومراجَع) */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';

export const BASELINE_FILE = 'docs/quality/i18n-baseline.json';
const imp = (p) => import(pathToFileURL(p).href);

/** يقيس التغطية: { total, translated, missing, coverage, byFile:[[ملف،عدد]…] مرتبة تنازليًا، miss:[[نص،ملف]…] } */
export async function measure(root) {
  const I = await imp(path.join(root, 'i18n.js')); const { trWord, EN, EN_RX } = I;
  const packs = fs.readdirSync(path.join(root, 'i18n-en')).filter(f => /^b.*\.js$/.test(f)).sort();
  // v56.276: حزمة غير مستوردة في i18n-en/index.js تُحسب هنا ولا تُحمَّل في المتصفح — تُعدّ خللًا (تغطية وهمية)
  const idx = fs.readFileSync(path.join(root, 'i18n-en', 'index.js'), 'utf8');
  const unregistered = packs.filter(f => !idx.includes("'./" + f + "'"));
  for (const f of packs) { const m = await imp(path.join(root, 'i18n-en', f)); Object.assign(EN, m.default || {}); if (m.RX) EN_RX.unshift(...m.RX); if (m.RX_END) EN_RX.push(...m.RX_END); }
  const files = ['App.jsx', ...fs.readdirSync(path.join(root, 'mods'), { recursive: true }).filter(f => f.endsWith('.jsx')).map(f => 'mods/' + f)];
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const S = new Map();
  for (const f of files) { const s = strip(fs.readFileSync(path.join(root, f), 'utf8'));
    const re = />([^<>{}\n]*[\u0600-\u06FF][^<>{}\n]*)</g, re2 = /(['"])((?:(?!\1)[^\\\n])*[\u0600-\u06FF](?:(?!\1)[^\\\n])*)\1/g; let m;
    while ((m = re.exec(s))) { const t = m[1].trim(); if (t && !/[<>=]/.test(t)) S.has(t) || S.set(t, f); }
    while ((m = re2.exec(s))) { const t = m[2].trim(); if (t && t.length < 220 && !/<\/?[a-z]/i.test(t) && !/\$\{/.test(t)) S.has(t) || S.set(t, f); } }
  const SKIP = new Set(fs.existsSync(path.join(root, 'scripts', 'i18n-skip.txt')) ? fs.readFileSync(path.join(root, 'scripts', 'i18n-skip.txt'), 'utf8').split('\n').map(x => x.trim()).filter(Boolean) : []);
  const noise = (t) => /' \+|\+ '|_xe\(|money\(|[{}]|=>|\? '|\.replace\(|\.test\(|\.includes\(|, \/|escH\(|^\)|^0(\.\d+)? \?/.test(t) || SKIP.has(t) || !/[\u0600-\u06FF]{2}/.test(t);
  for (const k of [...S.keys()]) if (noise(k)) S.delete(k);
  let ok = 0; const miss = [];
  // v56.276: صارم — النص لا يُعدّ مترجمًا إن بقي فيه عربي بعد الترجمة (قاعدة RX جزئية مثل «صافي (.+)» ⇒ «Net الأرباح…» كانت تُحسب مترجمة).
  // يُستثنى العربي بين «» (كلمة يجب أن يكتبها المستخدم بالعربية كما هي). partial = ما ترجمته قاعدة جزئيًا (للتشخيص).
  const left = (v) => /[\u0600-\u06FF]{2}/.test(v.replace(/«[^»]*»/g, ''));
  let partial = 0;
  for (const [t, f] of S) { const v = trWord(t); if (v != null && !left(v)) ok++; else { if (v != null) partial++; miss.push([t, f]); } }
  const by = {}; miss.forEach(([, f]) => by[f] = (by[f] || 0) + 1);
  return { total: S.size, translated: ok, missing: miss.length, coverage: S.size ? ok / S.size : 1, partial, unregistered, byFile: Object.entries(by).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), miss };
}

/** حكم «لا انحدار» — دالة نقية. يُقارن بأربع خانات عشرية (0.1 نقطة مئوية = 0.001) لتفادي ضجيج الكسور العشرية. */
export const round4 = (x) => Math.floor(x * 10000 + 1e-9) / 10000;
export function i18nVerdict(m, base, top = 10) {
  const pct = (x) => (x * 100).toFixed(2) + '%';
  const tops = m.byFile.slice(0, top).map(([f, n]) => `${f}: ${n}`);
  if (!base || typeof base.coverage !== 'number') return { status: 'not-run', reason: `خط أساس التغطية غير موجود (${BASELINE_FILE}) — أنشئه بـ --write-baseline`, detail: tops };
  const cur = round4(m.coverage);
  const head = `التغطية ${pct(cur)} (${m.translated}/${m.total}، ناقص ${m.missing}) — خط الأساس ${pct(base.coverage)}`;
  if (m.unregistered && m.unregistered.length) return { status: 'fail', detail: [head, 'حزم ترجمة غير مستوردة في i18n-en/index.js (لا تُحمَّل في المتصفح): ' + m.unregistered.join('، '), ...tops] };
  if (cur < base.coverage) return { status: 'fail', detail: [head + ' ⇐ انحدار: أضف ترجمة النصوص الجديدة في i18n-en/', 'أكثر الملفات نقصًا:', ...tops] };
  return { status: 'pass', detail: [head, 'أكثر الملفات نقصًا:', ...tops] };
}
export const readBaseline = (root) => { try { return JSON.parse(fs.readFileSync(path.join(root, BASELINE_FILE), 'utf8')); } catch { return null; } };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const root = path.resolve(args.find(a => !a.startsWith('--')) || '.'); const want = args.filter(a => !a.startsWith('--'))[1];
  const m = await measure(root);
  if (args.includes('--check')) console.log(JSON.stringify(i18nVerdict(m, readBaseline(root))));
  else if (args.includes('--json')) { const { miss, ...o } = m; console.log(JSON.stringify({ ...o, coverage: round4(m.coverage) })); }
  else if (args.includes('--write-baseline')) {
    const b = { coverage: round4(m.coverage), total: m.total, translated: m.translated, missing: m.missing, measuredAt: new Date().toISOString().slice(0, 10), note: 'خط أساس فحص i18n-coverage في بوابة الجودة: التغطية لا تنزل عنه. يُرفع يدويًا بعد كل دفعة ترجمة بـ node scripts/i18n-coverage.mjs $PWD --write-baseline' };
    fs.mkdirSync(path.dirname(path.join(root, BASELINE_FILE)), { recursive: true }); fs.writeFileSync(path.join(root, BASELINE_FILE), JSON.stringify(b, null, 2) + '\n'); console.log('baseline', b.coverage);
  } else {
    console.log('total', m.total, 'translated', m.translated, 'cov', m.coverage.toFixed(3), 'missing', m.missing, 'partial', m.partial);
    if (want) { const L = m.miss.filter(([, f]) => f === want).map(x => x[0]); fs.writeFileSync(path.join(process.env.TMPDIR || '/tmp', 'i18n-todo.json'), JSON.stringify(L, null, 0)); console.log(want, L.length); }
    else console.log(m.byFile.map(x => x.join(' ')).join('\n'));
  }
}
