import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";
import type { DomainLookupService } from "@/modules/domain-tools/application/domain-lookup-service";
import type { DomainExpirationResult } from "@/modules/domain-tools/domain/lookup-types";
import { setDomainLookupServiceForTests } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { DELETE, GET } from "./route";

describe("GET /api/v1/expiration/[domain]", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://codetools.test";
    delete process.env.RATE_LIMIT_BACKEND;
    setRateLimiterForTests(null);
  });

  afterEach(() => {
    setDomainLookupServiceForTests(null);
    setRateLimiterForTests(null);
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("returns the expiration DTO verbatim on success", async () => {
    const result = expirationResult();
    stubExpirationLookup(async () => result);

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(JSON.parse(JSON.stringify(result)));
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=300, stale-while-revalidate=60");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  test("an IP target is not rejected at the param stage; the service's invalid result maps to 400", async () => {
    const looked: string[] = [];
    stubExpirationLookup(async (domain) => {
      looked.push(domain);
      return expirationResult({
        domain: "8.8.8.8",
        status: "invalid",
        expiresAt: null,
        daysUntilExpiration: null,
        warnings: [
          { code: "invalid_domain", message: "This lookup does not apply to IP addresses", severity: "error" },
        ],
      });
    });

    const response = await GET(request("8.8.8.8"), ctx("8.8.8.8"));
    const body = await response.json();

    expect(looked).toEqual(["8.8.8.8"]); // chegou ao serviço (não barrado na validação do param)
    expect(response.status).toBe(400);
    expect(body.code).toBe("validation_error");
    expect(body.detail).toBe("This lookup does not apply to IP addresses");
  });

  test("redacted expiration (unavailable + missing_data) is a 200", async () => {
    stubExpirationLookup(async () =>
      expirationResult({
        status: "unavailable",
        expiresAt: null,
        daysUntilExpiration: null,
        warnings: [
          {
            code: "missing_data",
            message: "The expiration date was not available in the normalized lookup response.",
            severity: "warning",
          },
        ],
      })
    );

    const response = await GET(request("example.de"), ctx("example.de"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.expiresAt).toBeNull();
  });

  test("rejects invalid domains with 400 before the lookup", async () => {
    let called = false;
    stubExpirationLookup(async () => {
      called = true;
      return expirationResult();
    });

    const response = await GET(request("https%3A%2F%2Fexample.com"), ctx("https%3A%2F%2Fexample.com"));
    const body = await response.json();

    expect(called).toBe(false);
    expect(response.status).toBe(400);
    expect(body.code).toBe("validation_error");
    expect(body.detail).toBe("Enter only a domain name, not a URL or email address");
  });

  test("non-GET methods return 405", async () => {
    const response = await DELETE(request("example.com"));

    expect(response.status).toBe(405);
  });
});

function request(domainSegment: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/v1/expiration/${domainSegment}`);
}

function ctx(domainSegment: string): { params: Promise<{ domain: string }> } {
  return { params: Promise.resolve({ domain: domainSegment }) };
}

function stubExpirationLookup(lookup: (domain: string) => Promise<DomainExpirationResult>): void {
  setDomainLookupServiceForTests({ expiration: { lookup } } as unknown as DomainLookupService);
}

function expirationResult(overrides: Partial<DomainExpirationResult> = {}): DomainExpirationResult {
  return {
    domain: "example.com",
    source: "rdap",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    expiresAt: "2026-08-13T04:00:00Z",
    daysUntilExpiration: 36,
    warnings: [],
    ...overrides,
  };
}
