import { AlertTriangle, Wrench } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/shared/i18n/navigation";

import { SidebarRetryButton } from "./sidebar-retry-button";

export interface SidebarNavItem {
  /** Href relativo ao locale (usado com o Link de i18n). */
  readonly href: string;
  readonly label: string;
  readonly icon?: React.ReactNode;
}

export interface SidebarNavSection {
  readonly title: string;
  /** Href opcional do título da seção (ex.: landing do grupo). */
  readonly href?: string;
  readonly items: ReadonlyArray<SidebarNavItem>;
}

export type SidebarState =
  | { kind: "ready"; sections: ReadonlyArray<SidebarNavSection> }
  | { kind: "error" };

/**
 * Conteúdo do sidebar — Server Component renderizado dentro do drawer
 * (`SidebarDrawer`). As seções são compostas na rota (app/), que pode
 * conhecer os módulos; presentation/ só renderiza.
 */
export async function SidebarBody({ state }: { state: SidebarState }) {
  const t = await getTranslations("Sidebar");

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-border px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("title")}
        </h2>
      </div>
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4" aria-label={t("title")}>
        {state.kind === "error" ? (
          <DegradedState title={t("error.title")} retryLabel={t("error.retry")} />
        ) : state.sections.length === 0 ? (
          <EmptyState title={t("empty.title")} description={t("empty.description")} />
        ) : (
          state.sections.map((section) => <NavSection key={section.title} section={section} />)
        )}
      </nav>
    </div>
  );
}

function NavSection({ section }: { section: SidebarNavSection }) {
  const heading = section.href ? (
    <Link
      href={section.href}
      className="rounded-md px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
    >
      {section.title}
    </Link>
  ) : (
    <span className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {section.title}
    </span>
  );

  return (
    <div className="flex flex-col gap-1">
      {heading}
      <ul className="flex flex-col gap-0.5">
        {section.items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex items-center gap-2.5 rounded-md px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.icon ? (
                <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center [&>svg]:size-4">
                  {item.icon}
                </span>
              ) : null}
              <span className="truncate">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
      <div className="flex size-10 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-muted-foreground">
        <Wrench aria-hidden="true" className="size-5" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function DegradedState({ title, retryLabel }: { title: string; retryLabel: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
      <div className="flex size-10 items-center justify-center rounded-lg border border-dashed border-destructive/40 bg-destructive/10 text-destructive">
        <AlertTriangle aria-hidden="true" className="size-5" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <SidebarRetryButton label={retryLabel} />
    </div>
  );
}
