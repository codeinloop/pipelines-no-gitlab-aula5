import { describe, expect, test } from "bun:test";

import { getSchemaViolations, type SchemaNode } from "./schema";

describe("getSchemaViolations", () => {
  const recordSchema: SchemaNode = {
    type: "object",
    required: ["type", "value"],
    additionalProperties: false,
    properties: {
      type: { type: "string", enum: ["A", "MX"] },
      value: { type: "string" },
      priority: { type: "integer" },
    },
  };

  test("a conforming object yields no violations", () => {
    expect(getSchemaViolations(recordSchema, { type: "MX", value: "mail.example.com", priority: 10 })).toEqual([]);
  });

  test("optional properties may be absent", () => {
    expect(getSchemaViolations(recordSchema, { type: "A", value: "1.2.3.4" })).toEqual([]);
  });

  test("missing required properties are reported with their path", () => {
    const violations = getSchemaViolations(recordSchema, { type: "A" });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("$.value");
    expect(violations[0]).toContain("required");
  });

  test("additionalProperties: false rejects unknown keys", () => {
    const violations = getSchemaViolations(recordSchema, { type: "A", value: "1.2.3.4", ttl: 300 });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("$.ttl");
  });

  test("enum violations name the offending value", () => {
    const violations = getSchemaViolations(recordSchema, { type: "TXT", value: "x" });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('"TXT"');
  });

  test("const mismatches are reported", () => {
    const schema: SchemaNode = { type: "string", const: "dns" };
    expect(getSchemaViolations(schema, "rdap")).toHaveLength(1);
    expect(getSchemaViolations(schema, "dns")).toEqual([]);
  });

  test("integer accepts whole numbers only", () => {
    const schema: SchemaNode = { type: "integer" };
    expect(getSchemaViolations(schema, 36)).toEqual([]);
    expect(getSchemaViolations(schema, -3)).toEqual([]);
    expect(getSchemaViolations(schema, 1.5)).toHaveLength(1);
  });

  test("type arrays express nullability", () => {
    const schema: SchemaNode = { type: ["string", "null"] };
    expect(getSchemaViolations(schema, "Registrar Inc.")).toEqual([]);
    expect(getSchemaViolations(schema, null)).toEqual([]);
    expect(getSchemaViolations(schema, 42)).toHaveLength(1);
  });

  test("array items are validated with their index in the path", () => {
    const schema: SchemaNode = { type: "array", items: recordSchema };
    const violations = getSchemaViolations(schema, [
      { type: "A", value: "1.2.3.4" },
      { type: "A", value: 5 },
    ]);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("$[1].value");
  });

  test("nested structures report deep paths", () => {
    const schema: SchemaNode = {
      type: "object",
      required: ["records"],
      properties: { records: { type: "array", items: recordSchema } },
    };
    const violations = getSchemaViolations(schema, { records: [{ type: "MX", value: "m", priority: "10" }] });
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("$.records[0].priority");
  });

  test("a type mismatch short-circuits structural checks", () => {
    const violations = getSchemaViolations(recordSchema, "not an object");
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("expected type object");
  });
});
