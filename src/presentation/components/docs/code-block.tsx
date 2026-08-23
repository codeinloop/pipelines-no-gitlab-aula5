import { cn } from "@/presentation/lib/utils";

/**
 * Bloco de código single-tone (sem highlighter — decisão v1: zero dependência,
 * zero custo de hydration). `data-lang` fica reservado para um highlighter
 * futuro. Slot `actions` (ex.: CopyButton) ancorado no canto superior direito.
 */
export function CodeBlock({
  code,
  lang,
  caption,
  actions,
  className,
}: {
  code: string;
  lang?: string;
  caption?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("group relative", className)}>
      <pre
        data-lang={lang}
        tabIndex={0}
        className="max-w-full overflow-x-auto rounded-lg border border-border bg-muted/30 p-4 font-mono text-[13px] leading-relaxed text-foreground"
      >
        <code>{code}</code>
      </pre>
      {actions ? <div className="absolute right-2 top-2">{actions}</div> : null}
      {caption ? <figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption> : null}
    </figure>
  );
}
