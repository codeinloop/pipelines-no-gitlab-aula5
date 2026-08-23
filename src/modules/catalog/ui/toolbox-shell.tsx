import { ArrowLeft } from "lucide-react";

import { cn } from "@/presentation/lib/utils";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import {
  categoryHref,
  listToolsByCategory,
  toolHref,
  type CatalogToolSlug,
  type ToolCategorySlug,
} from "../domain/registry";
import { getCategoryContent, getToolCardContent, getToolboxContent } from "./catalog-content";

/**
 * Shell padrão das páginas de ferramenta/categoria — breadcrumb + tabs das
 * ferramentas da categoria ativa, tudo derivado do registry.
 */
export function ToolboxShell({
  locale,
  category,
  activeTool,
  currentInput,
  children,
}: {
  locale: Locale;
  category: ToolCategorySlug;
  activeTool?: CatalogToolSlug;
  /** Input compartilhável atual (ex.: domínio) — preservado ao trocar de aba entre ferramentas que aceitam input. */
  currentInput?: string;
  children: React.ReactNode;
}) {
  const toolbox = getToolboxContent(locale);
  const categoryContent = getCategoryContent(locale, category);
  const tools = listToolsByCategory(category);
  const activeToolTitle = activeTool ? getToolCardContent(locale, activeTool).title : undefined;

  return (
    <main className="flex flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <nav aria-label={toolbox.breadcrumbAriaLabel} className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/" className="inline-flex items-center gap-1 rounded-sm transition-colors hover:text-foreground">
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            {toolbox.brandLabel}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/tools" className="rounded-sm transition-colors hover:text-foreground">
            {toolbox.toolsLabel}
          </Link>
          <span aria-hidden="true">/</span>
          {activeToolTitle ? (
            <>
              <Link href={categoryHref(category)} className="rounded-sm transition-colors hover:text-foreground">
                {categoryContent.title}
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="font-medium text-foreground">
                {activeToolTitle}
              </span>
            </>
          ) : (
            <span aria-current="page" className="font-medium text-foreground">
              {categoryContent.title}
            </span>
          )}
        </nav>

        <div className="relative mb-8">
          <nav aria-label={toolbox.categoryNavAriaLabel} className="flex gap-1 overflow-x-auto rounded-lg bg-muted/60 p-1">
            {tools.map((tool) => (
              <Link
                key={tool.slug}
                href={toolHref(tool.slug, tool.shareableInput ? currentInput : undefined)}
                aria-current={activeTool === tool.slug ? "page" : undefined}
                className={navItemClass(activeTool === tool.slug)}
              >
                {getToolCardContent(locale, tool.slug).navLabel}
              </Link>
            ))}
          </nav>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 rounded-r-lg bg-gradient-to-l from-background to-transparent sm:hidden"
          />
        </div>

        {children}
      </div>
    </main>
  );
}

function navItemClass(active: boolean): string {
  return cn(
    "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
    active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
  );
}
