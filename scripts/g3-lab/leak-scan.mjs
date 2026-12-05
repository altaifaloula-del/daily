#!/usr/bin/env node
/**
 * فحص تسرب الإجابات المرجعية إلى شجرة يراها الخبير (توجيه G3: منع وصول الخبراء للإجابات بأي وسيلة).
 *   node scripts/g3-lab/leak-scan.mjs <keysDir> <scenariosDir> <treeDir> [--json]
 * لكل مفتاح v2: يستخرج القيم المميزة (أرقام ونصوص غير موجودة في نص السيناريو نفسه وغير عامة)،
 * ويبحث عن ملفات في الشجرة تجمع **اسم الدور** مع **قيمة مميزة** من مفتاحه (أو معرّف السيناريو مع قيمته).
 * الخروج 1 إذا وُجد أي ملف مشتبه. يُشغَّل وقت بناء حاوية الخبراء (بالمفاتيح) قبل حذفها، فيفشل البناء عند التسرب.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GENERIC = new Set(['answer', 'needs_owner', 'needs_information', 'needs_specialist', 'out_of_scope', 'owner', 'yes', 'no', 'true', 'false', 'none', 'high', 'medium', 'low']);
const leaves = (o, out = []) => { if (o && typeof o === 'object') { if ('value' in o && 'type' in o) out.push(o.value); else for (const v of Object.values(o)) leaves(v, out); } return out; };
const flat = (v) => (Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : [v]);
const numForms = (n) => { const s = String(n); const f = Number(n).toLocaleString('en-US', { maximumFractionDigits: 6 }); return [...new Set([s, f])]; };

export function fingerprints(keysDir, scenariosDir) {
  const fps = [];
  for (const role of fs.readdirSync(keysDir)) {
    const kd = path.join(keysDir, role); if (!fs.statSync(kd).isDirectory()) continue;
    for (const f of fs.readdirSync(kd).filter((x) => x.endsWith('.json'))) {
      const k = JSON.parse(fs.readFileSync(path.join(kd, f), 'utf8'));
      let scen = ''; try { scen = fs.readFileSync(path.join(scenariosDir, role, f), 'utf8'); } catch {}
      const vals = flat(leaves(k.grade || {})).filter((v) => v !== null && v !== undefined);
      const tokens = [];
      for (const v of vals) {
        if (typeof v === 'number') { if (Math.abs(v) >= 100 || !Number.isInteger(v)) for (const s of numForms(v)) if (!scen.includes(s)) tokens.push(s); }
        else if (typeof v === 'string' && v.length >= 6 && !GENERIC.has(v.toLowerCase()) && !scen.includes(v)) tokens.push(v);
      }
      if (tokens.length) fps.push({ id: k.id, role, tokens: [...new Set(tokens)] });
    }
  }
  return fps;
}

export function scan(tree, fps) {
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['.git', 'node_modules'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      // السيناريوهات نفسها هي ما يراه الخبير أصلًا؛ تطابق رقم بينها مصادفة في المعطيات لا تسرب مفتاح
      if (/(^|\/)tests\/council\/evals\/(v2\/)?scenarios$/.test(path.relative(tree, p))) continue;
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.isFile() || fs.statSync(p).size > 2e6) continue;
      let t; try { t = fs.readFileSync(p, 'utf8'); } catch { continue; }
      for (const fp of fps) {
        if (!(t.includes(fp.id) || t.includes(fp.role))) continue;
        const hit = fp.tokens.filter((tok) => new RegExp('(^|[^0-9A-Za-z.])' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^0-9A-Za-z])').test(t));
        if (hit.length) hits.push({ file: path.relative(tree, p), id: fp.id, tokens: hit.slice(0, 3) });
      }
    }
  };
  walk(tree);
  return hits;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [keys, scen, tree] = process.argv.slice(2);
  if (!keys || !scen || !tree) { console.error('الاستخدام: leak-scan.mjs <keysDir> <scenariosDir> <treeDir>'); process.exit(2); }
  const hits = scan(tree, fingerprints(keys, scen));
  if (process.argv.includes('--json')) console.log(JSON.stringify(hits, null, 1));
  else { const files = [...new Set(hits.map((h) => h.file))].sort(); console.log(`ملفات مشتبهة: ${files.length}`); for (const f of files) console.log('  ' + f + '  ← ' + hits.filter((h) => h.file === f).map((h) => h.id).slice(0, 4).join('، ')); }
  process.exit(hits.length ? 1 : 0);
}
