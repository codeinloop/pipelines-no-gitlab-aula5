import { DomainLookupService } from "../application/domain-lookup-service";
import { NodeDnsLookupAdapter } from "./dns-node-adapter";
import { FetchRdapLookupAdapter } from "./rdap-fetch-adapter";
import { TcpWhoisLookupAdapter } from "./whois-tcp-adapter";

let cached: DomainLookupService | null = null;

export function getDomainLookupService(): DomainLookupService {
  if (!cached) {
    const timeoutMs = getLookupTimeoutMs();
    cached = new DomainLookupService({
      dnsLookup: new NodeDnsLookupAdapter(timeoutMs, getDnsResolvers()),
      rdapLookup: new FetchRdapLookupAdapter(timeoutMs),
      whoisLookup: new TcpWhoisLookupAdapter(timeoutMs),
    });
  }

  return cached;
}

export function setDomainLookupServiceForTests(service: DomainLookupService | null): void {
  cached = service;
}

function getDnsResolvers(): string[] {
  const configured = process.env.DOMAIN_DNS_RESOLVERS?.trim();
  if (!configured) return ["1.1.1.1", "8.8.8.8"];

  return configured
    .split(",")
    .map((server) => server.trim())
    .filter(Boolean);
}

function getLookupTimeoutMs(): number {
  const value = Number(process.env.DOMAIN_LOOKUP_TIMEOUT_MS ?? "6000");
  return Number.isFinite(value) && value >= 1_000 ? value : 6_000;
}
