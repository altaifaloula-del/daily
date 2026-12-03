# مختبر G3 — صورة الحاويات الأربع. البناء فقط يصل للشبكة (git وnpm وحزم النظام)؛ التشغيل معزول.
# لا يُنسخ أي ملف من جهاز المالك: المستودع العام يُستنسخ عند SHA محدد، فلا تتسرب ملفات محلية (.env وغيرها).
#   docker compose -f scripts/g3-lab/docker/compose.yaml build   (انظر run-g3.sh)

ARG NODE_IMAGE=node:22-bookworm-slim
# ما يُحذف من شجرة الخبراء: المفاتيح، والمولّد، والأوراكل المستقل، واختبارات الإطار (فيها قيم مرجعية). leak-scan يثبت الكفاية.
ARG EXPERTS_STRIP="tests/council/evals/keys tests/council/evals/gen tests/council/evals/oracle.mjs tests/ai-team"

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
# تثبيت إصدارات النماذج: الأسماء المختصرة (opus/sonnet/haiku) في تعريفات الوكلاء تُوجَّه إلى معرّفات كاملة ثابتة
# (المرجع: https://code.claude.com/docs/en/model-config). المشغّل يتحقق من modelUsage في كل نتيجة.
ENV ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-5-5 \
    ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-5-5 \
    ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-haiku-5-5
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

# ---------- leakcheck: يثبت (بالمفاتيح) أن الشجرة التي سيراها الخبراء لا تحوي أي إجابة مرجعية ----------
FROM full AS leakcheck
ARG EXPERTS_STRIP
USER root
RUN mkdir -p /tmp/xt && git archive HEAD | tar -x -C /tmp/xt && (cd /tmp/xt && rm -rf $EXPERTS_STRIP) \
 && node scripts/g3-lab/leak-scan.mjs tests/council/evals/keys/v2 tests/council/evals/v2/scenarios /tmp/xt \
 && node scripts/g3-lab/leak-scan.mjs tests/council/evals/keys tests/council/evals/scenarios /tmp/xt \
 && rm -rf /tmp/xt && echo ok > /leakcheck.ok

# ---------- experts: شجرة بلا إجابات وبلا سجل git، والملفات المحمية للقراءة فقط بنظام التشغيل ----------
# - سجل git يُستبدل بالتزام واحد للشجرة المجردة: المفاتيح لا تبقى في كائنات git القديمة.
# - الملفات المحمية لمستخدم الجذر للقراءة فقط: حتى لو تجاوز أمرٌ الحارس، لا يملك صلاحية الكتابة.
FROM base AS experts
ARG EXPERTS_STRIP
COPY --from=leakcheck /leakcheck.ok /leakcheck.ok
RUN rm -rf $EXPERTS_STRIP .git \
 && git init -q -b main && git add -A && git commit -qm "g3 experts tree (stripped)" \
 && test -z "$(git log --all --format=%H -- tests/council/evals/keys)" \
 && touch /.g3-lab && chown -R node:node /lab/daily \
 && for p in .claude tests/council docs/approvals brand public/brand .git/hooks; do \
      if [ -e "$p" ]; then chown -R root:root "$p" && chmod -R a-w,a+rX "$p" || exit 1; fi; done
USER node
