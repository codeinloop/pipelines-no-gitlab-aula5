/**
 * Filtro handler-level do `?types=` (fallback aceito pelo design §2.3 —
 * OQ-7): restringe `records` e os warnings por-tipo aos tipos pedidos e
 * recalcula `status` a partir do conjunto filtrado, espelhando o
 * `normalizeDnsStatus` do adapter DNS.
 */

import type { DnsLookupResult, DnsRecordType, DomainIssue } from "../domain/lookup-types";
import { DNS_QUERY_TYPE_TOKENS } from "./endpoints";

/** Statuses computados pelo adapter DNS a partir de records/warnings. */
const RECOMPUTABLE_STATUSES = new Set(["ok", "not_found", "timeout", "unavailable"]);

const PER_TYPE_WARNING_CODES = new Set(["dns_timeout", "dns_query_failed"]);

const KNOWN_TYPE_PREFIXES: ReadonlyArray<DnsRecordType> = DNS_QUERY_TYPE_TOKENS.map(
  (token) => token.toUpperCase() as DnsRecordType
);

export function filterDnsLookupResult(
  result: DnsLookupResult,
  types: ReadonlySet<DnsRecordType> | null
): DnsLookupResult {
  if (!types || !RECOMPUTABLE_STATUSES.has(result.status)) return result;

  const records = result.records.filter((record) => types.has(record.type));
  const warnings = result.warnings.filter((warning) => keepWarning(warning, types));

  return {
    ...result,
    status: normalizeDnsStatus(records.length, warnings),
    records,
    warnings,
  };
}

/** Warnings por-tipo (dns_timeout/dns_query_failed) de tipos não pedidos saem. */
function keepWarning(warning: DomainIssue, types: ReadonlySet<DnsRecordType>): boolean {
  if (!PER_TYPE_WARNING_CODES.has(warning.code)) return true;

  const prefix = KNOWN_TYPE_PREFIXES.find((type) => warning.message.startsWith(`${type} `));
  if (!prefix) return true;

  return types.has(prefix);
}

/** Espelha normalizeDnsStatus de dns-node-adapter.ts. */
function normalizeDnsStatus(recordCount: number, warnings: ReadonlyArray<DomainIssue>): DnsLookupResult["status"] {
  if (recordCount > 0) return "ok";
  if (warnings.some((warning) => warning.code === "dns_timeout")) return "timeout";
  if (warnings.length > 0) return "unavailable";
  return "not_found";
}
