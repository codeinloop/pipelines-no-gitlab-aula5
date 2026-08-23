import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { getCurrentUser } from "@/infra/auth/session";
import { toolPath } from "@/modules/catalog/domain/registry";
import { ToolboxShell } from "@/modules/catalog/ui/toolbox-shell";
import { getDomainMonitoringService } from "@/modules/domain-tools/infra/domain-monitoring-factory";
import { DomainMonitoringClient } from "@/modules/domain-tools/ui/domain-monitoring-client";
import { getMonitoringContent } from "@/modules/domain-tools/ui/monitoring-content";
import { createLoginPath } from "@/shared/auth-routes";
import { isLocale } from "@/shared/types/locale";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const content = getMonitoringContent(isLocale(locale) ? locale : "pt");
  return { title: content.title, description: content.description, robots: { index: false, follow: false } };
}

export default async function DomainMonitoringPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const safeLocale = isLocale(locale) ? locale : "pt";
  const content = getMonitoringContent(safeLocale);

  const user = await getCurrentUser();
  if (!user) {
    redirect(createLoginPath({ locale: safeLocale, returnTo: toolPath(safeLocale, "domain-monitoring") }));
  }

  const domains = await getDomainMonitoringService().listDomains(user.id);

  return (
    <ToolboxShell locale={safeLocale} category="domain-tools" activeTool="domain-monitoring">
      {/* Logout fica só no header global — evita ação duplicada na página. */}
      <div className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{content.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{content.description}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{content.dashboardTitle}</h2>
        <DomainMonitoringClient initialDomains={domains} content={content} locale={safeLocale} />
      </section>
    </ToolboxShell>
  );
}
