import type { SchemaNode } from "@/shared/api/schema";
import { cn } from "@/presentation/lib/utils";

import { resolveFieldDescription, type DocsTableLabels, type EndpointDocContent } from "./docs-content";
import { EnumChips } from "./params-table";
import { formatSchemaType, schemaEnumValues } from "./schema-format";

interface SchemaRow {
  readonly name: string;
  readonly node: SchemaNode;
  readonly depth: number;
}

/** Achata o schema de resposta em linhas (campos aninhados indentados, ex.: records[].type). */
function flattenSchema(schema: SchemaNode, prefix = "", depth = 0): SchemaRow[] {
  const rows: SchemaRow[] = [];
  for (const [name, node] of Object.entries(schema.properties ?? {})) {
    rows.push({ name: prefix ? `${prefix}${name}` : name, node, depth });
    if (node.properties) {
      rows.push(...flattenSchema(node, "", depth + 1));
    } else if (node.items?.properties) {
      rows.push(...flattenSchema(node.items, "", depth + 1));
    }
  }
  return rows;
}

/**
 * Tabela do schema de resposta — anda o SchemaNode do registry; campos
 * aninhados indentados com tick, enums como chips mono, descrição localizada
 * via descriptionKey (fallback: description EN do contrato OpenAPI).
 */
export function SchemaTable({
  schema,
  content,
  labels,
}: {
  schema: SchemaNode;
  content: EndpointDocContent;
  labels: DocsTableLabels;
}) {
  const rows = flattenSchema(schema);

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <th scope="col" className="px-3 py-2 font-medium">{labels.field}</th>
            <th scope="col" className="px-3 py-2 font-medium">{labels.type}</th>
            <th scope="col" className="px-3 py-2 font-medium">{labels.description}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const enumValues = schemaEnumValues(row.node);
            return (
              <tr key={`${row.depth}-${row.name}-${index}`} className="border-b border-border/40 align-top last:border-b-0">
                <td className={cn("px-3 py-2", row.depth > 0 && "pl-6")}>
                  {row.depth > 0 ? (
                    <span aria-hidden="true" className="mr-1.5 text-muted-foreground/70">
                      └
                    </span>
                  ) : null}
                  <span className="break-all font-mono text-xs font-semibold text-foreground">{row.name}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">
                  {formatSchemaType(row.node)}
                </td>
                <td className="min-w-56 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
                  {resolveFieldDescription(content, row.node.descriptionKey, row.node.description)}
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
