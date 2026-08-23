@AGENTS.md

## Identity

- agent: fullstack-engineer    # cobre frontend (presentation, layout) + backend (route handlers, API)
- track: app                   # tracks deste repo: app | infra (trocar antes de rodar /gsd)
- project: codetools

## Project Context

- Vault: wiki/projects/codetools/
- SDD ativo: Codetools — Fundação Inicial — SDD (approved, v0.3)
- Execution: Codetools — Fundação Inicial — SDD — Execution

Este repo é um monolito Next.js fullstack que implementa dois tracks do SDD:

- app   → frontend e backend da aplicação:
          - src/app/[locale]/**        (UI, layouts, pages)
          - src/app/api/**             (route handlers — GET /api/tools, /api/__sentry-test)
          - src/app/sitemap.ts, robots.ts, [locale]/not-found.tsx (SEO)
          - src/middleware.ts          (next-intl, locale matcher)
          - src/presentation/**        (layout shell, theme provider, components)
          - src/core/**                (domain entities, ports — DI alvo do Next.js)
          - messages/{pt,en}.json      (i18n)

- infra → plataforma e dados:
          - prisma/**                  (schema, migrations)
          - src/infra/db/**            (prisma client singleton, Tool repo adapter)
          - src/infra/telemetry/**     (wrapper @sentry/nextjs)
          - Dockerfile, docker-compose.yml, .env.example
          - eslint.config.mjs          (regra import/no-restricted-paths)
          - next.config.ts             (withSentryConfig + withNextIntl)

O track docs vive no repo irmão codetools-docs/ (vault).
Para trocar de track, edite os campos `agent:` e `track:` acima e rode /gsd.
