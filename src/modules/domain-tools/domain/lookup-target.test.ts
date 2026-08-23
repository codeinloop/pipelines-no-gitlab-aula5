import { describe, expect, test } from "bun:test";

import { classifyLookupTarget, isIpTarget } from "./lookup-target";

describe("classifyLookupTarget", () => {
  test("classifies domains (normalized) as domain targets", () => {
    expect(classifyLookupTarget("  Example.COM.  ")).toEqual({
      ok: true,
      target: { kind: "domain", value: "example.com", labels: ["example", "com"] },
    });
  });

  test("classifies IPv4 as an ipv4 target with a normalized value", () => {
    expect(classifyLookupTarget("008.8.8.8")).toMatchObject({ ok: false }); // zeros à esquerda → não é IP, cai em validação
    expect(classifyLookupTarget("8.8.8.8")).toEqual({ ok: true, target: { kind: "ipv4", value: "8.8.8.8" } });
  });

  test("classifies IPv6 as ipv6 — testado ANTES do guard de dois-pontos", () => {
    const result = classifyLookupTarget("2001:4860:4860::8888");
    expect(result).toEqual({ ok: true, target: { kind: "ipv6", value: "2001:4860:4860::8888" } });
    // Sanidade: um IPv6 NÃO deve ser recusado como url_or_email por causa do `:`.
    expect(result.ok).toBe(true);
  });

  test("propagates domain validation failures verbatim", () => {
    expect(classifyLookupTarget("https://example.com")).toMatchObject({ ok: false, code: "url_or_email" });
    expect(classifyLookupTarget("localhost")).toMatchObject({ ok: false, code: "missing_tld" });
  });

  test("isIpTarget narrows only IP targets", () => {
    const ip = classifyLookupTarget("8.8.8.8");
    const domain = classifyLookupTarget("example.com");
    expect(ip.ok && isIpTarget(ip.target)).toBe(true);
    expect(domain.ok && isIpTarget(domain.target)).toBe(false);
  });
});
