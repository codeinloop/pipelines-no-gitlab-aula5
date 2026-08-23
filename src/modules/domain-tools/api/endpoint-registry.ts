/**
 * Registry tipado dos quatro endpoints públicos v1 — a fonte única consumida
 * pelo gerador OpenAPI 3.1 (`/api/openapi.json`) e pela docs UI (tabelas de
 * params/campos, exemplos, snippets).
 *
 * Os `responseExample` são fixtures curadas para example.com (capturadas da
 * API real em 2026-07-08) e tipadas com `satisfies` contra os DTOs reais de
 * `../domain/lookup-types.ts` — rename/retipagem de campo quebra compilação,
 * e os testes validam cada exemplo contra seu schema.
 */

import type { ApiParamDef } from "@/shared/api/schema";
import { defineEndpoint, type ApiEndpointDef } from "@/shared/api/schema";
import type { ProblemCode } from "@/shared/api/problem";
import type { OpenApiTagDef } from "@/shared/api/openapi";

import type {
  DnsLookupResult,
  DomainExpirationResult,
  RegistrarLookupResult,
  WhoisLookupResult,
} from "../domain/lookup-types";
import { DNS_QUERY_TYPE_TOKENS, DOMAIN_TOOLS_V1_CACHE, DOMAIN_TOOLS_V1_PATHS } from "./endpoints";
import {
  DNS_RESULT_SCHEMA,
  EXPIRATION_RESULT_SCHEMA,
  REGISTRAR_RESULT_SCHEMA,
  WHOIS_RESULT_SCHEMA,
} from "./endpoint-schemas";

/** Tag OpenAPI dos quatro endpoints (a rota passa a descrição ao gerador). */
export const DOMAIN_TOOLS_API_TAG: OpenApiTagDef = {
  name: "Domain tools",
  description: "Anonymous domain lookups: DNS records, WHOIS registration data, registrar and expiration.",
};

/**
 * Códigos de erro aplicáveis a todos os lookups v1 (o status HTTP de cada um
 * vem do PROBLEM_CATALOG). 404 endpoint_not_found e 405 method_not_allowed
 * são documentados no nível do documento (info.description) — pertencem ao
 * roteamento, não ao endpoint.
 */
const COMMON_ERROR_CODES = [
  "validation_error",
  "unsupported_tld",
  "rate_limited",
  "upstream_rate_limited",
  "upstream_timeout",
  "upstream_unavailable",
  "internal_error",
] as const satisfies readonly ProblemCode[];

const CHECKED_AT_EXAMPLE = "2026-07-08T12:34:56.789Z";

function domainPathParam(description: string): ApiParamDef {
  return {
    name: "domain",
    in: "path",
    required: true,
    description,
    descriptionKey: "params.domain",
    schema: { type: "string", format: "hostname" },
    example: "example.com",
  };
}

const DNS_TYPES_PARAM: ApiParamDef = {
  name: "types",
  in: "query",
  required: false,
  description:
    "Comma-separated, case-insensitive list of record types to query. Omit for all seven. Duplicates are ignored; an unknown token fails closed with `400 validation_error`.",
  descriptionKey: "params.types",
  schema: {
    type: "array",
    items: { type: "string", enum: DNS_QUERY_TYPE_TOKENS },
  },
  example: ["a", "mx", "txt"],
  style: "form",
  explode: false,
};

const DNS_RESPONSE_EXAMPLE = {
  domain: "example.com",
  protocol: "dns",
  status: "ok",
  checkedAt: CHECKED_AT_EXAMPLE,
  records: [
    { type: "A", name: "example.com", value: "96.7.128.175" },
    { type: "A", name: "example.com", value: "23.192.228.80" },
    { type: "AAAA", name: "example.com", value: "2600:1406:3a00:21::173e:2e65" },
    { type: "MX", name: "example.com", value: "mail.example.com", priority: 10 },
    { type: "NS", name: "example.com", value: "a.iana-servers.net" },
    { type: "NS", name: "example.com", value: "b.iana-servers.net" },
    { type: "TXT", name: "example.com", value: "v=spf1 -all" },
  ],
  warnings: [],
} as const satisfies DnsLookupResult;

const WHOIS_RESPONSE_EXAMPLE = {
  domain: "example.com",
  protocol: "rdap",
  status: "ok",
  checkedAt: CHECKED_AT_EXAMPLE,
  registrar: "RESERVED-Internet Assigned Numbers Authority",
  // Verisign não expõe entity registrant para example.com — null é a resposta real.
  registrant: null,
  createdAt: "1995-08-14T04:00:00.000Z",
  updatedAt: "2025-08-14T07:01:34.000Z",
  expiresAt: "2026-08-13T04:00:00.000Z",
  statuses: ["client delete prohibited", "client transfer prohibited", "client update prohibited"],
  nameservers: ["a.iana-servers.net", "b.iana-servers.net"],
  ipNetwork: null,
  warnings: [],
} as const satisfies WhoisLookupResult;

/** Fixture do caminho de IP (validada contra o schema nos testes de contrato). */
export const WHOIS_IP_RESPONSE_EXAMPLE = {
  domain: "8.8.8.8",
  protocol: "rdap",
  status: "ok",
  checkedAt: CHECKED_AT_EXAMPLE,
  registrar: null,
  registrant: null,
  createdAt: "2014-03-14T00:00:00.000Z",
  updatedAt: "2014-03-14T00:00:00.000Z",
  expiresAt: null,
  statuses: ["active"],
  nameservers: [],
  ipNetwork: {
    handle: "NET-8-8-8-0-2",
    name: "GOGL",
    organization: "Google LLC",
    cidr: "8.8.8.0/24",
    startAddress: "8.8.8.0",
    endAddress: "8.8.8.255",
    country: "US",
    rir: "arin",
  },
  warnings: [],
} as const satisfies WhoisLookupResult;

const REGISTRAR_RESPONSE_EXAMPLE = {
  domain: "example.com",
  source: "rdap",
  status: "ok",
  checkedAt: CHECKED_AT_EXAMPLE,
  registrar: "RESERVED-Internet Assigned Numbers Authority",
  warnings: [],
} as const satisfies RegistrarLookupResult;

const EXPIRATION_RESPONSE_EXAMPLE = {
  domain: "example.com",
  source: "rdap",
  status: "ok",
  checkedAt: CHECKED_AT_EXAMPLE,
  expiresAt: "2026-08-13T04:00:00.000Z",
  daysUntilExpiration: 36,
  warnings: [],
} as const satisfies DomainExpirationResult;

export const DNS_V1_ENDPOINT = defineEndpoint<DnsLookupResult>({
  id: "v1.dns",
  method: "GET",
  pathTemplate: DOMAIN_TOOLS_V1_PATHS.dns,
  summary: "DNS lookup",
  description:
    "Resolves the public DNS records (A, AAAA, CNAME, MX, NS, SOA, TXT) of a domain or subdomain using external resolvers. Subdomains are queried as-is — they have their own records. Use `?types=` to restrict the record types; `status` is computed from the filtered set. An IP address is reverse-resolved instead, returning `PTR` records (the `?types=` filter does not apply).",
  tags: [DOMAIN_TOOLS_API_TAG.name],
  params: [
    domainPathParam(
      "Domain or subdomain to resolve — ASCII/punycode only (convert internationalized names to their `xn--` form first). An IPv4 or IPv6 address triggers a reverse (PTR) lookup."
    ),
    DNS_TYPES_PARAM,
  ],
  successStatus: 200,
  successDescription:
    'DNS records for the requested name. `status: "not_found"` means the name has no records of the requested types — a successful answer, not an error.',
  responseSchema: DNS_RESULT_SCHEMA,
  responseExample: DNS_RESPONSE_EXAMPLE,
  errorCodes: COMMON_ERROR_CODES,
  cache: DOMAIN_TOOLS_V1_CACHE.dns,
});

export const WHOIS_V1_ENDPOINT = defineEndpoint<WhoisLookupResult>({
  id: "v1.whois",
  method: "GET",
  pathTemplate: DOMAIN_TOOLS_V1_PATHS.whois,
  summary: "WHOIS lookup",
  description:
    "Returns normalized registration data (registrar, registrant/holder contact, lifecycle dates, EPP statuses, nameservers) via RDAP with TCP WHOIS fallback. Subdomains are reduced to the registrable domain (a `subdomain_reduced` info warning is added). An IP address returns its network allocation instead, in the `ipNetwork` object (holder org, CIDR, country, RIR); the domain-registration fields are then null.",
  tags: [DOMAIN_TOOLS_API_TAG.name],
  params: [
    domainPathParam(
      "Domain or IP to look up — ASCII/punycode only for domains (subdomains are reduced to the registrable domain). An IPv4 or IPv6 address returns its RIR network allocation."
    ),
  ],
  successStatus: 200,
  successDescription:
    'Normalized registration data. `status: "not_found"` means the domain is not registered — a successful answer, not an error.',
  responseSchema: WHOIS_RESULT_SCHEMA,
  responseExample: WHOIS_RESPONSE_EXAMPLE,
  errorCodes: COMMON_ERROR_CODES,
  cache: DOMAIN_TOOLS_V1_CACHE.whois,
});

export const REGISTRAR_V1_ENDPOINT = defineEndpoint<RegistrarLookupResult>({
  id: "v1.registrar",
  method: "GET",
  pathTemplate: DOMAIN_TOOLS_V1_PATHS.registrar,
  summary: "Registrar lookup",
  description:
    "Returns just the registrar of a domain, derived from registration data (RDAP with WHOIS fallback). Subdomains are reduced to the registrable domain. When the registry redacts the registrar, the response is still 200 with `registrar: null`, `status: \"unavailable\"` and a `missing_data` warning.",
  tags: [DOMAIN_TOOLS_API_TAG.name],
  params: [
    domainPathParam(
      "Domain to look up — ASCII/punycode only. Subdomains are reduced to the registrable domain (public suffix list)."
    ),
  ],
  successStatus: 200,
  successDescription:
    'The domain\'s registrar. `status: "not_found"` means the domain is not registered; `status: "unavailable"` with a `missing_data` warning means the registry redacted the field.',
  responseSchema: REGISTRAR_RESULT_SCHEMA,
  responseExample: REGISTRAR_RESPONSE_EXAMPLE,
  errorCodes: COMMON_ERROR_CODES,
  cache: DOMAIN_TOOLS_V1_CACHE.registrar,
});

export const EXPIRATION_V1_ENDPOINT = defineEndpoint<DomainExpirationResult>({
  id: "v1.expiration",
  method: "GET",
  pathTemplate: DOMAIN_TOOLS_V1_PATHS.expiration,
  summary: "Domain expiration lookup",
  description:
    "Returns the expiration date of a domain and the number of days until it expires, derived from registration data (RDAP with WHOIS fallback). Subdomains are reduced to the registrable domain. When the registry redacts the date, the response is still 200 with `expiresAt: null`, `status: \"unavailable\"` and a `missing_data` warning.",
  tags: [DOMAIN_TOOLS_API_TAG.name],
  params: [
    domainPathParam(
      "Domain to look up — ASCII/punycode only. Subdomains are reduced to the registrable domain (public suffix list)."
    ),
  ],
  successStatus: 200,
  successDescription:
    'The domain\'s expiration data. `status: "not_found"` means the domain is not registered; `status: "unavailable"` with a `missing_data` warning means the registry redacted the date.',
  responseSchema: EXPIRATION_RESULT_SCHEMA,
  responseExample: EXPIRATION_RESPONSE_EXAMPLE,
  errorCodes: COMMON_ERROR_CODES,
  cache: DOMAIN_TOOLS_V1_CACHE.expiration,
});

/** Os quatro endpoints v1, na ordem canônica da documentação. */
export const DOMAIN_TOOLS_V1_ENDPOINTS: readonly ApiEndpointDef[] = [
  DNS_V1_ENDPOINT,
  WHOIS_V1_ENDPOINT,
  REGISTRAR_V1_ENDPOINT,
  EXPIRATION_V1_ENDPOINT,
];
