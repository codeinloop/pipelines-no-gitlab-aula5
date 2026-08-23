import { ArrowRight, Link2, MousePointerClick, Share2 } from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";

import { TOOLS, toolHref } from "@/modules/catalog/domain/registry";
import { getToolboxContent } from "@/modules/catalog/ui/catalog-content";
import { WebApplicationJsonLd } from "@/modules/catalog/ui/structured-data";
import { ToolCard } from "@/modules/catalog/ui/tool-card";
import { buttonVariants } from "@/presentation/components/ui/button";
import { getAppUrl } from "@/shared/env";
import { Link } from "@/shared/i18n/navigation";
import { isLocale } from "@/shared/types/locale";

type HomeProps = {
  params: Promise<{ locale: string }>;
};

export default async function Home({ params }: HomeProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("Home");
  const safeLocale = isLocale(locale) ? locale : "pt";
  const toolbox = getToolboxContent(safeLocale);
  const base = getAppUrl();

  const steps = [
    { icon: <MousePointerClick aria-hidden="true" className="size-4" />, title: t("step1Title"), description: t("step1Description") },
    { icon: <Link2 aria-hidden="true" className="size-4" />, title: t("step2Title"), description: t("step2Description") },
    { icon: <Share2 aria-hidden="true" className="size-4" />, title: t("step3Title"), description: t("step3Description") },
  ];

  return (
    <main className="flex flex-1 flex-col">
      <WebApplicationJsonLd name={toolbox.brandLabel} description={t("subtitle")} url={`${base}/${safeLocale}`} />

      <section className="border-b border-border bg-muted/20">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {t("heroTitle")}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("heroSubtitle")}
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            <Link href="/tools" className={buttonVariants({ size: "lg" })}>
              {t("heroPrimaryCta")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href={toolHref("dns-lookup")} className={buttonVariants({ size: "lg", variant: "outline" })}>
              {t("heroSecondaryCta")}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("toolsTitle")}</h2>
          <p className="mt-2 text-base text-muted-foreground">{t("toolsSubtitle")}</p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => (
            <li key={tool.slug} className="h-full">
              <ToolCard slug={tool.slug} locale={safeLocale} />
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-border bg-muted/20">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("stepsTitle")}</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
                    {step.icon}
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground">{index + 1}</span>
                </div>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
