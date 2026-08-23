import { ArrowRight, FileQuestion } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/shared/i18n/navigation";

// Renderizado quando notFound() é chamado em uma rota dentro de [locale].
// Next.js retorna HTTP 404 automaticamente. Layout do segmento (header + footer)
// envolve este componente, satisfazendo CA-26.
export default async function NotFound() {
  const t = await getTranslations("NotFound");

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <div className="mb-6 flex size-16 items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 text-muted-foreground">
        <FileQuestion aria-hidden="true" className="size-7" />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-3 max-w-md text-base text-muted-foreground">{t("description")}</p>
      <div className="mt-8 flex flex-col items-center gap-2 sm:flex-row">
        <Link
          href="/"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          {t("backHome")}
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
        <Link
          href="/tools"
          className="inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {t("browseTools")}
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </main>
  );
}
