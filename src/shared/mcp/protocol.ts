/**
 * MCP (Model Context Protocol) + JSON-RPC 2.0 primitives for the stateless
 * Streamable HTTP transport — generic protocol layer, no domain knowledge
 * (registry entries live in the owning module, mirroring `shared/api/`).
 *
 * Scope is deliberately the stateless subset the server implements:
 * single-message POSTs (JSON-RPC batching was removed in protocol 2025-06-18),
 * no SSE streams, no sessions. Server-specific wiring (tools, serverInfo)
 * lives in the owning module; the route handler composes both.
 */

/** Protocol revisions this server can speak, newest first. */
export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

export const LATEST_MCP_PROTOCOL_VERSION: string = MCP_PROTOCOL_VERSIONS[0];

/**
 * Version negotiation per the spec: echo the client's requested version when
 * supported, otherwise answer with the latest the server speaks (the client
 * then decides whether to proceed or disconnect).
 */
export function negotiateProtocolVersion(requested: unknown): string {
  return typeof requested === "string" && (MCP_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
    ? requested
    : LATEST_MCP_PROTOCOL_VERSION;
}

// ---------------------------------------------------------------------------
// JSON-RPC 2.0
// ---------------------------------------------------------------------------

/** `null` ids are legal JSON-RPC but banned by the MCP spec for requests. */
export type JsonRpcId = string | number;

export interface JsonRpcRequest {
  readonly jsonrpc: "2.0";
  readonly id: JsonRpcId;
  readonly method: string;
  readonly params?: unknown;
}

export interface JsonRpcNotification {
  readonly jsonrpc: "2.0";
  readonly method: string;
  readonly params?: unknown;
}

export const JSON_RPC_ERROR_CODES = {
  parseError: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internalError: -32603,
} as const;

export type ClassifiedJsonRpcMessage =
  | { readonly kind: "request"; readonly request: JsonRpcRequest }
  | { readonly kind: "notification"; readonly notification: JsonRpcNotification }
  | { readonly kind: "invalid" };

/**
 * Classifies a decoded POST body as a single request or notification.
 * Arrays (JSON-RPC batches) are `invalid` by design — batching was removed
 * from the protocol in 2025-06-18 and never supported here.
 */
export function classifyJsonRpcMessage(body: unknown): ClassifiedJsonRpcMessage {
  if (!isPlainObject(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return { kind: "invalid" };
  }

  if (!("id" in body)) {
    return {
      kind: "notification",
      notification: { jsonrpc: "2.0", method: body.method, params: body.params },
    };
  }

  const id = body.id;
  if (typeof id !== "string" && typeof id !== "number") return { kind: "invalid" };

  return {
    kind: "request",
    request: { jsonrpc: "2.0", id, method: body.method, params: body.params },
  };
}

export function jsonRpcResult(id: JsonRpcId, result: unknown): Record<string, unknown> {
  return { jsonrpc: "2.0", id, result };
}

export function jsonRpcError(
  id: JsonRpcId | null,
  code: number,
  message: string,
  data?: unknown
): Record<string, unknown> {
  return {
    jsonrpc: "2.0",
    id,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  };
}

// ---------------------------------------------------------------------------
// MCP shapes (tools capability)
// ---------------------------------------------------------------------------

/** Behavior hints only — clients MUST NOT treat them as guarantees. */
export interface McpToolAnnotations {
  readonly title?: string;
  readonly readOnlyHint?: boolean;
  readonly openWorldHint?: boolean;
}

export interface McpToolDef {
  /** Stable wire name, e.g. "whois_lookup". */
  readonly name: string;
  readonly title?: string;
  readonly description: string;
  /** JSON Schema (2020-12) object describing `arguments` of tools/call. */
  readonly inputSchema: Record<string, unknown>;
  /** JSON Schema of `structuredContent` in the tool result. */
  readonly outputSchema?: Record<string, unknown>;
  readonly annotations?: McpToolAnnotations;
}

export interface McpServerInfo {
  readonly name: string;
  readonly title?: string;
  readonly version: string;
}

export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

export interface McpToolCallResult {
  readonly content: readonly McpTextContent[];
  readonly structuredContent?: unknown;
  readonly isError?: boolean;
}

/**
 * Standard result shape for a JSON-payload tool: the payload serialized as a
 * text block (for clients without structured-content support) plus
 * `structuredContent` verbatim, validatable against the tool's outputSchema.
 */
export function jsonToolCallResult(payload: unknown, isError: boolean): McpToolCallResult {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
    ...(isError ? { isError: true } : {}),
  };
}

export function buildInitializeResult(input: {
  readonly requestedProtocolVersion: unknown;
  readonly serverInfo: McpServerInfo;
  readonly instructions?: string;
}): Record<string, unknown> {
  return {
    protocolVersion: negotiateProtocolVersion(input.requestedProtocolVersion),
    // Stateless server: the tool list only changes with a deploy, so
    // `listChanged` notifications are never emitted.
    capabilities: { tools: { listChanged: false } },
    serverInfo: input.serverInfo,
    ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
