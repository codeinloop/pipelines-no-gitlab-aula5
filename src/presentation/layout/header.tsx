import { Code2, LogIn } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/presentation/components/ui/button";
import { Link } from "@/shared/i18n/navigation";

import { LocaleSwitch } from "./locale-switch";
import { SidebarToggle } from "./sidebar-toggle";
import { HeaderSignOutButton } from "./sign-out-button";
import { ThemeToggle } from "./theme-toggle";

/** Estado de autenticação composto na rota (app/) — presentation/ só renderiza. */
export interface HeaderAuth {
  readonly loginHref: string;
  readonly user: {
    readonly name: string | null;
    readonly email: string;
    readonly imageUrl: string | null;
  } | null;
}

export async function Header({ auth }: { auth: HeaderAuth }) {
  const t = await getTranslations("Header");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
        <div className="flex items-center gap-2">
          <SidebarToggle />
          <Link
            href="/"
            aria-label={t("logoLabel")}
            className="flex items-center gap-2 rounded-md text-base font-semibold tracking-tight text-foreground transition-colors hover:text-foreground/80"
          >
            <Code2 aria-hidden="true" className="size-5" />
            <span>{t("logoLabel")}</span>
          </Link>
          <nav className="ml-4 hidden items-center md:flex">
            <Link
              href="/tools"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {t("toolsLink")}
            </Link>
            <Link
              href="/tools/domain-tools#api"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {t("apiLink")}
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <LocaleSwitch />
          <ThemeToggle />
          {auth.user ? (
            <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-2 pl-1" title={auth.user.email}>
                {auth.user.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- avatar externo (Google); next/image exigiria allowlist de domínio
                  <img
                    src={auth.user.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-6 rounded-full border border-border"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-6 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-muted-foreground"
                  >
                    {(auth.user.name ?? auth.user.email).charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-32 truncate text-sm font-medium text-foreground md:inline">
                  {auth.user.name ?? auth.user.email}
                </span>
              </span>
              <HeaderSignOutButton label={t("signOut")} />
            </div>
          ) : (
            <a href={auth.loginHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <LogIn aria-hidden="true" className="size-3.5" />
              {t("signIn")}
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
