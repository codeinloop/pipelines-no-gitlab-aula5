import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/infra/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  // Permite isolar o build dir (ex.: E2E) pra não disputar lock do .next com o dev server.
  distDir: process.env.NEXT_DIST_DIR?.trim() || ".next",
  async redirects() {
    return [
      // Rotas legadas aninhadas → URLs planas (SEO). O slug plano é a URL canônica.
      {
        source: "/:locale/tools/domain-tools/:tool(dns-lookup|whois|registrar|domain-expiration)",
        destination: "/:locale/tools/:tool",
        permanent: true,
      },
      {
        source: "/:locale/tools/domain-tools/:tool(dns-lookup|whois|registrar|domain-expiration)/:domain",
        destination: "/:locale/tools/:tool/:domain",
        permanent: true,
      },
      // Aliases de descoberta → slug canônico.
      {
        source: "/:locale/tools/whois-lookup",
        destination: "/:locale/tools/whois",
        permanent: true,
      },
      {
        source: "/:locale/tools/whois-lookup/:domain",
        destination: "/:locale/tools/whois/:domain",
        permanent: true,
      },
      {
        source: "/:locale/tools/domain-registrar",
        destination: "/:locale/tools/registrar",
        permanent: true,
      },
      {
        source: "/:locale/tools/domain-registrar/:domain",
        destination: "/:locale/tools/registrar/:domain",
        permanent: true,
      },
      // Monitoring mantém a URL histórica (contrato de returnTo do auth).
      {
        source: "/:locale/tools/domain-monitoring",
        destination: "/:locale/tools/domain-tools/monitoring",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
