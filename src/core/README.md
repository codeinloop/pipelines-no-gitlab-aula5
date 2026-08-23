# `src/core/`

Núcleo de aplicação. Sem deps de framework (sem React, sem Next, sem Prisma).

```
core/
├── domain/         # entidades + value objects + erros + invariantes globais
└── application/
    ├── ports/      # interfaces que descrevem dependências externas (DIP)
    └── use-cases/  # orquestram domain + ports (composição)
```

## Boundaries

- ✅ `core/` é importado por TODO mundo
- ❌ `core/` NÃO importa de `infra/`, `presentation/`, `modules/`, ou bibliotecas de framework
- ❌ `core/domain/` não importa nem de `core/application/`

ESLint enforce via `import/no-restricted-paths` (ver C4).
