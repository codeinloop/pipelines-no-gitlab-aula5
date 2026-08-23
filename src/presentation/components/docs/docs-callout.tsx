import { cn } from "@/presentation/lib/utils";

/**
 * Callout de documentação — mesma receita do card de Warnings dos resultados
 * (`rounded-lg border bg-muted/20 p-3`); tone "warning" troca para o triple
 * amber já usado no restante do produto.
 */
export function DocsCallout({
  title,
  children,
  tone = "note",
  className,
}: {
  title?: string;
  children: React.ReactNode;
  tone?: "note" | "warning";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "space-y-1.5 rounded-lg border p-3",
        tone === "note" && "border-border bg-muted/20",
        tone === "warning" && "border-amber-500/30 bg-amber-500/10",
        className
      )}
    >
      {title ? (
        <h3
          className={cn(
            "text-sm font-medium",
            tone === "warning" ? "text-amber-700 dark:text-amber-300" : "text-foreground"
          )}
        >
          {title}
        </h3>
      ) : null}
      <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}
