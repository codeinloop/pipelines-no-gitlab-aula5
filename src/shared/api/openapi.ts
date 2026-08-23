/**
 * OpenAPI 3.1.1 assembly — a pure function from the typed endpoint registry
 * (`ApiEndpointDef[]` + PROBLEM_CATALOG) to the document served at
 * `/api/openapi.json`. Hand-assembled, zero runtime dependencies (project law).
 *
 * Output conventions:
 * - `SchemaNode` embeds as-is (it IS a JSON Schema 2020-12 subset), with the
 *   docs-UI-only `descriptionKey` stripped;
 * - every error response references the shared `#/components/schemas/Problem`
 *   component (RFC 9457 + `code`/`domain` extensions) and per-code examples
 *   under `#/components/examples/problem_<code>`;
 * - draft-ietf-httpapi-ratelimit-headers-11 response headers are documented
 *   via `#/components/headers/*` on every response;
 * - v1 is anonymous: no global `security` requirement; `securitySchemes` are
 *   declared as reserved placeholders for future API keys.
 */

import { PROBLEM_CATALOG, PROBLEM_CONTENT_TYPE, type ProblemCode } from "./problem";
import type { ApiEndpointDef, SchemaNode } from "./schema";

export const OPENAPI_VERSION = "3.1.1";

/** Version of the API contract described by the document (not the app version). */
export const API_DOC_VERSION = "1.0.0";

const API_TITLE = "Codetools API";

const API_DESCRIPTION = [
  "Free, anonymous domain lookup API: DNS records, WHOIS registration data, registrar and expiration.",
  "",
  "- **No authentication.** All v1 endpoints are anonymous; no API key is required. The security schemes below are reserved for future use.",
  "- **Success bodies** are `application/json` and return the lookup result verbatim. An unregistered domain is a *successful* answer: HTTP 200 with `status: \"not_found\"` in the body — HTTP 404 strictly means \"no such API endpoint\".",
  "- **Errors** are RFC 9457 `application/problem+json` with the extension members `code` (stable machine key — match on it, never on `type`, `title` or `detail`) and, when a domain was parsed from the path, `domain`. New `code` values may be added; treat unknown codes generically by status class.",
  "- **Unmatched paths** under `/api/v1/` return `404 endpoint_not_found`; non-GET methods on real resources return `405 method_not_allowed` with an `Allow` header.",
  "- **Rate limiting**: every response carries a `RateLimit-Policy` header (IETF draft-ietf-httpapi-ratelimit-headers-11). When the limit is exceeded the API responds `429 rate_limited` with `Retry-After`. Upstream registry throttling is reported as `503 upstream_rate_limited` — never 429, which is reserved for the API's own limiter.",
  "- **IDN**: only ASCII/punycode domains are accepted — convert internationalized names to their `xn--` form first.",
  "- **Caching**: responses are CDN-cacheable (`Cache-Control` documented per operation); `checkedAt` reflects when the lookup actually ran. Cache lifetimes are not part of the compatibility contract.",
].join("\n");

export interface OpenApiTagDef {
  readonly name: string;
  readonly description?: string;
}

export interface OpenApiBuildInput {
  /** Canonical origin, e.g. https://codetools.example — no trailing slash. */
  readonly serverUrl: string;
  readonly endpoints: readonly ApiEndpointDef[];
  /** Optional tag descriptions; tags found on endpoints are added bare. */
  readonly tags?: readonly OpenApiTagDef[];
}

type JsonSchemaObject = Record<string, unknown>;

interface OpenApiRef {
  readonly $ref: string;
}

interface OpenApiExampleObject {
  readonly summary: string;
  readonly value: unknown;
}

interface OpenApiHeaderObject {
  readonly description: string;
  readonly schema: JsonSchemaObject;
  readonly example?: unknown;
}

interface OpenApiMediaTypeObject {
  readonly schema: JsonSchemaObject | OpenApiRef;
  readonly example?: unknown;
  readonly examples?: Readonly<Record<string, OpenApiRef>>;
}

interface OpenApiResponseObject {
  readonly description: string;
  readonly headers?: Readonly<Record<string, OpenApiRef>>;
  readonly content?: Readonly<Record<string, OpenApiMediaTypeObject>>;
}

interface OpenApiParameterObject {
  readonly name: string;
  readonly in: "path" | "query";
  readonly required: boolean;
  readonly description: string;
  readonly schema: JsonSchemaObject;
  readonly example?: unknown;
  readonly style?: string;
  readonly explode?: boolean;
}

interface OpenApiOperationObject {
  readonly operationId: string;
  readonly summary: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly deprecated?: boolean;
  readonly parameters: readonly OpenApiParameterObject[];
  readonly responses: Readonly<Record<string, OpenApiResponseObject>>;
}

export interface OpenApiDocument {
  readonly openapi: typeof OPENAPI_VERSION;
  readonly info: {
    readonly title: string;
    readonly version: string;
    readonly description: string;
  };
  readonly externalDocs: { readonly description: string; readonly url: string };
  readonly servers: readonly { readonly url: string }[];
  readonly tags: readonly OpenApiTagDef[];
  readonly paths: Readonly<Record<string, Readonly<Record<string, OpenApiOperationObject>>>>;
  readonly components: {
    readonly schemas: Readonly<Record<string, JsonSchemaObject>>;
    readonly examples: Readonly<Record<string, OpenApiExampleObject>>;
    readonly headers: Readonly<Record<string, OpenApiHeaderObject>>;
    readonly securitySchemes: Readonly<Record<string, JsonSchemaObject>>;
  };
}

export function buildOpenApiDocument(input: OpenApiBuildInput): OpenApiDocument {
  const paths: Record<string, Record<string, OpenApiOperationObject>> = {};
  for (const endpoint of input.endpoints) {
    const pathItem = (paths[endpoint.pathTemplate] ??= {});
    pathItem[endpoint.method.toLowerCase()] = buildOperation(endpoint);
  }

  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: API_TITLE,
      version: API_DOC_VERSION,
      description: API_DESCRIPTION,
    },
    externalDocs: {
      description: "Codetools API documentation",
      url: `${input.serverUrl}/tools/domain-tools#api`,
    },
    servers: [{ url: input.serverUrl }],
    tags: mergeTags(input),
    paths,
    components: {
      schemas: { Problem: buildProblemSchema() },
      examples: buildProblemExamples(input.serverUrl),
      headers: buildHeaderComponents(),
      securitySchemes: buildSecuritySchemes(),
    },
  };
}

/** SchemaNode → JSON Schema: verbatim, minus the docs-UI-only `descriptionKey`. */
export function toJsonSchema(node: SchemaNode): JsonSchemaObject {
  const out: JsonSchemaObject = {};
  if (node.type !== undefined) out.type = node.type;
  if (node.description !== undefined) out.description = node.description;
  if (node.enum !== undefined) out.enum = node.enum;
  if (node.const !== undefined) out.const = node.const;
  if (node.format !== undefined) out.format = node.format;
  if (node.items !== undefined) out.items = toJsonSchema(node.items);
  if (node.properties !== undefined) {
    out.properties = Object.fromEntries(
      Object.entries(node.properties).map(([key, property]) => [key, toJsonSchema(property)])
    );
  }
  if (node.required !== undefined) out.required = node.required;
  if (node.additionalProperties !== undefined) out.additionalProperties = node.additionalProperties;
  if (node.examples !== undefined) out.examples = node.examples;
  return out;
}

function buildOperation(endpoint: ApiEndpointDef): OpenApiOperationObject {
  const responses: Record<string, OpenApiResponseObject> = {
    [String(endpoint.successStatus)]: {
      description: endpoint.successDescription,
      headers: {
        "RateLimit-Policy": headerRef("RateLimitPolicy"),
        RateLimit: headerRef("RateLimit"),
      },
      content: {
        "application/json": {
          schema: toJsonSchema(endpoint.responseSchema),
          example: endpoint.responseExample,
        },
      },
    },
  };

  for (const [status, codes] of groupErrorCodesByStatus(endpoint.errorCodes)) {
    responses[String(status)] = buildProblemResponse(status, codes);
  }

  return {
    operationId: endpoint.id,
    summary: endpoint.summary,
    description: endpoint.description,
    tags: endpoint.tags,
    ...(endpoint.deprecated ? { deprecated: true } : {}),
    parameters: endpoint.params.map((param) => ({
      name: param.name,
      in: param.in,
      required: param.required,
      description: param.description,
      schema: toJsonSchema(param.schema),
      example: param.example,
      ...(param.style !== undefined ? { style: param.style } : {}),
      ...(param.explode !== undefined ? { explode: param.explode } : {}),
    })),
    responses,
  };
}

/** Multiple problem codes can share a status (e.g. both upstream 503s). */
function groupErrorCodesByStatus(codes: readonly ProblemCode[]): ReadonlyArray<[number, ProblemCode[]]> {
  const byStatus = new Map<number, ProblemCode[]>();
  for (const code of codes) {
    const status = PROBLEM_CATALOG[code].status;
    const bucket = byStatus.get(status) ?? [];
    bucket.push(code);
    byStatus.set(status, bucket);
  }
  return [...byStatus.entries()].sort(([a], [b]) => a - b);
}

function buildProblemResponse(status: number, codes: readonly ProblemCode[]): OpenApiResponseObject {
  const headers: Record<string, OpenApiRef> = {
    "RateLimit-Policy": headerRef("RateLimitPolicy"),
  };
  if (status === 429) {
    headers["Retry-After"] = headerRef("RetryAfter");
    headers.RateLimit = headerRef("RateLimit");
  }
  if (codes.includes("upstream_rate_limited")) {
    headers["Retry-After"] = headerRef("RetryAfter");
  }

  return {
    description: codes.map((code) => PROBLEM_CATALOG[code].title).join(" / "),
    headers,
    content: {
      [PROBLEM_CONTENT_TYPE]: {
        schema: { $ref: "#/components/schemas/Problem" },
        examples: Object.fromEntries(codes.map((code) => [code, exampleRef(code)])),
      },
    },
  };
}

function headerRef(name: string): OpenApiRef {
  return { $ref: `#/components/headers/${name}` };
}

function exampleRef(code: ProblemCode): OpenApiRef {
  return { $ref: `#/components/examples/${problemExampleKey(code)}` };
}

export function problemExampleKey(code: ProblemCode): string {
  return `problem_${code}`;
}

function buildProblemSchema(): JsonSchemaObject {
  const problemSchema: SchemaNode = {
    type: "object",
    description:
      "RFC 9457 Problem Details. Extension members: `code` (stable machine key — the contract's backbone) and `domain` (the domain parsed from the path, when available). Additional extension members may be added without notice.",
    required: ["type", "title", "status", "detail", "instance", "code"],
    properties: {
      type: {
        type: "string",
        format: "uri",
        description:
          "Dereferenceable URI of the error's documentation section. Varies per environment — match on `code` instead.",
      },
      title: {
        type: "string",
        description: "Human-readable summary of the problem type. Prose may be reworded — do not match on it.",
      },
      status: {
        type: "integer",
        description: "HTTP status code, duplicated from the response status line.",
      },
      detail: {
        type: "string",
        description: "Human-readable explanation specific to this occurrence. Never contains internals.",
      },
      instance: {
        type: "string",
        description: "The request path (path + query) that produced the problem.",
      },
      code: {
        type: "string",
        enum: Object.keys(PROBLEM_CATALOG),
        description:
          "Stable machine key identifying the error. New codes may be added (non-breaking); treat unknown codes generically by status class.",
      },
      domain: {
        type: "string",
        description:
          "Extension member: the domain parsed from the request path, when one was available. Absent on endpoint_not_found, method_not_allowed and internal_error.",
      },
    },
  };
  return toJsonSchema(problemSchema);
}

/**
 * Representative `instance`/`domain` per problem code — purely illustrative
 * example context (the catalog itself stays layout-free).
 */
const PROBLEM_EXAMPLE_CONTEXT: Readonly<Record<ProblemCode, { instance: string; domain?: string }>> = {
  validation_error: { instance: "/api/v1/dns/https%3A%2F%2Fexample.com", domain: "https://example.com" },
  unsupported_tld: { instance: "/api/v1/whois/example.zz", domain: "example.zz" },
  endpoint_not_found: { instance: "/api/v1/dnss/example.com" },
  method_not_allowed: { instance: "/api/v1/dns/example.com" },
  rate_limited: { instance: "/api/v1/dns/example.com" },
  upstream_rate_limited: { instance: "/api/v1/whois/example.com", domain: "example.com" },
  upstream_timeout: { instance: "/api/v1/expiration/example.com", domain: "example.com" },
  upstream_unavailable: { instance: "/api/v1/registrar/example.com", domain: "example.com" },
  internal_error: { instance: "/api/v1/dns/example.com" },
  invalid_api_key: { instance: "/api/v1/dns/example.com" },
};

function buildProblemExamples(serverUrl: string): Record<string, OpenApiExampleObject> {
  const examples: Record<string, OpenApiExampleObject> = {};
  for (const def of Object.values(PROBLEM_CATALOG)) {
    const context = PROBLEM_EXAMPLE_CONTEXT[def.code];
    examples[problemExampleKey(def.code)] = {
      summary: def.title,
      value: {
        type: `${serverUrl}/tools/domain-tools#${def.code}`,
        title: def.title,
        status: def.status,
        detail: def.defaultDetail,
        instance: context.instance,
        code: def.code,
        ...(context.domain !== undefined ? { domain: context.domain } : {}),
      },
    };
  }
  return examples;
}

function buildHeaderComponents(): Record<string, OpenApiHeaderObject> {
  return {
    RateLimitPolicy: {
      description:
        'Quota policy (IETF draft-ietf-httpapi-ratelimit-headers-11 structured form), e.g. `"anon";q=60;w=60` — 60 requests per 60-second window. Present on every response.',
      schema: { type: "string" },
      example: '"anon";q=60;w=60',
    },
    RateLimit: {
      description:
        'Current quota state, e.g. `"anon";r=42;t=17` — 42 requests remaining, window resets in 17 seconds. Only present when the API enforces the counter itself; deployments that delegate rate limiting to the edge omit it.',
      schema: { type: "string" },
      example: '"anon";r=42;t=17',
    },
    RetryAfter: {
      description: "Seconds to wait before retrying the request.",
      schema: { type: "string" },
      example: "30",
    },
  };
}

function buildSecuritySchemes(): Record<string, JsonSchemaObject> {
  const reservedNote =
    "Reserved for future API keys — all v1 endpoints are anonymous and require no credentials. If a token IS presented and is invalid, the API responds 401 invalid_api_key.";
  return {
    bearerAuth: {
      type: "http",
      scheme: "bearer",
      description: reservedNote,
    },
    apiKeyHeader: {
      type: "apiKey",
      in: "header",
      name: "X-API-Key",
      description: reservedNote,
    },
  };
}

function mergeTags(input: OpenApiBuildInput): OpenApiTagDef[] {
  const tags = new Map<string, OpenApiTagDef>();
  for (const tag of input.tags ?? []) {
    tags.set(tag.name, tag);
  }
  for (const endpoint of input.endpoints) {
    for (const name of endpoint.tags) {
      if (!tags.has(name)) tags.set(name, { name });
    }
  }
  return [...tags.values()];
}
