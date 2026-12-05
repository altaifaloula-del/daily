#!/usr/bin/env python3
"""فحص مستقل لسجل git كاملًا بحثًا عن أسرار أو بيانات حساسة — لا يطبع أي قيمة (توجيه 2026-12-05، ثالثًا).
الاستخدام:  python3 -I scripts/g3-lab/history-secret-scan.py <repoDir> [--json] [--fail-on-find]
--fail-on-find: رمز خروج 1 إن وُجد نمط سر عالي الثقة (مفتاح خاص، AWS، GitHub، Slack، Stripe، OpenAI/Anthropic) — لاستخدامه فحصًا مانعًا.
يمسح كل blob فريد في كل الفروع والوسوم (حتى 2 ميغابايت للملف)، ويطبع لكل نمط: عدد الملفات المطابقة، وأسماء المسارات،
وبصمة SHA-256 مختصرة للقيمة (للتمييز بين القيم دون كشفها). ليس بديلًا عن gitleaks؛ هو فاحص ثانٍ مستقل.
"""
import subprocess, sys, re, json, hashlib, collections

REPO = sys.argv[1]
PATTERNS = {
    'private_key_block': re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----'),
    'gcp_service_account_key': re.compile(rb'"private_key"\s*:\s*"-----BEGIN'),
    'aws_access_key_id': re.compile(rb'\b(?:AKIA|ASIA)[0-9A-Z]{16}\b'),
    'github_token': re.compile(rb'\b(?:ghp|gho|ghs|ghu|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b'),
    'slack_token': re.compile(rb'\bxox[abposr]-[A-Za-z0-9-]{10,}'),
    'stripe_live_key': re.compile(rb'\b(?:sk|rk)_live_[A-Za-z0-9]{20,}'),
    'openai_or_anthropic_key': re.compile(rb'\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}'),
    'google_api_key': re.compile(rb'\bAIza[0-9A-Za-z_-]{35}\b'),
    'jwt': re.compile(rb'\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'),
    'password_assignment': re.compile(rb'(?i)\b(?:password|passwd|pwd|secret|api_?key|token)\b\s*[:=]\s*["\'][^"\'\s$<{]{8,}["\']'),
    'saudi_iban': re.compile(rb'\bSA\d{2}[0-9A-Z]{20}\b'),
    'saudi_mobile': re.compile(rb'(?<!\d)(?:\+?966|0)5\d{8}(?!\d)'),
    'saudi_national_id_like': re.compile(rb'(?<![\d.])[12]\d{9}(?![\d.])'),
}
SENSITIVE_PATHS = re.compile(r'(^|/)(\.env(\..*)?|.*service-account.*\.json|.*-firebase-adminsdk-.*\.json|.*\.pem|.*\.key|id_rsa.*|credentials.*\.json)$', re.I)

objs = subprocess.run(['git', '-C', REPO, 'rev-list', '--all', '--objects'], capture_output=True, text=True, check=True).stdout.splitlines()
blob_paths = collections.defaultdict(set)
for line in objs:
    parts = line.split(' ', 1)
    if len(parts) == 2: blob_paths[parts[0]].add(parts[1])
cat = subprocess.Popen(['git', '-C', REPO, 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
hits = collections.defaultdict(lambda: {'files': set(), 'values': set()})
sens_paths = set(); scanned = 0
for sha, paths in blob_paths.items():
    for p in paths:
        if SENSITIVE_PATHS.search(p): sens_paths.add(p)
    cat.stdin.write((sha + '\n').encode()); cat.stdin.flush()
    hdr = cat.stdout.readline().split()
    if len(hdr) < 3: continue
    typ, size = hdr[1].decode(), int(hdr[2]); data = cat.stdout.read(size); cat.stdout.read(1)
    if typ != 'blob' or size > 2_000_000 or b'\x00' in data[:8000]: continue
    scanned += 1
    for name, rx in PATTERNS.items():
        for m in rx.finditer(data):
            hits[name]['values'].add(hashlib.sha256(m.group(0)).hexdigest()[:10])
            hits[name]['files'].update(paths)
cat.stdin.close(); cat.wait()
res = {'blobs_scanned': scanned, 'sensitive_named_paths_in_history': sorted(sens_paths),
       'patterns': {k: {'distinct_values': len(v['values']), 'files': sorted(v['files'])[:40], 'files_total': len(v['files']), 'value_fingerprints': sorted(v['values'])[:20]} for k, v in sorted(hits.items())}}
if '--json' in sys.argv: print(json.dumps(res, ensure_ascii=False, indent=1))
else:
    print(f"ملفات (blobs) ممسوحة: {scanned}")
    print(f"مسارات بأسماء حساسة في السجل: {len(sens_paths)} {sorted(sens_paths)[:10]}")
    for k, v in res['patterns'].items(): print(f"{k}: قيم مختلفة {v['distinct_values']} في {v['files_total']} مسار — مثال: {v['files'][:5]}")
HIGH = ['private_key_block', 'gcp_service_account_key', 'aws_access_key_id', 'github_token', 'slack_token', 'stripe_live_key', 'openai_or_anthropic_key']
if '--fail-on-find' in sys.argv and any(res['patterns'].get(k, {}).get('distinct_values') for k in HIGH): sys.exit(1)

