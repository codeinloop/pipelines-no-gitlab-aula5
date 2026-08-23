import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { buildToolsIndexMetadata } from "@/modules/catalog/seo/tool-metadata";
import { getToolboxContent } from "@/modules/catalog/ui/catalog-content";
import { BreadcrumbJsonLd } from "@/modules/catalog/ui/structured-data";
import { ToolsIndex } from "@/modules/catalog/ui/tools-index";
import { toolsIndexPath } from "@/modules/catalog/domain/registry";
import { getAppUrl } from "@/shared/env";
import { isLocale } from "@/shared/types/locale";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return buildToolsIndexMetadata(isLocale(locale) ? locale : "pt");
}

export default async function ToolsIndexPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const safeLocale = isLocale(locale) ? locale : "pt";
  const toolbox = getToolboxContent(safeLocale);
  const base = getAppUrl();

  return (
    <main className="flex flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <BreadcrumbJsonLd
          items={[
            { name: toolbox.brandLabel, url: `${base}/${safeLocale}` },
            { name: toolbox.toolsIndexTitle, url: `${base}${toolsIndexPath(safeLocale)}` },
          ]}
        />
        <ToolsIndex locale={safeLocale} />
      </div>
    </main>
  );
}
