import { afterEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { canonicalizeIp, deriveClientIp, deriveClientIpAddress, deriveClientKey, normalizeIp } from "./client-key";

describe("deriveClientKey", () => {
  afterEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  test("keys by the rightmost X-Forwarded-For entry with one trusted hop", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const key = deriveClientKey(request({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }));

    expect(key).toBe("ip:1.2.3.4");
  });

  test("never trusts the client-supplied leftmost entry", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const key = deriveClientKey(request({ "x-forwarded-for": "9.9.9.9, 8.8.8.8, 1.2.3.4" }));

    expect(key).toBe("ip:1.2.3.4");
  });

  test("TRUSTED_PROXY_HOPS=2 picks the second entry from the right", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    const key = deriveClientKey(request({ "x-forwarded-for": "9.9.9.9, 5.5.5.5, 172.70.0.1" }));

    expect(key).toBe("ip:5.5.5.5");
  });

  test("falls back to ip:unknown when no forwarding header exists", () => {
    expect(deriveClientKey(request({}))).toBe("ip:unknown");
  });

  test("more hops than entries also falls back to unknown", () => {
    process.env.TRUSTED_PROXY_HOPS = "3";
    expect(deriveClientKey(request({ "x-forwarded-for": "1.2.3.4" }))).toBe("ip:unknown");
  });

  test("CF-Connecting-IP is trusted only with at least two hops", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(deriveClientIp(request({ "cf-connecting-ip": "5.5.5.5", "x-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");

    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(deriveClientIp(request({ "cf-connecting-ip": "5.5.5.5", "x-forwarded-for": "1.2.3.4, 172.70.0.1" }))).toBe(
      "5.5.5.5"
    );
  });

  test("IPv6 clients are bucketed to their /64", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const key = deriveClientKey(request({ "x-forwarded-for": "2001:db8:abcd:12:aaaa:bbbb:cccc:dddd" }));

    expect(key).toBe("ip:2001:db8:abcd:12::/64");
  });

  test("two addresses in the same /64 share a key; a different /64 does not", () => {
    const a = normalizeIp("2001:db8:abcd:12:1:2:3:4");
    const b = normalizeIp("2001:db8:abcd:12:ffff:ffff:ffff:ffff");
    const c = normalizeIp("2001:db8:abcd:13:1:2:3:4");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  test("a Bearer token wins over X-API-Key and the IP", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const bearer = deriveClientKey(
      request({
        authorization: "Bearer ct_live_secret",
        "x-api-key": "other-key",
        "x-forwarded-for": "1.2.3.4",
      })
    );
    const apiKeyOnly = deriveClientKey(request({ "x-api-key": "other-key", "x-forwarded-for": "1.2.3.4" }));

    expect(bearer.startsWith("key:")).toBe(true);
    expect(apiKeyOnly.startsWith("key:")).toBe(true);
    expect(bearer).not.toBe(apiKeyOnly);
    // The raw secret never appears in the key.
    expect(bearer).not.toContain("ct_live_secret");
    expect(apiKeyOnly).not.toContain("other-key");
  });

  test("the same token always produces the same key", () => {
    const first = deriveClientKey(request({ authorization: "Bearer ct_live_secret" }));
    const second = deriveClientKey(request({ authorization: "Bearer ct_live_secret" }));

    expect(first).toBe(second);
  });

  test("a non-Bearer Authorization header falls through to the IP", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const key = deriveClientKey(request({ authorization: "Basic dXNlcjpwYXNz", "x-forwarded-for": "1.2.3.4" }));

    expect(key).toBe("ip:1.2.3.4");
  });
});

describe("normalizeIp", () => {
  test("strips IPv4 ports", () => {
    expect(normalizeIp("1.2.3.4:8080")).toBe("1.2.3.4");
  });

  test("strips IPv6 brackets and ports", () => {
    expect(normalizeIp("[2001:db8::1]:443")).toBe("2001:db8:0:0::/64");
  });

  test("unwraps IPv4-mapped IPv6", () => {
    expect(normalizeIp("::ffff:1.2.3.4")).toBe("1.2.3.4");
  });

  test("expands zero compression before bucketing", () => {
    expect(normalizeIp("2001:db8::5")).toBe("2001:db8:0:0::/64");
    expect(normalizeIp("::1")).toBe("0:0:0:0::/64");
  });

  test("drops IPv6 zone ids", () => {
    expect(normalizeIp("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });
});

describe("deriveClientIpAddress (full-fidelity, for the /ip endpoint)", () => {
  afterEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  test("returns the complete IPv6 address, NOT the /64 bucket", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    const full = "2001:db8:abcd:12:aaaa:bbbb:cccc:dddd";
    expect(deriveClientIpAddress(request({ "x-forwarded-for": full }))).toBe(full);
    // Contrast: the rate-limit key buckets the same address.
    expect(deriveClientIp(request({ "x-forwarded-for": full }))).toBe("2001:db8:abcd:12::/64");
  });

  test("uses the same trusted-proxy selection (CF-Connecting-IP at hops >= 2)", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(
      deriveClientIpAddress(
        request({ "cf-connecting-ip": "2606:4700:4700::1111", "x-forwarded-for": "1.2.3.4, 172.70.0.1" })
      )
    ).toBe("2606:4700:4700::1111");
  });

  test("picks the right XFF entry and keeps IPv4 intact", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(deriveClientIpAddress(request({ "x-forwarded-for": "9.9.9.9, 203.0.113.7" }))).toBe("203.0.113.7");
  });

  test("unwraps IPv4-mapped IPv6", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(deriveClientIpAddress(request({ "x-forwarded-for": "::ffff:203.0.113.7" }))).toBe("203.0.113.7");
  });

  test("falls back to unknown without a forwarding header", () => {
    expect(deriveClientIpAddress(request({}))).toBe("unknown");
  });
});

describe("canonicalizeIp", () => {
  test("keeps the full IPv6 address (unlike normalizeIp)", () => {
    expect(canonicalizeIp("2001:db8:abcd:12:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:abcd:12:aaaa:bbbb:cccc:dddd");
    expect(canonicalizeIp("[2001:db8::1]:443")).toBe("2001:db8::1");
    expect(canonicalizeIp("fe80::1%eth0")).toBe("fe80::1");
  });

  test("strips IPv4 ports and unwraps IPv4-mapped IPv6", () => {
    expect(canonicalizeIp("1.2.3.4:8080")).toBe("1.2.3.4");
    expect(canonicalizeIp("::ffff:1.2.3.4")).toBe("1.2.3.4");
  });

  test("empty input is unknown", () => {
    expect(canonicalizeIp("")).toBe("unknown");
  });
});

function request(headers: Record<string, string>): NextRequest {
  return new NextRequest("http://localhost:3000/api/v1/dns/example.com", { headers });
}
