export type DomainLookupProtocol = "dns" | "rdap" | "whois" | "none";

export type DomainLookupStatus =
  | "ok"
  | "invalid"
  | "not_found"
  | "unsupported"
  | "timeout"
  | "rate_limited"
  | "unavailable";

export type DnsRecordType = "A" | "AAAA" | "CNAME" | "MX" | "NS" | "SOA" | "TXT" | "PTR";

export type DomainIssueSeverity = "info" | "warning" | "error";

export interface DomainIssue {
  readonly code: string;
  readonly message: string;
  readonly severity: DomainIssueSeverity;
}

export interface DnsRecord {
  readonly type: DnsRecordType;
  readonly name: string;
  readonly value: string;
  readonly priority?: number;
}

export interface DnsLookupResult {
  readonly domain: string;
  readonly protocol: "dns";
  readonly status: DomainLookupStatus;
  readonly checkedAt: string;
  readonly records: ReadonlyArray<DnsRecord>;
  readonly warnings: ReadonlyArray<DomainIssue>;
}

/**
 * Alocação de rede de um IP (RDAP `/ip/{ip}`). Preenchido só quando o alvo do
 * lookup WHOIS é um IP; `null` para domínios. Todos os campos são anuláveis —
 * uma resposta RDAP parcial ainda é válida.
 */
export interface IpNetwork {
  readonly handle: string | null;
  readonly name: string | null;
  readonly organization: string | null;
  readonly cidr: string | null;
  readonly startAddress: string | null;
  readonly endAddress: string | null;
  readonly country: string | null;
  readonly rir: string | null;
}

/**
 * Titular do domínio (entity RDAP com role `registrant`; fallback: campos
 * Registrant/owner do WHOIS textual). Muitos registries redigem por
 * privacidade (GDPR) — campos individuais anuláveis; `null` quando o registro
 * não expôs nada.
 */
export interface RegistrantContact {
  readonly name: string | null;
  readonly organization: string | null;
  readonly country: string | null;
}

export interface WhoisLookupResult {
  readonly domain: string;
  readonly protocol: "rdap" | "whois" | "none";
  readonly status: DomainLookupStatus;
  readonly checkedAt: string;
  readonly registrar: string | null;
  readonly registrant: RegistrantContact | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
  readonly expiresAt: string | null;
  readonly statuses: ReadonlyArray<string>;
  readonly nameservers: ReadonlyArray<string>;
  /** Dados de alocação quando o alvo é um IP; `null` para domínios. */
  readonly ipNetwork: IpNetwork | null;
  readonly warnings: ReadonlyArray<DomainIssue>;
}

export interface RegistrarLookupResult {
  readonly domain: string;
  readonly source: "rdap" | "whois" | "none";
  readonly status: DomainLookupStatus;
  readonly checkedAt: string;
  readonly registrar: string | null;
  readonly warnings: ReadonlyArray<DomainIssue>;
}

export interface DomainExpirationResult {
  readonly domain: string;
  readonly source: "rdap" | "whois" | "none";
  readonly status: DomainLookupStatus;
  readonly checkedAt: string;
  readonly expiresAt: string | null;
  readonly daysUntilExpiration: number | null;
  readonly warnings: ReadonlyArray<DomainIssue>;
}

export interface DomainStatusResult {
  readonly domain: string;
  readonly source: "rdap" | "whois" | "none";
  readonly status: DomainLookupStatus;
  readonly checkedAt: string;
  readonly registrar: string | null;
  readonly expiresAt: string | null;
  readonly daysUntilExpiration: number | null;
  readonly domainStatuses: ReadonlyArray<string>;
  readonly nameservers: ReadonlyArray<string>;
  readonly warnings: ReadonlyArray<DomainIssue>;
}
