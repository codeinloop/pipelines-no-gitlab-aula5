import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { GET, POST } from "./route";

describe("/api/v1 catch-all", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://codetools.test";
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("unknown v1 paths return a problem+json 404 endpoint_not_found", async () => {
    const response = await GET(new NextRequest("http://localhost:3000/api/v1/dnss/example.com"));
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=60");
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
    expect(body.code).toBe("endpoint_not_found");
    expect(body.type).toBe("https://codetools.test/tools/domain-tools#endpoint_not_found");
    expect(body.instance).toBe("/api/v1/dnss/example.com");
    expect(body.domain).toBeUndefined();
  });

  test("non-GET methods on unknown paths also return the 404 problem", async () => {
    const response = await POST(
      new NextRequest("http://localhost:3000/api/v1/dns/a/b", { method: "POST" })
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.code).toBe("endpoint_not_found");
    expect(body.instance).toBe("/api/v1/dns/a/b");
  });
});
