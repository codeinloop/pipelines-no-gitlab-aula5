import type { Metadata } from "next";

import { buildPublicMetadata } from "@/shared/seo/public-metadata";
import type { Locale } from "@/shared/types/locale";

import {
  categoryPath,
  getToolDefinition,
  toolPath,
  toolsIndexPath,
  type CatalogToolSlug,
  type ToolCategorySlug,
} from "../domain/registry";
import { getCategoryContent, getToolCardContent, getToolboxContent } from "../ui/catalog-content";
import { getToolSeoContent } from "../ui/tool-seo-content";

export function buildToolMetadata(locale: Locale, slug: CatalogToolSlug, input?: string): Metadata {
  const tool = getToolDefinition(slug);
  const seo = getToolSeoContent(locale, slug);
  const card = getToolCardContent(locale, slug);

  return buildPublicMetadata({
    locale,
    // Página de resultado ganha título único por input; a página base usa o seoTitle otimizado.
    title: input ? `${card.title}: ${input}` : seo.seoTitle,
    description: seo.seoDescription,
    pathFor: (l) => toolPath(l, slug, input),
    noindex: tool.requiresAuth,
  });
}

export function buildCategoryMetadata(locale: Locale, category: ToolCategorySlug): Metadata {
  const content = getCategoryContent(locale, category);
  return buildPublicMetadata({
    locale,
    title: content.seoTitle,
    description: content.seoDescription,
    pathFor: (l) => categoryPath(l, category),
  });
}

export function buildToolsIndexMetadata(locale: Locale): Metadata {
  const toolbox = getToolboxContent(locale);
  return buildPublicMetadata({
    locale,
    title: toolbox.toolsIndexSeoTitle,
    description: toolbox.toolsIndexSeoDescription,
    pathFor: (l) => toolsIndexPath(l),
  });
}
