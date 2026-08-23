import { describe, expect, test } from "bun:test";

import { LOCALES } from "@/shared/types/locale";

import {
  CATEGORIES,
  TOOLS,
  categoryPath,
  getToolDefinition,
  isCatalogToolSlug,
  isToolCategorySlug,
  listPublicTools,
  listRelatedTools,
  listToolsByCategory,
  toolHref,
  toolPath,
} from "./registry";
import { getCategoryContent, getToolCardContent } from "../ui/catalog-content";

describe("catalog registry invariants", () => {
  test("tool slugs are unique", () => {
    const slugs = TOOLS.map((tool) => tool.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("category slugs are unique", () => {
    const slugs = CATEGORIES.map((category) => category.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("tool slugs never collide with category slugs (both live under /tools/<segment>)", () => {
    const categorySlugs = new Set<string>(CATEGORIES.map((category) => category.slug));
    for (const tool of TOOLS) {
      expect(categorySlugs.has(tool.slug)).toBe(false);
    }
  });

  test("every tool points to a registered category", () => {
    for (const tool of TOOLS) {
      expect(isToolCategorySlug(tool.category)).toBe(true);
    }
  });

  test("every category has at least one tool", () => {
    for (const category of CATEGORIES) {
      expect(listToolsByCategory(category.slug).length).toBeGreaterThan(0);
    }
  });

  test("related tools reference registered slugs and never self-reference", () => {
    for (const tool of TOOLS) {
      for (const related of tool.related) {
        expect(isCatalogToolSlug(related)).toBe(true);
        expect(related).not.toBe(tool.slug);
      }
      expect(listRelatedTools(tool.slug).length).toBe(tool.related.length);
    }
  });

  test("private tools are excluded from the public listing", () => {
    const publicSlugs = new Set(listPublicTools().map((tool) => tool.slug));
    for (const tool of TOOLS) {
      expect(publicSlugs.has(tool.slug)).toBe(!tool.requiresAuth);
    }
  });

  test("every tool and category has localized content in every locale", () => {
    for (const locale of LOCALES) {
      for (const tool of TOOLS) {
        const card = getToolCardContent(locale, tool.slug);
        expect(card.title.length).toBeGreaterThan(0);
        expect(card.navLabel.length).toBeGreaterThan(0);
        expect(card.description.length).toBeGreaterThan(0);
        expect(card.cta.length).toBeGreaterThan(0);
      }
      for (const category of CATEGORIES) {
        const content = getCategoryContent(locale, category.slug);
        expect(content.title.length).toBeGreaterThan(0);
        expect(content.seoTitle.length).toBeGreaterThan(0);
        expect(content.seoDescription.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("catalog paths", () => {
  test("flat tool path includes locale and slug", () => {
    expect(toolPath("en", "dns-lookup")).toBe("/en/tools/dns-lookup");
    expect(toolPath("pt", "registrar")).toBe("/pt/tools/registrar");
  });

  test("shareable input is URL-encoded into the path", () => {
    expect(toolPath("en", "dns-lookup", "google.com")).toBe("/en/tools/dns-lookup/google.com");
    expect(toolPath("en", "whois", "exã mple.com")).toBe(`/en/tools/whois/${encodeURIComponent("exã mple.com")}`);
  });

  test("monitoring keeps its historical URL (auth returnTo contract)", () => {
    expect(toolPath("pt", "domain-monitoring")).toBe("/pt/tools/domain-tools/monitoring");
    expect(toolHref("domain-monitoring")).toBe("/tools/domain-tools/monitoring");
  });

  test("category path lives under /tools", () => {
    expect(categoryPath("en", "domain-tools")).toBe("/en/tools/domain-tools");
  });

  test("getToolDefinition throws for unregistered slugs", () => {
    expect(() => getToolDefinition("nope" as never)).toThrow();
  });
});
