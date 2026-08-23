import type { NextRequest } from "next/server";

import { DNS_QUERY_TYPE_TOKENS, DOMAIN_TOOLS_V1_CACHE, parseDnsTypesParam } from "@/modules/domain-tools/api/endpoints";
import { filterDnsLookupResult } from "@/modules/domain-tools/api/dns-types-filter";
import { getDomainLookupService } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { preflightResponse } from "@/shared/api/cors";
import { problemResponse } from "@/shared/api/problem";

import { lookupResultResponse, resolveDomainParam } from "../../_lib/domain-lookup-response";
import { instancePath, methodNotAllowed, withApiV1 } from "../../_lib/with-api-v1";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ domain: string }> };

export const GET = withApiV1(async (request: NextRequest, ctx: Ctx) => {
  const { domain: rawDomain } = await ctx.params;

  const resolved = resolveDomainParam(request, rawDomain);
  if (!resolved.ok) return resolved.response;

  const typesParam = parseDnsTypesParam(request.nextUrl.searchParams.get("types"));
  if (!typesParam.ok) {
    return problemResponse("validation_error", {
      instance: instancePath(request),
      detail: `Unknown record type "${typesParam.invalidToken}" in the types parameter. Allowed values: ${DNS_QUERY_TYPE_TOKENS.join(", ")}.`,
      domain: resolved.domain,
    });
  }

  // DNS keeps subdomains — they have their own records.
  const result = await getDomainLookupService().dns.lookup(resolved.domain);
  // Reverse (PTR) lookups return only PTR records, which `?types=` cannot select — skip the filter for IPs.
  const filtered = resolved.isIp ? result : filterDnsLookupResult(result, typesParam.types);
  return lookupResultResponse(request, filtered, DOMAIN_TOOLS_V1_CACHE.dns);
});

export { GET as HEAD };

export function OPTIONS(): Response {
  return preflightResponse();
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
