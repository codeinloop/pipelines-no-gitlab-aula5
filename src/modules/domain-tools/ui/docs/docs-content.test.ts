import { describe, expect, test } from "bun:test";

import { PROBLEM_CATALOG, type ProblemCode } from "@/shared/api/problem";
import type { SchemaNode } from "@/shared/api/schema";
import { LOCALES } from "@/shared/types/locale";

import { DOMAIN_TOOLS_V1_ENDPOINTS } from "../../api/endpoint-registry";
import { getApiDocsContent, getEndpointDocContent, getProblemWhen } from "./docs-content";
import { API_DOC_SLUGS, getDocSlugByEndpointId, getEndpointByDocSlug, isApiDocSlug } from "./docs-routes";

/** Toda descriptionKey usada pelo endpoint (params + schema walk). */
function collectDescriptionKeys(schema: SchemaNode, acc: Set<string>): Set<string> {
  if (schema.descriptionKey) acc.add(schema.descriptionKey);
  for (const node of Object.values(schema.properties ?? {})) collectDescriptionKeys(node, acc);
  if (schema.items) collectDescriptionKeys(schema.items, acc);
  return acc;
}

describe("docs slug ↔ registry mapping", () => {
  test("every registry endpoint has a docs slug and every docs slug resolves to a registry endpoint", () => {
    expect(API_DOC_SLUGS).toHaveLength(DOMAIN_TOOLS_V1_ENDPOINTS.length);

    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      const slug = getDocSlugByEndpointId(endpoint.id);
      expect(slug, `endpoint ${endpoint.id} has no docs slug`).toBeDefined();
      expect(getEndpointByDocSlug(slug!).id).toBe(endpoint.id);
    }

    const mappedIds = API_DOC_SLUGS.map((slug) => getEndpointByDocSlug(slug).id);
    expect(new Set(mappedIds).size).toBe(API_DOC_SLUGS.length);
  });

  test("isApiDocSlug accepts every docs slug and rejects strangers", () => {
    for (const slug of API_DOC_SLUGS) expect(isApiDocSlug(slug)).toBe(true);
    expect(isApiDocSlug("errors")).toBe(false);
    expect(isApiDocSlug("rate-limits")).toBe(false);
    expect(isApiDocSlug("dns")).toBe(false);
  });
});

describe("docs content completeness (drift guard, pt + en)", () => {
  test("every docs slug has endpoint content with non-empty prose in both locales", () => {
    for (const locale of LOCALES) {
      for (const slug of API_DOC_SLUGS) {
        const content = getEndpointDocContent(locale, slug);
        expect(content.title.length, `${locale}/${slug}: title`).toBeGreaterThan(0);
        expect(content.summary.length, `${locale}/${slug}: summary`).toBeGreaterThan(0);
        expect(content.inputRuleNote.length, `${locale}/${slug}: inputRuleNote`).toBeGreaterThan(0);
      }
    }
  });

  test("every registry descriptionKey (params + response schema) resolves to prose in both locales", () => {
    for (const slug of API_DOC_SLUGS) {
      const endpoint = getEndpointByDocSlug(slug);
      const keys = collectDescriptionKeys(endpoint.responseSchema, new Set<string>());
      for (const param of endpoint.params) keys.add(param.descriptionKey);

      for (const locale of LOCALES) {
        const content = getEndpointDocContent(locale, slug);
        for (const key of keys) {
          expect(
            content.descriptions[key]?.length ?? 0,
            `${locale}/${slug}: descriptionKey "${key}" missing localized prose`
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  test("every PROBLEM_CATALOG code has a localized 'when it happens' in both locales", () => {
    const codes = Object.keys(PROBLEM_CATALOG) as ProblemCode[];
    expect(codes.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      for (const code of codes) {
        expect(getProblemWhen(locale, code)?.length ?? 0, `${locale}: problem "${code}"`).toBeGreaterThan(0);
      }
    }
  });

  test("section content is present and rate-limit templates carry their placeholders", () => {
    for (const locale of LOCALES) {
      const docs = getApiDocsContent(locale);
      expect(docs.toolSection.heading.length).toBeGreaterThan(0);
      expect(docs.categorySection.heading.length).toBeGreaterThan(0);
      expect(docs.categorySection.errorsTitle.length).toBeGreaterThan(0);
      expect(docs.categorySection.rateLimitsTitle.length).toBeGreaterThan(0);
      expect(docs.toolSection.rateLimitNote).toContain("{rpm}");
      expect(docs.categorySection.policyDescription).toContain("{rpm}");
      expect(docs.categorySection.policyDescription).toContain("{window}");
    }
  });
});
