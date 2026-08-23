import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";

import { GET, HEAD, OPTIONS, POST } from "./route";

const APP_URL = "https://codetools.test";

describe("GET /api/v1/ip", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = APP_URL;
    delete process.env.RATE_LIMIT_BACKEND;
    process.env.TRUSTED_PROXY_HOPS = "2";
    setRateLimiterForTests(null);
  });

  afterEach(() => {
    setRateLimiterForTests(null);
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  test("returns the caller IPv4 as plain text with a trailing newline, never cached", async () => {
    const response = await get({ "cf-connecting-ip": "203.0.113.7" });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toBe("203.0.113.7\n");
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("ratelimit-policy")).toBe('"anon";q=60;w=60');
  });

  test("returns the full IPv6 address (not the /64 rate-limit bucket)", async () => {
    const response = await get({ "cf-connecting-ip": "2606:4700:4700::1111" });
    const body = await response.text();

    expect(body).toBe("2606:4700:4700::1111\n");
  });

  test("returns JSON with the IP version when Accept: application/json", async () => {
    const v4 = await get({ "cf-connecting-ip": "203.0.113.7", accept: "application/json" });
    expect(v4.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(await v4.json()).toEqual({ ip: "203.0.113.7", version: 4 });

    const v6 = await get({ "cf-connecting-ip": "2606:4700:4700::1111", accept: "application/json" });
    expect(await v6.json()).toEqual({ ip: "2606:4700:4700::1111", version: 6 });
  });

  test("unknown when no forwarding header is present", async () => {
    const response = await get({});
    expect(await response.text()).toBe("unknown\n");

    const json = await get({ accept: "application/json" });
    expect(await json.json()).toEqual({ ip: "unknown", version: null });
  });

  test("HEAD shares the GET handler", async () => {
    const response = await HEAD(request({ "cf-connecting-ip": "203.0.113.7" }), undefined);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
  });

  test("OPTIONS answers the CORS preflight", () => {
    const response = OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, HEAD, OPTIONS");
  });

  test("non-GET methods return 405", async () => {
    const response = await POST(request({}));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD, OPTIONS");
  });
});

function get(headers: Record<string, string>): Promise<Response> {
  return GET(request(headers), undefined);
}

function request(headers: Record<string, string>): NextRequest {
  return new NextRequest("http://localhost:3000/api/v1/ip", { headers });
}
