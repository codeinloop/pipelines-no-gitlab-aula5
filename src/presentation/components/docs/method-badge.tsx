import { cn } from "@/presentation/lib/utils";

/**
 * Pill de método HTTP — mesma receita visual do StatusBadge dos resultados:
 * GET usa o triple emerald (leitura segura); métodos mutantes futuros ganham
 * amber/destructive.
 */
export function MethodBadge({ method, className }: { method: string; className?: string }) {
  const upper = method.toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center rounded-full border px-2.5 font-mono text-xs font-semibold uppercase",
        upper === "GET" && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        (upper === "POST" || upper === "PUT" || upper === "PATCH") &&
          "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        upper === "DELETE" && "border-destructive/30 bg-destructive/10 text-destructive",
        !["GET", "POST", "PUT", "PATCH", "DELETE"].includes(upper) &&
          "border-border bg-muted/40 text-muted-foreground",
        className
      )}
    >
      {upper}
    </span>
  );
}
