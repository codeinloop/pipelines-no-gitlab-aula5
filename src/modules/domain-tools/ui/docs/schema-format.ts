import type { SchemaNode } from "@/shared/api/schema";

/**
 * Rótulo de tipo locale-stable de um SchemaNode para as tabelas de docs:
 * `string | null`, `string (date-time)`, `object[]`, `"dns"` (const).
 */
export function formatSchemaType(node: SchemaNode): string {
  if (node.const !== undefined) {
    return typeof node.const === "string" ? `"${node.const}"` : String(node.const);
  }

  const types = node.type === undefined ? [] : Array.isArray(node.type) ? node.type : [node.type];
  const parts = types.map((type) => {
    if (type === "array") {
      const inner = node.items ? formatSchemaType(node.items) : "unknown";
      return inner.includes("|") || inner.includes(" ") ? `array<${inner}>` : `${inner}[]`;
    }
    if (type === "string" && node.format) return `string (${node.format})`;
    return type;
  });

  return parts.length > 0 ? parts.join(" | ") : "unknown";
}

/** Valores de enum a exibir como chips (enum direto ou enum dos items de um array). */
export function schemaEnumValues(node: SchemaNode): readonly (string | number)[] | undefined {
  return node.enum ?? (node.items ? node.items.enum : undefined);
}
