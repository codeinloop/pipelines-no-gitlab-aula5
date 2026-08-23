import { CopyButton } from "@/presentation/components/copy-button";
import { CodeBlock } from "@/presentation/components/docs/code-block";
import { StatusCodeBadge } from "@/presentation/components/docs/status-code-badge";
import { PROBLEM_CATALOG, problemTypeUri, type ProblemCode } from "@/shared/api/problem";
import type { Locale } from "@/shared/types/locale";

import { getApiDocsContent, getProblemWhen } from "./docs-content";

/**
 * Corpo problem+json de exemplo — montado a partir do PROBLEM_CATALOG (nunca
 * digitado à mão), com o mesmo shape que `problemResponse` emite.
 */
export function buildProblemExampleBody(
  code: ProblemCode,
  options: { instance: string; domain?: string }
): Record<string, unknown> {
  const def = PROBLEM_CATALOG[code];
  return {
    type: problemTypeUri(code),
    title: def.title,
    status: def.status,
    detail: def.defaultDetail,
    instance: options.instance,
    code,
    ...(options.domain !== undefined ? { domain: options.domain } : {}),
  };
}

/**
 * Seção de um problema documentado: badge de status + title (inglês — contrato
 * do desenvolvedor, locale-stable) + "quando acontece" localizado + corpo de
 * exemplo copiável. O id da seção É o code — as URIs `type` da API apontam
 * para `/tools/domain-tools#<code>`, então o anchor não pode divergir.
 */
export function ProblemExample({
  code,
  locale,
  instance,
  domain,
  headingLevel = "h3",
}: {
  code: ProblemCode;
  locale: Locale;
  instance: string;
  domain?: string;
  headingLevel?: "h2" | "h3" | "h4";
}) {
  const docs = getApiDocsContent(locale);
  const def = PROBLEM_CATALOG[code];
  const body = JSON.stringify(buildProblemExampleBody(code, { instance, domain }), null, 2);
  const Heading = headingLevel;

  return (
    <section id={code} className="scroll-mt-24 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusCodeBadge code={def.status} />
        <Heading className="text-base font-semibold text-foreground">
          <span className="font-mono">{code}</span>
          <span className="ml-2 font-sans font-normal text-muted-foreground">{def.title}</span>
        </Heading>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{getProblemWhen(locale, code)}</p>
      <CodeBlock
        code={body}
        lang="json"
        actions={<CopyButton value={body} label={docs.copyLabel} copiedLabel={docs.copiedLabel} />}
      />
    </section>
  );
}
