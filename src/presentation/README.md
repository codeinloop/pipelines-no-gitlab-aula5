# `src/presentation/`

Camada de UI compartilhada (não específica de uma ferramenta).

```
presentation/
├── components/
│   ├── ui/        # shadcn primitives (instaladas via CLI em C3)
│   └── magic/     # Magic UI components (instaladas em C3)
├── layout/        # header, sidebar, footer, theme-provider, theme-toggle, locale-switch
└── styles/        # tokens semânticos e snippets globais
```

## Boundaries

- ✅ `presentation/` importa `core/` (entidades, types), `shared/`, libs de UI
- ❌ `presentation/` NÃO importa de `infra/` (UI consome use cases via Server Components/Server Actions, não direto do DB)
- ❌ `presentation/` NÃO importa de `modules/<específico>/` — UI específica de tool fica em `modules/<nome>/ui/`
