/**
 * Registry das tools MCP das domain tools — derivado do MESMO registry tipado
 * que gera o OpenAPI (`../api/endpoint-registry`), então descrição, params e
 * schemas de resposta nunca divergem entre a API REST e o MCP server.
 *
 * Nomes de tool são contrato de wire (agentes referenciam por nome) — mudar
 * um nome é breaking change, como renomear um path da v1.
 */

import { toJsonSchema } from "@/shared/api/openapi";
import type { ApiEndpointDef } from "@/shared/api/schema";
import type { McpServerInfo, McpToolDef } from "@/shared/mcp/protocol";

import {
  DNS_V1_ENDPOINT,
  EXPIRATION_V1_ENDPOINT,
  REGISTRAR_V1_ENDPOINT,
  WHOIS_V1_ENDPOINT,
} from "../api/endpoint-registry";
import type { DomainToolSlug } from "../domain/tool-routes";

/** Path do endpoint MCP — fonte única para a route handler e a documentação. */
export const MCP_ENDPOINT_PATH = "/api/mcp";

export const DOMAIN_TOOLS_MCP_SERVER_INFO: McpServerInfo = {
  name: "codetools",
  title: "Codetools Domain Tools",
  // Versão do contrato MCP deste server (tools + schemas), não do app.
  version: "1.0.0",
};

export const DOMAIN_TOOLS_MCP_INSTRUCTIONS =
  "Anonymous domain lookup tools: DNS records, WHOIS registration data, registrar and expiration. " +
  "Lookups are read-only and free. An unregistered domain is a successful answer with " +
  'status "not_found" in the result, not a tool error. Domains must be ASCII/punycode ' +
  "(convert internationalized names to their xn-- form first).";

export type McpToolName = "dns_lookup" | "whois_lookup" | "registrar_lookup" | "domain_expiration";

/** Nome MCP → slug canônico da ferramenta (o vocabulário do lookup público). */
export const MCP_TOOL_SLUGS: Readonly<Record<McpToolName, DomainToolSlug>> = {
  dns_lookup: "dns-lookup",
  whois_lookup: "whois",
  registrar_lookup: "registrar",
  domain_expiration: "domain-expiration",
};

export const DOMAIN_TOOLS_MCP_TOOLS: readonly McpToolDef[] = [
  toMcpTool("dns_lookup", DNS_V1_ENDPOINT),
  toMcpTool("whois_lookup", WHOIS_V1_ENDPOINT),
  toMcpTool("registrar_lookup", REGISTRAR_V1_ENDPOINT),
  toMcpTool("domain_expiration", EXPIRATION_V1_ENDPOINT),
];

export function isMcpToolName(value: string): value is McpToolName {
  return value in MCP_TOOL_SLUGS;
}

/**
 * Endpoint v1 → tool MCP: params viram propriedades do inputSchema (path
 * param obrigatório, query params opcionais) e o schema de resposta vira
 * outputSchema do `structuredContent`.
 */
function toMcpTool(name: McpToolName, endpoint: ApiEndpointDef): McpToolDef {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const param of endpoint.params) {
    properties[param.name] = {
      ...toJsonSchema(param.schema),
      description: param.description,
    };
    if (param.required) required.push(param.name);
  }

  return {
    name,
    title: endpoint.summary,
    description: endpoint.description,
    inputSchema: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
    outputSchema: toJsonSchema(endpoint.responseSchema),
    annotations: {
      title: endpoint.summary,
      readOnlyHint: true,
      // Consulta registries/resolvers públicos — entidades fora do server.
      openWorldHint: true,
    },
  };
}
