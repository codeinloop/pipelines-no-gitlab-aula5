import { describe, expect, test } from "bun:test";

import {
  DOMAIN_VALIDATION_REASONS,
  type DomainValidationCode,
} from "../domain/domain-name";
import {
  LOCALIZED_WARNING_CODES,
  localizeDomainWarning,
  localizeValidationMessage,
  localizeValidationReason,
  VALIDATION_MESSAGES,
} from "./lookup-messages";

const VALIDATION_CODES = Object.keys(DOMAIN_VALIDATION_REASONS) as DomainValidationCode[];

describe("validation message localization", () => {
  // Drift guard: todo código de validação do domínio tem texto pt E en.
  for (const locale of ["pt", "en"] as const) {
    test(`every validation code has a non-empty ${locale} message`, () => {
      expect(Object.keys(VALIDATION_MESSAGES[locale]).sort()).toEqual([...VALIDATION_CODES].sort());
      for (const code of VALIDATION_CODES) {
        expect(VALIDATION_MESSAGES[locale][code].trim().length).toBeGreaterThan(0);
      }
    });
  }

  test("en messages are the canonical API reasons, verbatim", () => {
    for (const code of VALIDATION_CODES) {
      expect(localizeValidationReason(code, "en")).toBe(DOMAIN_VALIDATION_REASONS[code]);
    }
  });

  test("pt messages differ from the English reasons", () => {
    for (const code of VALIDATION_CODES) {
      expect(localizeValidationReason(code, "pt")).not.toBe(DOMAIN_VALIDATION_REASONS[code]);
    }
  });

  test("localizeValidationMessage maps known English reasons and falls back otherwise", () => {
    expect(localizeValidationMessage("IP addresses are not supported", "pt")).toBe(
      VALIDATION_MESSAGES.pt.ip_address
    );
    expect(localizeValidationMessage("IP addresses are not supported", "en")).toBe(
      "IP addresses are not supported"
    );
    expect(localizeValidationMessage("Some unknown upstream message.", "pt")).toBe(
      "Some unknown upstream message."
    );
  });
});

describe("lookup warning localization", () => {
  // Inventário dos códigos emitidos hoje pelo domínio/aplicação/adapters
  // (domain-lookup-service, dns-node-adapter, rdap-fetch-adapter,
  // whois-tcp-adapter). Se um emissor novo criar um código, adicione-o aqui E
  // no mapa pt de lookup-messages.ts.
  const EMITTED_WARNING_CODES = [
    "invalid_domain",
    "subdomain_reduced",
    "missing_data",
    "rdap_fallback",
    "rdap_unsupported_tld",
    "rdap_not_found",
    "rdap_rate_limited",
    "rdap_http_error",
    "rdap_invalid_response",
    "rdap_timeout",
    "rdap_unavailable",
    "whois_unsupported_tld",
    "whois_not_found",
    "whois_timeout",
    "whois_unavailable",
    "dns_timeout",
    "dns_query_failed",
  ];

  test("every emitted warning code has a pt localization", () => {
    expect([...LOCALIZED_WARNING_CODES].sort()).toEqual([...EMITTED_WARNING_CODES].sort());
  });

  test("en returns the original message verbatim", () => {
    const warning = { code: "rdap_not_found", message: "The RDAP server did not find this domain." };
    expect(localizeDomainWarning(warning, "en")).toBe(warning.message);
  });

  test("unknown codes fall back to the English message (open vocabulary)", () => {
    const warning = { code: "brand_new_code", message: "Something new happened." };
    expect(localizeDomainWarning(warning, "pt")).toBe("Something new happened.");
  });

  test("invalid_domain localizes the embedded validation reason", () => {
    const warning = { code: "invalid_domain", message: "IP addresses are not supported" };
    expect(localizeDomainWarning(warning, "pt")).toBe(VALIDATION_MESSAGES.pt.ip_address);
  });

  test("subdomain_reduced interpolates both domains", () => {
    const warning = {
      code: "subdomain_reduced",
      message:
        "Registration data exists only for the registrable domain, so the lookup ran against google.com instead of admin.google.com.",
    };
    const localized = localizeDomainWarning(warning, "pt");
    expect(localized).toContain("google.com");
    expect(localized).toContain("admin.google.com");
    expect(localized).toContain("domínio registrável");
  });

  test("missing_data translates the known field labels", () => {
    expect(
      localizeDomainWarning(
        { code: "missing_data", message: "The registrar was not available in the normalized lookup response." },
        "pt"
      )
    ).toContain("registrar");
    expect(
      localizeDomainWarning(
        { code: "missing_data", message: "The expiration date was not available in the normalized lookup response." },
        "pt"
      )
    ).toContain("data de expiração");
  });

  test("rdap_http_error keeps the HTTP status", () => {
    expect(
      localizeDomainWarning({ code: "rdap_http_error", message: "The RDAP server returned HTTP 502." }, "pt")
    ).toBe("O servidor RDAP retornou HTTP 502.");
  });

  test("dns query failures keep the record type and resolver code", () => {
    expect(
      localizeDomainWarning({ code: "dns_query_failed", message: "MX lookup failed (SERVFAIL)." }, "pt")
    ).toBe("A consulta MX falhou (SERVFAIL).");
    expect(
      localizeDomainWarning({ code: "dns_timeout", message: "AAAA lookup failed (ETIMEOUT)." }, "pt")
    ).toBe("A consulta AAAA falhou (ETIMEOUT).");
    expect(localizeDomainWarning({ code: "dns_query_failed", message: "A lookup failed." }, "pt")).toBe(
      "A consulta A falhou."
    );
  });

  test("static adapter messages are translated", () => {
    const cases: Array<[string, string, string]> = [
      ["rdap_fallback", "RDAP was unavailable or unsupported, so WHOIS fallback was used.", "fallback WHOIS"],
      ["rdap_unsupported_tld", "No RDAP server was found for this TLD.", "RDAP"],
      ["rdap_rate_limited", "The RDAP server rate limited the request.", "limitou"],
      ["rdap_invalid_response", "The RDAP server returned an unsupported response shape.", "formato"],
      ["rdap_timeout", "The RDAP request timed out.", "tempo limite"],
      ["rdap_unavailable", "The RDAP lookup failed.", "falhou"],
      ["whois_unsupported_tld", "No WHOIS server was found for this TLD.", "WHOIS"],
      ["whois_not_found", "The WHOIS server did not find this domain.", "não encontrou"],
      ["whois_timeout", "The WHOIS request timed out.", "tempo limite"],
      ["whois_unavailable", "The WHOIS lookup failed.", "falhou"],
    ];
    for (const [code, message, expected] of cases) {
      const localized = localizeDomainWarning({ code, message }, "pt");
      expect(localized).not.toBe(message);
      expect(localized).toContain(expected);
    }
  });
});
