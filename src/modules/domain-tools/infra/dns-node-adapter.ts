import { Resolver } from "node:dns/promises";

import type { DnsLookupPort } from "../application/ports/lookup-ports";
import type { DnsLookupResult, DnsRecord, DomainIssue } from "../domain/lookup-types";

const DEFAULT_TIMEOUT_MS = 5_000;

type DnsQueryResult = {
  records: DnsRecord[];
  warnings: DomainIssue[];
};

export class NodeDnsLookupAdapter implements DnsLookupPort {
  private readonly resolver = new Resolver();

  constructor(
    private readonly timeoutMs = DEFAULT_TIMEOUT_MS,
    servers: ReadonlyArray<string> = ["1.1.1.1", "8.8.8.8"]
  ) {
    if (servers.length > 0) this.resolver.setServers([...servers]);
  }

  async lookup(domain: string): Promise<DnsLookupResult> {
    const checkedAt = new Date().toISOString();
    const results = await Promise.all([
      this.resolveA(domain),
      this.resolveAaaa(domain),
      this.resolveMx(domain),
      this.resolveNs(domain),
      this.resolveTxt(domain),
      this.resolveCname(domain),
      this.resolveSoa(domain),
    ]);

    const records = results.flatMap((result) => result.records);
    const warnings = results.flatMap((result) => result.warnings);

    return {
      domain,
      protocol: "dns",
      status: normalizeDnsStatus(records, warnings),
      checkedAt,
      records,
      warnings,
    };
  }

  async reverse(ip: string): Promise<DnsLookupResult> {
    const checkedAt = new Date().toISOString();
    const { records, warnings } = await this.query("PTR", async () => {
      const hosts = await this.resolver.reverse(ip);
      return hosts.map((value) => ({ type: "PTR", name: ip, value }) satisfies DnsRecord);
    });

    return {
      domain: ip,
      protocol: "dns",
      status: normalizeDnsStatus(records, warnings),
      checkedAt,
      records,
      warnings,
    };
  }

  private async resolveA(domain: string): Promise<DnsQueryResult> {
    return this.query("A", async () => {
      const values = await this.resolver.resolve4(domain);
      return values.map((value) => ({ type: "A", name: domain, value }) satisfies DnsRecord);
    });
  }

  private async resolveAaaa(domain: string): Promise<DnsQueryResult> {
    return this.query("AAAA", async () => {
      const values = await this.resolver.resolve6(domain);
      return values.map((value) => ({ type: "AAAA", name: domain, value }) satisfies DnsRecord);
    });
  }

  private async resolveMx(domain: string): Promise<DnsQueryResult> {
    return this.query("MX", async () => {
      const values = await this.resolver.resolveMx(domain);
      return values.map(
        (record) =>
          ({
            type: "MX",
            name: domain,
            value: record.exchange,
            priority: record.priority,
          }) satisfies DnsRecord
      );
    });
  }

  private async resolveNs(domain: string): Promise<DnsQueryResult> {
    return this.query("NS", async () => {
      const values = await this.resolver.resolveNs(domain);
      return values.map((value) => ({ type: "NS", name: domain, value }) satisfies DnsRecord);
    });
  }

  private async resolveTxt(domain: string): Promise<DnsQueryResult> {
    return this.query("TXT", async () => {
      const values = await this.resolver.resolveTxt(domain);
      return values.map(
        (segments) => ({ type: "TXT", name: domain, value: segments.join("") }) satisfies DnsRecord
      );
    });
  }

  private async resolveCname(domain: string): Promise<DnsQueryResult> {
    return this.query("CNAME", async () => {
      const values = await this.resolver.resolveCname(domain);
      return values.map((value) => ({ type: "CNAME", name: domain, value }) satisfies DnsRecord);
    });
  }

  private async resolveSoa(domain: string): Promise<DnsQueryResult> {
    return this.query("SOA", async () => {
      const value = await this.resolver.resolveSoa(domain);
      return [
        {
          type: "SOA",
          name: domain,
          value: `${value.nsname} ${value.hostmaster} serial=${value.serial}`,
        } satisfies DnsRecord,
      ];
    });
  }

  private async query(type: DnsRecord["type"], resolver: () => Promise<DnsRecord[]>): Promise<DnsQueryResult> {
    try {
      return {
        records: await withTimeout(resolver(), this.timeoutMs),
        warnings: [],
      };
    } catch (error) {
      const code = getErrorCode(error);
      if (code === "ENODATA" || code === "ENOTFOUND" || code === "ENODOMAIN") {
        return { records: [], warnings: [] };
      }

      return {
        records: [],
        warnings: [
          {
            code: code === "ETIMEOUT" ? "dns_timeout" : "dns_query_failed",
            message: `${type} lookup failed${code ? ` (${code})` : ""}.`,
            severity: code === "ETIMEOUT" ? "error" : "warning",
          },
        ],
      };
    }
  }
}

function normalizeDnsStatus(records: ReadonlyArray<DnsRecord>, warnings: ReadonlyArray<DomainIssue>) {
  if (records.length > 0) return "ok";
  if (warnings.some((warning) => warning.code === "dns_timeout")) return "timeout";
  if (warnings.length > 0) return "unavailable";
  return "not_found";
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("ETIMEOUT")), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function getErrorCode(error: unknown): string | null {
  if (error instanceof Error && error.message === "ETIMEOUT") return "ETIMEOUT";
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}
