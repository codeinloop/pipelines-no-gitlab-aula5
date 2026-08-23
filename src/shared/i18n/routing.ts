import { defineRouting } from "next-intl/routing";

import { DEFAULT_LOCALE, LOCALES } from "@/shared/types/locale";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  localeCookie: {
    name: "CODETOOLS_LOCALE",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  },
  localeDetection: true,
  alternateLinks: true,
});
