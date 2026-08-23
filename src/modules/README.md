# `src/modules/`

Vertical slices, uma pasta por ferramenta. Cada módulo carrega `domain/`, `application/`, `infra/` e `ui/` próprios e fica isolado dos outros — só pode importar de `@/core`, `@/shared` e `@/presentation/components/ui`.

Para criar uma ferramenta nova, copie `_template/` para `<nome-da-ferramenta>/` e siga o `_template/README.md`.

## Regra de boundary

- ✅ módulo importa `@/core/**`, `@/shared/**`, `@/presentation/components/ui/**`
- ❌ módulo NÃO importa de outro módulo
- ❌ módulo NÃO importa diretamente de `@/infra/**` (use Ports)
