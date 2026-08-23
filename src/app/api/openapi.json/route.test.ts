import { afterEach, beforeEach, describe, expect, test } from "bun:test";

const APP_URL = "https://codetools.test";

describe("GET /api/openapi.json", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = APP_URL;
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("serves the OpenAPI 3.1.1 document as cacheable JSON with wildcard CORS", async () => {
    const { GET } = await import("./route");
    const response = GET();
    const doc = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=3600");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");

    expect(doc.openapi).toBe("3.1.1");
    expect(doc.info.title).toBe("Codetools API");
    expect(doc.info.version).toBe("1.0.0");
    expect(doc.servers).toEqual([{ url: APP_URL }]);
    expect(doc.externalDocs.url).toBe(`${APP_URL}/tools/domain-tools#api`);
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/api/v1/dns/{domain}",
      "/api/v1/expiration/{domain}",
      "/api/v1/registrar/{domain}",
      "/api/v1/whois/{domain}",
    ]);
    expect(doc.components.schemas.Problem).toBeDefined();
  });

  test("the document is built once per process and reused across requests", async () => {
    const { GET } = await import("./route");

    const first = await GET().text();
    const second = await GET().text();

    expect(second).toBe(first);
  });

  test("a changed canonical app URL rebuilds the document (cache is keyed by server URL)", async () => {
    const { GET } = await import("./route");

    process.env.NEXT_PUBLIC_APP_URL = "https://other.codetools.test";
    const doc = await GET().json();

    expect(doc.servers).toEqual([{ url: "https://other.codetools.test" }]);
  });

  test("OPTIONS answers the CORS preflight", async () => {
    const { OPTIONS } = await import("./route");
    const response = OPTIONS();

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, HEAD, OPTIONS");
  });
});
