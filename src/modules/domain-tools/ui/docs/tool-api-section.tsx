import { ArrowRight } from "lucide-react";

import { CopyButton } from "@/presentation/components/copy-button";
import { CodeBlock } from "@/presentation/components/docs/code-block";
import { CodeSnippetTabs } from "@/presentation/components/docs/code-snippet-tabs";
import { DocsCallout } from "@/presentation/components/docs/docs-callout";
import { MethodBadge } from "@/presentation/components/docs/method-badge";
import { StatusCodeBadge } from "@/presentation/components/docs/status-code-badge";
import { PROBLEM_CATALOG } from "@/shared/api/problem";
import { getAppUrl } from "@/shared/env";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import { classifyLookupTarget, isIpTarget } from "../../domain/lookup-target";
import { getApiDocsContent, getEndpointDocContent, getProblemWhen } from "./docs-content";
import {
  categoryApiSectionHref,
  getEndpointByDocSlug,
  problemDocsHref,
  rateLimitsDocsHref,
  RATE_LIMIT_DOCS,
  type ApiDocSlug,
} from "./docs-routes";
import { ParamsTable } from "./params-table";
import { SchemaTable } from "./schema-table";
import { buildEndpointUrl, buildSnippets } from "./snippets";

const FALLBACK_DOMAIN = "example.com";

/** Ferramentas que aceitam IP (DNS = reverso; WHOIS = alocação). Registrar/expiração são domain-only. */
const IP_CAPABLE_DOC_SLUGS: ReadonlySet<ApiDocSlug> = new Set(["dns-lookup", "whois"]);

/**
 * Alvo dos exemplos: o input atual quando é um alvo válido, senão example.com.
 * Aceita IP só nas ferramentas que o suportam (dns/whois) — nas demais um IP
 * volta para example.com, já que a resposta real seria 400.
 */
export function resolveApiSampleDomain(domain: string | undefined, slug?: ApiDocSlug): string {
  const classified = domain ? classifyLookupTarget(domain) : null;
  if (!classified?.ok) return FALLBACK_DOMAIN;

  if (isIpTarget(classified.target)) {
    return slug && IP_CAPABLE_DOC_SLUGS.has(slug) ? classified.target.value : FALLBACK_DOMAIN;
  }

  return classified.target.value;
}

/**
 * Seção "API" da página da ferramenta (`#api`) — a documentação do endpoint
 * vive junto da ferramenta interativa (que É o try-it). Renderizada no server
 * e composta na rota, abaixo do conteúdo editorial/SEO. Quando o visitante
 * acabou de consultar foo.com, os exemplos usam foo.com — URL curl-ável
 * personalizada.
 */
export function ToolApiSection({
  locale,
  docSlug,
  domain,
}: {
  locale: Locale;
  docSlug: ApiDocSlug;
  domain?: string;
}) {
  const docs = getApiDocsContent(locale);
  const section = docs.toolSection;
  const content = getEndpointDocContent(locale, docSlug);
  const endpoint = getEndpointByDocSlug(docSlug);
  const base = getAppUrl();
  const sampleDomain = resolveApiSampleDomain(domain, docSlug);
  const sampleUrl = buildEndpointUrl(endpoint, base, sampleDomain);
  const snippets = buildSnippets(endpoint, base, sampleDomain);
  const exampleJson = JSON.stringify(endpoint.responseExample, null, 2);
  const errorCodes = [...endpoint.errorCodes].sort(
    (a, b) => PROBLEM_CATALOG[a].status - PROBLEM_CATALOG[b].status
  );

  return (
    <section id="api" aria-labelledby="api-heading" className="mt-12 scroll-mt-24 space-y-10 border-t border-border pt-10">
      <div className="space-y-4">
        <div className="max-w-3xl">
          <h2 id="api-heading" className="text-xl font-semibold tracking-tight text-foreground">
            {section.heading} — {content.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{content.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MethodBadge method={endpoint.method} />
          <code className="break-all font-mono text-sm text-foreground sm:text-base">{sampleUrl}</code>
          <CopyButton value={sampleUrl} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.requestTitle}</h3>
        <ParamsTable params={endpoint.params} content={content} labels={docs.table} />
        <DocsCallout>{content.inputRuleNote}</DocsCallout>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.exampleRequestTitle}</h3>
        <CodeSnippetTabs
          tabs={snippets}
          copyLabel={docs.copyLabel}
          copiedLabel={docs.copiedLabel}
          ariaLabel={docs.snippetsAriaLabel}
        />
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.responseTitle}</h3>
        <SchemaTable schema={endpoint.responseSchema} content={content} labels={docs.table} />
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground">{section.exampleResponseTitle}</h4>
          <CodeBlock
            code={exampleJson}
            lang="json"
            caption={section.exampleResponseCaption}
            className="[&_pre]:max-h-96 [&_pre]:overflow-auto"
            actions={<CopyButton value={exampleJson} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-foreground">{section.errorsTitle}</h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.errorsIntro}</p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-3 py-2 font-medium">{docs.table.status}</th>
                <th scope="col" className="px-3 py-2 font-medium">{docs.table.code}</th>
                <th scope="col" className="px-3 py-2 font-medium">{docs.table.when}</th>
              </tr>
            </thead>
            <tbody>
              {errorCodes.map((code) => (
                <tr key={code} className="border-b border-border/40 align-top last:border-b-0">
                  <td className="px-3 py-2">
                    <StatusCodeBadge code={PROBLEM_CATALOG[code].status} />
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      href={problemDocsHref(code)}
                      className="break-all font-mono text-xs font-semibold text-foreground underline-offset-4 hover:underline"
                    >
                      {code}
                    </Link>
                  </td>
                  <td className="min-w-56 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
                    {getProblemWhen(locale, code)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm">
          <Link
            href={categoryApiSectionHref()}
            className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
          >
            {section.errorsCatalogLink}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </p>
      </div>

      <DocsCallout title={section.rateLimitTitle} tone="warning">
        {section.rateLimitNote.replace("{rpm}", String(RATE_LIMIT_DOCS.limit))} {section.cacheNote}{" "}
        <Link href={rateLimitsDocsHref()} className="font-medium text-foreground underline-offset-4 hover:underline">
          {section.rateLimitLink}
        </Link>
      </DocsCallout>
    </section>
  );
}
