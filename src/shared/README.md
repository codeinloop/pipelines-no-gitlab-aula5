# `src/shared/`

Cross-cutting concerns: tipos genéricos, validação de env, utils sem dependência de domínio.

```
shared/
├── env.ts         # validação de env vars via zod (futuro)
└── types/         # tipos primitivos compartilhados (Locale, Brand<>, etc.)
```

## Boundaries

- ✅ `shared/` é importado por TODO mundo
- ❌ `shared/` NÃO importa de NADA do projeto (só libs de terceiros)
