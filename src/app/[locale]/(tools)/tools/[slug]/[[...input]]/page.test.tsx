import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { isValidElement, type ReactElement, type ReactNode } from "react";

import { DomainToolsApiSection } from "@/modules/domain-tools/ui/docs/category-api-section";
import { ToolApiSection } from "@/modules/domain-tools/ui/docs/tool-api-section";

// As páginas chamam setRequestLocale no corpo — mock no padrão do repo
// (ver tools/domain-tools/monitoring/page.test.tsx).
mock.module("next-intl/server", () => ({
  setRequestLocale: () => undefined,
  getLocale: async () => "en",
  getTranslations: async () => (key: string) => key,
}));

const APP_URL = "https://codetools.test";

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = APP_URL;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL;
});

/**
 * Anda a árvore de elementos SEM executar componentes aninhados: invoca só o
 * componente da própria rota (CategoryPage/ToolPage) e procura o elemento do
 * componente alvo pela identidade da função — composição, não markup.
 */
function findElementByType(node: ReactNode, type: unknown): ReactElement | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElementByType(child, type);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  if (node.type === type) return node;
  return findElementByType((node.props as { children?: ReactNode }).children, type);
}

async function resolveRouteElement(pageElement: ReactElement): Promise<ReactNode> {
  // CatalogPage delega para CategoryPage (sync) ou ToolPage (async) — invoca o
  // componente interno para obter a árvore composta na rota.
  const inner = pageElement.type as (props: unknown) => ReactNode | Promise<ReactNode>;
  return await inner(pageElement.props);
}

describe("catalog [slug] page composes the API docs sections", () => {
  test("category landing /tools/domain-tools includes DomainToolsApiSection", async () => {
    const { default: CatalogPage } = await import("./page");

    const page = await CatalogPage({ params: Promise.resolve({ locale: "en", slug: "domain-tools" }) });
    const tree = await resolveRouteElement(page as ReactElement);
    const section = findElementByType(tree, DomainToolsApiSection);

    expect(section).not.toBeNull();
    expect(section?.props).toMatchObject({ locale: "en" });
  });

  test("tool page /tools/dns-lookup includes ToolApiSection personalized with the shared input", async () => {
    const { default: CatalogPage } = await import("./page");

    const page = await CatalogPage({
      params: Promise.resolve({ locale: "pt", slug: "dns-lookup", input: ["foo.com"] }),
    });
    const tree = await resolveRouteElement(page as ReactElement);
    const section = findElementByType(tree, ToolApiSection);

    expect(section).not.toBeNull();
    expect(section?.props).toMatchObject({ locale: "pt", docSlug: "dns-lookup", domain: "foo.com" });
  });

  test("tool page without input still renders the API section (example.com fallback happens inside)", async () => {
    const { default: CatalogPage } = await import("./page");

    const page = await CatalogPage({ params: Promise.resolve({ locale: "en", slug: "whois" }) });
    const tree = await resolveRouteElement(page as ReactElement);
    const section = findElementByType(tree, ToolApiSection);

    expect(section).not.toBeNull();
    expect(section?.props).toMatchObject({ locale: "en", docSlug: "whois", domain: undefined });
  });
});
