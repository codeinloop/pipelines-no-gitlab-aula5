import { describe, expect, test } from "bun:test";

import { DNS_V1_ENDPOINT, WHOIS_V1_ENDPOINT } from "../../api/endpoint-registry";
import {
  buildCurlSnippet,
  buildEndpointUrl,
  buildJsSnippet,
  buildMcpClaudeCodeSnippet,
  buildMcpJsonConfigSnippet,
  buildMcpUrl,
  buildProblemHandlingJsSnippet,
  buildPythonSnippet,
  buildSnippets,
} from "./snippets";

const BASE = "https://codetools.test";

describe("docs snippet generators", () => {
  test("buildEndpointUrl substitutes the path param and URL-encodes the domain", () => {
    expect(buildEndpointUrl(DNS_V1_ENDPOINT, BASE, "example.com")).toBe(`${BASE}/api/v1/dns/example.com`);
    expect(buildEndpointUrl(WHOIS_V1_ENDPOINT, `${BASE}/`, "exãmple.com")).toBe(
      `${BASE}/api/v1/whois/ex%C3%A3mple.com`
    );
  });

  test("curl snippet is a single quoted GET against the endpoint URL", () => {
    const curl = buildCurlSnippet(DNS_V1_ENDPOINT, BASE, "example.com");
    expect(curl).toBe(`curl -s "${BASE}/api/v1/dns/example.com"`);
  });

  test("JavaScript snippet fetches the URL, checks res.ok and surfaces the problem contract", () => {
    const js = buildJsSnippet(WHOIS_V1_ENDPOINT, BASE, "example.com");
    expect(js).toContain(`fetch("${BASE}/api/v1/whois/example.com")`);
    expect(js).toContain("if (!res.ok)");
    expect(js).toContain("problem.code");
    expect(js).toContain("await res.json()");
  });

  test("Python snippet uses only the stdlib and handles HTTPError as problem+json", () => {
    const py = buildPythonSnippet(DNS_V1_ENDPOINT, BASE, "example.com");
    expect(py).toContain("import urllib.request");
    expect(py).toContain(`urllib.request.urlopen("${BASE}/api/v1/dns/example.com")`);
    expect(py).toContain("urllib.error.HTTPError");
    expect(py).not.toContain("requests."); // stdlib only — sem dependência externa
  });

  test("buildSnippets returns curl first, then JavaScript, then Python, with stable ids", () => {
    const snippets = buildSnippets(DNS_V1_ENDPOINT, BASE, "example.com");
    expect(snippets.map((s) => s.id)).toEqual(["curl", "js", "python"]);
    expect(snippets.map((s) => s.label)).toEqual(["curl", "JavaScript", "Python"]);
    expect(snippets.map((s) => s.lang)).toEqual(["bash", "javascript", "python"]);
    for (const snippet of snippets) {
      expect(snippet.code).toContain("/api/v1/dns/example.com");
    }
  });

  test("problem-handling snippet branches on the stable code and respects Retry-After", () => {
    const snippet = buildProblemHandlingJsSnippet(DNS_V1_ENDPOINT, BASE, "example.com");
    expect(snippet).toContain('case "rate_limited"');
    expect(snippet).toContain("Retry-After");
    expect(snippet).toContain("problem.code");
  });

  test("MCP snippets point every client at the same /api/mcp endpoint", () => {
    expect(buildMcpUrl(`${BASE}/`)).toBe(`${BASE}/api/mcp`);
    expect(buildMcpClaudeCodeSnippet(BASE)).toBe(`claude mcp add --transport http codetools ${BASE}/api/mcp`);

    const config = JSON.parse(buildMcpJsonConfigSnippet(BASE));
    expect(config.mcpServers.codetools).toEqual({ type: "http", url: `${BASE}/api/mcp` });
  });
});
