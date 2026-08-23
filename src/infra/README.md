# `src/infra/`

Adapters concretos: Prisma, Sentry, i18n config, AI providers (futuro). Implementam Ports definidas em `core/application/ports/`.

```
infra/
├── db/            # Prisma client singleton + repos (track infra)
├── i18n/          # next-intl config + getRequestConfig
├── telemetry/     # wrapper @sentry/nextjs (track infra)
└── ai/            # placeholder para providers de IA
```

## Boundaries

- ✅ `infra/` importa `core/`, `shared/`
- ❌ `infra/` NÃO importa de `presentation/`, `modules/`, ou app routes
- ❌ código de `core/` NUNCA importa de `infra/` (use Ports)
