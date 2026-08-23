/**
 * Catch-all for unmatched /api/v1 paths: every method returns the 404
 * `endpoint_not_found` problem (with CORS headers so browser callers can read
 * it). Distinct from "domain not registered", which is a 200 with
 * `status: "not_found"` on the real endpoints.
 */

import type { NextRequest } from "next/server";

import { getAnonRateLimitPolicy } from "@/infra/rate-limit/rate-limiter-factory";
import { problemResponse } from "@/shared/api/problem";
import { formatRateLimitPolicyHeader } from "@/shared/api/rate-limit-headers";

export const runtime = "nodejs";

async function endpointNotFound(request: NextRequest): Promise<Response> {
  const response = problemResponse("endpoint_not_found", {
    instance: `${request.nextUrl.pathname}${request.nextUrl.search}`,
  });
  response.headers.set("RateLimit-Policy", formatRateLimitPolicyHeader(getAnonRateLimitPolicy()));
  return response;
}

export {
  endpointNotFound as GET,
  endpointNotFound as HEAD,
  endpointNotFound as POST,
  endpointNotFound as PUT,
  endpointNotFound as PATCH,
  endpointNotFound as DELETE,
  endpointNotFound as OPTIONS,
};
