import { getTranslations } from "next-intl/server";

import { Link } from "@/shared/i18n/navigation";

import { FooterIp } from "./footer-ip";

export async function Footer() {
  const t = await getTranslations("Footer");
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-3 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <nav aria-label={t("productHeading")} className="flex flex-wrap items-center justify-center gap-4 sm:justify-start">
          <Link href="/tools" className="rounded-sm transition-colors hover:text-foreground">
            {t("allTools")}
          </Link>
          <Link href="/tools/domain-tools" className="rounded-sm transition-colors hover:text-foreground">
            {t("domainTools")}
          </Link>
          <Link href="/tools/domain-tools/monitoring" className="rounded-sm transition-colors hover:text-foreground">
            {t("monitoring")}
          </Link>
          <Link href="/tools/domain-tools#api" className="rounded-sm transition-colors hover:text-foreground">
            {t("apiDocs")}
          </Link>
          <FooterIp label={t("yourIp")} />
        </nav>
        <div className="flex flex-col items-center gap-1 text-center sm:flex-row sm:gap-4 sm:text-right">
          <span className="leading-relaxed">{t("tagline")}</span>
          <span className="shrink-0">© {year} Codetools</span>
        </div>
      </div>
    </footer>
  );
}
