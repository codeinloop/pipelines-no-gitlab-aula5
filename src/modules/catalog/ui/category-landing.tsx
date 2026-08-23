import type { Locale } from "@/shared/types/locale";

import { listToolsByCategory, type ToolCategorySlug } from "../domain/registry";
import { getCategoryContent } from "./catalog-content";
import { ToolCard } from "./tool-card";

/** Landing de categoria — h1 + descrição + grid de ferramentas, tudo do registry. */
export function CategoryLanding({ locale, category }: { locale: Locale; category: ToolCategorySlug }) {
  const content = getCategoryContent(locale, category);
  const tools = listToolsByCategory(category);

  return (
    <>
      <div className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{content.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{content.description}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <li key={tool.slug} className="h-full">
            <ToolCard slug={tool.slug} locale={locale} />
          </li>
        ))}
      </ul>
    </>
  );
}
