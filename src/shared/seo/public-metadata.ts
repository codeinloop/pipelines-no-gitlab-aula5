import type { Metadata } from "next";

import { getAppUrl } from "../env";
import { LOCALES, type Locale } from "../types/locale";

const OG_LOCALE: Record<Locale, string> = { pt: "pt_BR", en: "en_US" };

/**
 * Metadata comum de páginas públicas: canonical absoluto, hreflang e Open
 * Graph. O título entra no template do layout (`%s · Codetools`).
 *
 * Função pura (só depende de shared/) — usada pelo catálogo de ferramentas e
 * pelas páginas de documentação da API.
 */
export function buildPublicMetadata({
  locale,
  title,
  description,
  pathFor,
  noindex = false,
}: {
  locale: Locale;
  title: string;
  description: string;
  /** Path absoluto (com prefixo de locale) para cada locale — usado em canonical/hreflang/og:url. */
  pathFor: (locale: Locale) => string;
  noindex?: boolean;
}): Metadata {
  const base = getAppUrl();
  const canonical = `${base}${pathFor(locale)}`;

  const languages: Record<string, string> = {};
  for (const l of LOCALES) {
    languages[l === "pt" ? "pt-BR" : l] = `${base}${pathFor(l)}`;
  }
  languages["x-default"] = `${base}${pathFor("pt")}`;

  return {
    title,
    description,
    alternates: { canonical, languages },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "Codetools",
      locale: OG_LOCALE[locale],
      type: "website",
    },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
