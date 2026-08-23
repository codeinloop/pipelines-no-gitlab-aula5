import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import {
  categoryPath,
  getToolDefinition,
  isCatalogToolSlug,
  isToolCategorySlug,
  toolPath,
  toolsIndexPath,
  type CatalogToolSlug,
  type ToolCategorySlug,
} from "@/modules/catalog/domain/registry";
import { buildCategoryMetadata, buildToolMetadata } from "@/modules/catalog/seo/tool-metadata";
import { CategoryLanding } from "@/modules/catalog/ui/category-landing";
import { getCategoryContent, getToolCardContent, getToolboxContent } from "@/modules/catalog/ui/catalog-content";
import { BreadcrumbJsonLd, FaqJsonLd, SoftwareApplicationJsonLd } from "@/modules/catalog/ui/structured-data";
import { getToolSeoContent } from "@/modules/catalog/ui/tool-seo-content";
import { ToolSeoSections } from "@/modules/catalog/ui/tool-seo-sections";
import { ToolboxShell } from "@/modules/catalog/ui/toolbox-shell";
import { lookupPublicDomainTool } from "@/modules/domain-tools/application/public-domain-tool-lookup";
import { toRegistrableDomain } from "@/modules/domain-tools/domain/domain-name";
import { isDomainToolSlug } from "@/modules/domain-tools/domain/tool-routes";
import { getDomainLookupService } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { DomainToolsApiSection } from "@/modules/domain-tools/ui/docs/category-api-section";
import { ToolApiSection } from "@/modules/domain-tools/ui/docs/tool-api-section";
import { PublicDomainToolPage } from "@/modules/domain-tools/ui/public-domain-tool-page";
import { getPublicDomainToolContent } from "@/modules/domain-tools/ui/public-tool-content";
import { getAppUrl } from "@/shared/env";
import { isLocale, type Locale } from "@/shared/types/locale";

type PageProps = {
  params: Promise<{ locale: string; slug: string; input?: string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug, input } = await params;
  const safeLocale = isLocale(locale) ? locale : "pt";

  if (isToolCategorySlug(slug)) {
    return input ? {} : buildCategoryMetadata(safeLocale, slug);
  }
  if (isCatalogToolSlug(slug)) {
    return buildToolMetadata(safeLocale, slug, parseInputParam(slug, input));
  }
  return {};
}

export default async function CatalogPage({ params }: PageProps) {
  const { locale, slug, input } = await params;
  setRequestLocale(locale);
  const safeLocale = isLocale(locale) ? locale : "pt";

  // /tools/<categoria> — landing de categoria (não aceita input extra).
  if (isToolCategorySlug(slug)) {
    if (input && input.length > 0) notFound();
    return <CategoryPage locale={safeLocale} category={slug} />;
  }

  if (!isCatalogToolSlug(slug)) notFound();

  const tool = getToolDefinition(slug);
  // Ferramentas com rota própria (ex.: monitoring) não vivem na URL plana — manda pra URL real.
  if (tool.pathSegments) redirect(toolPath(safeLocale, slug));

  const inputValue = parseInputParam(slug, input);
  if (input && input.length > 0 && (!tool.shareableInput || input.length > 1)) notFound();

  // WHOIS/registrar/expiração só existem no nível do registro: URL com subdomínio
  // (ou caixa mista) faz 301 para o domínio registrável. DNS lookup aceita subdomínio.
  if (inputValue && isDomainToolSlug(slug) && slug !== "dns-lookup") {
    const registrable = toRegistrableDomain(inputValue);
    if (registrable && registrable !== inputValue) {
      permanentRedirect(toolPath(safeLocale, slug, registrable));
    }
  }

  return <ToolPage locale={safeLocale} slug={slug} input={inputValue} />;
}

function CategoryPage({ locale, category }: { locale: Locale; category: ToolCategorySlug }) {
  const toolbox = getToolboxContent(locale);
  const content = getCategoryContent(locale, category);
  const base = getAppUrl();

  return (
    <ToolboxShell locale={locale} category={category}>
      <BreadcrumbJsonLd
        items={[
          { name: toolbox.brandLabel, url: `${base}/${locale}` },
          { name: toolbox.toolsIndexTitle, url: `${base}${toolsIndexPath(locale)}` },
          { name: content.title, url: `${base}${categoryPath(locale, category)}` },
        ]}
      />
      <CategoryLanding locale={locale} category={category} />
      {/* Conteúdo transversal da API (quickstart, erros, limites) — específico
          de domain-tools, então é composto aqui na rota (catalog não importa
          domain-tools). */}
      {category === "domain-tools" ? <DomainToolsApiSection locale={locale} /> : null}
    </ToolboxShell>
  );
}

async function ToolPage({ locale, slug, input }: { locale: Locale; slug: CatalogToolSlug; input?: string }) {
  const tool = getToolDefinition(slug);
  const toolbox = getToolboxContent(locale);
  const card = getToolCardContent(locale, slug);
  const category = getCategoryContent(locale, tool.category);
  const seo = getToolSeoContent(locale, slug);
  const base = getAppUrl();

  return (
    <ToolboxShell locale={locale} category={tool.category} activeTool={slug} currentInput={input}>
      <BreadcrumbJsonLd
        items={[
          { name: toolbox.brandLabel, url: `${base}/${locale}` },
          { name: toolbox.toolsIndexTitle, url: `${base}${toolsIndexPath(locale)}` },
          { name: category.title, url: `${base}${categoryPath(locale, tool.category)}` },
          { name: card.title, url: `${base}${toolPath(locale, slug)}` },
        ]}
      />
      <SoftwareApplicationJsonLd name={card.title} description={seo.seoDescription} url={`${base}${toolPath(locale, slug)}`} />
      <FaqJsonLd faq={seo.faq} />

      <ToolBody locale={locale} slug={slug} input={input} />

      <ToolSeoSections locale={locale} slug={slug} seo={seo} />

      {/* Docs do endpoint correspondente — abaixo do conteúdo editorial; os
          exemplos usam o domínio da consulta atual quando presente. */}
      {isDomainToolSlug(slug) ? <ToolApiSection locale={locale} docSlug={slug} domain={input} /> : null}
    </ToolboxShell>
  );
}

async function ToolBody({ locale, slug, input }: { locale: Locale; slug: CatalogToolSlug; input?: string }) {
  // Ferramentas de domínio: server lookup com resultado compartilhável via GET.
  // Novas categorias de ferramenta plugam aqui (ex.: client-side tools) conforme entram no registry.
  if (isDomainToolSlug(slug)) {
    const content = getPublicDomainToolContent(slug, locale);
    const result = input ? await lookupPublicDomainTool(getDomainLookupService(), slug, input) : null;
    return (
      <PublicDomainToolPage
        content={content}
        locale={locale}
        routeBasePath={toolPath(locale, slug)}
        initialDomain={input}
        initialResult={result}
      />
    );
  }
  notFound();
}

function parseInputParam(slug: string, input: string[] | undefined): string | undefined {
  if (!input || input.length === 0) return undefined;
  if (!isCatalogToolSlug(slug) || !getToolDefinition(slug).shareableInput) return undefined;
  try {
    return decodeURIComponent(input[0]).trim();
  } catch {
    return input[0].trim();
  }
}
