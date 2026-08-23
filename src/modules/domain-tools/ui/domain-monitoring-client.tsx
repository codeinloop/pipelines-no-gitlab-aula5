"use client";

import { AlertTriangle, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";
import type { Locale } from "@/shared/types/locale";
import { validateDomain } from "../domain/domain-name";
import type { MonitoredDomain } from "../domain/monitoring";
import { localizeValidationMessage, localizeValidationReason } from "./lookup-messages";
import type { MonitoringContent } from "./monitoring-content";

type AddDomainResponse = {
  readonly domain?: MonitoredDomain;
  readonly message?: string;
};

export function DomainMonitoringClient({
  initialDomains,
  content,
  locale,
}: {
  initialDomains: ReadonlyArray<MonitoredDomain>;
  content: MonitoringContent;
  locale: Locale;
}) {
  const [domains, setDomains] = useState<ReadonlyArray<MonitoredDomain>>(initialDomains);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const validation = validateDomain(input);
    if (!validation.ok) {
      setError(localizeValidationReason(validation.code, locale));
      return;
    }

    setIsAdding(true);
    try {
      const response = await fetch("/api/domain-tools/monitoring/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: validation.domain }),
      });
      const payload = (await response.json()) as AddDomainResponse;

      if (!response.ok || !payload.domain) {
        // A API legada responde em inglês; razões de validação conhecidas são
        // traduzidas na borda, o resto cai na mensagem original.
        setError(payload.message ? localizeValidationMessage(payload.message, locale) : content.errors.addFailed);
        return;
      }

      setDomains((current) => [payload.domain!, ...current.filter((domain) => domain.id !== payload.domain!.id)]);
      setInput("");
    } catch {
      setError(content.errors.addRetry);
    } finally {
      setIsAdding(false);
    }
  }

  async function removeDomain(id: string) {
    setRemovingId(id);
    setError(null);

    try {
      const response = await fetch(`/api/domain-tools/monitoring/domains/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError(content.errors.removeFailed);
        return;
      }

      setDomains((current) => current.filter((domain) => domain.id !== id));
    } catch {
      setError(content.errors.removeRetry);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-xl border border-primary/20 bg-primary/5 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">{content.emailEnabledTitle}</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{content.emailEnabledDescription}</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-2">
            <label htmlFor="monitor-domain" className="text-sm font-medium text-foreground">
              {content.inputLabel}
            </label>
            <input
              id="monitor-domain"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={content.inputPlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          <Button type="submit" size="lg" disabled={isAdding}>
            {isAdding ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Plus aria-hidden="true" className="size-4" />}
            {content.addDomain}
          </Button>
        </form>

        {error ? (
          <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
      </section>

      {domains.length === 0 ? (
        <EmptyMonitoringState content={content} />
      ) : (
        <DomainCards domains={domains} content={content} locale={locale} removingId={removingId} onRemove={removeDomain} />
      )}
    </div>
  );
}

function EmptyMonitoringState({ content }: { content: MonitoringContent }) {
  return (
    <section className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      <div className="flex size-12 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="size-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">{content.emptyTitle}</h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{content.emptyDescription}</p>
      </div>
    </section>
  );
}

function DomainCards({
  domains,
  content,
  locale,
  removingId,
  onRemove,
}: {
  domains: ReadonlyArray<MonitoredDomain>;
  content: MonitoringContent;
  locale: Locale;
  removingId: string | null;
  onRemove: (id: string) => Promise<void>;
}) {
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {domains.map((domain) => (
        <article key={domain.id} className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-mono text-base font-semibold text-foreground">{domain.domain}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {content.lastChecked}: {formatDate(domain.lastCheckedAt, locale, content.unavailable)}
              </p>
            </div>
            <StatusBadge state={domain.currentState} content={content} />
          </div>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <Metric label={content.registrar} value={domain.registrar ?? content.unavailable} />
            <Metric label={content.expiration} value={formatDate(domain.expirationDate, locale, content.unavailable)} />
            <Metric label={content.daysLeft} value={domain.daysUntilExpiration === null ? content.unavailable : String(domain.daysUntilExpiration)} />
            <Metric label={content.nameservers} value={domain.nameservers.length > 0 ? domain.nameservers.join(", ") : content.unavailable} mono />
          </dl>

          {domain.lastError ? (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {domain.lastError}
            </div>
          ) : null}

          <div className="mt-5 flex justify-end">
            <Button type="button" variant="destructive" disabled={removingId === domain.id} onClick={() => onRemove(domain.id)}>
              {removingId === domain.id ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Trash2 aria-hidden="true" className="size-4" />}
              {content.remove}
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}

function Metric({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3">
      <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 break-words text-sm font-medium text-foreground", mono && "font-mono text-xs")}>{value}</dd>
    </div>
  );
}

function StatusBadge({ state, content }: { state: MonitoredDomain["currentState"]; content: MonitoringContent }) {
  return (
    <span
      aria-label={`${content.status}: ${content.states[state]}`}
      className={cn(
        "inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-medium",
        state === "ok" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        state === "warning" && "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        state === "error" && "border-destructive/30 bg-destructive/10 text-destructive"
      )}
    >
      {content.states[state]}
    </span>
  );
}

// timeZone fixo em UTC: evita hydration mismatch (server UTC × browser local)
// e mantém a semântica das datas de registro, que já são UTC.
function formatDate(value: string | null, locale: Locale, unavailable: string): string {
  if (!value) return unavailable;
  return new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}
