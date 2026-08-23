import { ArrowRight } from "lucide-react";

import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import { CATEGORIES, categoryHref, listToolsByCategory } from "../domain/registry";
import { getCategoryContent, getToolboxContent } from "./catalog-content";
import { ToolCard } from "./tool-card";
import { ToolIcon } from "./tool-icon";

/** Índice de todas as ferramentas, agrupado por categoria — derivado do registry. */
export function ToolsIndex({ locale }: { locale: Locale }) {
  const toolbox = getToolboxContent(locale);

  return (
    <>
      <div className="mb-10 max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{toolbox.toolsIndexTitle}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{toolbox.toolsIndexDescription}</p>
      </div>
      <div className="space-y-12">
        {CATEGORIES.map((category) => {
          const content = getCategoryContent(locale, category.slug);
          const tools = listToolsByCategory(category.slug);
          return (
            <section key={category.slug} aria-labelledby={`category-${category.slug}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/30 text-muted-foreground">
                    <ToolIcon name={category.icon} className="size-4" />
                  </span>
                  <h2 id={`category-${category.slug}`} className="text-xl font-semibold tracking-tight text-foreground">
                    {content.title}
                  </h2>
                </div>
                <Link
                  href={categoryHref(category.slug)}
                  className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {toolbox.viewCategoryCta}
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tools.map((tool) => (
                  <li key={tool.slug} className="h-full">
                    <ToolCard slug={tool.slug} locale={locale} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
