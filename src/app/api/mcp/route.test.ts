import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { setRateLimiterForTests } from "@/infra/rate-limit/rate-limiter-factory";
import type { DomainLookupService } from "@/modules/domain-tools/application/domain-lookup-service";
import type { DnsLookupResult, WhoisLookupResult } from "@/modules/domain-tools/domain/lookup-types";
import { setDomainLookupServiceForTests } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { GET, POST } from "./route";

describe("POST /api/mcp", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = "https://codetools.test";
    delete process.env.RATE_LIMIT_BACKEND;
    setRateLimiterForTests(null);
  });

  afterEach(() => {
    setDomainLookupServiceForTests(null);
    setRateLimiterForTests(null);
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("initialize echoes a supported protocol version and describes the server", async () => {
    const response = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.protocolVersion).toBe("2025-03-26");
    expect(body.result.serverInfo.name).toBe("codetools");
    expect(body.result.capabilities.tools).toEqual({ listChanged: false });
    expect(typeof body.result.instructions).toBe("string");
  });

  test("initialize falls back to the latest version when the requested one is unknown", async () => {
    const response = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } });
    const body = await response.json();

    expect(body.result.protocolVersion).toBe("2025-06-18");
  });

  test("notifications are acknowledged with 202 and no body", async () => {
    const response = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" });

    expect(response.status).toBe(202);
    expect(await response.text()).toBe("");
  });

  test("tools/list returns the four domain tools with schemas", async () => {
    const response = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const body = await response.json();

    const names = body.result.tools.map((tool: { name: string }) => tool.name);
    expect(names).toEqual(["dns_lookup", "whois_lookup", "registrar_lookup", "domain_expiration"]);
    for (const tool of body.result.tools) {
      expect(tool.inputSchema.required).toEqual(["domain"]);
      expect(tool.outputSchema).toBeDefined();
    }
  });

  test("tools/call returns the lookup DTO as structuredContent on success", async () => {
    const result = whoisResult();
    stubService({ whois: { lookup: async () => result } });

    const response = await rpc(toolCall(3, "whois_lookup", { domain: "example.com" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.isError).toBeUndefined();
    expect(body.result.structuredContent).toEqual(JSON.parse(JSON.stringify(result)));
    expect(JSON.parse(body.result.content[0].text)).toEqual(body.result.structuredContent);
  });

  test("tools/call dns_lookup applies the types filter before answering", async () => {
    stubService({ dns: { lookup: async () => dnsResult() } });

    const response = await rpc(toolCall(4, "dns_lookup", { domain: "example.com", types: ["a"] }));
    const body = await response.json();

    const records = body.result.structuredContent.records as ReadonlyArray<{ type: string }>;
    expect(records.map((record) => record.type)).toEqual(["A"]);
  });

  test("a failed lookup is a tool result with isError, not a protocol error", async () => {
    stubService({ whois: { lookup: async () => whoisResult({ status: "timeout" }) } });

    const response = await rpc(toolCall(5, "whois_lookup", { domain: "example.com" }));
    const body = await response.json();

    expect(body.error).toBeUndefined();
    expect(body.result.isError).toBe(true);
    expect(body.result.structuredContent.status).toBe("timeout");
  });

  test("missing domain argument maps to JSON-RPC invalid_params", async () => {
    const response = await rpc(toolCall(6, "whois_lookup", {}));
    const body = await response.json();

    expect(body.error.code).toBe(-32602);
  });

  test("unknown tool maps to JSON-RPC invalid_params", async () => {
    const response = await rpc(toolCall(7, "port_scanner", { domain: "example.com" }));
    const body = await response.json();

    expect(body.error.code).toBe(-32602);
    expect(body.error.message).toContain("port_scanner");
  });

  test("unknown method maps to JSON-RPC method_not_found", async () => {
    const response = await rpc({ jsonrpc: "2.0", id: 8, method: "resources/list" });
    const body = await response.json();

    expect(body.error.code).toBe(-32601);
  });

  test("malformed JSON body is a 400 parse error", async () => {
    const request = new NextRequest("http://localhost:3000/api/mcp", { method: "POST", body: "{nope" });
    const response = await POST(request, undefined);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32700);
  });

  test("JSON-RPC batches are rejected as invalid_request", async () => {
    const response = await rpc([{ jsonrpc: "2.0", id: 1, method: "ping" }]);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe(-32600);
  });

  test("GET (SSE stream) is 405 with the MCP Allow header", async () => {
    const response = await GET(new NextRequest("http://localhost:3000/api/mcp"));

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST, OPTIONS");
  });
});

async function rpc(payload: unknown): Promise<Response> {
  const request = new NextRequest("http://localhost:3000/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return POST(request, undefined);
}

function toolCall(id: number, name: string, args: Record<string, unknown>): Record<string, unknown> {
  return { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } };
}

function stubService(partial: Record<string, unknown>): void {
  setDomainLookupServiceForTests(partial as unknown as DomainLookupService);
}

function whoisResult(overrides: Partial<WhoisLookupResult> = {}): WhoisLookupResult {
  return {
    domain: "example.com",
    protocol: "rdap",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    registrar: "RESERVED-Internet Assigned Numbers Authority",
    registrant: null,
    createdAt: "1995-08-14T04:00:00.000Z",
    updatedAt: "2025-08-14T07:01:34.000Z",
    expiresAt: "2026-08-13T04:00:00.000Z",
    statuses: ["client transfer prohibited"],
    nameservers: ["a.iana-servers.net"],
    ipNetwork: null,
    warnings: [],
    ...overrides,
  };
}

function dnsResult(): DnsLookupResult {
  return {
    domain: "example.com",
    protocol: "dns",
    status: "ok",
    checkedAt: "2026-07-08T12:34:56.789Z",
    records: [
      { type: "A", name: "example.com", value: "96.7.128.175" },
      { type: "MX", name: "example.com", value: "mail.example.com", priority: 10 },
    ],
    warnings: [],
  };
}
