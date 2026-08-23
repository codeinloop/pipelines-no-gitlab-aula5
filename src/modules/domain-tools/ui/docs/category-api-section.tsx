import { ArrowRight, FileJson } from "lucide-react";

import { CopyButton } from "@/presentation/components/copy-button";
import { CodeBlock } from "@/presentation/components/docs/code-block";
import { DocsCallout } from "@/presentation/components/docs/docs-callout";
import { MethodBadge } from "@/presentation/components/docs/method-badge";
import { buttonVariants } from "@/presentation/components/ui/button";
import { PROBLEM_CATALOG, type ProblemCode } from "@/shared/api/problem";
import { formatRateLimitHeader, formatRateLimitPolicyHeader } from "@/shared/api/rate-limit-headers";
import { getAppUrl } from "@/shared/env";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import { DomainToolsMcpSection } from "./category-mcp-section";
import { getApiDocsContent, getEndpointDocContent } from "./docs-content";
import {
  API_DOC_SLUGS,
  getEndpointByDocSlug,
  RATE_LIMIT_DOCS,
  toolApiSectionHref,
} from "./docs-routes";
import { ProblemExample } from "./problem-example";
import { buildCurlSnippet, buildProblemHandlingJsSnippet } from "./snippets";

const EXAMPLE_DOMAIN = "example.com";

/** Instance de exemplo por code — paths ilustrativos derivados do registry. */
function exampleInstance(code: ProblemCode, dnsPath: string): { instance: string; domain?: string } {
  switch (code) {
    case "endpoint_not_found":
      return { instance: "/api/v1/does-not-exist" };
    case "validation_error":
      return { instance: dnsPath.replace("{domain}", "not-a-domain") };
    default:
      return { instance: dnsPath.replace("{domain}", EXAMPLE_DOMAIN), domain: EXAMPLE_DOMAIN };
  }
}

/**
 * Seção "API" da landing /tools/domain-tools (`#api`) — o conteúdo transversal
 * da API vive aqui: quickstart, índice de endpoints (cada um documentado na
 * própria página da ferramenta, em `#api`), catálogo de erros com anchors
 * `#<code>` (destino das URIs `type` dos problem+json), limites de uso
 * (`#rate-limits`) e o download do OpenAPI. Composta na rota, como as demais
 * peças de domain-tools.
 */
export function DomainToolsApiSection({ locale }: { locale: Locale }) {
  const docs = getApiDocsContent(locale);
  const section = docs.categorySection;
  const base = getAppUrl();
  const dnsEndpoint = getEndpointByDocSlug("dns-lookup");
  const quickstartCurl = buildCurlSnippet(dnsEndpoint, base, EXAMPLE_DOMAIN);
  const quickstartJson = JSON.stringify(dnsEndpoint.responseExample, null, 2);
  const handlingSnippet = buildProblemHandlingJsSnippet(dnsEndpoint, base, EXAMPLE_DOMAIN);

  // Todo code do PROBLEM_CATALOG vira uma seção ancorada (#<code>) — as URIs
  // `type` dos problem+json da API apontam exatamente para esses anchors.
  const codes = (Object.keys(PROBLEM_CATALOG) as ProblemCode[]).sort(
    (a, b) => PROBLEM_CATALOG[a].status - PROBLEM_CATALOG[b].status || a.localeCompare(b)
  );

  const policy = { name: RATE_LIMIT_DOCS.policyName, limit: RATE_LIMIT_DOCS.limit, windowSeconds: RATE_LIMIT_DOCS.windowSeconds };
  const headerRows: ReadonlyArray<readonly [string, string, string]> = [
    ["RateLimit-Policy", formatRateLimitPolicyHeader(policy), section.policyHeaderDescription],
    ["RateLimit", formatRateLimitHeader(policy, { remaining: 42, resetSeconds: 17, enforced: true }), section.rateLimitHeaderDescription],
    ["Retry-After", "17", section.retryAfterDescription],
  ];

  return (
    <section id="api" aria-labelledby="api-heading" className="mt-12 scroll-mt-24 space-y-10 border-t border-border pt-10">
      <div className="max-w-3xl">
        <h2 id="api-heading" className="text-xl font-semibold tracking-tight text-foreground">{section.heading}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{section.intro}</p>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.quickstartTitle}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.quickstartIntro}</p>
        <CodeBlock
          code={quickstartCurl}
          lang="bash"
          actions={<CopyButton value={quickstartCurl} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
        />
        <CodeBlock
          code={quickstartJson}
          lang="json"
          caption={section.quickstartResponseCaption}
          className="[&_pre]:max-h-96 [&_pre]:overflow-auto"
          actions={<CopyButton value={quickstartJson} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
        />
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.endpointsTitle}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.endpointsIntro}</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {API_DOC_SLUGS.map((slug) => {
            const endpoint = getEndpointByDocSlug(slug);
            const content = getEndpointDocContent(locale, slug);
            return (
              <li key={slug} className="h-full">
                <Link
                  href={toolApiSectionHref(slug)}
                  className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-foreground/25"
                >
                  <span className="mb-3 flex flex-wrap items-center gap-2">
                    <MethodBadge method={endpoint.method} />
                    <code className="break-all font-mono text-xs text-muted-foreground">{endpoint.pathTemplate}</code>
                  </span>
                  <span className="text-base font-semibold text-foreground">{content.title}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{content.summary}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-3 size-3.5 self-end text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <DomainToolsMcpSection locale={locale} />

      <div className="space-y-6">
        <div className="max-w-3xl space-y-3">
          <h3 className="text-base font-semibold text-foreground">{section.errorsTitle}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{section.errorsIntro1}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{section.errorsIntro2}</p>
        </div>
        <div className="space-y-8">
          {codes.map((code) => (
            <ProblemExample
              key={code}
              code={code}
              locale={locale}
              headingLevel="h4"
              {...exampleInstance(code, dnsEndpoint.pathTemplate)}
            />
          ))}
        </div>
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">{section.handlingTitle}</h4>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.handlingIntro}</p>
          <CodeBlock
            code={handlingSnippet}
            lang="javascript"
            actions={<CopyButton value={handlingSnippet} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
          />
        </div>
      </div>

      <div id="rate-limits" className="scroll-mt-24 space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.rateLimitsTitle}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.rateLimitsIntro}</p>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {section.policyDescription
            .replace("{rpm}", String(RATE_LIMIT_DOCS.limit))
            .replace("{window}", String(RATE_LIMIT_DOCS.windowSeconds))}
        </p>
        <DocsCallout>{section.wafNote}</DocsCallout>
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">{section.headersTitle}</h4>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.headersIntro}</p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-3 py-2 font-medium">{docs.table.header}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{docs.table.example}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{docs.table.description}</th>
                </tr>
              </thead>
              <tbody>
                {headerRows.map(([name, example, description]) => (
                  <tr key={name} className="border-b border-border/40 align-top last:border-b-0">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs font-semibold text-foreground">{name}</td>
                    <td className="break-all px-3 py-2 font-mono text-xs text-muted-foreground">{example}</td>
                    <td className="min-w-56 px-3 py-2 text-sm leading-relaxed text-muted-foreground">{description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="max-w-3xl space-y-2">
          <h4 className="text-sm font-semibold text-foreground">{section.fairUseTitle}</h4>
          <p className="text-sm leading-relaxed text-muted-foreground">{section.fairUse}</p>
        </div>
        <div className="max-w-3xl space-y-3">
          <h4 className="text-sm font-semibold text-foreground">{section.needMoreTitle}</h4>
          <p className="text-sm leading-relaxed text-muted-foreground">{section.needMore}</p>
          <Link href="/tools/domain-tools/monitoring" className={buttonVariants({ variant: "outline", size: "sm" })}>
            {section.needMoreCta}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">{section.openapiTitle}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.openapiDescription}</p>
        <a href="/api/openapi.json" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <FileJson aria-hidden="true" className="size-3.5" />
          {section.openapiCta}
        </a>
      </div>
    </section>
  );
}
