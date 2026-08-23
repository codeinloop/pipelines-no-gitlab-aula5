import { getMonitoringContent } from "@/modules/domain-tools/ui/monitoring-content";
import { getPublicDomainToolContent } from "@/modules/domain-tools/ui/public-tool-content";
import type { Locale } from "@/shared/types/locale";

import type { CatalogToolSlug, ToolCategorySlug } from "../domain/registry";

/** Strings compartilhadas do toolbox (shell, breadcrumb, índice de ferramentas, badges). */
export interface ToolboxContent {
  readonly brandLabel: string;
  readonly toolsLabel: string;
  readonly toolsIndexTitle: string;
  readonly toolsIndexDescription: string;
  readonly toolsIndexSeoTitle: string;
  readonly toolsIndexSeoDescription: string;
  readonly breadcrumbAriaLabel: string;
  readonly categoryNavAriaLabel: string;
  readonly relatedToolsTitle: string;
  readonly faqTitle: string;
  readonly requiresSignInBadge: string;
  readonly openToolCta: string;
  readonly viewCategoryCta: string;
}

const TOOLBOX_CONTENT: Record<Locale, ToolboxContent> = {
  en: {
    brandLabel: "Codetools",
    toolsLabel: "All tools",
    toolsIndexTitle: "Developer tools",
    toolsIndexDescription:
      "Free online tools for developers and technical teams — DNS lookup, WHOIS, registrar and expiration checks, and domain monitoring with email alerts.",
    toolsIndexSeoTitle: "Free developer tools — DNS lookup, WHOIS & domain monitoring",
    toolsIndexSeoDescription:
      "A growing toolbox of free developer utilities: DNS lookup, WHOIS, registrar checker, domain expiration checker, and domain monitoring with email alerts.",
    breadcrumbAriaLabel: "Breadcrumb",
    categoryNavAriaLabel: "Tools in this category",
    relatedToolsTitle: "Related tools",
    faqTitle: "Frequently asked questions",
    requiresSignInBadge: "Requires sign-in",
    openToolCta: "Open tool",
    viewCategoryCta: "View all",
  },
  pt: {
    brandLabel: "Codetools",
    toolsLabel: "Todas as ferramentas",
    toolsIndexTitle: "Ferramentas para devs",
    toolsIndexDescription:
      "Ferramentas online gratuitas para devs e times técnicos — consulta DNS, WHOIS, verificação de registrar e expiração, e monitoramento de domínios com alertas por email.",
    toolsIndexSeoTitle: "Ferramentas grátis para devs — DNS, WHOIS e monitoramento",
    toolsIndexSeoDescription:
      "Uma caixa de ferramentas gratuita para devs: consulta DNS, WHOIS, verificador de registrar, expiração de domínio e monitoramento com alertas por email.",
    breadcrumbAriaLabel: "Trilha de navegação",
    categoryNavAriaLabel: "Ferramentas desta categoria",
    relatedToolsTitle: "Ferramentas relacionadas",
    faqTitle: "Perguntas frequentes",
    requiresSignInBadge: "Requer login",
    openToolCta: "Abrir ferramenta",
    viewCategoryCta: "Ver todas",
  },
};

export function getToolboxContent(locale: Locale): ToolboxContent {
  return TOOLBOX_CONTENT[locale];
}

export interface CategoryContent {
  readonly title: string;
  readonly navLabel: string;
  readonly description: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
}

export interface ToolCardContent {
  readonly title: string;
  readonly navLabel: string;
  readonly description: string;
  readonly cta: string;
}

const CATEGORY_CONTENT: Record<Locale, Record<ToolCategorySlug, CategoryContent>> = {
  en: {
    "domain-tools": {
      title: "Domain tools",
      navLabel: "Domains",
      description:
        "Look up DNS and registration data, check expiration risk, and monitor important domains — in the browser, over the free API, or straight from your AI agent via MCP.",
      seoTitle: "Domain tools — DNS, WHOIS, registrar and expiration checks",
      seoDescription:
        "Free domain tools for developers: DNS lookup, WHOIS, registrar checker, expiration checker, and domain monitoring with email reminders. Free JSON API and MCP server for AI agents included.",
    },
  },
  pt: {
    "domain-tools": {
      title: "Ferramentas de domínio",
      navLabel: "Domínios",
      description:
        "Consulte DNS e dados de registro, verifique risco de expiração e monitore domínios importantes — no navegador, pela API gratuita ou direto do seu agente de IA via MCP.",
      seoTitle: "Ferramentas de domínio — DNS, WHOIS, registrar e expiração",
      seoDescription:
        "Ferramentas de domínio gratuitas para devs: consulta DNS, WHOIS, verificador de registrar, expiração e monitoramento de domínios com lembretes por email. API JSON gratuita e servidor MCP para agentes de IA.",
    },
  },
};

export function getCategoryContent(locale: Locale, slug: ToolCategorySlug): CategoryContent {
  return CATEGORY_CONTENT[locale][slug];
}

export function getToolCardContent(locale: Locale, slug: CatalogToolSlug): ToolCardContent {
  if (slug === "domain-monitoring") {
    const monitoring = getMonitoringContent(locale);
    return {
      title: monitoring.title,
      navLabel: monitoring.navLabel,
      description: monitoring.description,
      cta: monitoring.cta,
    };
  }
  const content = getPublicDomainToolContent(slug, locale);
  return {
    title: content.title,
    navLabel: content.navLabel,
    description: content.description,
    cta: content.cta,
  };
}
