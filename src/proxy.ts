import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { toRegistrableDomain } from "@/modules/domain-tools/domain/domain-name";
import { isRegistrationLevelToolSlug } from "@/modules/domain-tools/domain/tool-routes";
import { routing } from "@/shared/i18n/routing";
import { isLocale } from "@/shared/types/locale";

const handleI18n = createMiddleware(routing);

// /{locale}/tools/{whois|registrar|domain-expiration}/{input}
const REGISTRATION_TOOL_INPUT = /^\/([a-z]{2})\/tools\/([a-z-]+)\/([^/]+)$/i;

/**
 * Canonicaliza input de ferramentas de nível de registro: subdomínio (ou caixa
 * mista) vira 308 para o domínio registrável ANTES de qualquer render — um
 * redirect HTTP real, melhor pra SEO que o redirect via streaming do RSC.
 */
function canonicalizeRegistrableInput(request: NextRequest): NextResponse | null {
  const match = REGISTRATION_TOOL_INPUT.exec(request.nextUrl.pathname);
  if (!match) return null;

  const [, locale, slug, rawInput] = match;
  if (!isLocale(locale.toLowerCase()) || !isRegistrationLevelToolSlug(slug.toLowerCase())) return null;

  const input = safeDecode(rawInput);
  const registrable = toRegistrableDomain(input);
  if (!registrable || registrable === input) return null;

  const url = request.nextUrl.clone();
  url.pathname = `/${locale.toLowerCase()}/tools/${slug.toLowerCase()}/${encodeURIComponent(registrable)}`;
  return NextResponse.redirect(url, 308);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

// Anything that LOOKS like a locale-prefixed path (`/<two-letter-code>/...` or `/<two-letter-code>`)
// but isn't one of our known locales → return HTTP 404 immediately. This prevents
// next-intl from treating /fr, /es, /de, etc. as un-prefixed paths and redirecting them
// to `/{defaultLocale}/fr` (a soft-404). Required by US-9 / CA-27.
const LOCALE_SHAPE_SEGMENT = /^\/([a-z]{2})(?:\/|$)/i;

export function proxy(request: NextRequest) {
  const match = LOCALE_SHAPE_SEGMENT.exec(request.nextUrl.pathname);
  const firstSegment = match?.[1]?.toLowerCase();

  if (firstSegment && !isLocale(firstSegment)) {
    return new NextResponse(null, { status: 404 });
  }

  const canonicalized = canonicalizeRegistrableInput(request);
  if (canonicalized) return canonicalized;

  const response = handleI18n(request);
  // Expose the current request pathname to Server Components via a header.
  // Used by `LocaleSwitch` and `generateMetadata` to render canonical/alternate URLs (CA-3, CA-23).
  response.headers.set("x-pathname", request.nextUrl.pathname);

  // Quando rodamos atrás de um reverse proxy (Cloudflare Tunnel, Traefik, etc.),
  // o Next monta `request.nextUrl` com o host/porta INTERNOS do container
  // (ex: http://app:3000) em vez do hostname público (https://codetools.dev).
  // Resultado: redirects 30x do middleware vazam `:3000` ou o host interno
  // pro browser. Forçamos o `Location` a usar o origem canônico vindo de
  // X-Forwarded-* OU do NEXT_PUBLIC_APP_URL configurado.
  rewriteRedirectLocationToCanonicalOrigin(response, request);
  return response;
}

function rewriteRedirectLocationToCanonicalOrigin(
  response: NextResponse,
  request: NextRequest
): void {
  const status = response.status;
  if (status < 300 || status >= 400) return;

  const location = response.headers.get("location");
  if (!location) return;

  const canonicalOrigin = resolveCanonicalOrigin(request);
  if (!canonicalOrigin) return;

  try {
    // location pode ser absoluto (http://app:3000/pt) ou relativo (/pt)
    const target = new URL(location, canonicalOrigin);
    const canonical = new URL(canonicalOrigin);

    // Já está no canônico (mesmo protocol+hostname+port) — nada a fazer.
    if (
      target.protocol === canonical.protocol &&
      target.hostname === canonical.hostname &&
      target.port === canonical.port
    ) {
      return;
    }

    // Setar `hostname` e `port` separadamente é importante: atribuir `host`
    // não limpa a porta do target, então `:3000` vaza pro browser.
    target.protocol = canonical.protocol;
    target.hostname = canonical.hostname;
    target.port = canonical.port;
    response.headers.set("location", target.toString());
  } catch {
    // URL inválida — deixa como veio
  }
}

function resolveCanonicalOrigin(request: NextRequest): string | null {
  // Preferência 1: cabeçalhos enviados pelo reverse proxy.
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  // Preferência 2: NEXT_PUBLIC_APP_URL (definida no compose/Portainer).
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "").trim();
  if (appUrl && /^https?:\/\//.test(appUrl)) {
    return appUrl;
  }

  return null;
}

export const config = {
  // Match all paths EXCEPT:
  //   - /api/*           (route handlers)
  //   - /_next/*         (static / image optimizer)
  //   - known static file extensions at the end of the path (favicon.ico, sitemap.xml, /next.svg, etc.)
  // NOTE: não excluir "qualquer path com ponto" — URLs de resultado como
  // /en/tools/domain-tools/dns-lookup/google.com contêm ponto e PRECISAM passar
  // pelo middleware de i18n (senão getLocale() cai no default e o shell renderiza PT em páginas EN).
  matcher: ["/((?!api|_next|.*\\.(?:ico|png|jpg|jpeg|gif|webp|avif|svg|css|js|mjs|map|txt|xml|json|webmanifest|woff2?)$).*)"],
};
