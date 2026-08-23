import type { RdapLookupPort } from "../application/ports/lookup-ports";
import { parseDateToIso } from "../domain/date";
import { getDomainTld } from "../domain/domain-name";
import { cidrFromRange, longestPrefixMatch, parseIp } from "../domain/ip-address";
import type { DomainIssue, IpNetwork, RegistrantContact, WhoisLookupResult } from "../domain/lookup-types";

const IANA_RDAP_BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
const IANA_RDAP_IPV4_BOOTSTRAP_URL = "https://data.iana.org/rdap/ipv4.json";
const IANA_RDAP_IPV6_BOOTSTRAP_URL = "https://data.iana.org/rdap/ipv6.json";
const DEFAULT_TIMEOUT_MS = 6_000;

type RdapBootstrap = {
  readonly services?: ReadonlyArray<readonly [ReadonlyArray<string>, ReadonlyArray<string>]>;
};

let cachedBootstrap: RdapBootstrap | null = null;
const cachedIpBootstrap: Record<4 | 6, RdapBootstrap | null> = { 4: null, 6: null };

/** RIR conhecido a partir do host RDAP resolvido. */
const RIR_BY_HOST: ReadonlyArray<readonly [string, string]> = [
  ["rdap.arin.net", "arin"],
  ["rdap.db.ripe.net", "ripe"],
  ["rdap.apnic.net", "apnic"],
  ["rdap.lacnic.net", "lacnic"],
  ["rdap.afrinic.net", "afrinic"],
];

export class FetchRdapLookupAdapter implements RdapLookupPort {
  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  async lookup(domain: string): Promise<WhoisLookupResult> {
    const checkedAt = new Date().toISOString();

    try {
      const baseUrl = await this.resolveRdapBaseUrl(domain);
      if (!baseUrl) {
        return emptyWhoisResult(domain, "rdap", "unsupported", checkedAt, [
          {
            code: "rdap_unsupported_tld",
            message: "No RDAP server was found for this TLD.",
            severity: "warning",
          },
        ]);
      }

      const url = `${baseUrl.replace(/\/$/u, "")}/domain/${encodeURIComponent(domain)}`;
      const response = await fetchWithTimeout(url, this.timeoutMs, {
        headers: { Accept: "application/rdap+json, application/json" },
      });

      if (response.status === 404) {
        return emptyWhoisResult(domain, "rdap", "not_found", checkedAt, [
          {
            code: "rdap_not_found",
            message: "The RDAP server did not find this domain.",
            severity: "warning",
          },
        ]);
      }

      if (response.status === 429) {
        return emptyWhoisResult(domain, "rdap", "rate_limited", checkedAt, [
          {
            code: "rdap_rate_limited",
            message: "The RDAP server rate limited the request.",
            severity: "warning",
          },
        ]);
      }

      if (!response.ok) {
        return emptyWhoisResult(domain, "rdap", "unavailable", checkedAt, [
          {
            code: "rdap_http_error",
            message: `The RDAP server returned HTTP ${response.status}.`,
            severity: "warning",
          },
        ]);
      }

      return normalizeRdapResponse(domain, await response.json(), checkedAt);
    } catch (error) {
      return emptyWhoisResult(domain, "rdap", isAbortError(error) ? "timeout" : "unavailable", checkedAt, [
        {
          code: isAbortError(error) ? "rdap_timeout" : "rdap_unavailable",
          message: isAbortError(error) ? "The RDAP request timed out." : "The RDAP lookup failed.",
          severity: "warning",
        },
      ]);
    }
  }

  async lookupIp(ip: string): Promise<WhoisLookupResult> {
    const checkedAt = new Date().toISOString();

    try {
      const baseUrl = await this.resolveRdapIpBaseUrl(ip);
      if (!baseUrl) {
        return emptyWhoisResult(ip, "rdap", "unsupported", checkedAt, [
          {
            code: "rdap_unsupported_ip",
            message: "No RDAP server was found for this IP address.",
            severity: "warning",
          },
        ]);
      }

      const url = `${baseUrl.replace(/\/$/u, "")}/ip/${encodeURIComponent(ip)}`;
      const response = await fetchWithTimeout(url, this.timeoutMs, {
        headers: { Accept: "application/rdap+json, application/json" },
      });

      if (response.status === 404) {
        return emptyWhoisResult(ip, "rdap", "not_found", checkedAt, [
          {
            code: "rdap_not_found",
            message: "The RDAP server did not find this IP address.",
            severity: "warning",
          },
        ]);
      }

      if (response.status === 429) {
        return emptyWhoisResult(ip, "rdap", "rate_limited", checkedAt, [
          {
            code: "rdap_rate_limited",
            message: "The RDAP server rate limited the request.",
            severity: "warning",
          },
        ]);
      }

      if (!response.ok) {
        return emptyWhoisResult(ip, "rdap", "unavailable", checkedAt, [
          {
            code: "rdap_http_error",
            message: `The RDAP server returned HTTP ${response.status}.`,
            severity: "warning",
          },
        ]);
      }

      return normalizeRdapIpResponse(ip, await response.json(), baseUrl, checkedAt);
    } catch (error) {
      return emptyWhoisResult(ip, "rdap", isAbortError(error) ? "timeout" : "unavailable", checkedAt, [
        {
          code: isAbortError(error) ? "rdap_timeout" : "rdap_unavailable",
          message: isAbortError(error) ? "The RDAP request timed out." : "The RDAP lookup failed.",
          severity: "warning",
        },
      ]);
    }
  }

  private async resolveRdapIpBaseUrl(ip: string): Promise<string | null> {
    const parsed = parseIp(ip);
    if (!parsed) return null;

    const bootstrap = await getIpBootstrap(parsed.version, this.timeoutMs);

    let bestPrefix: number | null = null;
    let bestBase: string | null = null;
    for (const service of bootstrap.services ?? []) {
      const prefix = longestPrefixMatch(parsed, service[0]);
      if (prefix !== null && (bestPrefix === null || prefix > bestPrefix)) {
        bestPrefix = prefix;
        bestBase = service[1][0] ?? null;
      }
    }

    return bestBase;
  }

  private async resolveRdapBaseUrl(domain: string): Promise<string | null> {
    const tld = getDomainTld(domain);
    const bootstrap = await getBootstrap(this.timeoutMs);

    for (const service of bootstrap.services ?? []) {
      const tlds = service[0].map((value) => value.toLowerCase());
      if (tlds.includes(tld)) {
        return service[1][0] ?? null;
      }
    }

    return null;
  }
}

export function normalizeRdapResponse(domain: string, data: unknown, checkedAt: string): WhoisLookupResult {
  const object = asObject(data);
  if (!object) {
    return emptyWhoisResult(domain, "rdap", "unavailable", checkedAt, [
      {
        code: "rdap_invalid_response",
        message: "The RDAP server returned an unsupported response shape.",
        severity: "warning",
      },
    ]);
  }

  const registrar = extractRegistrar(object);
  const statuses = asStringArray(object.status).map(cleanStatus).filter(Boolean);
  const nameservers = asArray(object.nameservers)
    .map(asObject)
    .map((nameserver) => (nameserver ? getString(nameserver, "ldhName") ?? getString(nameserver, "unicodeName") : null))
    .filter(isString)
    .map((value) => value.toLowerCase());

  return {
    domain,
    protocol: "rdap",
    status: "ok",
    checkedAt,
    registrar,
    registrant: extractRegistrant(object),
    createdAt: extractEventDate(object, ["registration"]),
    updatedAt: extractEventDate(object, ["last changed", "last update", "last changed date"]),
    expiresAt: extractEventDate(object, ["expiration", "expiry"]),
    statuses: unique(statuses),
    nameservers: unique(nameservers),
    ipNetwork: null,
    warnings: [],
  };
}

export function normalizeRdapIpResponse(
  ip: string,
  data: unknown,
  baseUrl: string,
  checkedAt: string
): WhoisLookupResult {
  const object = asObject(data);
  if (!object) {
    return emptyWhoisResult(ip, "rdap", "unavailable", checkedAt, [
      {
        code: "rdap_invalid_response",
        message: "The RDAP server returned an unsupported response shape.",
        severity: "warning",
      },
    ]);
  }

  const startAddress = getString(object, "startAddress");
  const endAddress = getString(object, "endAddress");

  const ipNetwork: IpNetwork = {
    handle: getString(object, "handle"),
    name: getString(object, "name"),
    organization: extractIpOrganization(object),
    cidr: extractCidr(object) ?? (startAddress && endAddress ? cidrFromRange(startAddress, endAddress) : null),
    startAddress,
    endAddress,
    country: getString(object, "country"),
    rir: rirFromBaseUrl(baseUrl),
  };

  return {
    domain: ip,
    protocol: "rdap",
    status: "ok",
    checkedAt,
    registrar: null,
    // Para IPs o detentor já vai em ipNetwork.organization.
    registrant: null,
    createdAt: extractEventDate(object, ["registration"]),
    updatedAt: extractEventDate(object, ["last changed", "last update", "last changed date"]),
    expiresAt: null,
    statuses: unique(asStringArray(object.status).map(cleanStatus).filter(Boolean)),
    nameservers: [],
    ipNetwork,
    warnings: [],
  };
}

async function getBootstrap(timeoutMs: number): Promise<RdapBootstrap> {
  if (cachedBootstrap) return cachedBootstrap;

  const response = await fetchWithTimeout(IANA_RDAP_BOOTSTRAP_URL, timeoutMs, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`RDAP bootstrap failed: HTTP ${response.status}`);

  cachedBootstrap = (await response.json()) as RdapBootstrap;
  return cachedBootstrap;
}

async function getIpBootstrap(version: 4 | 6, timeoutMs: number): Promise<RdapBootstrap> {
  const cached = cachedIpBootstrap[version];
  if (cached) return cached;

  const url = version === 4 ? IANA_RDAP_IPV4_BOOTSTRAP_URL : IANA_RDAP_IPV6_BOOTSTRAP_URL;
  const response = await fetchWithTimeout(url, timeoutMs, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`RDAP IP bootstrap failed: HTTP ${response.status}`);

  const bootstrap = (await response.json()) as RdapBootstrap;
  cachedIpBootstrap[version] = bootstrap;
  return bootstrap;
}

/** `cidr0_cidrs` (extensão RDAP): `{ v4prefix|v6prefix, length }` → string CIDR. */
function extractCidr(object: Record<string, unknown>): string | null {
  const cidrs = asArray(object.cidr0_cidrs).map(asObject).filter(isObject);
  for (const entry of cidrs) {
    const prefix = getString(entry, "v4prefix") ?? getString(entry, "v6prefix");
    const length = entry.length;
    if (prefix && typeof length === "number") return `${prefix}/${length}`;
  }
  return null;
}

/** Org do detentor: entity com role `registrant` (fallback: primeira entity); vCard `org` → `fn`. */
function extractIpOrganization(object: Record<string, unknown>): string | null {
  const entities = asArray(object.entities).map(asObject).filter(isObject);
  if (entities.length === 0) return null;

  const registrant = entities.find((entity) => asStringArray(entity.roles).includes("registrant"));
  const chosen = registrant ?? entities[0];
  return extractVcardValue(chosen, "org") ?? extractVcardValue(chosen, "fn");
}

function rirFromBaseUrl(baseUrl: string): string | null {
  const host = baseUrl.replace(/^https?:\/\//u, "").split("/")[0]?.toLowerCase() ?? "";
  return RIR_BY_HOST.find(([hostname]) => hostname === host)?.[1] ?? null;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Titular do domínio: entity com role `registrant` (top-level, com fallback
 * para entities aninhadas — alguns registries penduram contatos dentro da
 * entity do registrar). vCard `fn` → name, `org` → organization, país do
 * `adr`. `null` quando o registry redigiu tudo (comum pós-GDPR).
 */
function extractRegistrant(object: Record<string, unknown>): RegistrantContact | null {
  const topLevel = asArray(object.entities).map(asObject).filter(isObject);
  const nested = topLevel.flatMap((entity) => asArray(entity.entities).map(asObject).filter(isObject));

  const entity = [...topLevel, ...nested].find((candidate) =>
    asStringArray(candidate.roles).includes("registrant")
  );
  if (!entity) return null;

  const registrant: RegistrantContact = {
    name: extractVcardValue(entity, "fn"),
    organization: extractVcardValue(entity, "org"),
    country: extractVcardCountry(entity),
  };

  return registrant.name || registrant.organization || registrant.country ? registrant : null;
}

/** País do vCard `adr`: parâmetro `cc` (ISO) ou o último componente do endereço estruturado. */
function extractVcardCountry(entity: Record<string, unknown>): string | null {
  const vcard = asArray(entity.vcardArray);
  const fields = asArray(vcard[1]);

  for (const field of fields) {
    const parts = asArray(field);
    const name = typeof parts[0] === "string" ? parts[0].toLowerCase() : "";
    if (name !== "adr") continue;

    const parameters = asObject(parts[1]);
    const cc = parameters ? getString(parameters, "cc") : null;
    if (cc) return cc.toUpperCase();

    const components = asArray(parts[3]);
    const country = components[6];
    if (typeof country === "string" && country.trim().length > 0) return country.trim();
  }

  return null;
}

function extractRegistrar(object: Record<string, unknown>): string | null {
  const registrarName = getString(object, "registrarName");
  if (registrarName) return registrarName;

  const entities = asArray(object.entities).map(asObject).filter(isObject);
  const registrarEntity = entities.find((entity) => asStringArray(entity.roles).includes("registrar"));
  if (!registrarEntity) return null;

  return extractVcardValue(registrarEntity, "fn") ?? extractVcardValue(registrarEntity, "org");
}

function extractEventDate(object: Record<string, unknown>, actions: ReadonlyArray<string>): string | null {
  for (const event of asArray(object.events).map(asObject).filter(isObject)) {
    const action = getString(event, "eventAction")?.toLowerCase() ?? "";
    if (actions.some((candidate) => action.includes(candidate))) {
      return parseDateToIso(getString(event, "eventDate"));
    }
  }

  return null;
}

function extractVcardValue(entity: Record<string, unknown>, fieldName: string): string | null {
  const vcard = asArray(entity.vcardArray);
  const fields = asArray(vcard[1]);

  for (const field of fields) {
    const parts = asArray(field);
    const name = typeof parts[0] === "string" ? parts[0].toLowerCase() : "";
    const value = parts[3];

    if (name === fieldName && typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

function emptyWhoisResult(
  domain: string,
  protocol: "rdap" | "whois" | "none",
  status: WhoisLookupResult["status"],
  checkedAt: string,
  warnings: ReadonlyArray<DomainIssue>
): WhoisLookupResult {
  return {
    domain,
    protocol,
    status,
    checkedAt,
    registrar: null,
    registrant: null,
    createdAt: null,
    updatedAt: null,
    expiresAt: null,
    statuses: [],
    nameservers: [],
    ipNetwork: null,
    warnings,
  };
}

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function isObject(value: Record<string, unknown> | null): value is Record<string, unknown> {
  return value !== null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStringArray(value: unknown): string[] {
  return asArray(value).filter(isString).map((item) => item.toLowerCase());
}

function getString(object: Record<string, unknown>, key: string): string | null {
  const value = object[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function isString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function cleanStatus(status: string): string {
  return status.replace(/^https?:\/\/icann\.org\/epp#/iu, "").trim();
}

function unique(values: ReadonlyArray<string>): string[] {
  return [...new Set(values)];
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
