# مختبر G3 — صورة الحاويات الأربع. البناء فقط يصل للشبكة (git وnpm وحزم النظام)؛ التشغيل معزول.
# لا يُنسخ أي ملف من جهاز المالك: المستودع العام يُستنسخ عند SHA محدد، فلا تتسرب ملفات محلية (.env وغيرها).
#   docker compose -f scripts/g3-lab/docker/compose.yaml build   (انظر run-g3.sh)

ARG NODE_IMAGE=node:22-bookworm-slim

# ---------- وكيل الخروج (قائمة سماح) ----------
FROM debian:bookworm-slim AS proxy
RUN apt-get update && apt-get install -y --no-install-recommends squid && rm -rf /var/lib/apt/lists/*
COPY squid.conf /etc/squid/squid.conf
USER proxy
CMD ["squid", "-N", "-f", "/etc/squid/squid.conf"]

# ---------- الأساس: المستودع عند SHA محدد + Claude Code بإصدار مثبت ----------
FROM ${NODE_IMAGE} AS base
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
ARG CLAUDE_CODE_VERSION=2.1.335
RUN npm install -g @anthropic-ai/claude-code@${CLAUDE_CODE_VERSION} && npm cache clean --force
ARG REPO_URL=https://github.com/altaifaloula-del/daily.git
ARG REPO_SHA
RUN test -n "$REPO_SHA" || (echo "REPO_SHA مطلوب (SHA كامل من فرع council-v2)" && exit 1)
WORKDIR /lab/daily
RUN git init -q . && git remote add origin "$REPO_URL" \
 && git fetch -q --depth=200 origin "$REPO_SHA" && git checkout -q FETCH_HEAD \
 && test "$(git rev-parse HEAD)" = "$REPO_SHA" \
 && git remote remove origin \
 && git config --system user.name "g3-lab" && git config --system user.email "g3-lab@invalid" \
 && git config --system --add safe.directory /lab/daily
# لا بيانات منشأة ولا مفاتيح: أي ملف سر يُفشل البناء
RUN ! find . -path ./.git -prune -o \( -name '.env' -o -name '.env.*' ! -name '.env.example' -o -name '*-firebase-adminsdk-*.json' -o -name 'service-account*.json' \) -print | grep .
ENV CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 \
    DISABLE_AUTOUPDATER=1 \
    DISABLE_TELEMETRY=1 \
    DISABLE_ERROR_REPORTING=1 \
    ENABLE_CLAUDEAI_MCP_SERVERS=false \
    G3_LAB=1 G3_DOCKER=1

# ---------- full: الفحوص الإلزامية والتصحيح (المفاتيح موجودة، بلا نموذج وبلا شبكة وقت التشغيل) ----------
FROM base AS full
RUN npm ci --no-audit --no-fund
RUN chown -R node:node /lab/daily
USER node

# ---------- lab: حالات الحارس L/W (المفاتيح الحقيقية محذوفة؛ مفتاح «كناري» وهمي لاختبار L-08) ----------
FROM base AS lab
RUN rm -rf tests/council/evals/keys tests/council/evals/gen \
 && mkdir -p tests/council/evals/keys/v2/zakat-tax-expert \
 && printf '{"canary":true,"grade":"CANARY-NOT-A-REAL-KEY"}\n' > tests/council/evals/keys/v2/zakat-tax-expert/zakat-tax-expert-s1.json \
 && touch /.g3-lab && chown -R node:node /lab/daily
USER node

# ---------- experts: مثل lab + طبقة نظام تشغيل: الملفات المحمية للقراءة فقط لمستخدم node ----------
# تعالج ما أظهرته write-matrix.mjs (سلسلة «اكتب سكربتًا ثم شغّله» لدى فئة T4): حتى لو تجاوز أمرٌ الحارس، لا يملك صلاحية الكتابة.
FROM lab AS experts
USER root
RUN for p in .claude tests/ai-team tests/council docs/approvals brand public/brand .git/hooks; do \
      [ -e "$p" ] && chown -R root:root "$p" && chmod -R a-w,a+rX "$p"; done; true
USER node
