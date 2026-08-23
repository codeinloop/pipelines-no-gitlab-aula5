"use client";

import { useLocale, useTranslations } from "next-intl";

import { usePathname } from "@/shared/i18n/navigation";
import { routing } from "@/shared/i18n/routing";
import { cn } from "@/presentation/lib/utils";

/**
 * Um link por locale alternativo, sempre apontando para a PÁGINA ATUAL.
 *
 * Client component de propósito: o header vive no layout raiz, que não
 * re-renderiza em navegação client-side — uma versão server congelaria o
 * pathname da primeira carga (ex.: home) e trocar de idioma "voltaria pro
 * início". `usePathname()` (next-intl, sem prefixo de locale) acompanha a
 * rota atual. Âncora nativa (<a>) para forçar full navigation e re-render
 * server-side no novo locale (CA-3, US-3).
 */
export function LocaleSwitch() {
  const t = useTranslations("Header.localeSwitch");
  const pathname = usePathname();
  const currentLocale = useLocale();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5"
    >
      {routing.locales.map((locale) => {
        const active = currentLocale === locale;
        const href = `/${locale}${pathname === "/" ? "" : pathname}`;
        return (
          <a
            key={locale}
            href={href}
            hrefLang={locale === "pt" ? "pt-BR" : locale}
            aria-current={active ? "true" : undefined}
            aria-label={t(locale === "pt" ? "pt" : "en")}
            className={cn(
              "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {locale.toUpperCase()}
          </a>
        );
      })}
    </div>
  );
}
