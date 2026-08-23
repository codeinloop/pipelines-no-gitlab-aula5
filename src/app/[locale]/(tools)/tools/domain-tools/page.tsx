import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { categoryPath, toolsIndexPath } from "@/modules/catalog/domain/registry";
import { buildCategoryMetadata } from "@/modules/catalog/seo/tool-metadata";
import { CategoryLanding } from "@/modules/catalog/ui/category-landing";
import { getCategoryContent, getToolboxContent } from "@/modules/catalog/ui/catalog-content";
import { BreadcrumbJsonLd } from "@/modules/catalog/ui/structured-data";
import { ToolboxShell } from "@/modules/catalog/ui/toolbox-shell";
import { DomainToolsApiSection } from "@/modules/domain-tools/ui/docs/category-api-section";
import { getAppUrl } from "@/shared/env";
import { isLocale } from "@/shared/types/locale";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return buildCategoryMetadata(isLocale(locale) ? locale : "pt", "domain-tools");
}

// A categoria domain-tools tem rota estática própria porque o segmento também
// abriga a rota histórica /tools/domain-tools/monitoring (contrato de returnTo do auth).
export default async function DomainToolsCategoryPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const safeLocale = isLocale(locale) ? locale : "pt";
  const toolbox = getToolboxContent(safeLocale);
  const content = getCategoryContent(safeLocale, "domain-tools");
  const base = getAppUrl();

  return (
    <ToolboxShell locale={safeLocale} category="domain-tools">
      <BreadcrumbJsonLd
        items={[
          { name: toolbox.brandLabel, url: `${base}/${safeLocale}` },
          { name: toolbox.toolsIndexTitle, url: `${base}${toolsIndexPath(safeLocale)}` },
          { name: content.title, url: `${base}${categoryPath(safeLocale, "domain-tools")}` },
        ]}
      />
      <CategoryLanding locale={safeLocale} category="domain-tools" />
      {/* Conteúdo transversal da API (quickstart, erros, limites) — mesmo bloco
          composto na rota dinâmica [slug] para as demais categorias. */}
      <DomainToolsApiSection locale={safeLocale} />
    </ToolboxShell>
  );
}
