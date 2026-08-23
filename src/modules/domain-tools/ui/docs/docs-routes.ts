/**
 * Mapeamento slug de docs ↔ endpoint do registry + helpers de anchor das
 * seções "API". Os doc slugs SÃO os tool slugs (`dns-lookup`,
 * `domain-expiration`) — 1:1 com `/tools/{slug}` para cross-linking e
 * vocabulário único; o path da API (`/api/v1/dns/{domain}`) vem sempre do
 * registry, nunca digitado à mão.
 *
 * A documentação vive dentro das páginas existentes:
 * - `/tools/<slug>#api`            → seção API da ferramenta;
 * - `/tools/domain-tools#api`      → quickstart + endpoints + OpenAPI;
 * - `/tools/domain-tools#<code>`   → catálogo de erros (as URIs `type` dos
 *   problem+json apontam exatamente para esses anchors);
 * - `/tools/domain-tools#rate-limits` → política de limites.
 */

import type { ProblemCode } from "@/shared/api/problem";
import type { ApiEndpointDef } from "@/shared/api/schema";

import {
  DNS_V1_ENDPOINT,
  EXPIRATION_V1_ENDPOINT,
  REGISTRAR_V1_ENDPOINT,
  WHOIS_V1_ENDPOINT,
} from "../../api/endpoint-registry";
import type { DomainToolSlug } from "../../domain/tool-routes";

export type ApiDocSlug = DomainToolSlug;

/** Ordem canônica dos endpoints na documentação. */
export const API_DOC_SLUGS = ["dns-lookup", "whois", "registrar", "domain-expiration"] as const satisfies readonly ApiDocSlug[];

const ENDPOINT_BY_DOC_SLUG: Readonly<Record<ApiDocSlug, ApiEndpointDef>> = {
  "dns-lookup": DNS_V1_ENDPOINT,
  whois: WHOIS_V1_ENDPOINT,
  registrar: REGISTRAR_V1_ENDPOINT,
  "domain-expiration": EXPIRATION_V1_ENDPOINT,
};

export function isApiDocSlug(value: string): value is ApiDocSlug {
  return (API_DOC_SLUGS as readonly string[]).includes(value);
}

export function getEndpointByDocSlug(slug: ApiDocSlug): ApiEndpointDef {
  return ENDPOINT_BY_DOC_SLUG[slug];
}

/** Slug de docs de um endpoint do registry (por id estável, ex.: "v1.dns"). */
export function getDocSlugByEndpointId(id: string): ApiDocSlug | undefined {
  return API_DOC_SLUGS.find((slug) => ENDPOINT_BY_DOC_SLUG[slug].id === id);
}

/**
 * Valores de rate limit exibidos na documentação — uma única const para o
 * copy nunca divergir entre seções. Manter em sincronia com a policy `anon`
 * (RATE_LIMIT_RPM/RATE_LIMIT_WINDOW_SECONDS, default 60 req/60s) e com o WAF.
 */
export const RATE_LIMIT_DOCS = {
  policyName: "anon",
  limit: 60,
  windowSeconds: 60,
} as const;

// ---------------------------------------------------------------------------
// Hrefs relativos ao locale (para o Link do next-intl, que prefixa o locale).
// ---------------------------------------------------------------------------

/** Seção "API" da landing de categoria — quickstart, endpoints, erros, limites. */
export function categoryApiSectionHref(): string {
  return "/tools/domain-tools#api";
}

/** Anchor do catálogo de erros — o id É o problem code (contrato das URIs `type`). */
export function problemDocsHref(code: ProblemCode): string {
  return `/tools/domain-tools#${code}`;
}

/** Anchor da subseção de rate limits na landing de categoria. */
export function rateLimitsDocsHref(): string {
  return "/tools/domain-tools#rate-limits";
}

/** Seção "API" da página da ferramenta correspondente ao endpoint. */
export function toolApiSectionHref(slug: ApiDocSlug): string {
  return `/tools/${slug}#api`;
}
