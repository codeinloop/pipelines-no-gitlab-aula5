import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";
import type { DomainLookupService } from "@/modules/domain-tools/application/domain-lookup-service";
import type { RegistrarLookupResult } from "@/modules/domain-tools/domain/lookup-types";
import { setDomainLookupServiceForTests } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { GET, PUT } from "./route";

describe("GET /api/v1/registrar/[domain]", () => {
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

  test("returns the registrar DTO verbatim on success", async () => {
    const result = registrarResult();
    stubRegistrarLookup(async () => result);

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual(JSON.parse(JSON.stringify(result)));
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=300, stale-while-revalidate=60");
  });

  test("redacted registrar (unavailable + missing_data) is a 200, not a 503", async () => {
    stubRegistrarLookup(async () =>
      registrarResult({
        status: "unavailable",
        registrar: null,
        warnings: [
          {
            code: "missing_data",
            message: "The registrar was not available in the normalized lookup response.",
            severity: "warning",
          },
        ],
      })
    );

    const response = await GET(request("example.de"), ctx("example.de"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("unavailable");
    expect(body.registrar).toBeNull();
  });

  test("transport-level unavailable without missing_data stays a 503", async () => {
    stubRegistrarLookup(async () => registrarResult({ status: "unavailable", registrar: null, source: "none" }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("upstream_unavailable");
  });

  test("timeout maps to 504 upstream_timeout", async () => {
    stubRegistrarLookup(async () => registrarResult({ status: "timeout", registrar: null }));

    const response = await GET(request("example.com"), ctx("example.com"));
    const body = await response.json();

    expect(response.status).toBe(504);
    expect(body.code).toBe("upstream_timeout");
  });

  test("non-GET methods return 405", async () => {
    const response = await PUT(request("example.com"));

    expect(response.status).toBe(405);
  });
});

function request(domainSegment: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/v1/registrar/${domainSegment}`);
}

function ctx(domainSegment: string): { params: Promise<{ domain: string }> } {
  return { params: Promise.resolve({ domain: domainSegment }) };
}

function stubRegistrarLookup(lookup: (domain: string) => Promise<RegistrarLookupResult>): void {
  setDomainLookupServiceForTests({ registrar: { lookup } } as unknown as DomainLookupService);
}

function registrarResult(overrides: Partial<RegistrarLookupResult> = {}): RegistrarLookupResult {
  return {
    domain: "example.com",
    source: "rdap",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    registrar: "RESERVED-Internet Assigned Numbers Authority",
    warnings: [],
    ...overrides,
  };
}
