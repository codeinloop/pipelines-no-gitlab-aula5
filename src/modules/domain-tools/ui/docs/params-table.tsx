import type { ApiParamDef } from "@/shared/api/schema";

import { resolveFieldDescription, type DocsTableLabels, type EndpointDocContent } from "./docs-content";
import { formatSchemaType, schemaEnumValues } from "./schema-format";

/**
 * Tabela de parâmetros da requisição — mesma receita visual da tabela de
 * resultados DNS. Nome/tipo/enum são locale-stable (registry); a descrição é
 * a prosa localizada resolvida por descriptionKey.
 */
export function ParamsTable({
  params,
  content,
  labels,
}: {
  params: readonly ApiParamDef[];
  content: EndpointDocContent;
  labels: DocsTableLabels;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <th scope="col" className="px-3 py-2 font-medium">{labels.name}</th>
            <th scope="col" className="px-3 py-2 font-medium">{labels.type}</th>
            <th scope="col" className="px-3 py-2 font-medium">{labels.required}</th>
            <th scope="col" className="px-3 py-2 font-medium">{labels.description}</th>
          </tr>
        </thead>
        <tbody>
          {params.map((param) => {
            const enumValues = schemaEnumValues(param.schema);
            return (
              <tr key={`${param.in}-${param.name}`} className="border-b border-border/40 align-top last:border-b-0">
                <td className="px-3 py-2">
                  <span className="font-mono text-xs font-semibold text-foreground">{param.name}</span>
                  <span className="ml-2 rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {param.in}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">
                  {formatSchemaType(param.schema)}
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {param.required ? labels.requiredYes : labels.requiredNo}
                </td>
                <td className="min-w-56 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
                  {resolveFieldDescription(content, param.descriptionKey, param.description)}
                  {enumValues ? <EnumChips values={enumValues} /> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function EnumChips({ values }: { values: readonly (string | number)[] }) {
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {values.map((value) => (
        <span
          key={String(value)}
          className="rounded-md border border-border bg-muted/30 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
        >
          {String(value)}
        </span>
      ))}
    </span>
  );
}
