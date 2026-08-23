import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { PROBLEM_CATALOG, type ProblemCode } from "@/shared/api/problem";
import { LOCALES } from "@/shared/types/locale";

// O Link do next-intl exige contexto de request/locale — nos testes ele vira
// um <a> puro que preserva o href (o que as asserções inspecionam).
mock.module("@/shared/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children?: React.ReactNode }) => <a href={String(href)}>{children}</a>,
}));

import { DomainToolsApiSection } from "./category-api-section";
import { API_DOC_SLUGS } from "./docs-routes";
import { resolveApiSampleDomain, ToolApiSection } from "./tool-api-section";

const APP_URL = "https://codetools.test";

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = APP_URL;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL;
});

describe("DomainToolsApiSection (category landing #api)", () => {
  test("section anchors are exactly #api + one per problem code (id === code)", () => {
    const markup = renderToStaticMarkup(<DomainToolsApiSection locale="en" />);

    const ids = [...markup.matchAll(/<section[^>]*\bid="([^"]+)"/g)].map((match) => match[1]);
    const codes = Object.keys(PROBLEM_CATALOG) as ProblemCode[];

    expect(new Set(ids)).toEqual(new Set(["api", ...codes]));
    // Anchor duplicado quebraria o deep-link das URIs `type` — ids devem ser únicos.
    expect(ids.length).toBe(new Set(ids).size);
  });

  test("links each endpoint to the tool page's #api section and offers the OpenAPI download", () => {
    const markup = renderToStaticMarkup(<DomainToolsApiSection locale="pt" />);

    for (const slug of API_DOC_SLUGS) {
      expect(markup).toContain(`href="/tools/${slug}#api"`);
    }
    expect(markup).toContain('href="/api/openapi.json"');
    expect(markup).toContain('id="rate-limits"');
  });

  test("quickstart shows a working curl against example.com in both locales", () => {
    for (const locale of LOCALES) {
      const markup = renderToStaticMarkup(<DomainToolsApiSection locale={locale} />);
      expect(markup).toContain(`curl -s &quot;${APP_URL}/api/v1/dns/example.com&quot;`);
    }
  });
});

describe("ToolApiSection (tool page #api)", () => {
  test("renders the #api anchor with the personalized endpoint URL when the current input is a valid domain", () => {
    const markup = renderToStaticMarkup(<ToolApiSection locale="pt" docSlug="dns-lookup" domain="foo.com" />);

    expect(markup).toContain('id="api"');
    expect(markup).toContain(`${APP_URL}/api/v1/dns/foo.com`);
    expect(markup).not.toContain("/api/v1/dns/example.com");
  });

  test("falls back to example.com without input or with an invalid one", () => {
    expect(resolveApiSampleDomain(undefined)).toBe("example.com");
    expect(resolveApiSampleDomain("not a domain!")).toBe("example.com");
    expect(resolveApiSampleDomain("foo.com")).toBe("foo.com");

    const markup = renderToStaticMarkup(<ToolApiSection locale="en" docSlug="whois" domain="not a domain!" />);
    expect(markup).toContain(`${APP_URL}/api/v1/whois/example.com`);
  });

  test("uses the IP in the examples for IP-capable tools (dns/whois), not example.com", () => {
    // Sem slug o helper é conservador (domain-only); com slug dns/whois aceita o IP.
    expect(resolveApiSampleDomain("8.8.8.8")).toBe("example.com");
    expect(resolveApiSampleDomain("8.8.8.8", "dns-lookup")).toBe("8.8.8.8");
    expect(resolveApiSampleDomain("2001:4860:4860::8888", "whois")).toBe("2001:4860:4860::8888");

    const dns = renderToStaticMarkup(<ToolApiSection locale="pt" docSlug="dns-lookup" domain="8.8.8.8" />);
    expect(dns).toContain(`${APP_URL}/api/v1/dns/8.8.8.8`);
    expect(dns).not.toContain("/api/v1/dns/example.com");
  });

  test("registrar/expiration keep example.com for an IP (an IP would 400 there)", () => {
    expect(resolveApiSampleDomain("8.8.8.8", "registrar")).toBe("example.com");
    expect(resolveApiSampleDomain("8.8.8.8", "domain-expiration")).toBe("example.com");

    const markup = renderToStaticMarkup(<ToolApiSection locale="en" docSlug="registrar" domain="8.8.8.8" />);
    expect(markup).toContain(`${APP_URL}/api/v1/registrar/example.com`);
  });

  test("error rows deep-link to the category landing anchors whose id is the problem code", () => {
    const markup = renderToStaticMarkup(<ToolApiSection locale="en" docSlug="dns-lookup" />);

    expect(markup).toContain('href="/tools/domain-tools#validation_error"');
    expect(markup).toContain('href="/tools/domain-tools#rate-limits"');
    expect(markup).toContain('href="/tools/domain-tools#api"');
  });
});
