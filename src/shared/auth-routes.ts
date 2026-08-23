import { DEFAULT_LOCALE, isLocale, type Locale } from "@/shared/types/locale";

export const AUTH_LOGIN_PATH = "/api/auth/login";
export const AUTH_GOOGLE_PATH = "/api/auth/google";
export const AUTH_LOGOUT_PATH = "/api/auth/logout";

export function createLoginPath({ locale = DEFAULT_LOCALE, returnTo }: { readonly locale?: Locale; readonly returnTo?: string }): string {
  const params = new URLSearchParams();
  params.set("locale", locale);
  if (returnTo) params.set("returnTo", returnTo);

  return `${AUTH_LOGIN_PATH}?${params.toString()}`;
}

export function createAuthFailurePath(locale: string | null | undefined = DEFAULT_LOCALE): string {
  const safeLocale = locale && isLocale(locale) ? locale : DEFAULT_LOCALE;
  return `/${safeLocale}?auth=failed`;
}
