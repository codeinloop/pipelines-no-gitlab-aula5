# `_template/` — Esqueleto para criar uma ferramenta nova

Copie esta pasta para `src/modules/<nome-kebab>/` e siga os passos abaixo. Não edite `_template/` diretamente — ela serve só como referência.

## Estrutura

```
<nome-kebab>/
├── domain/           # entidades + value objects + erros do domínio (sem deps de framework)
├── application/
│   └── ports/        # interfaces que o use case depende (DIP)
│   └── use-cases/    # orquestram domain + ports
├── infra/            # adapters concretos das ports (Prisma, HTTP, fs, etc.)
└── ui/               # React components/pages específicos da ferramenta
```

## Passo-a-passo

1. **Copiar template:**
   ```bash
   cp -r src/modules/_template src/modules/<nome-kebab>
   ```

2. **Criar Port (interface) em `application/ports/`:**
   ```ts
   // src/modules/<nome>/application/ports/i-<nome>-repo.ts
   export interface I<Nome>Repo {
     find(id: string): Promise<Entity | null>;
   }
   ```

3. **Criar Adapter em `infra/`:**
   ```ts
   // src/modules/<nome>/infra/<nome>-repo.prisma.ts
   import type { I<Nome>Repo } from "../application/ports/i-<nome>-repo";
   export class <Nome>RepoPrisma implements I<Nome>Repo { /* ... */ }
   ```

4. **Criar Use Case em `application/use-cases/`:**
   ```ts
   // src/modules/<nome>/application/use-cases/do-something.ts
   export async function doSomething(repo: I<Nome>Repo, input: Input) { /* ... */ }
   ```

5. **Criar UI em `ui/` e rota em `app/[locale]/(tools)/tools/<slug>/page.tsx`:**
   ```tsx
   import { <NomeFeature> } from "@/modules/<nome>/ui/<nome>-feature";
   export default function Page() { return <<NomeFeature> />; }
   ```

6. **Registrar no catálogo `Tool` (Postgres):**
   ```sql
   INSERT INTO "Tool" (slug, name_pt, name_en, description_pt, description_en, icon, category, enabled, "order")
   VALUES ('<slug>', '...', '...', '...', '...', '<lucide-icon>', '<category>', true, 100);
   ```

7. **Smoke test:**
   ```bash
   bun dev
   # Visitar http://localhost:3000/pt/tools/<slug>
   ```

## Boundaries (lint vai bloquear se violar)

- `domain/` não importa nada — é o núcleo.
- `application/` importa `domain/` apenas.
- `infra/` importa `domain/` + `application/ports/` apenas. Implementa as ports.
- `ui/` importa `application/use-cases/` (e composições) + `@/presentation/components/ui/`.
- Nenhum arquivo do módulo importa de outro módulo (`src/modules/<outro>/`).

Se precisar compartilhar entre módulos: extrair para `src/core/` ou `src/shared/`.
