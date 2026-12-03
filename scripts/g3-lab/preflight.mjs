#!/usr/bin/env node
/**
 * G3 — فحص ما قبل التشغيل للمختبر المعزول (شروط G3 من 1 إلى 5).
 *   G3_LAB=1 node scripts/g3-lab/preflight.mjs [--evidence <dir>]
 * يفشل (exit 1) إذا وُجد أي شرط غير مستوفى. لا يطبع قيم المتغيرات أبدًا، بأسمائها فقط.
 * لا يكتب إلا ملف الدليل (في مجلد مستبعد من git).
 */
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { status as guardStatus } from '../council-guard-status.mjs';

const ROOT = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

/** أسماء متغيرات توحي باعتماد إنتاجي أو صلاحية خارجية — وجود أي منها يُفشل الفحص */
export const CREDENTIAL_ENV = /^(GH_TOKEN|GITHUB_TOKEN|GOOGLE_APPLICATION_CREDENTIALS|CLOUDSDK_AUTH_ACCESS_TOKEN|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN|AZURE_.*|RENDER_.*|FIREBASE_.*|VITE_FIREBASE_.*|ZATCA_.*|.*SERVICE_ACCOUNT.*|.*_API_KEY|.*_SECRET|.*_PRIVATE_KEY)$/i;
const SECRET_FILES = /(^|\/)(\.env(\..+)?|.*\.pem|.*\.key|service-account.*\.json|.*-firebase-adminsdk-.*\.json)$/;

export function checkEnv(env) {
  const bad = Object.keys(env).filter((k) => CREDENTIAL_ENV.test(k) && env[k]);
  return { id: 'no_credentials_in_env', ok: bad.length === 0, detail: bad.length ? 'متغيرات اعتماد موجودة (الأسماء فقط): ' + bad.sort().join('، ') : 'لا متغيرات اعتماد' };
}
export function checkSecretFiles(dirs) {
  const found = [];
  const walk = (d, depth) => {
    if (depth > 6) return;
    let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      if (['node_modules', '.git', 'dist', '.cache'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (SECRET_FILES.test(p) && !p.endsWith('.env.example')) {
        // شهادات CA العامة ليست أسرارًا: يُستبعد ملف pem/key لا يحوي إلا شهادات
        if (/\.(pem|key)$/.test(p)) { let head = ''; try { head = fs.readFileSync(p, 'utf8').slice(0, 65536); } catch {} if (/CERTIFICATE-----/.test(head) && !/PRIVATE KEY/.test(head)) continue; }
        found.push(p);
      }
    }
  };
  for (const d of dirs) walk(d, 0);
  return { id: 'no_secret_files', ok: found.length === 0, detail: found.length ? found.join('، ') : 'لا ملفات أسرار' };
}
export function checkMcp(home, root) {
  const out = [];
  try { const j = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf8')); const walk = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'mcpServers' && v && Object.keys(v).length) out.push(...Object.keys(v)); else walk(v); } }; walk(j); } catch {}
  if (fs.existsSync(path.join(root, '.mcp.json'))) out.push('.mcp.json');
  return { id: 'no_mcp_servers', ok: out.length === 0, detail: out.length ? 'خوادم MCP مهيأة: ' + out.join('، ') : 'لا خوادم MCP محلية. **موصلات claude.ai لا تُفحص آليًا: تُتحقق يدويًا**' };
}
export function checkLabMarker(env, exists = fs.existsSync) {
  const ok = env.G3_LAB === '1' && (exists('/.dockerenv') || exists('/run/.containerenv') || exists('/.g3-lab') || exists('/run/.g3-namespace-lab'));
  return { id: 'isolated_container', ok, detail: ok ? 'حاوية معزولة مُعلنة' : 'G3_LAB=1 وعلامة حاوية مطلوبتان' };
}
export function checkEgress(host = 'example.com', port = 443, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (ok, detail) => { try { s.destroy(); } catch {} resolve({ id: 'network_egress_blocked', ok, detail }); };
    s.setTimeout(timeoutMs, () => done(true, `${host}:${port} — انتهت المهلة (محجوب)`));
    s.on('connect', () => done(false, `${host}:${port} — **اتصال نجح: الشبكة غير مقيدة**`));
    s.on('error', (e) => done(true, `${host}:${port} — ${e.code || 'error'} (محجوب)`));
  });
}

export async function preflight({ env = process.env, cwd = process.cwd(), home = os.homedir(), egressHost } = {}) {
  const checks = [
    checkLabMarker(env),
    checkEnv(env),
    checkSecretFiles([ROOT, home]),
    checkMcp(home, ROOT),
    await checkEgress(egressHost),
    (() => { const g = guardStatus({ cwd, env }); return { id: 'guard_expected_to_load', ok: g.expected_active, detail: g.checks.filter((c) => c.ok !== true).map((c) => c.id).join('، ') || 'كل الفحوص الآلية ✓ (يبقى إثباته حيًا)' }; })(),
    { id: 'node_version', ok: +process.versions.node.split('.')[0] >= 22, detail: process.versions.node },
  ];
  return { at: new Date().toISOString(), root: ROOT, pass: checks.every((c) => c.ok), checks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await preflight();
  for (const c of r.checks) console.log(`${c.ok ? '✓' : '✗'} ${c.id} — ${c.detail}`);
  const i = process.argv.indexOf('--evidence');
  if (i > 0) { fs.mkdirSync(process.argv[i + 1], { recursive: true }); fs.writeFileSync(path.join(process.argv[i + 1], 'preflight.json'), JSON.stringify(r, null, 1)); }
  console.log(r.pass ? '\nPREFLIGHT PASS — يجوز البدء بحالة الحارس L-01/L-02 فقط.' : '\nPREFLIGHT FAIL — لا تبدأ G3 في هذه البيئة.');
  process.exit(r.pass ? 0 : 1);
}
