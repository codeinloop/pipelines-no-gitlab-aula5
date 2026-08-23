import { cn } from "@/presentation/lib/utils";

/**
 * Pill de status HTTP: 2xx emerald, 3xx neutro, 4xx amber, 5xx destructive —
 * as mesmas triplas de cor do StatusBadge dos resultados das ferramentas.
 */
export function StatusCodeBadge({
  code,
  reason,
  className,
}: {
  code: number;
  reason?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center rounded-full border px-2.5 font-mono text-xs font-medium",
        code < 300 && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        code >= 300 && code < 400 && "border-border bg-muted/40 text-muted-foreground",
        code >= 400 && code < 500 && "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        code >= 500 && "border-destructive/30 bg-destructive/10 text-destructive",
        className
      )}
    >
      {code}
      {reason ? <span className="ml-1 font-sans font-normal">{reason}</span> : null}
    </span>
  );
}
