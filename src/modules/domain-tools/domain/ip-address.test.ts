import { describe, expect, test } from "bun:test";

import { cidrFromRange, ipInCidr, longestPrefixMatch, parseIp, parseIpv4, parseIpv6 } from "./ip-address";

describe("parseIpv4", () => {
  test("parses and normalizes a dotted quad", () => {
    expect(parseIpv4("8.8.8.8")).toMatchObject({ version: 4, normalized: "8.8.8.8" });
    expect(parseIpv4("192.168.000.1")).toBeNull(); // zeros à esquerda são recusados
    expect(parseIpv4("1.2.3")).toBeNull();
    expect(parseIpv4("256.0.0.1")).toBeNull();
    expect(parseIpv4("example.com")).toBeNull();
  });

  test("value is the 32-bit numeric form", () => {
    expect(parseIpv4("0.0.0.1")?.value).toBe(BigInt(1));
    expect(parseIpv4("255.255.255.255")?.value).toBe(BigInt(0xffffffff));
  });
});

describe("parseIpv6", () => {
  test("parses full and compressed forms and normalizes (RFC 5952)", () => {
    expect(parseIpv6("2001:4860:4860::8888")?.normalized).toBe("2001:4860:4860::8888");
    expect(parseIpv6("2001:0db8:0000:0000:0000:0000:0000:0001")?.normalized).toBe("2001:db8::1");
    expect(parseIpv6("::1")?.normalized).toBe("::1");
    expect(parseIpv6("::")?.normalized).toBe("::");
  });

  test("parses IPv4-mapped suffix", () => {
    expect(parseIpv6("::ffff:1.2.3.4")).not.toBeNull();
  });

  test("rejects malformed input", () => {
    expect(parseIpv6("2001::db8::1")).toBeNull(); // dois `::`
    expect(parseIpv6("gggg::1")).toBeNull();
    expect(parseIpv6("example.com")).toBeNull();
    expect(parseIpv6("1.2.3.4")).toBeNull();
  });
});

describe("parseIp", () => {
  test("dispatches to v4 then v6", () => {
    expect(parseIp("8.8.8.8")?.version).toBe(4);
    expect(parseIp("2001:db8::1")?.version).toBe(6);
    expect(parseIp("nope")).toBeNull();
  });
});

describe("ipInCidr", () => {
  test("v4 containment", () => {
    const ip = parseIp("8.8.8.8")!;
    expect(ipInCidr(ip, "8.8.8.0/24")).toBe(true);
    expect(ipInCidr(ip, "8.0.0.0/8")).toBe(true);
    expect(ipInCidr(ip, "9.0.0.0/8")).toBe(false);
    expect(ipInCidr(ip, "0.0.0.0/0")).toBe(true);
  });

  test("v6 containment", () => {
    const ip = parseIp("2001:4860:4860::8888")!;
    expect(ipInCidr(ip, "2001:4860::/32")).toBe(true);
    expect(ipInCidr(ip, "2606:4700::/32")).toBe(false);
  });
});

describe("longestPrefixMatch", () => {
  test("returns the most specific matching prefix", () => {
    const ip = parseIp("8.8.8.8")!;
    expect(longestPrefixMatch(ip, ["8.0.0.0/8", "8.8.8.0/24", "9.0.0.0/8"])).toBe(24);
    expect(longestPrefixMatch(ip, ["9.0.0.0/8"])).toBeNull();
  });
});

describe("cidrFromRange", () => {
  test("derives a CIDR from an aligned power-of-two range", () => {
    expect(cidrFromRange("8.8.8.0", "8.8.8.255")).toBe("8.8.8.0/24");
    expect(cidrFromRange("8.8.8.8", "8.8.8.8")).toBe("8.8.8.8/32");
  });

  test("returns null for unaligned or non-power-of-two ranges", () => {
    expect(cidrFromRange("8.8.8.1", "8.8.8.255")).toBeNull();
    expect(cidrFromRange("8.8.8.0", "8.8.8.254")).toBeNull();
  });
});
