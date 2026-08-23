# Relatório — UX/UI, Reposicionamento como Toolbox e Autenticação Global

Branch: `feat/domain-tools-monitoramento` · Data: 2026-07-06

Este relatório consolida as três frentes trabalhadas na branch: (1) revisão de UX/UI, (2) reposicionamento do produto como toolbox geral para devs com catálogo escalável + SEO, e (3) autenticação global com preservação de `returnTo`.

> **Correção de escopo (decisão do produto):** durante a fase 2 foram implementadas 5 ferramentas client-side (JSON formatter, Base64, URL encoder, UUID generator, JWT decoder) em 4 novas categorias. Por decisão do Danilo, elas foram **removidas antes do fechamento**: hoje o catálogo contém apenas as ferramentas de domínio que existem de fato. A arquitetura de catálogo multi-categoria permanece pronta para receber novas ferramentas quando forem pedidas.

---

## 1. O que estava errado antes

**Posicionamento e IA**
- O produto se comportava como "app de domínios": home, header, footer, sidebar e sitemap hardcoded em Domain Tools.
- Nenhum conceito de catálogo/categoria — cada ferramenta era amarrada manualmente em rota, navegação e sitemap (3+ lugares para editar ao adicionar uma ferramenta).
- URLs aninhadas (`/tools/domain-tools/dns-lookup/google.com`) menos limpas que o padrão SEO desejado.

**SEO**
- Títulos genéricos (`"Domain Tools"` fixo em inglês na página de categoria, sem i18n).
- Sem Open Graph, sem JSON-LD, canonical apenas no nível do layout.
- Sitemap dependia de um stub de banco e listava rotas `/tools/<slug>` que nem existiam.
- Sem conteúdo editorial nas páginas de ferramenta (o que faz / para quem / quando usar / FAQ).
- `robots.ts` com paths privados hardcoded por locale.

**UX/UI** (estado no início da branch)
- Experiência inconsistente entre páginas, estados vazios/erro/carregamento incompletos, hierarquia visual fraca, strings hardcoded — tratados na primeira fase da branch (shell de layout, sidebar com estados ready/empty/error, skip-to-content, breadcrumbs, cards consistentes, focus states).

**Auth**
- `/pt/tools/domain-tools/monitoring` redirecionava para `/pt?auth=failed` em vez de completar o login e voltar à rota original.

## 2. Como o produto foi reposicionado

O Codetools agora é um **toolbox geral para devs**, com Domain Tools como primeira categoria:

- **Registry central** (`src/modules/catalog/domain/registry.ts`): cada ferramenta declara categoria, slug, `requiresAuth`, `shareableInput` (URL GET compartilhável), `runsInBrowser`, ícone, ferramentas relacionadas e override de rota quando necessário. Navegação, páginas de categoria, índice de ferramentas, metadata, sitemap, robots e internal linking derivam 100% do registry.
- **Copy reposicionada** (pt + en): hero "Uma caixa de ferramentas para o seu dia a dia dev", sem prometer ferramentas que não existem.
- **Console do usuário**: monitoramento é a primeira ferramenta privada (badge "Requer login" no card, `noindex`, fora do sitemap, bloqueada no robots) — o padrão para futuras features pagas/privadas já está estabelecido no registry (`requiresAuth`).

## 3. Nova arquitetura de ferramentas/categorias

```
src/modules/catalog/
├── domain/registry.ts        # catálogo tipado + helpers de path (única fonte de verdade)
├── domain/registry.test.ts   # invariantes: slugs únicos, sem colisão tool×categoria,
│                             #   related válidos, conteúdo localizado completo
├── seo/tool-metadata.ts      # canonical, hreflang, OG, noindex por ferramenta/categoria
└── ui/
    ├── catalog-content.ts    # conteúdo localizado do toolbox e categorias (pt/en)
    ├── tool-seo-content.ts   # copy editorial por ferramenta: about/whoFor/whenToUse/FAQ (pt/en)
    ├── toolbox-shell.tsx     # breadcrumb + tabs da categoria (registry-driven)
    ├── tool-card.tsx         # card único usado em home/índice/categoria/relacionadas
    ├── tools-index.tsx       # /tools agrupado por categoria
    ├── category-landing.tsx  # landing de categoria
    ├── tool-seo-sections.tsx # seções editoriais + FAQ + ferramentas relacionadas
    ├── structured-data.tsx   # JSON-LD (BreadcrumbList, SoftwareApplication, FAQPage, WebApplication)
    └── tool-icon.tsx         # mapa ícone lógico → lucide
```

Adicionar uma ferramenta = 1 entrada no registry + conteúdo localizado + componente de UI. Rota, nav, sitemap, robots e SEO vêm de graça.

## 4. Mudanças de rota

| Antes | Agora | Mecanismo |
|---|---|---|
| — | `/{locale}/tools` (índice do catálogo) | rota nova |
| `/tools/domain-tools` (landing) | `/{locale}/tools/domain-tools` (landing de categoria) | página estática reescrita |
| `/tools/domain-tools/dns-lookup[/dominio]` | `/{locale}/tools/dns-lookup[/dominio]` | **301** via `next.config.ts` |
| idem whois / registrar / domain-expiration | URLs planas `/{locale}/tools/<slug>[/input]` | **301** via `next.config.ts` |
| aliases `whois-lookup`, `domain-registrar` | 301 direto para o slug canônico (sem cadeia de 2 hops) | `next.config.ts` |
| `/tools/domain-tools/monitoring` | **mantida** (contrato de `returnTo` do auth) | página estática |
| `/tools/domain-monitoring` | 301 para a URL histórica do monitoring | `next.config.ts` |

A rota dinâmica `/{locale}/tools/[slug]/[[...input]]` resolve categoria vs. ferramenta pelo registry; input só é aceito em ferramentas com `shareableInput` (senão 404); slugs desconhecidos caem no 404 localizado.

## 5. SEO implementado

- **Metadata por página**: título único (~51–59 chars antes do sufixo `· Codetools`), description 140–160 chars, canonical absoluto, hreflang `pt-BR`/`en`/`x-default`, Open Graph (url, siteName, locale, type) — tudo de `buildToolMetadata`/`buildCategoryMetadata`/`buildToolsIndexMetadata`.
- **Resultados compartilháveis**: `/en/tools/dns-lookup/google.com` tem título único (`DNS lookup: google.com`), canonical próprio e é indexável.
- **JSON-LD**: `BreadcrumbList` em todas as páginas do catálogo, `SoftwareApplication` + `FAQPage` nas páginas de ferramenta, `WebApplication` na home (serialização com escape de `<`).
- **Conteúdo editorial** em toda página de ferramenta: o que faz, para quem é, quando usar, 3 FAQs — abaixo da ferramenta para não atrapalhar o uso above-the-fold; internal linking via "Ferramentas relacionadas" (registry).
- **Sitemap** (`src/app/sitemap.ts`): derivado do registry — home, `/tools`, categorias e ferramentas públicas, ambos os locales, com `alternates.languages`. Sem dependência de banco.
- **Robots** (`src/app/robots.ts`): bloqueia `/api/` e as ferramentas privadas (derivadas do registry, ambos os locales); aponta o sitemap.

## 6. Indexação pública vs. privada

- Públicas (dns-lookup, whois, registrar, domain-expiration + páginas de catálogo): indexáveis, no sitemap, canonical + hreflang.
- Privadas (`requiresAuth: true`, hoje só monitoring): `robots: noindex, nofollow` na página, fora do sitemap, `Disallow` no robots.txt — as três camadas derivam do mesmo flag do registry.

## 7. i18n

- Zero strings hardcoded voltadas ao usuário: tudo em `messages/{pt,en}.json` ou nos arquivos de conteúdo tipados por módulo (`*-content.ts`), incluindo copy de SEO, JSON-LD e labels de navegação.
- Paridade de chaves pt/en verificada programaticamente (0 divergências).
- Copy pt escrita nativamente (não tradução literal); termos técnicos mantidos em inglês onde é o uso corrente (payload, nameserver, registrar).
- `MonitoringContent` ganhou `navLabel` e `cta` para o card unificado.

## 8. Autenticação (estado validado)

Arquitetura global, não amarrada a rota:

- **Entrada única**: `/api/auth/login?locale=<l>&returnTo=<path>` → Google OAuth com PKCE S256, state **assinado (HMAC)** carregando `locale`, `returnTo`, nonce e expiração; nonce e verifier em cookies HTTP-only de 10 min.
- **`returnTo` preservado** dentro do state assinado — sobrevive ao round-trip pelo provedor; validado contra open redirect (só paths relativos, rejeita `//` e `\`).
- **Callback** (`/api/auth/google/callback`): valida state/nonce/expiração, faz upsert do usuário, cria cookie de sessão **HTTP-only assinado (HMAC-SHA256, 30 dias)** e redireciona para o `returnTo` original. `/{locale}?auth=failed` **só** no catch de falha real do provedor/validação.
- **Proteção server-side**: a página de monitoring valida sessão no servidor (`getCurrentUser`) e redireciona com `returnTo`; os endpoints de monitoring retornam 401 sem sessão e rejeitam mutação cross-origin. Nenhum token em `localStorage`/`sessionStorage`.
- **Locale preservado** em login, callback e failure path.

### 8.1 Diagnóstico local: por que `/pt/tools/domain-tools/monitoring` voltava para `/pt?auth=failed`

Reproduzido e corrigido em 2026-07-06. Eram **dois problemas de ambiente local**, não de fluxo:

1. **`AUTH_SECRET` vazio no `.env`** — o fallback de dev gerava um segredo aleatório *por instância de módulo*. No `next dev` (Turbopack), `/api/auth/google` e o callback são bundles separados: o `state` assinado na ida não validava na volta → catch → `auth=failed`. Correções: segredo real de 96 chars gerado no `.env` **e** fallback de dev agora é determinístico (derivado de `NEXT_PUBLIC_APP_URL`), eliminando a classe do bug; `.env.example` documenta como gerar.
2. **`DATABASE_URL` apontando para o Postgres de outro projeto** (porta 5432 estava ocupada pelo container `sdd-004-checkin`; erro `28P01` invalid password) — o upsert do usuário no callback falharia mesmo com state válido. Correção: container dedicado `codetools-pg` na porta **5433**, `DATABASE_URL` atualizado e migration `0001_domain_tools.sql` aplicada.

Prova (curl com cookie jar): state válido + code falso → erro somente na troca de token (`HTTP 400` do Google, esperado); state adulterado → `OAuth state validation failed`. Com um code real de browser o fluxo completa e retorna ao `returnTo`.

### 8.2 Login global no header

O login agora é visível globalmente, não só ao esbarrar numa página privada:

- **Deslogado**: botão "Entrar" no header em todas as páginas, apontando para `/api/auth/login?locale=<l>&returnTo=<página atual>` (path atual via header `x-pathname` do proxy).
- **Logado**: avatar (foto do Google ou inicial) + nome + botão "Sair" (POST `/api/auth/logout` com verificação de origem).
- Composição respeita as camadas: `app/[locale]/layout.tsx` busca a sessão (com degradação para "deslogado" se o banco falhar) e passa props para `presentation/layout/header.tsx`, que só renderiza. Strings em `messages/{pt,en}.json` (`Header.signIn`/`Header.signOut`).

## 9. Testes executados (tudo verde)

| Suíte | Resultado |
|---|---|
| `bunx tsc --noEmit` | 0 erros |
| `bunx eslint .` | 0 erros |
| `bun test` | **53 pass**, 0 fail (16 skip = testes de integração que exigem PostgreSQL via `INTEGRATION_DATABASE_URL`) |
| `bun run build` (produção) | OK — árvore de rotas conforme o desenho |
| Playwright e2e (`bun run test:e2e`) | **11/11 pass** (inclui o sign-in global do header com returnTo) |

Cobertura e2e: índice do catálogo, landing de categoria, troca de ferramenta preservando o domínio consultado, formulário vazio, submit navegando para URL canônica, resultado direto por URL, domínio inválido sem crash, 301 das rotas legadas, **fluxo de auth do monitoring com `returnTo` preservado**, e ferramenta pública sem login. Unit/route tests cobrem login/logout/callback, boundary de sessão da página de monitoring, invariantes do registry e slugs.

Também rodou uma revisão em 5 dimensões (i18n, a11y, SEO, corretude, consistência de UX) — a rodada via subagentes caiu no limite de sessão do plano e foi refeita inline; itens verificados: paridade i18n, hierarquia de headings (1 h1/página), landmarks sem duplicação, guarda de open redirect, ausência de loops/cadeias de redirect, ausência de referências órfãs às ferramentas removidas.

## 10. Decisões de UX/UI

- Ferramenta **acima da dobra**; conteúdo editorial/SEO abaixo de um divisor.
- Um único idioma visual de card (`ToolCard`) em home, índice, categoria e relacionadas; badge de cadeado para ferramentas privadas.
- Breadcrumb consistente (`Codetools / Todas as ferramentas / Categoria / Ferramenta`) + tabs de categoria com `aria-current` e fade de overflow no mobile.
- Home enxuta: hero honesto → grid de ferramentas (registry) → "como funciona" em 3 passos.
- Estados cobertos: loading acessível (`role="status"` + `sr-only`), empty states com borda tracejada, erros com retry, 404 localizado com CTA para o catálogo.

## 11. Arquivos principais alterados/criados

- **Novos**: `src/modules/catalog/**` (10 arquivos), `src/app/[locale]/(tools)/tools/page.tsx`, `.../tools/[slug]/[[...input]]/page.tsx`, `src/app/[locale]/[...rest]/page.tsx`, `e2e/domain-tools.e2e.ts`, `playwright.config.ts`.
- **Reescritos**: home `(tools)/page.tsx`, `(tools)/layout.tsx` (sidebar registry-driven, sem stub de DB), `tools/domain-tools/page.tsx` (landing de categoria), `sitemap.ts`, `robots.ts`, redirects do `next.config.ts`.
- **Ajustados**: monitoring page (novo shell), header/footer (links `/tools`), `not-found.tsx`, `messages/{pt,en}.json`, `monitoring-content.ts`, `tool-routes.ts` (só vocabulário de slugs), README e `docs/domain-tools.md`.
- **Removidos**: `domain-tools-shell.tsx`, `domain-tools-landing-page.tsx`, `domain-tools-content.ts`, rota legada `[tool]/[[...domain]]`, módulo `dev-tools` (por decisão de escopo) e script temporário `scripts/__shots.tmp.mjs`.

## 12. Recomendações restantes

1. **Configuração manual no Google OAuth**: garantir o redirect URI `${NEXT_PUBLIC_APP_URL}/api/auth/google/callback` no console do Google para cada ambiente (única configuração externa pendente).
2. Com uma única categoria, `/tools` e `/tools/domain-tools` ficam parecidas — aceitável agora; ganha valor com a segunda categoria. Alternativa: redirecionar `/tools` → categoria até lá.
3. `GET /api/tools` ainda lê o stub de banco do SDD de fundação; quando o catálogo virar API, servir do registry.
4. Quando novas ferramentas forem pedidas, o caminho é: entrada no registry + conteúdo pt/en + componente — nav/SEO/sitemap são automáticos.
5. Rodar os testes de integração (16 skips) no CI com o service container de PostgreSQL já configurado.
6. Considerar `og:image` (hoje o OG vai sem imagem) e monitorar CTR no Search Console após o deploy dos 301s.
