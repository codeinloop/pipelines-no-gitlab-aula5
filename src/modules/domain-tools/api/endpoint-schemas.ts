/**
 * SchemaNode literals das quatro respostas da API v1 — espelham CAMPO A CAMPO
 * os DTOs de `../domain/lookup-types.ts`. O registry (`endpoint-registry.ts`)
 * tipa os exemplos com `satisfies` contra os DTOs reais e os testes validam
 * cada exemplo contra o schema correspondente — drift quebra CI.
 *
 * Convenções (ver `src/shared/api/schema.ts`):
 * - nullable = type array (`["string", "null"]`, estilo OpenAPI 3.1);
 * - `description` em inglês (contrato do desenvolvedor, vai para o OpenAPI);
 * - `descriptionKey` = chave para o conteúdo localizado da docs UI (caminho
 *   pontilhado do campo, ex.: "records.type", "params.domain").
 *
 * Nota de contrato (§3.2 do design): em corpos 200, `status` é restrito a
 * `ok | not_found` (dns/whois) e `ok | not_found | unavailable`
 * (registrar/expiration — o caso de campo redigido pelo registro, sinalizado
 * pelo warning `missing_data`). Os demais statuses viram problem+json.
 */

import type { SchemaNode } from "@/shared/api/schema";

import { DNS_RECORD_TYPES } from "./endpoints";

const DOMAIN_PROPERTY = {
  type: "string",
  format: "hostname",
  description: "The domain the lookup actually ran against (lowercased; subdomains may have been reduced to the registrable domain).",
  descriptionKey: "domain",
} as const satisfies SchemaNode;

const CHECKED_AT_PROPERTY = {
  type: "string",
  format: "date-time",
  description:
    "When the lookup ran (ISO 8601). A CDN-cached response can be up to the cache lifetime old — this field is the source of truth.",
  descriptionKey: "checkedAt",
} as const satisfies SchemaNode;

const WARNINGS_PROPERTY = {
  type: "array",
  description: "Non-fatal issues observed during the lookup. Empty when everything went cleanly.",
  descriptionKey: "warnings",
  items: {
    type: "object",
    required: ["code", "message", "severity"],
    additionalProperties: false,
    properties: {
      code: {
        type: "string",
        description:
          "Machine-readable warning code. The vocabulary is open (new codes may be added, non-breaking) — treat unknown codes as informational.",
        descriptionKey: "warnings.code",
      },
      message: {
        type: "string",
        description: "Human-readable explanation. Prose may be reworded — do not match on it.",
        descriptionKey: "warnings.message",
      },
      severity: {
        type: "string",
        enum: ["info", "warning", "error"],
        description: "How much the warning affects the answer.",
        descriptionKey: "warnings.severity",
      },
    },
  },
} as const satisfies SchemaNode;

const SOURCE_PROPERTY = {
  type: "string",
  enum: ["rdap", "whois", "none"],
  description:
    "Data source that produced the answer: RDAP is tried first, TCP WHOIS is the fallback; `none` when no source could answer.",
  descriptionKey: "source",
} as const satisfies SchemaNode;

export const DNS_RESULT_SCHEMA = {
  type: "object",
  description: "DNS lookup result.",
  required: ["domain", "protocol", "status", "checkedAt", "records", "warnings"],
  additionalProperties: false,
  properties: {
    domain: {
      type: "string",
      format: "hostname",
      description: "The name that was resolved. DNS lookups keep subdomains as-is — they have their own records.",
      descriptionKey: "domain",
    },
    protocol: {
      type: "string",
      const: "dns",
      description: "Always `dns` for this endpoint.",
      descriptionKey: "protocol",
    },
    status: {
      type: "string",
      enum: ["ok", "not_found"],
      description:
        "`ok` when at least one record was found; `not_found` when the name resolves to no records of the requested types (still HTTP 200 — a successful answer).",
      descriptionKey: "status",
    },
    checkedAt: CHECKED_AT_PROPERTY,
    records: {
      type: "array",
      description: "The DNS records found, restricted to the requested `types` when the filter is present.",
      descriptionKey: "records",
      items: {
        type: "object",
        required: ["type", "name", "value"],
        additionalProperties: false,
        properties: {
          type: {
            type: "string",
            enum: DNS_RECORD_TYPES,
            description: "DNS record type.",
            descriptionKey: "records.type",
          },
          name: {
            type: "string",
            description: "The name the record answers for.",
            descriptionKey: "records.name",
          },
          value: {
            type: "string",
            description: "Record data (address, target host, text, or the rendered SOA/MX payload).",
            descriptionKey: "records.value",
          },
          priority: {
            type: "integer",
            description: "MX preference — present only on MX records.",
            descriptionKey: "records.priority",
          },
        },
      },
    },
    warnings: WARNINGS_PROPERTY,
  },
} as const satisfies SchemaNode;

export const WHOIS_RESULT_SCHEMA = {
  type: "object",
  description: "WHOIS/RDAP registration data lookup result.",
  required: [
    "domain",
    "protocol",
    "status",
    "checkedAt",
    "registrar",
    "registrant",
    "createdAt",
    "updatedAt",
    "expiresAt",
    "statuses",
    "nameservers",
    "ipNetwork",
    "warnings",
  ],
  additionalProperties: false,
  properties: {
    domain: DOMAIN_PROPERTY,
    protocol: {
      type: "string",
      enum: ["rdap", "whois", "none"],
      description:
        "Protocol that produced the answer: RDAP is tried first, TCP WHOIS is the fallback (a `rdap_fallback` warning is added); `none` when no source could answer.",
      descriptionKey: "protocol",
    },
    status: {
      type: "string",
      enum: ["ok", "not_found"],
      description:
        "`ok` when registration data was found; `not_found` when the domain is not registered (still HTTP 200 — a successful answer).",
      descriptionKey: "status",
    },
    checkedAt: CHECKED_AT_PROPERTY,
    registrar: {
      type: ["string", "null"],
      description: "Registrar name, or null when the registry redacts or omits it.",
      descriptionKey: "registrar",
    },
    registrant: {
      type: ["object", "null"],
      description:
        "Registrant (domain holder) contact, from the RDAP registrant entity or the WHOIS Registrant/owner fields. Null when the registry redacts it entirely (common under GDPR); individual fields may also be null or privacy placeholders such as `REDACTED FOR PRIVACY`.",
      descriptionKey: "registrant",
      additionalProperties: false,
      required: ["name", "organization", "country"],
      properties: {
        name: {
          type: ["string", "null"],
          description: "Registrant name (vCard `fn`), or null when redacted.",
          descriptionKey: "registrant.name",
        },
        organization: {
          type: ["string", "null"],
          description: "Registrant organization (vCard `org`), or null when absent or redacted.",
          descriptionKey: "registrant.organization",
        },
        country: {
          type: ["string", "null"],
          description: "Registrant country — ISO 3166-1 alpha-2 when the registry provides it, or the country name from the vCard address.",
          descriptionKey: "registrant.country",
        },
      },
    },
    createdAt: {
      type: ["string", "null"],
      format: "date-time",
      description: "Registration date (ISO 8601), or null when unavailable.",
      descriptionKey: "createdAt",
    },
    updatedAt: {
      type: ["string", "null"],
      format: "date-time",
      description: "Last update date (ISO 8601), or null when unavailable.",
      descriptionKey: "updatedAt",
    },
    expiresAt: {
      type: ["string", "null"],
      format: "date-time",
      description: "Expiration date (ISO 8601), or null when unavailable.",
      descriptionKey: "expiresAt",
    },
    statuses: {
      type: "array",
      description: "EPP/RDAP domain status strings (e.g. `client transfer prohibited`).",
      descriptionKey: "statuses",
      items: { type: "string" },
    },
    nameservers: {
      type: "array",
      description: "Delegated nameserver hosts, lowercased.",
      descriptionKey: "nameservers",
      items: { type: "string", format: "hostname" },
    },
    ipNetwork: {
      type: ["object", "null"],
      description:
        "IP allocation data — populated only when the looked-up target is an IP address (the domain-registration fields above are then null); `null` for domain lookups.",
      descriptionKey: "ipNetwork",
      additionalProperties: false,
      required: ["handle", "name", "organization", "cidr", "startAddress", "endAddress", "country", "rir"],
      properties: {
        handle: {
          type: ["string", "null"],
          description: "Registry handle of the network object (e.g. `NET-8-8-8-0-2`).",
          descriptionKey: "ipNetwork.handle",
        },
        name: {
          type: ["string", "null"],
          description: "Network name assigned by the RIR (e.g. `GOGL`).",
          descriptionKey: "ipNetwork.name",
        },
        organization: {
          type: ["string", "null"],
          description: "Holder organization, from the registrant entity's vCard.",
          descriptionKey: "ipNetwork.organization",
        },
        cidr: {
          type: ["string", "null"],
          description: "CIDR block covering the allocation (e.g. `8.8.8.0/24`), or null when it cannot be derived.",
          descriptionKey: "ipNetwork.cidr",
        },
        startAddress: {
          type: ["string", "null"],
          description: "First address of the allocation range.",
          descriptionKey: "ipNetwork.startAddress",
        },
        endAddress: {
          type: ["string", "null"],
          description: "Last address of the allocation range.",
          descriptionKey: "ipNetwork.endAddress",
        },
        country: {
          type: ["string", "null"],
          description: "ISO 3166-1 alpha-2 country code of the allocation, when the RIR provides it.",
          descriptionKey: "ipNetwork.country",
        },
        rir: {
          type: ["string", "null"],
          description: "Regional Internet Registry that answered: `arin`, `ripe`, `apnic`, `lacnic`, or `afrinic`.",
          descriptionKey: "ipNetwork.rir",
        },
      },
    },
    warnings: WARNINGS_PROPERTY,
  },
} as const satisfies SchemaNode;

export const REGISTRAR_RESULT_SCHEMA = {
  type: "object",
  description: "Registrar lookup result (derived from registration data).",
  required: ["domain", "source", "status", "checkedAt", "registrar", "warnings"],
  additionalProperties: false,
  properties: {
    domain: DOMAIN_PROPERTY,
    source: SOURCE_PROPERTY,
    status: {
      type: "string",
      enum: ["ok", "not_found", "unavailable"],
      description:
        "`ok` when the registrar was found; `not_found` when the domain is not registered; `unavailable` (with a `missing_data` warning) when the lookup succeeded but the registry redacted the field — all three are HTTP 200.",
      descriptionKey: "status",
    },
    checkedAt: CHECKED_AT_PROPERTY,
    registrar: {
      type: ["string", "null"],
      description: "Registrar name, or null when the registry redacts or omits it (see `missing_data` warning).",
      descriptionKey: "registrar",
    },
    warnings: WARNINGS_PROPERTY,
  },
} as const satisfies SchemaNode;

export const EXPIRATION_RESULT_SCHEMA = {
  type: "object",
  description: "Domain expiration lookup result (derived from registration data).",
  required: ["domain", "source", "status", "checkedAt", "expiresAt", "daysUntilExpiration", "warnings"],
  additionalProperties: false,
  properties: {
    domain: DOMAIN_PROPERTY,
    source: SOURCE_PROPERTY,
    status: {
      type: "string",
      enum: ["ok", "not_found", "unavailable"],
      description:
        "`ok` when the expiration date was found; `not_found` when the domain is not registered; `unavailable` (with a `missing_data` warning) when the lookup succeeded but the registry redacted the date — all three are HTTP 200.",
      descriptionKey: "status",
    },
    checkedAt: CHECKED_AT_PROPERTY,
    expiresAt: {
      type: ["string", "null"],
      format: "date-time",
      description: "Expiration date (ISO 8601), or null when unavailable.",
      descriptionKey: "expiresAt",
    },
    daysUntilExpiration: {
      type: ["integer", "null"],
      description:
        "Whole days until expiration, rounded up, relative to `checkedAt`. Negative when already expired; null when the expiration date is unavailable.",
      descriptionKey: "daysUntilExpiration",
    },
    warnings: WARNINGS_PROPERTY,
  },
} as const satisfies SchemaNode;
