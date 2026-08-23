# Public API v1 + Integrated Documentation — Implementation Report

Date: 2026-07-08. Scope: expose the existing DNS/domain tools as a free, versioned public API with documentation fully integrated into the product UI, internationalized, multi-replica-safe, and ready for future monetization.

---

## 1. What was inspected

Full codebase discovery covering: the tool catalog and dynamic tool route (`src/modules/catalog`, `src/app/[locale]/(tools)/tools/[slug]/[[...input]]/page.tsx`), all existing API routes (`src/app/api/**`), the domain-tools module (domain, application, infra adapters, UI), DI factories, i18n (next-intl v4 + per-locale TS content records), auth (Google OAuth + stateless signed session cookies), database (raw `pg`, advisory-lock migrations, email outbox), testing setup (`bun test` + Playwright), deployment (standalone Dockerfile, GitLab CI, k3s GitOps), and the installed Next.js 16.3.0-canary.5 conventions (`node_modules/next/dist/docs/` — notably `middleware` → `proxy` rename, already migrated in this repo; async `params`/`headers`).

## 2. Current state of the DNS tools (before this work)

- Four public tools — **DNS lookup, WHOIS, registrar checker, domain expiration** — rendered via one dynamic route; lookups run in Server Components through `DomainLookupService` (node:dns against external resolvers 1.1.1.1/8.8.8.8, RDAP with WHOIS TCP fallback). Nothing mocked in the lookup path.
- Legacy `POST /api/domain-tools/{dns,whois,registrar,expiration}` endpoints existed but were **unused by the UI, unversioned**, with a custom `{error,message,details}` error shape and only one route test.
- **No rate limiting in-app** (deliberate: WAF owns it), **no API keys**, **no docs area in the UI**, **no OpenAPI**, no `/api/v1`.
- i18n gaps: domain validation reasons and lookup warnings were English-only literals shown verbatim to pt-BR users; tool copy uses per-locale TS records while chrome uses next-intl JSON.

## 3. Web research summary

Researched (with sources) docs UX (Stripe teardown, ip-api, Google DNS JSON API, HackerTarget), free-tier design, rate-limit headers, OpenAPI tooling, error formats, versioning, SSRF/abuse prevention, and onboarding. Key conclusions applied:

- **Cheap lookup APIs go anonymous-first** (ip-api: 45 req/min per IP, no key; HackerTarget: anonymous + optional key = the upgrade path). Key-first (ipinfo.io) adds friction only justified by expensive data.
- **RFC 9457 Problem Details** (`application/problem+json`) is the modern consensus for new public API errors.
- **URL-path versioning (`/api/v1`)** is the public-API consensus (GitHub, Twilio).
- **IETF rate-limit headers** are still a draft (draft-ietf-httpapi-ratelimit-headers-11); its current two-field form is `RateLimit` + `RateLimit-Policy`; `Retry-After` (RFC 9110) on 429.
- **OpenAPI 3.1 as source of truth** served at a stable URL; renderers (Scalar et al.) are embeddable but English-only and generic-looking — for this product, docs needed i18n + product integration, so a **hand-built docs UI generated from a typed registry** was chosen, with the same registry generating the spec (zero drift, zero new dependencies).
- **Time-to-first-call under a minute**: quickstart = one working curl with visible response.
- **Multi-replica rate limiting** requires a shared store; in-memory counters multiply limits by replica count.

Key references: RFC 9457, draft-ietf-httpapi-ratelimit-headers, ip-api.com/docs, developers.google.com/speed/public-dns/docs/doh/json, hackertarget.com/ip-tools, OWASP SSRF Cheat Sheet, blog.postman.com (TTFC), scalar.com, redocly.com (versioning/problem details).

## 4. API strategy implemented

- **Surface**: `GET /api/v1/{dns|whois|registrar|expiration}/{domain}` + `?types=a,aaaa,cname,mx,ns,soa,txt` filter on dns. `HEAD` and CORS `OPTIONS` on every route. Path params are safe because `validateDomain` guarantees ASCII `[a-z0-9.-]` (IDN must be punycode; rejected otherwise with a hint).
- **Response**: the lookup DTO **verbatim** (`domain`, `status`, `checkedAt`, `warnings[]`, plus tool-specific fields) — no wrapper, no mapping layer to drift.
- **Errors**: RFC 9457 problem+json with extensions `code` + `domain`; `type` = `{appUrl}/tools/domain-tools#<code>` (anchors exist on the category landing and match codes exactly). Catalog: `validation_error` 400, `unsupported_tld` 422, `endpoint_not_found` 404 (catch-all route), `method_not_allowed` 405 (explicit stubs with `Allow`), `rate_limited` 429 (reserved for our limiter), `upstream_rate_limited`/`upstream_unavailable` 503, `upstream_timeout` 504, `internal_error` 500, `invalid_api_key` 401 (reserved). Upstream RDAP 429 maps to **503**, keeping 429 exclusively ours.
- **Caching**: dns `public, max-age=0, s-maxage=60, stale-while-revalidate=30`; whois/registrar/expiration `s-maxage=300`; deterministic 4xx cacheable 60 s; 429/5xx `no-store`.
- **Versioning**: path-major only; v2 would be a parallel tree with RFC 9745 `Deprecation`/RFC 8594 `Sunset` headers. Legacy POST routes kept working, deprecated in docs only, excluded from the spec.
- **Layering** (eslint `import/no-restricted-paths` respected): generic framework in `src/shared/api/` (problem, CORS, rate-limit headers, `SchemaNode`/`ApiEndpointDef`, OpenAPI assembly); registry entries typed against real DTOs in `src/modules/domain-tools/api/`; thin composition-root handlers in `src/app/api/v1/**` with shared `_lib` wrapper.

## 5. Public/free access strategy

Anonymous, no API key required (the proven model for cheap lookup APIs). **Monetization seams built, not billing**: client identity resolution already prefers `Authorization: Bearer` > `X-API-Key` > client IP (key tokens sha256-hashed for keying), so introducing real keys/quotas/paid tiers later is additive — the limiter, headers, and handlers don't change. OpenAPI already documents the (unused) security schemes. Usage metering can reuse the existing pg outbox pattern when needed.

## 6. Rate-limit and abuse-prevention strategy

- **`IRateLimiter` port** (`src/core/application/ports/i-rate-limiter.ts`) with two adapters in `src/infra/rate-limit/`:
  - `WafDelegatedRateLimiter` (default, per the project decision "WAF owns rate limiting"): always allows, advertises `RateLimit-Policy: "anon";q=60;w=60` so the documented contract is visible; emits no fabricated `RateLimit` state.
  - `PostgresRateLimiter` (opt-in via `RATE_LIMIT_BACKEND=postgres`): fixed-window counter, single atomic `INSERT … ON CONFLICT … RETURNING` with DB-time bucketing (replicas agree), probabilistic cleanup, **fails open** with a warning. Migration `migrations/0002_rate_limit_counters.sql`. No local-file state anywhere; correct under multiple k3s replicas.
- **Client identity**: right-indexed `X-Forwarded-For` per `TRUSTED_PROXY_HOPS` (leftmost is spoofable); IPv6 bucketed per /64.
- **Abuse review findings**: no user-controlled SSRF (the API only returns DNS/RDAP answers; RDAP URLs come from IANA bootstrap, DNS uses external resolvers — never the cluster resolver); input validation rejects URLs/emails/IPs/reserved TLDs with length caps; per-lookup timeouts; CDN caching dampens amplification; problem `detail` never contains stack traces, internal hostnames, or upstream addresses.
- **In-app vs WAF split**: in-app owns input validation, honest headers, per-identity quotas (when enabled), error hygiene; WAF/ingress owns volumetric DDoS, bot filtering, IP reputation, request-size caps, TLS (see §13).

## 7. Documentation UX implemented

**No standalone docs area** (a first version under `/docs/api` was built and then reworked at the user's request): the documentation lives inside the tool pages themselves.

- **Per-tool API section** (`id="api"`) on each tool page (`/{locale}/tools/{dns-lookup|whois|registrar|domain-expiration}`), below the tool and its explanatory content: heading + localized summary, method badge + personalized copyable endpoint line (`GET {appUrl}/api/v1/dns/{currentInput||example.com}` — uses the domain the user is currently querying), parameters table, **tabbed curl/JavaScript/Python snippets** (generated from the endpoint registry, never hand-typed; personalized with the current input; language choice persisted), response schema table with localized field descriptions, example response, applicable-errors links, rate-limit callout. No separate Try-It panel — the interactive tool above the section *is* the try-it.
- **Cross-cutting API section** (`id="api"`) on the category landing `/{locale}/tools/domain-tools`: quickstart (one working curl + captured response), the 4 endpoints linking to each tool's `#api` section, **error catalog with anchored sections whose `id` equals each problem code** (problem `type` URIs dereference here), rate-limits subsection (`id="rate-limits"`) with header docs, link to `/api/openapi.json`.
- **Navigation**: header/footer "API" links point to `/tools/domain-tools#api`; tool sections and category section cross-link.
- SEO: the sections add indexable localized content to pages that already have canonical/hreflang metadata; no new sitemap entries needed (the `/docs` routes were removed from `sitemap.ts`).
- Components: generic primitives in `src/presentation/components/docs/` (CodeBlock, CodeSnippetTabs, MethodBadge, StatusCodeBadge, DocsCallout); product-specific in `src/modules/domain-tools/ui/docs/` (`tool-api-section.tsx`, `category-api-section.tsx`, tables, `snippets.ts`, `docs-content.ts`).
- Note: `/tools/domain-tools` is served by a dedicated static route that shadows the dynamic `[slug]` route; the category API section is composed in **both** (regression-tested in `src/app/[locale]/(tools)/tools/domain-tools/page.test.tsx` after this bug was caught in smoke testing).

## 8. OpenAPI implementation

**OpenAPI 3.1.1 at `GET /api/openapi.json`** (also HEAD/OPTIONS; `Cache-Control: public, s-maxage=3600`; wildcard CORS; built once per process). Generated — zero new dependencies — from the typed endpoint registry (`src/modules/domain-tools/api/endpoint-registry.ts` + `endpoint-schemas.ts`), whose response schemas are `satisfies`-typed against the real lookup DTOs and whose examples are validated structurally against their own schemas in tests. The same registry drives the docs UI (params tables, schema tables, snippets), so docs, spec, and code cannot drift. Document includes shared `Problem` schema (code enum = full catalog), per-code examples, draft rate-limit response headers, reserved security schemes (anonymous today), `externalDocs` → `/tools/domain-tools#api`.

## 9. i18n changes

- `validateDomain` failures now carry a stable machine `code` (9 codes: `required`, `too_long`, `url_or_email`, `non_ascii`, `ip_address`, `missing_tld`, `invalid_label`, `reserved_tld`, `unsupported_tld`) alongside the **byte-identical** English `reason` (API contract unchanged). New UI-edge module `src/modules/domain-tools/ui/lookup-messages.ts` localizes by code (pt+en, English fallback) — wired into the tool form and the monitoring client.
- All 17 lookup warning codes (e.g. `subdomain_reduced`, `rdap_not_found`, `missing_data`, `dns_timeout`) now render localized in the tool results, with interpolation; API output keeps English messages verbatim.
- All docs UI prose lives in per-locale TS records (`docs-content.ts`, the established pattern) or `messages/{pt,en}.json` for chrome; technical literals (paths, headers, code, field names) are locale-stable by design. Drift-guard tests assert every `descriptionKey`, param, docs slug, and problem code resolves in **both** locales.
- Deliberately English: API/problem+json bodies, OpenAPI spec, HTTP protocol values, and code snippets — the developer contract (documented decision).

## 10. Tests executed and results

Final gate (after the docs-into-tools rework):

| Gate | Result |
|---|---|
| `bun run lint` | PASS (0 issues) |
| `bun run typecheck` | PASS |
| `bun test` | **205 pass / 16 skip / 0 fail** (skips = integration tests gated on `INTEGRATION_DATABASE_URL`) |
| `bun run db:migrate:check` | PASS (2 migrations validated) |
| `bun run build` (production, Turbopack) | PASS — 27 static pages, v1/openapi routes in manifest, no /docs routes |
| Smoke on built server (31 checks) | PASS — openapi.json 200 with repointed externalDocs; v1 lookups 200 with correct fields/headers; 400/404/405 all problem+json with new `type` URIs; legacy POST intact; `#api` sections present and localized on all 4 tool pages + category landing (with error/rate-limit anchors and personalized URL on `/tools/dns-lookup/example.com`); `/pt/docs/api` 404; sitemap free of /docs |
| `bun run test:e2e` (Playwright) | PASS — 16/16 |

~130 new tests across route handlers, client-key derivation, both rate limiters, schema walker, OpenAPI assembly, registry completeness, docs content drift guards, snippet generators, i18n mappings, and route-composition regressions (including the static `/tools/domain-tools` page shadowing the dynamic `[slug]` route — a bug found only by smoke testing and now pinned by a unit test).

## 11. Remaining risks / blockers

- Integration tests (16) require `INTEGRATION_DATABASE_URL`; not run here (documented limitation, no blocker).
- RDAP IANA bootstrap is cached per-process without TTL (pre-existing); a failed first fetch persists until restart.
- Sessions remain stateless signed cookies (no revocation) — pre-existing, out of scope.
- Telemetry port still has no concrete adapter (pre-existing); limiter fail-open events currently log to console.
- IDN policy: Unicode domains are rejected (users must supply punycode); server-side IDN→A-label conversion is a possible follow-up.
- `RateLimit` current-state header interacts with CDN caching if `RATE_LIMIT_BACKEND=postgres` is enabled together with `s-maxage` (cached responses would carry stale counters) — if in-app enforcement is turned on, consider `private` caching or header stripping at the CDN.

## 12. Required environment variables

New (all optional, safe defaults; added to `.env.example` with comments):

| Var | Default | Purpose |
|---|---|---|
| `RATE_LIMIT_BACKEND` | `waf` | `waf` (advertise-only) or `postgres` (enforce in-app) |
| `RATE_LIMIT_RPM` | `60` | Requests per window per identity |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Window size |
| `TRUSTED_PROXY_HOPS` | `1` | Which right-indexed XFF entry is the client (Traefik=1; CDN+Traefik=2) |

Unchanged but relevant: `NEXT_PUBLIC_APP_URL` (canonical origin used in problem `type` URIs, OpenAPI server URL, and snippets), `DOMAIN_DNS_RESOLVERS` (**must remain external resolvers — never the cluster resolver**), `RUN_MIGRATIONS_ON_BOOT` (migration 0002 applies automatically where enabled).

## 13. Manual infrastructure / WAF / ingress steps

1. **WAF/edge rate rule** mirroring the documented policy (60 req/min per IP on `/api/v1/*`) — the app advertises this via `RateLimit-Policy` but does not enforce by default. On Cloudflare free, the single 10-second-window rule is a DDoS backstop only. Keep the WAF rule and `RATE_LIMIT_RPM` in sync.
2. **Ingress must append `X-Forwarded-For`** and pods must only be reachable via ingress (NetworkPolicy), or set `TRUSTED_PROXY_HOPS` accordingly (Traefik default in k3s = 1).
3. **CDN caching**: honor `s-maxage`/`stale-while-revalidate` on `/api/v1/*` and `/api/openapi.json` for cost/abuse dampening.
4. Optional: egress NetworkPolicy limiting outbound to DNS resolvers + RDAP/WHOIS ports, mitigating the residual RDAP-redirect surface.
5. If enabling `RATE_LIMIT_BACKEND=postgres`: apply migration 0002 (automatic with `RUN_MIGRATIONS_ON_BOOT=true`) and see the caching caveat in §11.
