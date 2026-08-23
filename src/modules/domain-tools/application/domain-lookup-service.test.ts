import { describe, expect, test } from "bun:test";

import { DomainLookupService } from "./domain-lookup-service";
import type { DnsLookupPort, RdapLookupPort, WhoisLookupPort } from "./ports/lookup-ports";
import type { DnsLookupResult, IpNetwork, WhoisLookupResult } from "../domain/lookup-types";

const checkedAt = "2026-07-06T00:00:00.000Z";

function dnsResult(partial: Partial<DnsLookupResult> & { domain: string }): DnsLookupResult {
  return {
    protocol: "dns",
    status: "ok",
    checkedAt,
    records: [],
    warnings: [],
    ...partial,
  };
}

function whoisResult(partial: Partial<WhoisLookupResult> & { domain: string }): WhoisLookupResult {
  return {
    protocol: "rdap",
    status: "ok",
    checkedAt,
    registrar: null,
    registrant: null,
    createdAt: null,
    updatedAt: null,
    expiresAt: null,
    statuses: [],
    nameservers: [],
    ipNetwork: null,
    warnings: [],
    ...partial,
  };
}

describe("DomainLookupService", () => {
  test("returns invalid DNS result without calling provider", async () => {
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: unavailableRdap(),
      whoisLookup: unavailableWhois(),
    });

    const result = await service.dns.lookup("https://example.com");

    expect(result.status).toBe("invalid");
    expect(result.records).toEqual([]);
  });

  test("normalizes DNS records from the provider", async () => {
    const service = new DomainLookupService({
      dnsLookup: {
        async lookup(domain) {
          return dnsResult({ domain, records: [{ type: "A", name: domain, value: "93.184.216.34" }] });
        },
        reverse: unusedReverse,
      },
      rdapLookup: unavailableRdap(),
      whoisLookup: unavailableWhois(),
    });

    await expect(service.dns.lookup("example.com")).resolves.toMatchObject({
      status: "ok",
      records: [{ type: "A", value: "93.184.216.34" }],
    });
  });

  test("derives registrar and expiration from RDAP", async () => {
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: {
        async lookup(domain) {
          return whoisResult({
            domain,
            registrar: "Example Registrar",
            expiresAt: "2026-07-16T00:00:00.000Z",
            statuses: ["active"],
          });
        },
        lookupIp: unusedLookupIp,
      },
      whoisLookup: unavailableWhois(),
    });

    await expect(service.registrar.lookup("example.com")).resolves.toMatchObject({ registrar: "Example Registrar" });
    await expect(service.expiration.lookup("example.com", new Date(checkedAt))).resolves.toMatchObject({
      expiresAt: "2026-07-16T00:00:00.000Z",
      daysUntilExpiration: 10,
    });
  });

  test("whois reduces subdomains to the registrable domain and flags the reduction", async () => {
    const lookedUp: string[] = [];
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: {
        async lookup(domain) {
          lookedUp.push(domain);
          return whoisResult({ domain, registrar: "Example Registrar" });
        },
        lookupIp: unusedLookupIp,
      },
      whoisLookup: unavailableWhois(),
    });

    const result = await service.whois.lookup("admin.google.com");

    expect(lookedUp).toEqual(["google.com"]);
    expect(result.domain).toBe("google.com");
    expect(result.warnings).toContainEqual(expect.objectContaining({ code: "subdomain_reduced", severity: "info" }));
  });

  test("dns lookup keeps subdomains untouched", async () => {
    const lookedUp: string[] = [];
    const service = new DomainLookupService({
      dnsLookup: {
        async lookup(domain) {
          lookedUp.push(domain);
          return dnsResult({ domain });
        },
        reverse: unusedReverse,
      },
      rdapLookup: unavailableRdap(),
      whoisLookup: unavailableWhois(),
    });

    await service.dns.lookup("admin.google.com");

    expect(lookedUp).toEqual(["admin.google.com"]);
  });

  test("dns lookup of an IP runs reverse (PTR), not forward", async () => {
    const calls: { forward: string[]; reverse: string[] } = { forward: [], reverse: [] };
    const service = new DomainLookupService({
      dnsLookup: {
        async lookup(domain) {
          calls.forward.push(domain);
          return dnsResult({ domain });
        },
        async reverse(ip) {
          calls.reverse.push(ip);
          return dnsResult({ domain: ip, records: [{ type: "PTR", name: ip, value: "dns.google" }] });
        },
      },
      rdapLookup: unavailableRdap(),
      whoisLookup: unavailableWhois(),
    });

    const result = await service.dns.lookup("8.8.8.8");

    expect(calls).toEqual({ forward: [], reverse: ["8.8.8.8"] });
    expect(result.records).toEqual([{ type: "PTR", name: "8.8.8.8", value: "dns.google" }]);
  });

  test("whois lookup of an IP runs the RDAP IP path", async () => {
    const network: IpNetwork = {
      handle: "NET-8-8-8-0-2",
      name: "GOGL",
      organization: "Google LLC",
      cidr: "8.8.8.0/24",
      startAddress: "8.8.8.0",
      endAddress: "8.8.8.255",
      country: "US",
      rir: "arin",
    };
    const calls: { lookup: string[]; lookupIp: string[] } = { lookup: [], lookupIp: [] };
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: {
        async lookup(domain) {
          calls.lookup.push(domain);
          return whoisResult({ domain });
        },
        async lookupIp(ip) {
          calls.lookupIp.push(ip);
          return whoisResult({ domain: ip, statuses: ["active"], ipNetwork: network });
        },
      },
      whoisLookup: unavailableWhois(),
    });

    const result = await service.whois.lookup("8.8.8.8");

    expect(calls).toEqual({ lookup: [], lookupIp: ["8.8.8.8"] });
    expect(result.ipNetwork).toEqual(network);
  });

  test("registrar and expiration reject IPs as not applicable", async () => {
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: {
        async lookup() {
          throw new Error("RDAP should not be called for an IP registrar/expiration lookup");
        },
        async lookupIp() {
          throw new Error("lookupIp should not be called for registrar/expiration");
        },
      },
      whoisLookup: unavailableWhois(),
    });

    const registrar = await service.registrar.lookup("8.8.8.8");
    expect(registrar.status).toBe("invalid");
    expect(registrar.warnings).toContainEqual(
      expect.objectContaining({ code: "invalid_domain", message: "This lookup does not apply to IP addresses" })
    );

    const expiration = await service.expiration.lookup("2001:4860:4860::8888");
    expect(expiration.status).toBe("invalid");
    expect(expiration.daysUntilExpiration).toBeNull();
  });

  test("whois fallback prefers a transient WHOIS failure over an unsupported RDAP status", async () => {
    const service = new DomainLookupService({
      dnsLookup: failingDns(),
      rdapLookup: {
        async lookup(domain) {
          return whoisResult({ domain, protocol: "rdap", status: "unsupported" });
        },
        lookupIp: unusedLookupIp,
      },
      whoisLookup: {
        async lookup(domain) {
          return whoisResult({ domain, protocol: "whois", status: "timeout" });
        },
      },
    });

    const result = await service.whois.lookup("example.de");

    // Sem o hardening, retornaria o status `unsupported` do RDAP (→ 422). Deve preferir o timeout.
    expect(result.status).toBe("timeout");
  });
});

function failingDns(): DnsLookupPort {
  return {
    async lookup() {
      throw new Error("DNS should not be called");
    },
    reverse: unusedReverse,
  };
}

function unavailableRdap(): RdapLookupPort {
  return {
    async lookup(domain) {
      return whoisResult({ domain, status: "unavailable" });
    },
    lookupIp: unusedLookupIp,
  };
}

function unavailableWhois(): WhoisLookupPort {
  return {
    async lookup(domain) {
      return whoisResult({ domain, protocol: "whois", status: "unavailable" });
    },
  };
}

async function unusedReverse(ip: string): Promise<DnsLookupResult> {
  throw new Error(`reverse should not be called (${ip})`);
}

async function unusedLookupIp(ip: string): Promise<WhoisLookupResult> {
  throw new Error(`lookupIp should not be called (${ip})`);
}
