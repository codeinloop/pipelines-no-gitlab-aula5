"use client";

import { AlertTriangle, Loader2, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { CopyButton } from "@/presentation/components/copy-button";
import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";
import type { Locale } from "@/shared/types/locale";
import { classifyLookupTarget, isIpTarget } from "../domain/lookup-target";
import type {
  DnsLookupResult,
  DnsRecord,
  DomainExpirationResult,
  DomainIssue,
  DomainLookupStatus,
  RegistrantContact,
  RegistrarLookupResult,
  WhoisLookupResult,
} from "../domain/lookup-types";
import { localizeDomainWarning, localizeValidationReason } from "./lookup-messages";
import type { DomainToolResultsContent, PublicDomainToolContent } from "./public-tool-content";

type ToolResult = DnsLookupResult | WhoisLookupResult | RegistrarLookupResult | DomainExpirationResult;

export function DomainToolClient({
  content,
  results,
  locale,
  routeBasePath,
  initialDomain = "",
  initialResult = null,
}: {
  content: PublicDomainToolContent;
  results: DomainToolResultsContent;
  locale: Locale;
  routeBasePath: string;
  initialDomain?: string;
  initialResult?: ToolResult | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [domain, setDomain] = useState(initialDomain);
  const [result] = useState<ToolResult | null>(initialResult);
  const [error, setError] = useState<string | null>(null);
  // Loading derivado da transição do router: reseta sozinho quando a navegação
  // termina (ou falha). O estado manual anterior ficava preso em true quando o
  // destino era a URL ATUAL — router.push pra mesma rota é no-op no App Router
  // e o spinner "Consultando..." nunca saía da tela.
  const [isLoading, startTransition] = useTransition();
  const inputId = `${content.slug}-domain`;
  const errorId = `${content.slug}-domain-error`;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const classified = classifyLookupTarget(domain);
    if (!classified.ok) {
      setError(localizeValidationReason(classified.code, locale));
      return;
    }

    // Registrar/expiração não se aplicam a IPs — avisa antes do round-trip.
    if (isIpTarget(classified.target) && (content.kind === "registrar" || content.kind === "expiration")) {
      setError(localizeValidationReason("ip_not_applicable", locale));
      return;
    }

    const target = `${routeBasePath}/${encodeURIComponent(classified.target.value)}`;
    startTransition(() => {
      if (target === pathname) {
        // Mesmo domínio da URL atual: re-executa o lookup server-side.
        router.refresh();
      } else {
        router.push(target);
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section className="h-fit rounded-xl border border-border bg-card p-6 shadow-sm">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={inputId} className="text-sm font-medium text-foreground">
              {content.inputLabel}
            </label>
            <input
              id={inputId}
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              placeholder={content.inputPlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
            />
          </div>

          {error ? (
            <div
              id={errorId}
              role="alert"
              className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <Button type="submit" size="lg" disabled={isLoading} className="w-full sm:w-auto">
            {isLoading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Search aria-hidden="true" className="size-4" />}
            {content.submitLabel}
          </Button>
        </form>

        <div className="mt-6 rounded-lg border border-border bg-muted/30 p-4">
          <h2 className="text-sm font-semibold text-foreground">{content.explanationTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{content.explanation}</p>
        </div>
      </section>

      <section aria-live="polite" className="min-h-80 rounded-xl border border-border bg-card p-6 shadow-sm">
        {isLoading ? (
          <LoadingState label={results.loading} />
        ) : result ? (
          result.status === "invalid" ? (
            <InvalidState result={result} results={results} locale={locale} />
          ) : (
            <ResultPanel result={result} content={content} results={results} locale={locale} />
          )
        ) : (
          <EmptyState content={content} />
        )}
      </section>
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" className="flex min-h-72 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
      <Loader2 aria-hidden="true" className="size-6 animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

function EmptyState({ content }: { content: PublicDomainToolContent }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="flex size-11 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-muted-foreground">
        <Search aria-hidden="true" className="size-5" />
      </div>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{content.emptyTitle}</h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{content.emptyDescription}</p>
      </div>
    </div>
  );
}

function InvalidState({
  result,
  results,
  locale,
}: {
  result: ToolResult;
  results: DomainToolResultsContent;
  locale: Locale;
}) {
  const firstWarning = result.warnings[0];
  return (
    <div className="flex min-h-72 flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="flex size-11 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTriangle aria-hidden="true" className="size-5" />
      </div>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{results.invalidTitle}</h2>
        <p className="max-w-sm break-all font-mono text-xs text-muted-foreground">{result.domain}</p>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          {firstWarning ? localizeDomainWarning(firstWarning, locale) : results.invalidDescription}
        </p>
      </div>
    </div>
  );
}

function ResultPanel({
  result,
  content,
  results,
  locale,
}: {
  result: ToolResult;
  content: PublicDomainToolContent;
  results: DomainToolResultsContent;
  locale: Locale;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-foreground">
            {results.resultsFor} <span className="font-mono">{result.domain}</span>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {results.checkedAtLabel}: {formatDate(result.checkedAt, locale, results.unavailable)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StatusBadge status={result.status} results={results} />
          <CopyButton value={JSON.stringify(result, null, 2)} label={content.copyLabel} copiedLabel={content.copiedLabel} />
        </div>
      </div>

      {content.kind === "dns" && isDnsResult(result) ? <DnsResult result={result} results={results} /> : null}
      {content.kind === "whois" && isWhoisResult(result) ? <WhoisResult result={result} results={results} locale={locale} /> : null}
      {content.kind === "registrar" && isRegistrarResult(result) ? <RegistrarResult result={result} results={results} locale={locale} /> : null}
      {content.kind === "expiration" && isExpirationResult(result) ? <ExpirationResult result={result} results={results} locale={locale} /> : null}

      <Warnings warnings={result.warnings} title={results.notesTitle} locale={locale} />
    </div>
  );
}

const DNS_TYPE_ORDER = ["A", "AAAA", "CNAME", "MX", "NS", "SOA", "TXT", "PTR"];

function DnsResult({ result, results }: { result: DnsLookupResult; results: DomainToolResultsContent }) {
  if (result.records.length === 0) {
    return <p className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">{results.noRecords}</p>;
  }

  const groups = groupDnsRecords(result.records);

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <th scope="col" className="w-20 px-3 py-2 font-medium">
              {results.table.type}
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              {results.table.value}
            </th>
          </tr>
        </thead>
        {groups.map(([type, records]) => (
          <tbody key={type} className="border-b border-border/60 last:border-b-0">
            {records.map((record, index) => (
              <tr key={`${type}-${record.value}-${index}`} className="border-b border-border/40 last:border-b-0">
                {index === 0 ? (
                  <th
                    scope="rowgroup"
                    rowSpan={records.length}
                    className="w-20 border-r border-border/40 px-3 py-2 text-left align-top font-mono text-xs font-semibold text-foreground"
                  >
                    {type}
                    {records.length > 1 ? (
                      <span className="ml-1 font-sans font-normal text-muted-foreground">({records.length})</span>
                    ) : null}
                  </th>
                ) : null}
                <td className="break-all px-3 py-2 font-mono text-xs text-muted-foreground">
                  {record.priority !== null && record.priority !== undefined ? (
                    <span className="mr-2 inline-flex items-center rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                      {results.table.priority} {record.priority}
                    </span>
                  ) : null}
                  {record.value}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function groupDnsRecords(records: ReadonlyArray<DnsRecord>): Array<[string, DnsRecord[]]> {
  const byType = new Map<string, DnsRecord[]>();
  for (const record of records) {
    const list = byType.get(record.type) ?? [];
    list.push(record);
    byType.set(record.type, list);
  }
  return [...byType.entries()].sort(([a], [b]) => {
    const ai = DNS_TYPE_ORDER.indexOf(a);
    const bi = DNS_TYPE_ORDER.indexOf(b);
    return (ai === -1 ? DNS_TYPE_ORDER.length : ai) - (bi === -1 ? DNS_TYPE_ORDER.length : bi);
  });
}

function WhoisResult({
  result,
  results,
  locale,
}: {
  result: WhoisLookupResult;
  results: DomainToolResultsContent;
  locale: Locale;
}) {
  // Alvo IP: mostra a alocação de rede em vez dos campos de registro de domínio.
  if (result.ipNetwork) {
    const ip = result.ipNetwork;
    const range =
      ip.startAddress && ip.endAddress ? `${ip.startAddress} – ${ip.endAddress}` : results.unavailable;

    return (
      <div className="space-y-4">
        <SummaryGrid
          items={[
            [results.ipNetwork.organization, ip.organization ?? results.unavailable],
            [results.ipNetwork.name, ip.name ?? results.unavailable],
            [results.ipNetwork.cidr, ip.cidr ?? results.unavailable],
            [results.ipNetwork.range, range],
            [results.ipNetwork.country, ip.country ?? results.unavailable],
            [results.ipNetwork.rir, ip.rir ? ip.rir.toUpperCase() : results.unavailable],
            [results.ipNetwork.handle, ip.handle ?? results.unavailable],
            [results.fields.checked, formatDate(result.checkedAt, locale, results.unavailable)],
          ]}
        />
        <TokenList title={results.fields.statuses} values={result.statuses} unavailable={results.unavailable} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SummaryGrid
        items={[
          [results.fields.registrar, result.registrar ?? results.unavailable],
          [results.fields.registrant, formatRegistrant(result.registrant) ?? results.unavailable],
          [results.fields.source, result.protocol.toUpperCase()],
          [results.fields.created, formatDate(result.createdAt, locale, results.unavailable)],
          [results.fields.updated, formatDate(result.updatedAt, locale, results.unavailable)],
          [results.fields.expires, formatDate(result.expiresAt, locale, results.unavailable)],
          [results.fields.checked, formatDate(result.checkedAt, locale, results.unavailable)],
        ]}
      />
      <TokenList title={results.fields.statuses} values={result.statuses} unavailable={results.unavailable} />
      <TokenList title={results.fields.nameservers} values={result.nameservers} unavailable={results.unavailable} mono />
    </div>
  );
}

function RegistrarResult({
  result,
  results,
  locale,
}: {
  result: RegistrarLookupResult;
  results: DomainToolResultsContent;
  locale: Locale;
}) {
  return (
    <SummaryGrid
      items={[
        [results.fields.registrar, result.registrar ?? results.unavailable],
        [results.fields.source, result.source.toUpperCase()],
        [results.fields.checked, formatDate(result.checkedAt, locale, results.unavailable)],
      ]}
    />
  );
}

function ExpirationResult({
  result,
  results,
  locale,
}: {
  result: DomainExpirationResult;
  results: DomainToolResultsContent;
  locale: Locale;
}) {
  return (
    <SummaryGrid
      items={[
        [results.fields.expires, formatDate(result.expiresAt, locale, results.unavailable)],
        [results.fields.daysLeft, result.daysUntilExpiration === null ? results.unavailable : String(result.daysUntilExpiration)],
        [results.fields.source, result.source.toUpperCase()],
        [results.fields.checked, formatDate(result.checkedAt, locale, results.unavailable)],
      ]}
    />
  );
}

function SummaryGrid({ items }: { items: ReadonlyArray<readonly [string, string]> }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-border bg-muted/20 p-3">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TokenList({
  title,
  values,
  unavailable,
  mono = false,
}: {
  title: string;
  values: ReadonlyArray<string>;
  unavailable: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {values.length === 0 ? (
        <p className="text-sm text-muted-foreground">{unavailable}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {values.map((value) => (
            <span
              key={value}
              className={cn("rounded-md border border-border bg-muted/30 px-2 py-1 text-xs text-muted-foreground", mono && "font-mono")}
            >
              {value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Warnings({
  warnings,
  title,
  locale,
}: {
  warnings: ReadonlyArray<DomainIssue>;
  title: string;
  locale: Locale;
}) {
  if (warnings.length === 0) return null;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <ul className="space-y-1 text-sm text-muted-foreground">
        {warnings.map((warning) => (
          <li key={`${warning.code}-${warning.message}`}>{localizeDomainWarning(warning, locale)}</li>
        ))}
      </ul>
    </div>
  );
}

function StatusBadge({ status, results }: { status: DomainLookupStatus; results: DomainToolResultsContent }) {
  const isOk = status === "ok";
  const isError = status === "invalid" || status === "unavailable" || status === "timeout" || status === "not_found";

  return (
    <span
      aria-label={`${results.statusLabel}: ${results.status[status]}`}
      className={cn(
        "inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-medium",
        isOk && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        isError && "border-destructive/30 bg-destructive/10 text-destructive",
        !isOk && !isError && "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      )}
    >
      {results.status[status]}
    </span>
  );
}

/** "Nome — Organização (País)", com as partes presentes; null quando o registry redigiu tudo. */
function formatRegistrant(registrant: RegistrantContact | null): string | null {
  if (!registrant) return null;

  const identity = [registrant.name, registrant.organization].filter(Boolean).join(" — ");
  if (identity && registrant.country) return `${identity} (${registrant.country})`;
  return identity || registrant.country;
}

function formatDate(value: string | null, locale: Locale, unavailable: string): string {
  if (!value) return unavailable;
  // timeZone FIXO: o server renderiza no fuso do container (UTC em prd) e o
  // browser hidrataria no fuso local — texto diferente = hydration error #418.
  // UTC explícito é determinístico e é o fuso nativo de dados WHOIS/DNS.
  return `${new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value))} UTC`;
}

function isDnsResult(result: ToolResult): result is DnsLookupResult {
  return "records" in result;
}

function isWhoisResult(result: ToolResult): result is WhoisLookupResult {
  return "nameservers" in result && "createdAt" in result;
}

function isRegistrarResult(result: ToolResult): result is RegistrarLookupResult {
  return "registrar" in result && "source" in result && !("expiresAt" in result);
}

function isExpirationResult(result: ToolResult): result is DomainExpirationResult {
  return "daysUntilExpiration" in result && "expiresAt" in result && !("domainStatuses" in result);
}
