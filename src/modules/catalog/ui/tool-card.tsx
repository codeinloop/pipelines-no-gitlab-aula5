import { ArrowRight, Lock } from "lucide-react";

import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import { getToolDefinition, toolHref, type CatalogToolSlug } from "../domain/registry";
import { getToolCardContent, getToolboxContent } from "./catalog-content";
import { ToolIcon } from "./tool-icon";

/** Card de ferramenta — usado na home, índice de ferramentas, categorias e relacionadas. */
export function ToolCard({ slug, locale }: { slug: CatalogToolSlug; locale: Locale }) {
  const tool = getToolDefinition(slug);
  const card = getToolCardContent(locale, slug);
  const toolbox = getToolboxContent(locale);

  return (
    <Link
      href={toolHref(slug)}
      className="group flex h-full flex-col rounded-xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-foreground/25"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/30 text-muted-foreground transition-colors group-hover:text-foreground">
          <ToolIcon name={tool.icon} className="size-4" />
        </span>
        {tool.requiresAuth ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Lock aria-hidden="true" className="size-3" />
            {toolbox.requiresSignInBadge}
          </span>
        ) : null}
      </div>
      <span className="text-base font-semibold text-foreground">{card.title}</span>
      <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{card.description}</span>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">
        {card.cta}
        <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
