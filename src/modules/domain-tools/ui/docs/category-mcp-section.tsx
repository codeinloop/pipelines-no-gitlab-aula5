import { ArrowRight, Bot } from "lucide-react";

import { CopyButton } from "@/presentation/components/copy-button";
import { CodeBlock } from "@/presentation/components/docs/code-block";
import { DocsCallout } from "@/presentation/components/docs/docs-callout";
import { getAppUrl } from "@/shared/env";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/types/locale";

import { DOMAIN_TOOLS_MCP_TOOLS, MCP_TOOL_SLUGS, type McpToolName } from "../../mcp/tool-registry";
import { getApiDocsContent, getEndpointDocContent } from "./docs-content";
import { RATE_LIMIT_DOCS, rateLimitsDocsHref, toolApiSectionHref } from "./docs-routes";
import { buildMcpClaudeCodeSnippet, buildMcpJsonConfigSnippet, buildMcpUrl } from "./snippets";

/**
 * Subseção "MCP" da landing /tools/domain-tools (anchor `#mcp`), renderizada
 * dentro da DomainToolsApiSection: endpoint, como conectar cada cliente MCP e
 * a lista de tools — derivada do MESMO registry das tool definitions servidas
 * em runtime, então a doc nunca lista uma tool que não existe.
 */
export function DomainToolsMcpSection({ locale }: { locale: Locale }) {
  const docs = getApiDocsContent(locale);
  const section = docs.mcpSection;
  const base = getAppUrl();
  const endpointUrl = buildMcpUrl(base);
  const claudeCodeSnippet = buildMcpClaudeCodeSnippet(base);
  const jsonConfigSnippet = buildMcpJsonConfigSnippet(base);

  return (
    <div id="mcp" className="scroll-mt-24 space-y-4">
      <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Bot aria-hidden="true" className="size-4" />
        {section.heading}
      </h3>
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.intro}</p>

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{section.endpointLabel}:</span>
        <code className="break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{endpointUrl}</code>
        <CopyButton value={endpointUrl} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />
      </p>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-foreground">{section.configTitle}</h4>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.configIntro}</p>
        <CodeBlock
          code={claudeCodeSnippet}
          lang="bash"
          caption={section.claudeCodeCaption}
          actions={<CopyButton value={claudeCodeSnippet} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
        />
        <CodeBlock
          code={jsonConfigSnippet}
          lang="json"
          caption={section.jsonConfigCaption}
          actions={<CopyButton value={jsonConfigSnippet} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
        />
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-foreground">{section.toolsTitle}</h4>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{section.toolsIntro}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {DOMAIN_TOOLS_MCP_TOOLS.map((tool) => {
            const slug = MCP_TOOL_SLUGS[tool.name as McpToolName];
            const content = getEndpointDocContent(locale, slug);
            return (
              <li key={tool.name}>
                <Link
                  href={toolApiSectionHref(slug)}
                  className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-sm transition-colors hover:border-foreground/25"
                >
                  <span className="min-w-0">
                    <code className="font-mono text-xs font-semibold text-foreground">{tool.name}</code>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">{content.title}</span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <DocsCallout>{section.protocolNote}</DocsCallout>
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {section.limitsNote
          .replace("{rpm}", String(RATE_LIMIT_DOCS.limit))
          .replace("{window}", String(RATE_LIMIT_DOCS.windowSeconds))}{" "}
        <Link href={rateLimitsDocsHref()} className="font-medium text-foreground underline underline-offset-4 hover:no-underline">
          {section.limitsLink}
        </Link>
      </p>
    </div>
  );
}
