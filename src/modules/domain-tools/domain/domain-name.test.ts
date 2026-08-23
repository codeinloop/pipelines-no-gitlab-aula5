import { describe, expect, test } from "bun:test";

import {
  DOMAIN_VALIDATION_REASONS,
  toRegistrableDomain,
  validateDomain,
  type DomainValidationCode,
} from "./domain-name";

describe("validateDomain", () => {
  test("normalizes a valid domain", () => {
    expect(validateDomain("  Example.COM.  ")).toEqual({
      ok: true,
      domain: "example.com",
      labels: ["example", "com"],
    });
  });

  test("rejects URLs and email-like inputs", () => {
    expect(validateDomain("https://example.com")).toMatchObject({ ok: false, code: "url_or_email" });
    expect(validateDomain("admin@example.com")).toMatchObject({ ok: false, code: "url_or_email" });
  });

  test("rejects IP addresses and missing TLDs", () => {
    expect(validateDomain("127.0.0.1")).toMatchObject({ ok: false, code: "ip_address" });
    expect(validateDomain("localhost")).toMatchObject({ ok: false, code: "missing_tld" });
  });

  // Um input representativo por código — garante que todo código é alcançável
  // e que `reason` é sempre a razão canônica do mapa (contrato da API v1).
  // `ip_not_applicable` NÃO é produzido por validateDomain (é emitido pelos
  // serviços registrar/expiração), então fica de fora deste mapa.
  const FAILURE_INPUTS: Record<Exclude<DomainValidationCode, "ip_not_applicable">, string> = {
    required: "   ",
    too_long: `${"a".repeat(254)}.com`,
    url_or_email: "https://example.com",
    non_ascii: "exemplo-ção.com",
    ip_address: "192.168.0.1",
    missing_tld: "localhost",
    invalid_label: "-bad-.com",
    reserved_tld: "server.internal",
    unsupported_tld: "example.c",
  };

  for (const [code, input] of Object.entries(FAILURE_INPUTS) as Array<[DomainValidationCode, string]>) {
    test(`failure code ${code} carries its canonical English reason`, () => {
      expect(validateDomain(input)).toEqual({
        ok: false,
        code,
        reason: DOMAIN_VALIDATION_REASONS[code],
      });
    });
  }

  test("API contract: canonical English reasons stay byte-identical", () => {
    expect(DOMAIN_VALIDATION_REASONS).toEqual({
      required: "Domain is required",
      too_long: "Domain is too long",
      url_or_email: "Enter only a domain name, not a URL or email address",
      non_ascii: "Only ASCII and punycode domains are supported",
      ip_address: "IP addresses are not supported",
      missing_tld: "Domain must include a TLD",
      invalid_label: "Domain contains an invalid label",
      reserved_tld: "Reserved or private TLDs are not supported",
      unsupported_tld: "Domain TLD is not supported",
      ip_not_applicable: "This lookup does not apply to IP addresses",
    });
  });
});

describe("toRegistrableDomain", () => {
  test("keeps registrable domains as-is", () => {
    expect(toRegistrableDomain("google.com")).toBe("google.com");
    expect(toRegistrableDomain("site.com.br")).toBe("site.com.br");
    expect(toRegistrableDomain("foo.co.uk")).toBe("foo.co.uk");
  });

  test("reduces subdomains to the registrable domain (PSL-aware)", () => {
    expect(toRegistrableDomain("admin.google.com")).toBe("google.com");
    expect(toRegistrableDomain("www.site.com.br")).toBe("site.com.br");
    expect(toRegistrableDomain("a.b.foo.co.uk")).toBe("foo.co.uk");
  });

  test("normalizes case and trailing dot", () => {
    expect(toRegistrableDomain("  Admin.Google.COM.  ")).toBe("google.com");
  });

  test("returns null for TLDs, public suffixes, and invalid hostnames", () => {
    expect(toRegistrableDomain("com")).toBeNull();
    expect(toRegistrableDomain("com.br")).toBeNull();
    expect(toRegistrableDomain("localhost")).toBeNull();
    expect(toRegistrableDomain("")).toBeNull();
  });
});
