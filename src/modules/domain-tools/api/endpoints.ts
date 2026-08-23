/**
 * Constantes de rota da API pública v1 das domain tools.
 *
 * Fonte única para paths, cache policies e o vocabulário do filtro `?types=`.
 * As route handlers em `src/app/api/v1/**` consomem estas constantes; o
 * registry completo de endpoints (schemas, exemplos, OpenAPI 3.1) estende
 * este diretório.
 */

import type { DnsRecordType } from "../domain/lookup-types";

export const DOMAIN_TOOLS_V1_PATHS = {
  dns: "/api/v1/dns/{domain}",
  whois: "/api/v1/whois/{domain}",
  registrar: "/api/v1/registrar/{domain}",
  expiration: "/api/v1/expiration/{domain}",
} as const;

export interface V1CachePolicy {
  readonly sMaxAge: number;
  readonly staleWhileRevalidate: number;
}

/**
 * DNS muda em escala de TTL (minutos); dados de registro mudam em escala de
 * dias, mas transfers/renovações devem aparecer razoavelmente rápido.
 * Cache lifetimes NÃO fazem parte do contrato de compatibilidade.
 */
export const DOMAIN_TOOLS_V1_CACHE: Readonly<Record<keyof typeof DOMAIN_TOOLS_V1_PATHS, V1CachePolicy>> = {
  dns: { sMaxAge: 60, staleWhileRevalidate: 30 },
  whois: { sMaxAge: 300, staleWhileRevalidate: 60 },
  registrar: { sMaxAge: 300, staleWhileRevalidate: 60 },
  expiration: { sMaxAge: 300, staleWhileRevalidate: 60 },
} as const;

/** Tokens aceitos em `?types=` (case-insensitive na entrada). */
export const DNS_QUERY_TYPE_TOKENS = ["a", "aaaa", "cname", "mx", "ns", "soa", "txt"] as const;

const TOKEN_TO_RECORD_TYPE: Readonly<Record<string, DnsRecordType>> = {
  a: "A",
  aaaa: "AAAA",
  cname: "CNAME",
  mx: "MX",
  ns: "NS",
  soa: "SOA",
  txt: "TXT",
};

/**
 * Vocabulário canônico (maiúsculo) dos record types. Os 7 forward derivam dos
 * tokens de `?types=`; `PTR` é result-only (reverse DNS de um IP) — não é um
 * token consultável, então é anexado à parte.
 */
export const DNS_RECORD_TYPES: readonly DnsRecordType[] = [
  ...DNS_QUERY_TYPE_TOKENS.map((token) => TOKEN_TO_RECORD_TYPE[token]),
  "PTR",
];

export type DnsTypesParseResult =
  | { readonly ok: true; readonly types: ReadonlySet<DnsRecordType> | null }
  | { readonly ok: false; readonly invalidToken: string };

/**
 * Valida `?types=a,mx,...`. Ausente/vazio → null (todos os 7 tipos, o
 * comportamento atual). Duplicatas ignoradas. Token desconhecido → erro
 * fail-closed (ignorar silenciosamente esconderia typos como `?types=aa`).
 */
export function parseDnsTypesParam(raw: string | null): DnsTypesParseResult {
  if (raw === null) return { ok: true, types: null };

  const tokens = raw
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return { ok: true, types: null };

  const types = new Set<DnsRecordType>();
  for (const token of tokens) {
    const recordType = TOKEN_TO_RECORD_TYPE[token];
    if (!recordType) return { ok: false, invalidToken: token };
    types.add(recordType);
  }

  return { ok: true, types };
}
