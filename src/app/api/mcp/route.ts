/**
 * POST /api/mcp — MCP server das domain tools (Streamable HTTP, stateless).
 *
 * Um POST = uma mensagem JSON-RPC = uma resposta application/json. Sem
 * sessões (nenhum Mcp-Session-Id), sem streams SSE (GET responde 405, como o
 * spec permite para servers que não oferecem stream) e sem batching (removido
 * do protocolo em 2025-06-18).
 *
 * Reusa a infraestrutura da v1: withApiV1 (rate limit anônimo + CORS +
 * problem+json em erro não tratado) e o DomainLookupService direto — sem
 * round-trip HTTP pelos endpoints REST. Erros de transporte/quota ficam no
 * nível HTTP (429/500 problem+json); erros de protocolo são JSON-RPC; falhas
 * de lookup são resultado de tool com `isError` (o agente lê o DTO).
 */

import type { NextRequest } from "next/server";

import {
  DOMAIN_TOOLS_MCP_INSTRUCTIONS,
  DOMAIN_TOOLS_MCP_SERVER_INFO,
  DOMAIN_TOOLS_MCP_TOOLS,
  isMcpToolName,
} from "@/modules/domain-tools/mcp/tool-registry";
import { executeDomainTool } from "@/modules/domain-tools/mcp/execute-tool";
import { preflightResponse } from "@/shared/api/cors";
import { problemResponse } from "@/shared/api/problem";
import { formatRateLimitPolicyHeader } from "@/shared/api/rate-limit-headers";
import { getAnonRateLimitPolicy } from "@/infra/rate-limit/rate-limiter-factory";
import {
  buildInitializeResult,
  classifyJsonRpcMessage,
  JSON_RPC_ERROR_CODES,
  jsonRpcError,
  jsonRpcResult,
  jsonToolCallResult,
  type JsonRpcId,
  type JsonRpcRequest,
} from "@/shared/mcp/protocol";

import { instancePath, withApiV1 } from "../v1/_lib/with-api-v1";

export const runtime = "nodejs";

export const POST = withApiV1(async (request: NextRequest) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return rpcResponse(
      jsonRpcError(null, JSON_RPC_ERROR_CODES.parseError, "Request body is not valid JSON."),
      400
    );
  }

  const message = classifyJsonRpcMessage(body);

  if (message.kind === "invalid") {
    return rpcResponse(
      jsonRpcError(
        null,
        JSON_RPC_ERROR_CODES.invalidRequest,
        "Expected a single JSON-RPC 2.0 message (batching is not supported)."
      ),
      400
    );
  }

  // Stateless: notificações (ex.: notifications/initialized) são aceitas e
  // descartadas — não há estado de sessão para atualizar.
  if (message.kind === "notification") return new Response(null, { status: 202 });

  return dispatchRequest(message.request);
});

/** MCP sem stream: GET (SSE) e DELETE (sessão) não existem neste server. */
async function mcpMethodNotAllowed(request: NextRequest): Promise<Response> {
  const response = problemResponse("method_not_allowed", {
    instance: instancePath(request),
    detail: "The MCP endpoint only supports POST (JSON-RPC) and OPTIONS.",
    headers: { Allow: "POST, OPTIONS" },
  });
  response.headers.set("RateLimit-Policy", formatRateLimitPolicyHeader(getAnonRateLimitPolicy()));
  return response;
}

export function OPTIONS(): Response {
  return preflightResponse();
}

export const GET = mcpMethodNotAllowed;
export const HEAD = mcpMethodNotAllowed;
export const PUT = mcpMethodNotAllowed;
export const PATCH = mcpMethodNotAllowed;
export const DELETE = mcpMethodNotAllowed;

async function dispatchRequest(rpc: JsonRpcRequest): Promise<Response> {
  switch (rpc.method) {
    case "initialize": {
      const params = asRecord(rpc.params);
      return okResponse(
        rpc.id,
        buildInitializeResult({
          requestedProtocolVersion: params.protocolVersion,
          serverInfo: DOMAIN_TOOLS_MCP_SERVER_INFO,
          instructions: DOMAIN_TOOLS_MCP_INSTRUCTIONS,
        })
      );
    }
    case "ping":
      return okResponse(rpc.id, {});
    case "tools/list":
      return okResponse(rpc.id, { tools: DOMAIN_TOOLS_MCP_TOOLS });
    case "tools/call":
      return toolCallResponse(rpc);
    default:
      return rpcResponse(
        jsonRpcError(rpc.id, JSON_RPC_ERROR_CODES.methodNotFound, `Method not supported: ${rpc.method}`),
        200
      );
  }
}

async function toolCallResponse(rpc: JsonRpcRequest): Promise<Response> {
  const params = asRecord(rpc.params);
  const name = params.name;

  if (typeof name !== "string" || !isMcpToolName(name)) {
    return invalidParamsResponse(rpc.id, `Unknown tool: ${typeof name === "string" ? name : "(missing name)"}`);
  }

  const execution = await executeDomainTool(name, params.arguments);
  if (!execution.ok) return invalidParamsResponse(rpc.id, execution.message);

  return okResponse(rpc.id, jsonToolCallResult(execution.result, execution.isError));
}

function okResponse(id: JsonRpcId, result: unknown): Response {
  return rpcResponse(jsonRpcResult(id, result), 200);
}

function invalidParamsResponse(id: JsonRpcId, message: string): Response {
  return rpcResponse(jsonRpcError(id, JSON_RPC_ERROR_CODES.invalidParams, message), 200);
}

function rpcResponse(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // Respostas JSON-RPC dependem do corpo do POST — nunca cacheáveis.
      "Cache-Control": "no-store",
    },
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
