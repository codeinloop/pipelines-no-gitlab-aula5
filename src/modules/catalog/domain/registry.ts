import type { Locale } from "@/shared/types/locale";

/**
 * Catálogo central de ferramentas do Codetools.
 *
 * Toda a navegação, páginas de categoria, sitemap, SEO e internal linking
 * derivam deste registro — nada de hardcode de ferramenta em rota/nav.
 * O produto é um toolbox geral para devs; hoje só a categoria domain-tools
 * está populada. Para adicionar uma ferramenta/categoria: registrar aqui +
 * conteúdo localizado (catalog-content / módulo dono) + componente de UI.
 */

export type ToolCategorySlug = "domain-tools";

export type CatalogToolSlug =
  | "dns-lookup"
  | "whois"
  | "registrar"
  | "domain-expiration"
  | "domain-monitoring";

/** Nome lógico de ícone — presentation/ mapeia para o componente lucide. */
export type ToolIconName =
  | "globe"
  | "file-search"
  | "building"
  | "calendar-clock"
  | "shield-check";

export interface CategoryDefinition {
  readonly slug: ToolCategorySlug;
  readonly icon: ToolIconName;
}

export interface ToolDefinition {
  readonly slug: CatalogToolSlug;
  readonly category: ToolCategorySlug;
  /** Exige sessão autenticada (console do usuário). Ferramentas privadas ficam fora do sitemap e com noindex. */
  readonly requiresAuth: boolean;
  /** Aceita input compartilhável via GET (`/tools/<slug>/<input>`). */
  readonly shareableInput: boolean;
  /** Executa 100% no browser (sem chamada de backend). */
  readonly runsInBrowser: boolean;
  readonly icon: ToolIconName;
  /** Ferramentas relacionadas para internal linking (SEO + descoberta). */
  readonly related: readonly CatalogToolSlug[];
  /**
   * Segmentos de rota sob /tools quando a ferramenta NÃO vive em `/tools/<slug>`.
   * Ex.: monitoring mantém a URL histórica `/tools/domain-tools/monitoring`.
   */
  readonly pathSegments?: readonly string[];
}

export const CATEGORIES: readonly CategoryDefinition[] = [
  { slug: "domain-tools", icon: "globe" },
];

export const TOOLS: readonly ToolDefinition[] = [
  {
    slug: "dns-lookup",
    category: "domain-tools",
    requiresAuth: false,
    shareableInput: true,
    runsInBrowser: false,
    icon: "globe",
    related: ["whois", "registrar", "domain-expiration"],
  },
  {
    slug: "whois",
    category: "domain-tools",
    requiresAuth: false,
    shareableInput: true,
    runsInBrowser: false,
    icon: "file-search",
    related: ["dns-lookup", "registrar", "domain-expiration"],
  },
  {
    slug: "registrar",
    category: "domain-tools",
    requiresAuth: false,
    shareableInput: true,
    runsInBrowser: false,
    icon: "building",
    related: ["whois", "domain-expiration", "dns-lookup"],
  },
  {
    slug: "domain-expiration",
    category: "domain-tools",
    requiresAuth: false,
    shareableInput: true,
    runsInBrowser: false,
    icon: "calendar-clock",
    related: ["domain-monitoring", "whois", "registrar"],
  },
  {
    slug: "domain-monitoring",
    category: "domain-tools",
    requiresAuth: true,
    shareableInput: false,
    runsInBrowser: false,
    icon: "shield-check",
    related: ["domain-expiration", "whois"],
    pathSegments: ["domain-tools", "monitoring"],
  },
];

const TOOL_BY_SLUG = new Map(TOOLS.map((tool) => [tool.slug, tool]));
const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((category) => [category.slug, category]));

export function isCatalogToolSlug(value: string): value is CatalogToolSlug {
  return TOOL_BY_SLUG.has(value as CatalogToolSlug);
}

export function isToolCategorySlug(value: string): value is ToolCategorySlug {
  return CATEGORY_BY_SLUG.has(value as ToolCategorySlug);
}

export function getToolDefinition(slug: CatalogToolSlug): ToolDefinition {
  const tool = TOOL_BY_SLUG.get(slug);
  if (!tool) throw new Error(`Tool not registered in catalog: ${slug}`);
  return tool;
}

export function getCategoryDefinition(slug: ToolCategorySlug): CategoryDefinition {
  const category = CATEGORY_BY_SLUG.get(slug);
  if (!category) throw new Error(`Category not registered in catalog: ${slug}`);
  return category;
}

export function listToolsByCategory(category: ToolCategorySlug): readonly ToolDefinition[] {
  return TOOLS.filter((tool) => tool.category === category);
}

/** Ferramentas indexáveis/linkáveis publicamente (sem login). */
export function listPublicTools(): readonly ToolDefinition[] {
  return TOOLS.filter((tool) => !tool.requiresAuth);
}

export function listRelatedTools(slug: CatalogToolSlug): readonly ToolDefinition[] {
  return getToolDefinition(slug).related.map((related) => getToolDefinition(related));
}

export function toolsIndexPath(locale: Locale): string {
  return `/${locale}/tools`;
}

export function categoryPath(locale: Locale, category: ToolCategorySlug): string {
  return `/${locale}/tools/${category}`;
}

export function toolPath(locale: Locale, slug: CatalogToolSlug, input?: string): string {
  const tool = getToolDefinition(slug);
  const segments = tool.pathSegments ?? [tool.slug];
  const base = `/${locale}/tools/${segments.join("/")}`;
  return input ? `${base}/${encodeURIComponent(input)}` : base;
}

/** Path relativo ao locale (para o Link do next-intl, que prefixa o locale sozinho). */
export function toolHref(slug: CatalogToolSlug, input?: string): string {
  const tool = getToolDefinition(slug);
  const segments = tool.pathSegments ?? [tool.slug];
  const base = `/tools/${segments.join("/")}`;
  return input ? `${base}/${encodeURIComponent(input)}` : base;
}

export function categoryHref(category: ToolCategorySlug): string {
  return `/tools/${category}`;
}
