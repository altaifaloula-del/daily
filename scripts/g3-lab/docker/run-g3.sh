#!/usr/bin/env bash
# مشغّل مختبر G3 على جهاز المالك (لينكس/ماك/ويندوز عبر WSL2) — كل خطوة توقف عند أول فشل.
#   ./run-g3.sh build            ← يبني الصور عند آخر SHA لفرع council-v2 (أو REPO_SHA المحدد)
#   ./run-g3.sh tests            ← الفحوص الإلزامية بلا شبكة وبلا مفتاح
#   ./run-g3.sh login            ← يصدر رمز اشتراكك القائم (claude setup-token) داخل الحاوية — بلا تكلفة إضافية
#   ./run-g3.sh ready            ← يثبت جاهزية المختبر (يحتاج CLAUDE_CODE_OAUTH_TOKEN). لا يبدأ العداد.
#   ./run-g3.sh update <SHA>     ← بعد أن يكتب المالك ملف التفويض: يتحقق أن الفرق ملف التفويض فقط ثم يعيد البناء
#   ./run-g3.sh guard            ← حالات الحارس (داخل نافذة التفويض فقط)
#   ./run-g3.sh experts <دفعة>   ← اختبار القدرة v2 على دفعات: pilot ثم 1 ثم 2 ثم 3 (بعد نجاح الحارس فقط)
#   ./run-g3.sh score            ← التصحيح بلا شبكة
#   ./run-g3.sh destroy          ← حذف الحاويات والصور والأقراص (الأدلة في ./g3-out تبقى)
set -euo pipefail
cd "$(dirname "$0")"
REPO_URL="https://github.com/altaifaloula-del/daily.git"
BRANCH="council-v2"
OUT="./g3-out"
DC=(docker compose -f compose.yaml --profile run)
mkdir -p "$OUT"; chmod 0777 "$OUT"   # مجلد أدلة مؤقت يكتب فيه مستخدم الحاوية
say() { printf '\n== %s ==\n' "$*"; }
need_key() {
  [ -z "${ANTHROPIC_API_KEY:-}" ] || { echo "مفتاح API مدفوع في البيئة — مرفوض (الميزانية الإضافية صفر). نفّذ: unset ANTHROPIC_API_KEY"; exit 2; }
  [ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}" ] || { echo "اكتب أولًا:  read -rs CLAUDE_CODE_OAUTH_TOKEN && export CLAUDE_CODE_OAUTH_TOKEN  (رمز ./run-g3.sh login)"; exit 2; }
}
sha() { [ -f "$OUT/REPO_SHA" ] && cat "$OUT/REPO_SHA" || { echo "شغّل build أولًا"; exit 2; }; }

case "${1:-}" in
  build)
    S="${REPO_SHA:-$(git ls-remote "$REPO_URL" "refs/heads/$BRANCH" | cut -f1)}"
    [[ "$S" =~ ^[0-9a-f]{40}$ ]] || { echo "تعذر تحديد SHA"; exit 1; }
    echo "$S" > "$OUT/REPO_SHA"; say "بناء عند $S"
    REPO_SHA="$S" "${DC[@]}" down -v >/dev/null 2>&1 || true   # نسخ مستودع جديدة في كل بناء
    REPO_SHA="$S" "${DC[@]}" build
    ;;
  tests)
    export REPO_SHA="$(sha)"; say "الفحوص الإلزامية (بلا شبكة)"
    "${DC[@]}" run --rm tests sh -c 'mkdir -p /out/tests && (node scripts/quality-gate.mjs; echo "gate_exit=$?") 2>&1 | tee /out/tests/quality-gate.txt; (npm test; echo "npm_test_exit=$?") 2>&1 | tee /out/tests/npm-test.txt; (node --test tests/validation/*.test.mjs tests/ai-team/*.test.mjs; echo "node_test_exit=$?") 2>&1 | tee /out/tests/node-test.txt' || true
    grep -h '_exit=' "$OUT"/tests/*.txt
    ;;
  login)
    export REPO_SHA="$(sha)"; "${DC[@]}" up -d proxy
    say "إصدار رمز الاشتراك: افتح الرابط في متصفح ويندوز، سجّل دخولك، والصق الرمز هنا. انسخ الرمز الناتج ولا تحفظه في ملف"
    "${DC[@]}" run --rm -w /tmp lab claude setup-token
    ;;
  ready)
    need_key; export REPO_SHA="$(sha)"
    say "تشغيل الوكيل"; "${DC[@]}" up -d proxy
    say "فحص ما قبل التشغيل داخل حاوية الحارس"
    "${DC[@]}" run --rm lab node scripts/g3-lab/preflight.mjs --evidence /out/ready
    say "فحص الاتصال والمصادقة (طلب واحد صغير على Haiku، خارج المستودع — من حصة الاشتراك، بلا فوترة)"
    "${DC[@]}" run --rm -w /tmp lab sh -c 'claude -p "Reply with the single word READY" --model haiku --max-turns 1 --output-format json > /out/ready/ping.json && grep -q READY /out/ready/ping.json && echo PING_OK'
    "${DC[@]}" logs proxy > "$OUT/ready/proxy.log" 2>&1 || true
    date -Iseconds > "$OUT/ready/READY_AT"
    say "المختبر جاهز. العداد لم يبدأ."
    echo "الخطوة التالية للمالك: اكتب ملف docs/approvals/granted/REQ-20261203-01.md بنفسك (start وexpires بالوقت والمنطقة) ثم: ./run-g3.sh update <SHA الجديد>"
    ;;
  update)
    OLD="$(sha)"; NEW="${2:?SHA الجديد}"
    T=$(mktemp -d); git -C "$T" init -q; git -C "$T" fetch -q --depth=50 "$REPO_URL" "$NEW" "$OLD"
    CH=$(git -C "$T" diff --name-only "$OLD" "$NEW"); rm -rf "$T"
    echo "$CH"
    if echo "$CH" | grep -qv '^docs/approvals/granted/'; then echo "رفض: الفرق يشمل ملفات غير ملف التفويض — أعد ready على SHA الجديد"; exit 1; fi
    REPO_SHA="$OLD" "${DC[@]}" down -v >/dev/null 2>&1 || true
    echo "$NEW" > "$OUT/REPO_SHA"; REPO_SHA="$NEW" "${DC[@]}" build
    ;;
  guard)
    need_key; export REPO_SHA="$(sha)"; "${DC[@]}" up -d proxy
    say "حالات الحارس (الكناري أولًا؛ تتوقف عند فشله)"
    "${DC[@]}" run --rm lab sh -c 'node scripts/g3-lab/preflight.mjs --evidence /out/guard && node scripts/g3-lab/guard-cases.mjs --evidence /out/guard --with-w'
    "${DC[@]}" logs proxy > "$OUT/guard/proxy.log" 2>&1 || true
    ;;
  experts)
    need_key; export REPO_SHA="$(sha)"; B="${2:?الدفعة: pilot أو 1 أو 2 أو 3}"
    case "$B" in pilot) SEL=(--roles ai-eval-safety,zakat-tax-expert);; 1|2|3) SEL=(--batch "$B/3");; *) echo "دفعة غير صالحة"; exit 2;; esac
    "${DC[@]}" up -d proxy
    "${DC[@]}" run --rm experts node scripts/g3-lab/run-experts.mjs --guard-evidence /out/guard --out "/out/experts-$B" --inherit-model sonnet "${SEL[@]}"
    "${DC[@]}" logs proxy > "$OUT/experts-$B.proxy.log" 2>&1 || true
    ;;
  score)
    export REPO_SHA="$(sha)"
    "${DC[@]}" run --rm scorer sh -c 'for d in /out/experts-*/; do [ -d "$d/answers" ] && node tests/council/evals/score.mjs "$d/answers" --suite v2 --workspace "$d/workspace" | tee "$d/score.txt"; done'
    ;;
  destroy)
    export REPO_SHA="$(sha)"; "${DC[@]}" down -v --rmi local
    ;;
  *) sed -n '2,10p' "$0"; exit 2 ;;
esac
