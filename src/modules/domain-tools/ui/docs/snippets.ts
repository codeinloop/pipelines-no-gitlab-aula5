/**
 * Geradores de snippet (curl / JavaScript fetch / Python stdlib) — montados a
 * partir do `ApiEndpointDef` do registry, nunca digitados à mão por página.
 * O código é locale-stable: idêntico em pt e en (sem comentários dentro dos
 * snippets, para não criar pressão de tradução).
 */

import type { ApiEndpointDef } from "@/shared/api/schema";

import { MCP_ENDPOINT_PATH } from "../../mcp/tool-registry";

export interface Snippet {
  readonly id: "curl" | "js" | "python";
  /** Rótulo técnico da linguagem — locale-stable. */
  readonly label: string;
  readonly lang: string;
  readonly code: string;
}

/** Substitui os path params do template pelos valores (URL-encoded). */
export function buildEndpointUrl(endpoint: ApiEndpointDef, baseUrl: string, domain: string): string {
  let path: string = endpoint.pathTemplate;
  for (const param of endpoint.params) {
    if (param.in === "path") {
      path = path.replace(`{${param.name}}`, encodeURIComponent(domain));
    }
  }
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}

export function buildCurlSnippet(endpoint: ApiEndpointDef, baseUrl: string, domain: string): string {
  return `curl -s "${buildEndpointUrl(endpoint, baseUrl, domain)}"`;
}

export function buildJsSnippet(endpoint: ApiEndpointDef, baseUrl: string, domain: string): string {
  const url = buildEndpointUrl(endpoint, baseUrl, domain);
  return [
    `const res = await fetch("${url}");`,
    "",
    "if (!res.ok) {",
    "  const problem = await res.json();",
    "  throw new Error(`${problem.status} ${problem.code}: ${problem.detail}`);",
    "}",
    "",
    "const data = await res.json();",
    "console.log(data);",
  ].join("\n");
}

export function buildPythonSnippet(endpoint: ApiEndpointDef, baseUrl: string, domain: string): string {
  const url = buildEndpointUrl(endpoint, baseUrl, domain);
  return [
    "import json",
    "import urllib.error",
    "import urllib.request",
    "",
    "try:",
    `    with urllib.request.urlopen("${url}") as res:`,
    "        data = json.load(res)",
    "except urllib.error.HTTPError as err:",
    "    problem = json.load(err)",
    `    raise SystemExit(f"{problem['status']} {problem['code']}: {problem['detail']}")`,
    "",
    "print(json.dumps(data, indent=2))",
  ].join("\n");
}

/**
 * Snippet de tratamento de erros (catálogo de erros na landing de categoria):
 * checa res.ok, faz parse do problem+json e ramifica pelo `code` estável.
 */
export function buildProblemHandlingJsSnippet(endpoint: ApiEndpointDef, baseUrl: string, domain: string): string {
  const url = buildEndpointUrl(endpoint, baseUrl, domain);
  return [
    `const res = await fetch("${url}");`,
    "",
    "if (!res.ok) {",
    "  const problem = await res.json();",
    "",
    "  switch (problem.code) {",
    '    case "rate_limited": {',
    '      const retryAfterSeconds = Number(res.headers.get("Retry-After") ?? "1");',
    "      await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000));",
    "      break;",
    "    }",
    '    case "validation_error":',
    '    case "unsupported_tld":',
    "      throw new Error(`bad input: ${problem.detail}`);",
    "    default:",
    "      throw new Error(`${problem.status} ${problem.code}: ${problem.detail}`);",
    "  }",
    "}",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// MCP — snippets de configuração de cliente (locale-stable, como os demais).
// ---------------------------------------------------------------------------

export function buildMcpUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/$/, "")}${MCP_ENDPOINT_PATH}`;
}

/** Uma linha no Claude Code: registra o server via transporte HTTP. */
export function buildMcpClaudeCodeSnippet(baseUrl: string): string {
  return `claude mcp add --transport http codetools ${buildMcpUrl(baseUrl)}`;
}

/** Config JSON aceita por Cursor/Windsurf/Claude Code (.mcp.json) e afins. */
export function buildMcpJsonConfigSnippet(baseUrl: string): string {
  return JSON.stringify(
    { mcpServers: { codetools: { type: "http", url: buildMcpUrl(baseUrl) } } },
    null,
    2
  );
}

/** Os três snippets na ordem canônica — curl sempre primeiro (time-to-first-call). */
export function buildSnippets(endpoint: ApiEndpointDef, baseUrl: string, domain: string): readonly Snippet[] {
  return [
    { id: "curl", label: "curl", lang: "bash", code: buildCurlSnippet(endpoint, baseUrl, domain) },
    { id: "js", label: "JavaScript", lang: "javascript", code: buildJsSnippet(endpoint, baseUrl, domain) },
    { id: "python", label: "Python", lang: "python", code: buildPythonSnippet(endpoint, baseUrl, domain) },
  ];
}
