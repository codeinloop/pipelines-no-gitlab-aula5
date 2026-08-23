import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";
import type { DomainLookupService } from "@/modules/domain-tools/application/domain-lookup-service";
import type { WhoisLookupResult } from "@/modules/domain-tools/domain/lookup-types";
import { setDomainLookupServiceForTests } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { GET, POST } from "./route";

const APP_URL = "https://codetools.test";

describe("GET /api/v1/whois/[domain]", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = APP_URL;
    delete process.env.RATE_LIMIT_BACKEND;
    setRateLimiterForTests(null);
  });

  afterEach(() => {
    setDomainLookupServiceForTests(null);
    setRateLimiterForTests(null);
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("returns the whois DTO verbatim with the registration-data cache policy", async () => {
    const result = whoisResult();
    stubWhoisLookup(async () => result);

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(JSON.parse(JSON.stringify(result)));
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=300, stale-while-revalidate=60");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
  });

  test("returns the IP allocation for an IP target", async () => {
    const looked: string[] = [];
    stubWhoisLookup(async (domain) => {
      looked.push(domain);
      return whoisResult({
        domain: "8.8.8.8",
        registrar: null,
        createdAt: null,
        updatedAt: null,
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
      });
    });

    const response = await GET(request("8.8.8.8"), ctx("8.8.8.8"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(looked).toEqual(["8.8.8.8"]);
    expect(body.ipNetwork).toMatchObject({ name: "GOGL", cidr: "8.8.8.0/24", rir: "arin" });
  });

  test("rejects invalid domains with a problem+json 400", async () => {
    stubWhoisLookup(async () => whoisResult());

    const response = await GET(request("not_a_domain"), ctx("not_a_domain"));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(body.code).toBe("validation_error");
    expect(body.type).toBe(`${APP_URL}/tools/domain-tools#validation_error`);
  });

  test("unsupported TLDs map to 422 unsupported_tld", async () => {
    stubWhoisLookup(async () => whoisResult({ status: "unsupported", protocol: "none" }));

    const response = await GET(request("example.zz"), ctx("example.zz"));
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.code).toBe("unsupported_tld");
    expect(body.domain).toBe("example.com");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=60");
  });

  test("transport-level unavailable maps to 503 upstream_unavailable", async () => {
    stubWhoisLookup(async () => whoisResult({ status: "unavailable", protocol: "none" }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("upstream_unavailable");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("upstream throttling maps to 503 upstream_rate_limited with Retry-After", async () => {
    stubWhoisLookup(async () => whoisResult({ status: "rate_limited" }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("upstream_rate_limited");
    expect(response.headers.get("retry-after")).toBe("30");
  });

  test("non-GET methods return 405", async () => {
    const response = await POST(request("example.com"));

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD, OPTIONS");
  });
});

function request(domainSegment: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/v1/whois/${domainSegment}`);
}

function ctx(domainSegment: string): { params: Promise<{ domain: string }> } {
  return { params: Promise.resolve({ domain: domainSegment }) };
}

function stubWhoisLookup(lookup: (domain: string) => Promise<WhoisLookupResult>): void {
  setDomainLookupServiceForTests({ whois: { lookup } } as unknown as DomainLookupService);
}

function whoisResult(overrides: Partial<WhoisLookupResult> = {}): WhoisLookupResult {
  return {
    domain: "example.com",
    protocol: "rdap",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    registrar: "RESERVED-Internet Assigned Numbers Authority",
    registrant: null,
    createdAt: "1995-08-14T04:00:00Z",
    updatedAt: "2025-08-14T07:01:34Z",
    expiresAt: "2026-08-13T04:00:00Z",
    statuses: ["client delete prohibited"],
    nameservers: ["a.iana-servers.net"],
    ipNetwork: null,
    warnings: [],
    ...overrides,
  };
}
