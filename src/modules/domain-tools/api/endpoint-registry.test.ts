import { describe, expect, test } from "bun:test";

import { buildOpenApiDocument } from "@/shared/api/openapi";
import { PROBLEM_CATALOG } from "@/shared/api/problem";
import { getSchemaViolations, type SchemaNode } from "@/shared/api/schema";

import { DNS_QUERY_TYPE_TOKENS, DOMAIN_TOOLS_V1_CACHE, DOMAIN_TOOLS_V1_PATHS } from "./endpoints";
import {
  DNS_V1_ENDPOINT,
  DOMAIN_TOOLS_API_TAG,
  DOMAIN_TOOLS_V1_ENDPOINTS,
  WHOIS_IP_RESPONSE_EXAMPLE,
  WHOIS_V1_ENDPOINT,
} from "./endpoint-registry";

describe("domain-tools v1 endpoint registry", () => {
  test("declares the four endpoints with unique ids and the canonical path templates", () => {
    expect(DOMAIN_TOOLS_V1_ENDPOINTS).toHaveLength(4);

    const ids = DOMAIN_TOOLS_V1_ENDPOINTS.map((endpoint) => endpoint.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toEqual(["v1.dns", "v1.whois", "v1.registrar", "v1.expiration"]);

    const paths = DOMAIN_TOOLS_V1_ENDPOINTS.map((endpoint) => endpoint.pathTemplate);
    expect(paths).toEqual([
      DOMAIN_TOOLS_V1_PATHS.dns,
      DOMAIN_TOOLS_V1_PATHS.whois,
      DOMAIN_TOOLS_V1_PATHS.registrar,
      DOMAIN_TOOLS_V1_PATHS.expiration,
    ]);
  });

  test("every response example validates structurally against its own schema", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      // Round-trip through JSON: the wire shape is what the schema describes.
      const wireBody: unknown = JSON.parse(JSON.stringify(endpoint.responseExample));
      const violations = getSchemaViolations(endpoint.responseSchema, wireBody);
      expect(violations, `${endpoint.id}: ${violations.join("; ")}`).toEqual([]);
    }
  });

  test("the whois IP fixture validates against the whois schema (ipNetwork populated, domain fields null)", () => {
    const wireBody: unknown = JSON.parse(JSON.stringify(WHOIS_IP_RESPONSE_EXAMPLE));
    const violations = getSchemaViolations(WHOIS_V1_ENDPOINT.responseSchema, wireBody);
    expect(violations, violations.join("; ")).toEqual([]);
    expect(WHOIS_IP_RESPONSE_EXAMPLE.ipNetwork).not.toBeNull();
    expect(WHOIS_IP_RESPONSE_EXAMPLE.registrar).toBeNull();
  });

  test("every error code refs an entry in PROBLEM_CATALOG", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      expect(endpoint.errorCodes.length).toBeGreaterThan(0);
      for (const code of endpoint.errorCodes) {
        expect(PROBLEM_CATALOG[code], `${endpoint.id}: unknown error code ${code}`).toBeDefined();
      }
    }
  });

  test("all lookups share the common error surface (validation, TLD, both rate limits, upstream, internal)", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      expect(new Set(endpoint.errorCodes)).toEqual(
        new Set([
          "validation_error",
          "unsupported_tld",
          "rate_limited",
          "upstream_rate_limited",
          "upstream_timeout",
          "upstream_unavailable",
          "internal_error",
        ])
      );
    }
  });

  test("every param has a non-empty descriptionKey, description and example", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      for (const param of endpoint.params) {
        expect(param.descriptionKey.length, `${endpoint.id}/${param.name}`).toBeGreaterThan(0);
        expect(param.description.length, `${endpoint.id}/${param.name}`).toBeGreaterThan(0);
        expect(param.example, `${endpoint.id}/${param.name}`).toBeDefined();
      }
    }
  });

  test("path template placeholders match the declared path params exactly", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      const placeholders = [...endpoint.pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
      const pathParams = endpoint.params
        .filter((param) => param.in === "path")
        .map((param) => param.name)
        .sort();
      expect(placeholders, endpoint.id).toEqual(pathParams);
      for (const param of endpoint.params.filter((p) => p.in === "path")) {
        expect(param.required, `${endpoint.id}/${param.name}: path params must be required`).toBe(true);
      }
    }
  });

  test("every schema property carries English description and docs descriptionKey", () => {
    for (const endpoint of DOMAIN_TOOLS_V1_ENDPOINTS) {
      for (const [path, node] of walkProperties(endpoint.responseSchema, "$")) {
        expect(node.description ?? "", `${endpoint.id} ${path}: missing description`).not.toBe("");
        expect(node.descriptionKey ?? "", `${endpoint.id} ${path}: missing descriptionKey`).not.toBe("");
      }
    }
  });

  test("cache policies reference the shared v1 cache config", () => {
    expect(DOMAIN_TOOLS_V1_ENDPOINTS.map((endpoint) => endpoint.cache)).toEqual([
      DOMAIN_TOOLS_V1_CACHE.dns,
      DOMAIN_TOOLS_V1_CACHE.whois,
      DOMAIN_TOOLS_V1_CACHE.registrar,
      DOMAIN_TOOLS_V1_CACHE.expiration,
    ]);
  });

  test("the dns ?types= param enumerates exactly the accepted tokens", () => {
    const typesParam = DNS_V1_ENDPOINT.params.find((param) => param.name === "types");
    expect(typesParam).toBeDefined();
    expect(typesParam?.in).toBe("query");
    expect(typesParam?.required).toBe(false);
    expect(typesParam?.style).toBe("form");
    expect(typesParam?.explode).toBe(false);
    expect(typesParam?.schema.items?.enum).toEqual(DNS_QUERY_TYPE_TOKENS);
  });

  test("the assembled OpenAPI document exposes the four paths and resolvable refs", () => {
    const doc = buildOpenApiDocument({
      serverUrl: "https://codetools.test",
      endpoints: DOMAIN_TOOLS_V1_ENDPOINTS,
      tags: [DOMAIN_TOOLS_API_TAG],
    });

    expect(Object.keys(doc.paths).sort()).toEqual([
      "/api/v1/dns/{domain}",
      "/api/v1/expiration/{domain}",
      "/api/v1/registrar/{domain}",
      "/api/v1/whois/{domain}",
    ]);
    expect(doc.tags).toContainEqual({ name: "Domain tools", description: DOMAIN_TOOLS_API_TAG.description });

    for (const ref of collectRefs(doc)) {
      expect(resolveRef(doc, ref), `unresolved $ref ${ref}`).toBeDefined();
    }
  });
});

/** Yields every property SchemaNode (recursing into properties and items). */
function walkProperties(schema: SchemaNode, path: string): Array<[string, SchemaNode]> {
  const out: Array<[string, SchemaNode]> = [];
  for (const [name, node] of Object.entries(schema.properties ?? {})) {
    out.push([`${path}.${name}`, node]);
    out.push(...walkProperties(node, `${path}.${name}`));
    if (node.items) out.push(...walkProperties(node.items, `${path}.${name}[]`));
  }
  if (schema.items) out.push(...walkProperties(schema.items, `${path}[]`));
  return out;
}

function collectRefs(node: unknown, acc: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, acc);
    return acc;
  }
  if (typeof node === "object" && node !== null) {
    for (const [key, value] of Object.entries(node)) {
      if (key === "$ref" && typeof value === "string") acc.push(value);
      else collectRefs(value, acc);
    }
  }
  return acc;
}

function resolveRef(doc: unknown, ref: string): unknown {
  if (!ref.startsWith("#/")) return undefined;
  return ref
    .slice(2)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((node, segment) => {
      if (typeof node !== "object" || node === null) return undefined;
      return (node as Record<string, unknown>)[segment];
    }, doc);
}
