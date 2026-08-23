import type { NextRequest } from "next/server";

import { DOMAIN_TOOLS_V1_CACHE } from "@/modules/domain-tools/api/endpoints";
import { getDomainLookupService } from "@/modules/domain-tools/infra/domain-lookup-factory";
import { preflightResponse } from "@/shared/api/cors";

import { lookupResultResponse, resolveDomainParam } from "../../_lib/domain-lookup-response";
import { methodNotAllowed, withApiV1 } from "../../_lib/with-api-v1";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ domain: string }> };

export const GET = withApiV1(async (request: NextRequest, ctx: Ctx) => {
  const { domain: rawDomain } = await ctx.params;

  const resolved = resolveDomainParam(request, rawDomain);
  if (!resolved.ok) return resolved.response;

  // The service reduces subdomains to the registrable domain (PSL) itself.
  const result = await getDomainLookupService().expiration.lookup(resolved.domain);
  return lookupResultResponse(request, result, DOMAIN_TOOLS_V1_CACHE.expiration);
});

export { GET as HEAD };

export function OPTIONS(): Response {
  return preflightResponse();
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
