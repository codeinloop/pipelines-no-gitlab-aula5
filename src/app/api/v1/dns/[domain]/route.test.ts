import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import type { IRateLimiter } from "@/core/application/ports/i-rate-limiter";
import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";
import type { DomainLookupService } from "@/modules/domain-tools/application/domain-lookup-service";
import type { DnsLookupResult } from "@/modules/domain-tools/domain/lookup-types";
import { setDomainLookupServiceForTests } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { GET, OPTIONS, POST } from "./route";

const APP_URL = "https://codetools.test";

describe("GET /api/v1/dns/[domain]", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = APP_URL;
    delete process.env.RATE_LIMIT_BACKEND;
    delete process.env.RATE_LIMIT_RPM;
    delete process.env.RATE_LIMIT_WINDOW_SECONDS;
    delete process.env.TRUSTED_PROXY_HOPS;
    setRateLimiterForTests(null);
  });

  afterEach(() => {
    setDomainLookupServiceForTests(null);
    setRateLimiterForTests(null);
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("returns the DTO verbatim with cache, CORS and RateLimit-Policy headers", async () => {
    const result = dnsResult();
    stubDnsLookup(async () => result);

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(JSON.parse(JSON.stringify(result)));
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=60, stale-while-revalidate=30");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-expose-headers")).toContain("RateLimit-Policy");
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
    // WAF-delegated mode has no counter state — it must not fabricate one.
    expect(response.headers.get("ratelimit")).toBeNull();
  });

  test("invalid domains are rejected before the lookup with a problem+json 400", async () => {
    let called = false;
    stubDnsLookup(async () => {
      called = true;
      return dnsResult();
    });

    const response = await GET(request("https%3A%2F%2Fexample.com"), ctx("https%3A%2F%2Fexample.com"));
    const body = await response.json();

    expect(called).toBe(false);
    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=60");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(body.code).toBe("validation_error");
    expect(body.status).toBe(400);
    expect(body.type).toBe(`${APP_URL}/tools/domain-tools#validation_error`);
    expect(body.domain).toBe("https://example.com");
    expect(body.instance).toBe("/api/v1/dns/https%3A%2F%2Fexample.com");
    expect(body.detail).toBe("Enter only a domain name, not a URL or email address");
  });

  test("malformed percent-encoding is a validation_error, never a 500", async () => {
    stubDnsLookup(async () => dnsResult());

    const response = await GET(request("bad%zz"), ctx("bad%zz"));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.code).toBe("validation_error");
  });

  test("?types= filters records and keeps the DTO shape", async () => {
    stubDnsLookup(async () =>
      dnsResult({
        records: [
          { type: "A", name: "example.com", value: "96.7.128.175" },
          { type: "MX", name: "example.com", value: "mail.example.com", priority: 10 },
        ],
      })
    );

    const response = await GET(request("example.com", "?types=a"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.records).toEqual([{ type: "A", name: "example.com", value: "96.7.128.175" }]);
    expect(body.status).toBe("ok");
  });

  test("an IP target returns PTR records and skips the ?types= filter", async () => {
    let looked = "";
    stubDnsLookup(async (domain) => {
      looked = domain;
      return dnsResult({ domain, records: [{ type: "PTR", name: domain, value: "dns.google" }] });
    });

    // `?types=a` would strip PTR if the filter ran — for an IP it must not.
    const response = await GET(request("8.8.8.8", "?types=a"), ctx("8.8.8.8"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(looked).toBe("8.8.8.8");
    expect(body.records).toEqual([{ type: "PTR", name: "8.8.8.8", value: "dns.google" }]);
    expect(body.status).toBe("ok");
  });

  test("?types= recomputes status from the filtered set", async () => {
    stubDnsLookup(async () =>
      dnsResult({
        records: [{ type: "MX", name: "example.com", value: "mail.example.com", priority: 10 }],
      })
    );

    const response = await GET(request("example.com", "?types=a"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.records).toEqual([]);
    expect(body.status).toBe("not_found");
  });

  test("?types= drops per-type warnings of excluded types", async () => {
    stubDnsLookup(async () =>
      dnsResult({
        records: [{ type: "A", name: "example.com", value: "96.7.128.175" }],
        warnings: [{ code: "dns_timeout", message: "AAAA lookup failed (ETIMEOUT).", severity: "error" }],
      })
    );

    const response = await GET(request("example.com", "?types=a"), ctx("example.com"));
    const body = await response.json();

    expect(body.warnings).toEqual([]);
    expect(body.status).toBe("ok");
  });

  test("an unknown ?types= token fails closed with 400 naming the token", async () => {
    stubDnsLookup(async () => dnsResult());

    const response = await GET(request("example.com", "?types=a,bogus"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.code).toBe("validation_error");
    expect(body.detail).toContain('"bogus"');
    expect(body.detail).toContain("a, aaaa, cname, mx, ns, soa, txt");
  });

  test("upstream registry throttling maps to 503 upstream_rate_limited, not 429", async () => {
    stubDnsLookup(async () => dnsResult({ status: "rate_limited", records: [] }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("upstream_rate_limited");
    expect(response.headers.get("retry-after")).toBe("30");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("timeout maps to 504 upstream_timeout", async () => {
    stubDnsLookup(async () => dnsResult({ status: "timeout", records: [] }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(504);
    expect(body.code).toBe("upstream_timeout");
    expect(body.domain).toBe("example.com");
  });

  test("unavailable maps to 503 upstream_unavailable", async () => {
    stubDnsLookup(async () => dnsResult({ status: "unavailable", records: [] }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("upstream_unavailable");
  });

  test("not_found is a successful answer: 200 with status in the body", async () => {
    stubDnsLookup(async () => dnsResult({ status: "not_found", records: [] }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("not_found");
  });

  test("uncaught handler errors become a generic problem+json 500", async () => {
    stubDnsLookup(async () => {
      throw new Error("secret internal hostname db-1.cluster.local exploded");
    });

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
    expect(body.code).toBe("internal_error");
    expect(JSON.stringify(body)).not.toContain("cluster.local");
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  test("a denying rate limiter short-circuits to 429 with Retry-After and RateLimit headers", async () => {
    let lookupCalled = false;
    stubDnsLookup(async () => {
      lookupCalled = true;
      return dnsResult();
    });
    setRateLimiterForTests(fixedLimiter({ allowed: false, remaining: 0, resetSeconds: 17, enforced: true }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(lookupCalled).toBe(false);
    expect(response.status).toBe(429);
    expect(body.code).toBe("rate_limited");
    expect(response.headers.get("retry-after")).toBe("17");
    expect(response.headers.get("ratelimit")).toBe('"anon";r=0;t=17');
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("an enforcing backend emits the RateLimit current-state header on success", async () => {
    stubDnsLookup(async () => dnsResult());
    setRateLimiterForTests(fixedLimiter({ allowed: true, remaining: 41, resetSeconds: 17, enforced: true }));

    const response = await GET(request("example.com"), ctx("example.com"));

    expect(response.status).toBe(200);
    expect(response.headers.get("ratelimit")).toBe('"anon";r=41;t=17');
  });

  test("RATE_LIMIT_RPM and RATE_LIMIT_WINDOW_SECONDS drive the policy header", async () => {
    process.env.RATE_LIMIT_RPM = "120";
    process.env.RATE_LIMIT_WINDOW_SECONDS = "30";
    stubDnsLookup(async () => dnsResult());

    const response = await GET(request("example.com"), ctx("example.com"));

    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=120;w=30');
  });

  test("OPTIONS answers the CORS preflight without rate limiting", async () => {
    const response = OPTIONS();

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, HEAD, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type, Authorization, X-API-Key");
    expect(response.headers.get("access-control-max-age")).toBe("86400");
  });

  test("non-GET methods return a problem+json 405 with the Allow header", async () => {
    const response = await POST(request("example.com"));
    const body = await response.json();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD, OPTIONS");
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(body.code).toBe("method_not_allowed");
  });
});

function request(domainSegment: string, query = ""): NextRequest {
  return new NextRequest(`http://localhost:3000/api/v1/dns/${domainSegment}${query}`);
}

function ctx(domainSegment: string): { params: Promise<{ domain: string }> } {
  return { params: Promise.resolve({ domain: domainSegment }) };
}

function stubDnsLookup(lookup: (domain: string) => Promise<DnsLookupResult>): void {
  setDomainLookupServiceForTests({ dns: { lookup } } as unknown as DomainLookupService);
}

function fixedLimiter(decision: {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
  enforced: boolean;
}): IRateLimiter {
  return {
    limit: async (_key, policy) => ({ ...decision, limit: policy.limit }),
  };
}

function dnsResult(overrides: Partial<DnsLookupResult> = {}): DnsLookupResult {
  return {
    domain: "example.com",
    protocol: "dns",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    records: [{ type: "A", name: "example.com", value: "96.7.128.175" }],
    warnings: [],
    ...overrides,
  };
}
