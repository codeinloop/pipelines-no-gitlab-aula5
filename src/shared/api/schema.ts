/**
 * Typed endpoint registry primitives for the public API — the single source
 * of truth consumed by BOTH the OpenAPI 3.1 assembler (`shared/api/openapi.ts`)
 * and the docs UI. Registry *entries* live in the owning module (they type
 * their examples against real DTOs, which shared/ cannot import); only the
 * generic types live here.
 *
 * `SchemaNode` is a strict subset of JSON Schema 2020-12 — exactly what the
 * lookup DTOs need — and embeds verbatim into OpenAPI 3.1 (whose schemas ARE
 * JSON Schema 2020-12).
 *
 * Conventions (fixed, documented):
 * - Nullability is expressed with type arrays (`type: ["string", "null"]`,
 *   the 3.1 style). Never `anyOf`, never the OpenAPI 3.0 `nullable:` keyword.
 * - `description` is English — part of the developer contract emitted into
 *   the OpenAPI document.
 * - `descriptionKey` is a plain string key for the docs UI's per-locale
 *   content records (localized text lives in the module, keeping shared/
 *   free of internal imports). It is stripped from the OpenAPI output.
 */

import type { ProblemCode } from "./problem";

export type SchemaType = "string" | "number" | "integer" | "boolean" | "object" | "array" | "null";

export interface SchemaNode {
  /** Single type, or a type array for nullable fields (3.1 style). */
  readonly type?: SchemaType | readonly SchemaType[];
  /** English description — emitted into the OpenAPI document. */
  readonly description?: string;
  /** Docs-UI localization key. NOT emitted into the OpenAPI document. */
  readonly descriptionKey?: string;
  readonly enum?: readonly (string | number)[];
  readonly const?: string | number;
  readonly format?: "date-time" | "hostname" | "uri" | (string & {});
  readonly items?: SchemaNode;
  readonly properties?: Readonly<Record<string, SchemaNode>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
  readonly examples?: readonly unknown[];
}

export interface ApiParamDef {
  /** Wire name ("domain", "types") — never localized. */
  readonly name: string;
  readonly in: "path" | "query";
  readonly required: boolean;
  /** English description (OpenAPI contract). */
  readonly description: string;
  /** Key into the owning module's per-locale docs content. */
  readonly descriptionKey: string;
  readonly schema: SchemaNode;
  /**
   * Deserialized example per `schema` — a string for string params, an array
   * for comma-separated list params (the docs UI serializes with `join(",")`).
   */
  readonly example: unknown;
  /** OpenAPI serialization style. Comma-separated arrays = `form` + `explode: false`. */
  readonly style?: "form" | "simple";
  readonly explode?: boolean;
}

/** Structural mirror of the module cache policies (shared/ cannot import them). */
export interface ApiCachePolicy {
  readonly sMaxAge: number;
  readonly staleWhileRevalidate: number;
}

export interface ApiEndpointDef<TBody = unknown> {
  /** Stable endpoint key, e.g. "v1.dns" — doubles as the OpenAPI operationId. */
  readonly id: string;
  /** v1 is GET-only; widen the union when a mutating endpoint ships. */
  readonly method: "GET";
  /** OpenAPI template form, e.g. "/api/v1/dns/{domain}". */
  readonly pathTemplate: `/api/${string}`;
  readonly summary: string;
  /** English, markdown-capable — emitted into the OpenAPI document. */
  readonly description: string;
  readonly tags: readonly string[];
  readonly params: readonly ApiParamDef[];
  readonly successStatus: 200;
  /** English description of the 200 response. */
  readonly successDescription: string;
  readonly responseSchema: SchemaNode;
  /** Curated fixture, `satisfies`-typed against the real DTO at the definition site. */
  readonly responseExample: TBody;
  /** Refs into PROBLEM_CATALOG — each code carries its own HTTP status. */
  readonly errorCodes: readonly ProblemCode[];
  /** Reference to the module cache policy — docs "freshness" note + spec header docs. */
  readonly cache: ApiCachePolicy;
  readonly deprecated?: boolean;
  /** ISO date → future Sunset header + docs badge. */
  readonly sunsetAt?: string;
}

/** Identity helper that pins `responseExample` to the endpoint's DTO type. */
export function defineEndpoint<TBody>(def: ApiEndpointDef<TBody>): ApiEndpointDef<TBody> {
  return def;
}

/**
 * Structural validation of a value against a `SchemaNode` — keeps the curated
 * `responseExample` fixtures honest against their schemas without a validator
 * dependency. Checks type (incl. type arrays and `integer`), `const`, `enum`,
 * `required`, `properties`, `additionalProperties: false` and `items`.
 * `format` is deliberately annotation-only (as in JSON Schema by default).
 *
 * Returns human-readable violations; an empty array means the value conforms.
 */
export function getSchemaViolations(schema: SchemaNode, value: unknown, path = "$"): string[] {
  const violations: string[] = [];

  if (schema.const !== undefined && value !== schema.const) {
    violations.push(`${path}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
  }

  if (schema.enum !== undefined && !(schema.enum as readonly unknown[]).includes(value)) {
    violations.push(`${path}: ${JSON.stringify(value)} is not one of [${schema.enum.join(", ")}]`);
  }

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowed.some((type) => matchesType(type, value))) {
      violations.push(`${path}: expected type ${allowed.join(" | ")}, got ${describeValueType(value)}`);
      // Structural checks below assume the base type matched.
      return violations;
    }
  }

  if (schema.properties !== undefined && isPlainObject(value)) {
    for (const key of schema.required ?? []) {
      if (!(key in value)) violations.push(`${path}.${key}: required property is missing`);
    }
    for (const [key, propertyValue] of Object.entries(value)) {
      const propertySchema = schema.properties[key];
      if (propertySchema === undefined) {
        if (schema.additionalProperties === false) {
          violations.push(`${path}.${key}: additional property is not allowed`);
        }
        continue;
      }
      violations.push(...getSchemaViolations(propertySchema, propertyValue, `${path}.${key}`));
    }
  }

  if (schema.items !== undefined && Array.isArray(value)) {
    const itemSchema = schema.items;
    value.forEach((item, index) => {
      violations.push(...getSchemaViolations(itemSchema, item, `${path}[${index}]`));
    });
  }

  return violations;
}

function matchesType(type: SchemaType, value: unknown): boolean {
  switch (type) {
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "boolean":
      return typeof value === "boolean";
    case "null":
      return value === null;
    case "array":
      return Array.isArray(value);
    case "object":
      return isPlainObject(value);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describeValueType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}
