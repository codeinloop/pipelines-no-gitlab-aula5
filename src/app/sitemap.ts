import type { MetadataRoute } from "next";

import { CATEGORIES, categoryPath, listPublicTools, toolPath, toolsIndexPath } from "@/modules/catalog/domain/registry";
import { getAppUrl } from "@/shared/env";
import { LOCALES, type Locale } from "@/shared/types/locale";

// Catálogo é estático (registry em código), mas manter revalidação evita
// servir lastModified obsoleto por tempo indefinido em edge caches.
export const revalidate = 3600;

const HREFLANG: Record<Locale, string> = {
  pt: "pt-BR",
  en: "en",
};

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getAppUrl();
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  const push = (pathFor: (locale: Locale) => string, priority: number, changeFrequency: "weekly" | "monthly") => {
    for (const locale of LOCALES) {
      entries.push({
        url: `${base}${pathFor(locale)}`,
        lastModified,
        changeFrequency,
        priority,
        alternates: { languages: alternatesFor(base, pathFor) },
      });
    }
  };

  // Home + índice de ferramentas.
  push((locale) => `/${locale}`, 1, "weekly");
  push((locale) => toolsIndexPath(locale), 0.9, "weekly");

  // Landings de categoria.
  for (const category of CATEGORIES) {
    push((locale) => categoryPath(locale, category.slug), 0.8, "weekly");
  }

  // Ferramentas públicas — privadas (requiresAuth) ficam fora do sitemap e com
  // noindex. A documentação da API vive DENTRO dessas páginas (seções #api),
  // então não há entradas próprias de docs.
  for (const tool of listPublicTools()) {
    push((locale) => toolPath(locale, tool.slug), 0.7, "monthly");
  }

  return entries;
}

function alternatesFor(base: string, pathFor: (locale: Locale) => string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const locale of LOCALES) {
    result[HREFLANG[locale]] = `${base}${pathFor(locale)}`;
  }
  result["x-default"] = `${base}${pathFor("pt")}`;
  return result;
}
