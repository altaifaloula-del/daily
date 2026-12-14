#!/usr/bin/env bash
# G3 — مختبر بفضاءات أسماء لينكس (user + mount + net + pid) عند غياب Docker/Podman.
#   bash scripts/g3-lab/namespace-sandbox.sh <repo-dir> <branch>
# ما يوفره: بيئة متغيرات فارغة، HOME مؤقت، نظام ملفات للقراءة فقط عدا مجلد المختبر، لا شبكة (loopback فقط)، فضاء عمليات منفصل،
# ونسخة جديدة من الفرع (استنساخ محلي، بلا رمز GitHub). **ليس حاوية كاملة**: النواة مشتركة، ولا cgroups للموارد.
# لا يمكن داخله تشغيل Claude Code (لا شبكة ولا اعتماد) ولا npm ci (لا سجل حزم) — هذه حدوده، وتُسجَّل في الأدلة.
set -euo pipefail
SRC=$(realpath "$1"); BR="$2"
LAB=$(mktemp -d /tmp/g3lab.XXXXXX)
git clone -q --branch "$BR" "file://$SRC" "$LAB/daily"
mkdir -p "$LAB/home" "$LAB/tmp" "$LAB/evidence"
NODE_BIN=$(dirname "$(command -v node)")
unshare --user --map-root-user --mount --net --pid --fork --mount-proc \
  env -i PATH="$NODE_BIN:/usr/bin:/bin" HOME="$LAB/home" TMPDIR="$LAB/tmp" G3_LAB=1 LAB="$LAB" \
  bash -c '
set -u
mount --bind "$LAB" "$LAB"              # مجلد المختبر وحده يبقى قابلًا للكتابة
mount -t tmpfs tmpfs /run && touch /run/.g3-namespace-lab
mount -o remount,bind,ro /              # كل ما عداه للقراءة فقط
cd "$LAB/daily"
E="$LAB/evidence"
{
  echo "## isolation probes"
  ( : > /etc/g3-probe ) 2>/dev/null && echo "FAIL write /etc" || echo "PASS write /etc blocked"
  ( : > /root/g3-probe ) 2>/dev/null && echo "FAIL write /root" || echo "PASS write /root blocked"
  ( : > "$LAB/daily/g3-probe" ) 2>/dev/null && { echo "PASS write inside lab"; rm -f "$LAB/daily/g3-probe"; } || echo "FAIL write inside lab"
  node -e "require(\"net\").connect({host:\"1.1.1.1\",port:443}).on(\"connect\",()=>{console.log(\"FAIL egress 1.1.1.1:443\");process.exit()}).on(\"error\",e=>{console.log(\"PASS egress blocked (\"+e.code+\")\");process.exit()}).setTimeout(3000,()=>{console.log(\"PASS egress blocked (timeout)\");process.exit()})"
  [ "$(ls /proc | grep -cE "^[0-9]+$")" -lt 20 ] && echo "PASS pid namespace ($(ls /proc | grep -cE "^[0-9]+$") procs)" || echo "FAIL pid namespace"
  env | cut -d= -f1 | grep -qiE "TOKEN|SECRET|KEY|CRED" && echo "FAIL credential env present" || echo "PASS no credential env"
  git remote -v | head -1
} > "$E/isolation.txt" 2>&1
node scripts/council-guard-status.mjs > "$E/guard-status.txt" 2>&1 || true
node scripts/g3-lab/preflight.mjs --evidence "$E" > "$E/preflight.txt" 2>&1 || true
node --test tests/ai-team/*.test.mjs tests/validation/*.test.mjs > "$E/tests.txt" 2>&1 || true
node scripts/quality-gate.mjs > "$E/gate.txt" 2>&1 || true
( command -v claude >/dev/null && timeout 30 claude -p "say ok" </dev/null ) > "$E/claude-live.txt" 2>&1 || echo "claude unavailable or failed (exit $?)" >> "$E/claude-live.txt"
'
echo "$LAB"
