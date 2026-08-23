import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { getCurrentUser } from "@/infra/auth/session";
import { createLoginPath } from "@/shared/auth-routes";
import { getAppUrl } from "@/shared/env";
import { routing } from "@/shared/i18n/routing";
import { isLocale, LOCALES } from "@/shared/types/locale";
import { BrowserBanner } from "@/presentation/layout/browser-banner";
import { Footer } from "@/presentation/layout/footer";
import { Header, type HeaderAuth } from "@/presentation/layout/header";
import { SidebarProvider } from "@/presentation/layout/sidebar-context";
import { ThemeProvider } from "@/presentation/layout/theme-provider";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Home" });
  const base = getAppUrl();
  const pathname = (await headers()).get("x-pathname") ?? `/${locale}`;
  const stripped = stripLocaleSegment(pathname, locale);

  const languages: Record<string, string> = {};
  for (const l of LOCALES) {
    languages[l === "pt" ? "pt-BR" : l] = `${base}/${l}${stripped === "/" ? "" : stripped}`;
  }
  languages["x-default"] = `${base}/pt${stripped === "/" ? "" : stripped}`;

  return {
    metadataBase: new URL(base),
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("subtitle"),
    alternates: {
      canonical: `${base}/${locale}${stripped === "/" ? "" : stripped}`,
      languages,
    },
  };
}

/**
 * Estado global de auth do header: usuário da sessão (se houver) + link de login
 * que preserva a página atual como returnTo. Falha de banco/sessão degrada para
 * "deslogado" em vez de derrubar o layout inteiro.
 */
async function buildHeaderAuth(locale: string): Promise<HeaderAuth> {
  const safeLocale = isLocale(locale) ? locale : "pt";
  const pathname = (await headers()).get("x-pathname") ?? `/${safeLocale}`;

  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch (error) {
    console.error("[layout] session lookup failed; rendering signed-out header", error);
  }

  return {
    loginHref: createLoginPath({ locale: safeLocale, returnTo: pathname }),
    user: user ? { name: user.name, email: user.email, imageUrl: user.imageUrl } : null,
  };
}

function stripLocaleSegment(pathname: string, locale: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0 || segments[0] !== locale) return pathname || "/";
  const rest = segments.slice(1);
  return rest.length === 0 ? "/" : `/${rest.join("/")}`;
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Layout" });
  const auth = await buildHeaderAuth(locale);

  return (
    <html
      lang={locale === "pt" ? "pt-BR" : locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <NextIntlClientProvider>
          <ThemeProvider>
            <a
              href="#content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:border focus:border-border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg"
            >
              {t("skipToContent")}
            </a>
            <BrowserBanner />
            <SidebarProvider>
              <Header auth={auth} />
              <div id="content" className="flex flex-1 flex-col">
                {children}
              </div>
              <Footer />
            </SidebarProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
