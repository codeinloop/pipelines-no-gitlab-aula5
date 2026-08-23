/**
 * Execução de uma tools/call MCP contra o DomainLookupService — chamada
 * direta ao serviço (sem round-trip HTTP pela v1), reusando o mesmo lookup e
 * o mesmo filtro `types` das rotas REST.
 *
 * Divisão de erros (espelha a semântica da v1):
 * - argumento estruturalmente inválido (domain ausente, `types` com token
 *   desconhecido) → `ok: false` — o handler mapeia para JSON-RPC
 *   invalid_params, como a v1 responde 400 antes de rodar o serviço;
 * - lookup que rodou e falhou (domínio malformado, timeout, upstream fora)
 *   → `ok: true` com `isError` — o DTO segue no resultado da tool para o
 *   agente ler o `status` e os warnings.
 */

import { parseDnsTypesParam } from "../api/endpoints";
import { filterDnsLookupResult } from "../api/dns-types-filter";
import {
  lookupPublicDomainTool,
  type PublicDomainToolLookupResult,
} from "../application/public-domain-tool-lookup";
import type { DnsLookupResult, DnsRecordType } from "../domain/lookup-types";
import { getDomainLookupService } from "../infra/domain-lookup-factory";
import { MCP_TOOL_SLUGS, type McpToolName } from "./tool-registry";

export type DomainToolExecution =
  | { readonly ok: true; readonly result: PublicDomainToolLookupResult; readonly isError: boolean }
  | { readonly ok: false; readonly message: string };

export async function executeDomainTool(name: McpToolName, args: unknown): Promise<DomainToolExecution> {
  const parsed = parseArguments(name, args);
  if (!parsed.ok) return parsed;

  const result = await lookupPublicDomainTool(getDomainLookupService(), MCP_TOOL_SLUGS[name], parsed.domain);

  const filtered =
    name === "dns_lookup" && parsed.types !== null
      ? filterDnsLookupResult(result as DnsLookupResult, parsed.types)
      : result;

  return { ok: true, result: filtered, isError: isFailureResult(filtered) };
}

type ParsedArguments =
  | { readonly ok: true; readonly domain: string; readonly types: ReadonlySet<DnsRecordType> | null }
  | { readonly ok: false; readonly message: string };

function parseArguments(name: McpToolName, args: unknown): ParsedArguments {
  if (args !== undefined && !isPlainObject(args)) {
    return { ok: false, message: "Tool arguments must be an object." };
  }
  const record: Record<string, unknown> = isPlainObject(args) ? args : {};

  const domain = record.domain;
  if (typeof domain !== "string" || domain.trim().length === 0) {
    return { ok: false, message: 'The "domain" argument is required and must be a non-empty string.' };
  }

  if (name !== "dns_lookup" || record.types === undefined) {
    return { ok: true, domain, types: null };
  }

  const types = record.types;
  if (!Array.isArray(types) || !types.every((entry) => typeof entry === "string")) {
    return { ok: false, message: 'The "types" argument must be an array of record-type strings.' };
  }

  const parsed = parseDnsTypesParam(types.join(","));
  if (!parsed.ok) {
    return { ok: false, message: `Unknown DNS record type "${parsed.invalidToken}" in the "types" argument.` };
  }

  return { ok: true, domain, types: parsed.types };
}

/**
 * Mesma régua de sucesso da v1 (`lookupResultResponse`): ok/not_found são
 * respostas bem-sucedidas; unavailable com warning missing_data é dado
 * redigido pelo registry (sucesso); o resto é falha da execução.
 */
function isFailureResult(result: PublicDomainToolLookupResult): boolean {
  switch (result.status) {
    case "ok":
    case "not_found":
      return false;
    case "unavailable":
      return !result.warnings.some((warning) => warning.code === "missing_data");
    default:
      return true;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
