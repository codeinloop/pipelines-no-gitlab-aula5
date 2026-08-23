import { describe, expect, test } from "bun:test";

import { API_DOC_VERSION, buildOpenApiDocument, toJsonSchema, type OpenApiDocument } from "./openapi";
import { PROBLEM_CATALOG, type ProblemCode } from "./problem";
import { defineEndpoint, type SchemaNode } from "./schema";

const ALL_PROBLEM_CODES = Object.keys(PROBLEM_CATALOG) as ProblemCode[];

interface PingBody {
  readonly pong: boolean;
  readonly note: string | null;
}

const pingSchema: SchemaNode = {
  type: "object",
  required: ["pong", "note"],
  additionalProperties: false,
  properties: {
    pong: { type: "boolean", description: "Always true.", descriptionKey: "pong" },
    note: { type: ["string", "null"], description: "Optional note.", descriptionKey: "note" },
  },
};

const pingEndpoint = defineEndpoint<PingBody>({
  id: "v1.ping",
  method: "GET",
  pathTemplate: "/api/v1/ping/{name}",
  summary: "Ping",
  description: "Test fixture endpoint.",
  tags: ["Fixtures"],
  params: [
    {
      name: "name",
      in: "path",
      required: true,
      description: "Who to ping.",
      descriptionKey: "params.name",
      schema: { type: "string" },
      example: "world",
    },
    {
      name: "modes",
      in: "query",
      required: false,
      description: "Comma-separated modes.",
      descriptionKey: "params.modes",
      schema: { type: "array", items: { type: "string", enum: ["fast", "slow"] } },
      example: ["fast"],
      style: "form",
      explode: false,
    },
  ],
  successStatus: 200,
  successDescription: "Pong.",
  responseSchema: pingSchema,
  responseExample: { pong: true, note: null } satisfies PingBody,
  // upstream_rate_limited + upstream_unavailable share status 503 on purpose.
  errorCodes: ["validation_error", "rate_limited", "upstream_rate_limited", "upstream_unavailable", "internal_error"],
  cache: { sMaxAge: 60, staleWhileRevalidate: 30 },
});

const echoEndpoint = defineEndpoint<PingBody>({
  ...pingEndpoint,
  id: "v1.echo",
  pathTemplate: "/api/v1/echo/{name}",
  summary: "Echo",
  errorCodes: ["validation_error", "internal_error"],
});

const SERVER_URL = "https://codetools.test";

function buildDoc(): OpenApiDocument {
  return buildOpenApiDocument({
    serverUrl: SERVER_URL,
    endpoints: [pingEndpoint, echoEndpoint],
    tags: [{ name: "Fixtures", description: "Test fixtures." }],
  });
}

describe("buildOpenApiDocument", () => {
  test("emits an OpenAPI 3.1.1 document with info, servers and external docs", () => {
    const doc = buildDoc();

    expect(doc.openapi).toBe("3.1.1");
    expect(doc.info.title).toBe("Codetools API");
    expect(doc.info.version).toBe(API_DOC_VERSION);
    expect(doc.info.description.length).toBeGreaterThan(0);
    expect(doc.servers).toEqual([{ url: SERVER_URL }]);
    expect(doc.externalDocs.url).toBe(`${SERVER_URL}/tools/domain-tools#api`);
  });

  test("declares one path per endpoint with unique operationIds", () => {
    const doc = buildDoc();

    expect(Object.keys(doc.paths).sort()).toEqual(["/api/v1/echo/{name}", "/api/v1/ping/{name}"]);
    const operationIds = Object.values(doc.paths).flatMap((item) =>
      Object.values(item).map((operation) => operation.operationId)
    );
    expect(operationIds.sort()).toEqual(["v1.echo", "v1.ping"]);
    expect(new Set(operationIds).size).toBe(operationIds.length);
  });

  test("emits parameters with serialization style and strips descriptionKey from schemas", () => {
    const doc = buildDoc();
    const operation = doc.paths["/api/v1/ping/{name}"].get;

    expect(operation.parameters).toHaveLength(2);
    const modes = operation.parameters[1];
    expect(modes.style).toBe("form");
    expect(modes.explode).toBe(false);
    expect(modes.example).toEqual(["fast"]);

    // descriptionKey is a docs-UI concern — it must never leak into the spec.
    expect(JSON.stringify(doc)).not.toContain("descriptionKey");
    // ...but the English descriptions do flow through.
    const responseSchema = operation.responses["200"].content?.["application/json"].schema as Record<string, unknown>;
    const properties = responseSchema.properties as Record<string, { description?: string }>;
    expect(properties.pong.description).toBe("Always true.");
  });

  test("the 200 response carries the example and the rate-limit headers", () => {
    const doc = buildDoc();
    const ok = doc.paths["/api/v1/ping/{name}"].get.responses["200"];

    expect(ok.content?.["application/json"].example).toEqual({ pong: true, note: null });
    expect(ok.headers?.["RateLimit-Policy"]).toEqual({ $ref: "#/components/headers/RateLimitPolicy" });
    expect(ok.headers?.RateLimit).toEqual({ $ref: "#/components/headers/RateLimit" });
  });

  test("error codes group by status: shared statuses become one response with one example per code", () => {
    const doc = buildDoc();
    const responses = doc.paths["/api/v1/ping/{name}"].get.responses;

    expect(Object.keys(responses).sort()).toEqual(["200", "400", "429", "500", "503"]);

    const serverBusy = responses["503"];
    expect(serverBusy.description).toBe("Registry rate limited / Upstream unavailable");
    const examples = serverBusy.content?.["application/problem+json"].examples;
    expect(Object.keys(examples ?? {}).sort()).toEqual(["upstream_rate_limited", "upstream_unavailable"]);
    // upstream_rate_limited carries a Retry-After hint.
    expect(serverBusy.headers?.["Retry-After"]).toEqual({ $ref: "#/components/headers/RetryAfter" });

    const tooMany = responses["429"];
    expect(tooMany.headers?.["Retry-After"]).toEqual({ $ref: "#/components/headers/RetryAfter" });
    expect(tooMany.content?.["application/problem+json"].schema).toEqual({ $ref: "#/components/schemas/Problem" });
  });

  test("the Problem component covers the full catalog code enum", () => {
    const doc = buildDoc();
    const problem = doc.components.schemas.Problem;
    const properties = problem.properties as Record<string, { enum?: string[] }>;

    expect((problem.required as string[]).sort()).toEqual(["code", "detail", "instance", "status", "title", "type"]);
    expect(properties.code.enum?.sort()).toEqual([...ALL_PROBLEM_CODES].sort());
  });

  test("components.examples has one problem+json body per catalog code, built on the server URL", () => {
    const doc = buildDoc();

    for (const code of ALL_PROBLEM_CODES) {
      const example = doc.components.examples[`problem_${code}`];
      expect(example).toBeDefined();
      const value = example.value as Record<string, unknown>;
      expect(value.code).toBe(code);
      expect(value.status).toBe(PROBLEM_CATALOG[code].status);
      expect(value.type).toBe(`${SERVER_URL}/tools/domain-tools#${code}`);
      expect(typeof value.instance).toBe("string");
    }
  });

  test("every $ref resolves within the document", () => {
    const doc = buildDoc();
    const refs = collectRefs(doc);

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(resolveRef(doc, ref)).toBeDefined();
    }
  });

  test("documents anonymous access: reserved security schemes, no global requirement", () => {
    const doc = buildDoc();

    expect(doc.components.securitySchemes.bearerAuth).toMatchObject({ type: "http", scheme: "bearer" });
    expect(doc.components.securitySchemes.apiKeyHeader).toMatchObject({
      type: "apiKey",
      in: "header",
      name: "X-API-Key",
    });
    expect("security" in doc).toBe(false);
  });

  test("tags merge configured descriptions with tags found on endpoints", () => {
    const doc = buildDoc();
    expect(doc.tags).toEqual([{ name: "Fixtures", description: "Test fixtures." }]);
  });
});

describe("toJsonSchema", () => {
  test("preserves the JSON Schema keywords and drops only descriptionKey", () => {
    const node: SchemaNode = {
      type: ["string", "null"],
      description: "desc",
      descriptionKey: "key",
      format: "date-time",
      examples: ["2026-07-08T12:34:56.789Z"],
    };
    expect(toJsonSchema(node)).toEqual({
      type: ["string", "null"],
      description: "desc",
      format: "date-time",
      examples: ["2026-07-08T12:34:56.789Z"],
    });
  });
});

/** Collects every `$ref` string anywhere in the document. */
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

/** Resolves a local JSON pointer ref (`#/components/...`) against the document. */
function resolveRef(doc: unknown, ref: string): unknown {
  expect(ref.startsWith("#/")).toBe(true);
  return ref
    .slice(2)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((node, segment) => {
      if (typeof node !== "object" || node === null) return undefined;
      return (node as Record<string, unknown>)[segment];
    }, doc);
}
