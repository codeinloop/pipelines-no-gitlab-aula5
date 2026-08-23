import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { isValidElement, type ReactElement, type ReactNode } from "react";

import { DomainToolsApiSection } from "@/modules/domain-tools/ui/docs/category-api-section";

// A página chama setRequestLocale no corpo — mock no padrão do repo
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

// A rota estática /tools/domain-tools SOMBREIA a dinâmica [slug]: compor a
// seção só na [slug] não a publica. Este teste fixa a composição na rota que
// de fato atende a URL (regressão do bug pego apenas em smoke).
describe("static /tools/domain-tools page composes the API docs section", () => {
  test("renders DomainToolsApiSection with the resolved locale", async () => {
    const { default: DomainToolsCategoryPage } = await import("./page");

    const tree = await DomainToolsCategoryPage({ params: Promise.resolve({ locale: "pt" }) });
    const section = findElementByType(tree as ReactElement, DomainToolsApiSection);

    expect(section).not.toBeNull();
    expect(section?.props).toMatchObject({ locale: "pt" });
  });
});
