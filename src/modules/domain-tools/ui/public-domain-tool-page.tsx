import type { Locale } from "@/shared/types/locale";
import type {
  DnsLookupResult,
  DomainExpirationResult,
  RegistrarLookupResult,
  WhoisLookupResult,
} from "../domain/lookup-types";
import { getDomainToolResultsContent, type PublicDomainToolContent } from "./public-tool-content";
import { DomainToolClient } from "./domain-tool-client";

type ToolResult = DnsLookupResult | WhoisLookupResult | RegistrarLookupResult | DomainExpirationResult;

export function PublicDomainToolPage({
  content,
  locale,
  routeBasePath,
  initialDomain,
  initialResult,
}: {
  content: PublicDomainToolContent;
  locale: Locale;
  routeBasePath: string;
  initialDomain?: string;
  initialResult?: ToolResult | null;
}) {
  return (
    <>
      <div className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{content.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{content.description}</p>
      </div>
      <DomainToolClient
        content={content}
        results={getDomainToolResultsContent(locale)}
        locale={locale}
        routeBasePath={routeBasePath}
        initialDomain={initialDomain}
        initialResult={initialResult}
      />
    </>
  );
}
