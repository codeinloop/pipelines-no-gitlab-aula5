import type { MetadataRoute } from "next";

import { TOOLS, toolPath } from "@/modules/catalog/domain/registry";
import { getAppUrl } from "@/shared/env";
import { LOCALES } from "@/shared/types/locale";

export default function robots(): MetadataRoute.Robots {
  const base = getAppUrl();

  // Ferramentas privadas (console do usuário) ficam fora do índice — derivado do registry.
  const privateToolPaths = TOOLS.filter((tool) => tool.requiresAuth).flatMap((tool) =>
    LOCALES.map((locale) => toolPath(locale, tool.slug))
  );

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", ...privateToolPaths],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
