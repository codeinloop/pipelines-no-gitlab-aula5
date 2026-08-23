# syntax=docker/dockerfile:1.7
#
# Codetools-app — multi-stage standalone build (Next.js 16 + Bun + node runtime).
#
# Stages:
#   1. deps     instala node_modules cached por bun.lock
#   2. builder  bun run build → .next/standalone (Next 16 standalone output)
#   3. runner   node:22-alpine + standalone server.js (sem bun na imagem final)
#
# Track app entrega só este Dockerfile pra desbloquear docker push no pipeline.
# Track infra acrescenta: instrumentation.ts (Sentry), prisma generate no build,
# entrypoint com `prisma migrate deploy`, healthcheck de DB, etc.

# ============================================================================
# Stage 1: deps
# ============================================================================
FROM oven/bun:1-alpine AS deps
WORKDIR /app

# Copia só os manifests pra maximizar cache
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts

# ============================================================================
# Stage 2: builder
# ============================================================================
FROM oven/bun:1-alpine AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN bun run build

# ============================================================================
# Stage: cronjob — imagem mínima (~10MB) que dispara o cron de monitoramento
# via HTTP no Service do app. Buildada pelo job docker-build-cronjob do CI
# (--opt target=cronjob) e publicada em $CI_REGISTRY_IMAGE/cronjob.
# Fica ANTES do runner de propósito: o build default (sem target) continua
# produzindo a imagem do app.
# ============================================================================
FROM alpine:3.20 AS cronjob

# "cron" já existe como grupo no alpine — usar nome próprio evita colisão.
RUN apk add --no-cache curl ca-certificates \
 && addgroup -S -g 1001 cronjob \
 && adduser -S -u 1001 -G cronjob cronjob

COPY scripts/cronjob/tick.sh /usr/local/bin/cron-tick
RUN chmod +x /usr/local/bin/cron-tick

USER cronjob

ENTRYPOINT ["/usr/local/bin/cron-tick"]

# ============================================================================
# Stage final (default): runner — node:22-alpine sem bun
# ============================================================================
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# .next/standalone já carrega o subset de node_modules necessário + server.js
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# Static + public ficam fora do standalone — copiar separadamente
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# Migrations SQL — aplicadas no boot quando RUN_MIGRATIONS_ON_BOOT=true
# (src/instrumentation.ts); o runner lê de $PWD/migrations.
COPY --from=builder --chown=nextjs:nodejs /app/migrations ./migrations

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
