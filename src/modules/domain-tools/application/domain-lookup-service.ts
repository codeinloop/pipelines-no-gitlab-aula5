import { daysUntil } from "../domain/date";
import { DOMAIN_VALIDATION_REASONS, toRegistrableDomain } from "../domain/domain-name";
import { classifyLookupTarget, isIpTarget } from "../domain/lookup-target";
import type {
  DnsLookupResult,
  DomainExpirationResult,
  DomainIssue,
  DomainLookupStatus,
  DomainStatusResult,
  RegistrarLookupResult,
  WhoisLookupResult,
} from "../domain/lookup-types";
import type { DnsLookupPort, RdapLookupPort, WhoisLookupPort } from "./ports/lookup-ports";

export class DnsLookupService {
  constructor(private readonly dnsLookup: DnsLookupPort) {}

  async lookup(input: string): Promise<DnsLookupResult> {
    const classified = classifyLookupTarget(input);
    if (!classified.ok) return invalidDnsResult(input, classified.reason);

    // IP → reverse DNS (PTR); domínio → resolução forward (subdomínios preservados).
    if (isIpTarget(classified.target)) return this.dnsLookup.reverse(classified.target.value);
    return this.dnsLookup.lookup(classified.target.value);
  }
}

export class RdapLookupService {
  constructor(private readonly rdapLookup: RdapLookupPort) {}

  async lookup(input: string): Promise<WhoisLookupResult> {
    const classified = classifyLookupTarget(input);
    if (!classified.ok) return invalidWhoisResult(input, classified.reason);

    if (isIpTarget(classified.target)) return this.rdapLookup.lookupIp(classified.target.value);

    const { domain, warnings } = reduceToRegistrable(classified.target.value);
    const result = await this.rdapLookup.lookup(domain);
    return { ...result, warnings: [...warnings, ...result.warnings] };
  }
}

export class WhoisLookupService {
  constructor(
    private readonly rdapLookup: RdapLookupPort,
    private readonly whoisLookup: WhoisLookupPort
  ) {}

  async lookup(input: string): Promise<WhoisLookupResult> {
    const classified = classifyLookupTarget(input);
    if (!classified.ok) return invalidWhoisResult(input, classified.reason);

    // IP → alocação de rede via RDAP (bootstrap de IP; sem fallback WHOIS de RIR por ora).
    if (isIpTarget(classified.target)) return this.rdapLookup.lookupIp(classified.target.value);

    // WHOIS/RDAP só existe no nível do registro — subdomínio vira domínio registrável.
    const { domain, warnings: reductionWarnings } = reduceToRegistrable(classified.target.value);

    const rdap = await this.rdapLookup.lookup(domain);
    if (!shouldFallbackToWhois(rdap.status)) {
      return { ...rdap, warnings: [...reductionWarnings, ...rdap.warnings] };
    }

    const whois = await this.whoisLookup.lookup(domain);
    if (whois.status === "ok" || whois.status === "not_found") {
      return {
        ...whois,
        warnings: [
          ...reductionWarnings,
          ...rdap.warnings,
          ...whois.warnings,
          {
            code: "rdap_fallback",
            message: "RDAP was unavailable or unsupported, so WHOIS fallback was used.",
            severity: "info",
          },
        ],
      };
    }

    // Nenhum dos dois respondeu: preferir uma falha transitória (timeout/unavailable) a
    // mascarar como `unsupported_tld` — um TLD sem RDAP com WHOIS instável deve retornar
    // 503/504 (retentável), não 422.
    const chosen = preferTransientFailure(rdap, whois);
    return {
      ...chosen,
      warnings: [...reductionWarnings, ...rdap.warnings, ...whois.warnings],
    };
  }
}

export class RegistrarLookupService {
  constructor(private readonly whoisLookup: WhoisLookupService) {}

  async lookup(input: string): Promise<RegistrarLookupResult> {
    const ip = ipTargetValue(input);
    if (ip) {
      return {
        domain: ip,
        source: "none",
        status: "invalid",
        checkedAt: new Date().toISOString(),
        registrar: null,
        warnings: [invalidIssue(DOMAIN_VALIDATION_REASONS.ip_not_applicable)],
      };
    }

    const whois = await this.whoisLookup.lookup(input);

    return {
      domain: whois.domain,
      source: whois.protocol,
      status: normalizeDerivedStatus(whois.status, whois.registrar),
      checkedAt: whois.checkedAt,
      registrar: whois.registrar,
      warnings: missingDataWarning(whois.registrar, "registrar", whois.warnings),
    };
  }
}

export class DomainExpirationService {
  constructor(private readonly whoisLookup: WhoisLookupService) {}

  async lookup(input: string, now = new Date()): Promise<DomainExpirationResult> {
    const ip = ipTargetValue(input);
    if (ip) {
      return {
        domain: ip,
        source: "none",
        status: "invalid",
        checkedAt: new Date().toISOString(),
        expiresAt: null,
        daysUntilExpiration: null,
        warnings: [invalidIssue(DOMAIN_VALIDATION_REASONS.ip_not_applicable)],
      };
    }

    const whois = await this.whoisLookup.lookup(input);

    return {
      domain: whois.domain,
      source: whois.protocol,
      status: normalizeDerivedStatus(whois.status, whois.expiresAt),
      checkedAt: whois.checkedAt,
      expiresAt: whois.expiresAt,
      daysUntilExpiration: daysUntil(whois.expiresAt, now),
      warnings: missingDataWarning(whois.expiresAt, "expiration date", whois.warnings),
    };
  }
}

export class DomainLookupService {
  readonly dns: DnsLookupService;
  readonly whois: WhoisLookupService;
  readonly rdap: RdapLookupService;
  readonly registrar: RegistrarLookupService;
  readonly expiration: DomainExpirationService;

  constructor(ports: {
    readonly dnsLookup: DnsLookupPort;
    readonly rdapLookup: RdapLookupPort;
    readonly whoisLookup: WhoisLookupPort;
  }) {
    this.dns = new DnsLookupService(ports.dnsLookup);
    this.rdap = new RdapLookupService(ports.rdapLookup);
    this.whois = new WhoisLookupService(ports.rdapLookup, ports.whoisLookup);
    this.registrar = new RegistrarLookupService(this.whois);
    this.expiration = new DomainExpirationService(this.whois);
  }

  async lookupStatus(input: string, now = new Date()): Promise<DomainStatusResult> {
    const whois = await this.whois.lookup(input);

    return {
      domain: whois.domain,
      source: whois.protocol,
      status: whois.status,
      checkedAt: whois.checkedAt,
      registrar: whois.registrar,
      expiresAt: whois.expiresAt,
      daysUntilExpiration: daysUntil(whois.expiresAt, now),
      domainStatuses: whois.statuses,
      nameservers: whois.nameservers,
      warnings: whois.warnings,
    };
  }
}

function shouldFallbackToWhois(status: DomainLookupStatus): boolean {
  return status === "unsupported" || status === "timeout" || status === "unavailable";
}

const TRANSIENT_STATUSES: ReadonlySet<DomainLookupStatus> = new Set(["timeout", "unavailable", "rate_limited"]);

/** Entre RDAP e WHOIS já falhos, prefere um erro transitório a um terminal (`unsupported`). */
function preferTransientFailure(rdap: WhoisLookupResult, whois: WhoisLookupResult): WhoisLookupResult {
  if (TRANSIENT_STATUSES.has(whois.status)) return whois;
  if (TRANSIENT_STATUSES.has(rdap.status)) return rdap;
  return rdap;
}

/** Valor normalizado do IP quando a entrada é um IP; null para domínios/inválidos. */
function ipTargetValue(input: string): string | null {
  const classified = classifyLookupTarget(input);
  return classified.ok && isIpTarget(classified.target) ? classified.target.value : null;
}

/** Reduz para o domínio registrável (PSL) e registra um aviso quando o input era subdomínio. */
function reduceToRegistrable(validated: string): { domain: string; warnings: ReadonlyArray<DomainIssue> } {
  const registrable = toRegistrableDomain(validated);
  if (!registrable || registrable === validated) {
    return { domain: validated, warnings: [] };
  }

  return {
    domain: registrable,
    warnings: [
      {
        code: "subdomain_reduced",
        message: `Registration data exists only for the registrable domain, so the lookup ran against ${registrable} instead of ${validated}.`,
        severity: "info",
      },
    ],
  };
}

function normalizeDerivedStatus(status: DomainLookupStatus, value: string | null): DomainLookupStatus {
  if (status !== "ok") return status;
  return value ? "ok" : "unavailable";
}

function missingDataWarning(
  value: string | null,
  label: string,
  warnings: ReadonlyArray<DomainIssue>
): ReadonlyArray<DomainIssue> {
  if (value) return warnings;
  return [
    ...warnings,
    {
      code: "missing_data",
      message: `The ${label} was not available in the normalized lookup response.`,
      severity: "warning",
    },
  ];
}

function invalidDnsResult(input: string, reason: string): DnsLookupResult {
  return {
    domain: input.trim().toLowerCase(),
    protocol: "dns",
    status: "invalid",
    checkedAt: new Date().toISOString(),
    records: [],
    warnings: [invalidIssue(reason)],
  };
}

function invalidWhoisResult(input: string, reason: string): WhoisLookupResult {
  return {
    domain: input.trim().toLowerCase(),
    protocol: "none",
    status: "invalid",
    checkedAt: new Date().toISOString(),
    registrar: null,
    registrant: null,
    createdAt: null,
    updatedAt: null,
    expiresAt: null,
    statuses: [],
    nameservers: [],
    ipNetwork: null,
    warnings: [invalidIssue(reason)],
  };
}

function invalidIssue(reason: string): DomainIssue {
  return {
    code: "invalid_domain",
    message: reason,
    severity: "error",
  };
}
