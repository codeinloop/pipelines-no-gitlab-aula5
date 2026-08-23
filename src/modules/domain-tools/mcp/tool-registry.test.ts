import { describe, expect, test } from "bun:test";

import { DNS_QUERY_TYPE_TOKENS } from "../api/endpoints";
import { DOMAIN_TOOLS_MCP_TOOLS, isMcpToolName, MCP_TOOL_SLUGS } from "./tool-registry";

describe("domain-tools MCP tool registry", () => {
  test("exposes the four lookup tools with stable wire names", () => {
    expect(DOMAIN_TOOLS_MCP_TOOLS.map((tool) => tool.name)).toEqual([
      "dns_lookup",
      "whois_lookup",
      "registrar_lookup",
      "domain_expiration",
    ]);
  });

  test("every tool requires the domain argument and rejects unknown ones", () => {
    for (const tool of DOMAIN_TOOLS_MCP_TOOLS) {
      expect(tool.inputSchema.required).toEqual(["domain"]);
      expect(tool.inputSchema.additionalProperties).toBe(false);

      const properties = tool.inputSchema.properties as Record<string, { type?: unknown }>;
      expect(properties.domain.type).toBe("string");
    }
  });

  test("dns_lookup accepts the optional types filter with the v1 token vocabulary", () => {
    const dns = DOMAIN_TOOLS_MCP_TOOLS.find((tool) => tool.name === "dns_lookup");
    const properties = dns?.inputSchema.properties as Record<string, { items?: { enum?: unknown } }>;

    expect(properties.types.items?.enum).toEqual([...DNS_QUERY_TYPE_TOKENS]);
  });

  test("tools carry description, output schema and read-only annotations", () => {
    for (const tool of DOMAIN_TOOLS_MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.outputSchema).toBeDefined();
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
  });

  test("docs-UI descriptionKey never leaks into the MCP wire format", () => {
    expect(JSON.stringify(DOMAIN_TOOLS_MCP_TOOLS)).not.toContain("descriptionKey");
  });

  test("every tool name maps to a public lookup slug", () => {
    for (const tool of DOMAIN_TOOLS_MCP_TOOLS) {
      expect(isMcpToolName(tool.name)).toBe(true);
    }
    expect(Object.keys(MCP_TOOL_SLUGS).sort()).toEqual(DOMAIN_TOOLS_MCP_TOOLS.map((tool) => tool.name).sort());
    expect(isMcpToolName("json_formatter")).toBe(false);
  });
});
