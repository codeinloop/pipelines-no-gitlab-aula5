/**
 * Wrapper for every /api/v1 lookup handler: derives client identity, applies
 * the rate limiter, sets rate-limit + CORS headers on every response and maps
 * uncaught exceptions to a problem+json 500 without leaking internals.
 *
 * OPTIONS preflights are exported separately per route and are never
 * rate-limited (browsers can't handle preflight 429s gracefully).
 */

import type { NextRequest } from "next/server";

import type { RateLimitDecision, RateLimitPolicy } from "@/core/application/ports/i-rate-limiter";
import { getAnonRateLimitPolicy, getRateLimiter } from "@/infra/rate-limit/rate-limiter-factory";
import { applyCorsHeaders } from "@/shared/api/cors";
import { problemResponse } from "@/shared/api/problem";
import {
  applyRateLimitHeaders,
  formatRateLimitHeader,
  formatRateLimitPolicyHeader,
} from "@/shared/api/rate-limit-headers";

import { deriveClientKey } from "./client-key";

type ApiV1Handler<Ctx> = (request: NextRequest, ctx: Ctx) => Promise<Response>;

export function withApiV1<Ctx>(handler: ApiV1Handler<Ctx>): ApiV1Handler<Ctx> {
  return async (request, ctx) => {
    const policy = getAnonRateLimitPolicy();

    try {
      const key = deriveClientKey(request);
      const decision = await getRateLimiter().limit(key, policy);

      if (!decision.allowed) return rateLimitedResponse(request, policy, decision);

      const response = await handler(request, ctx);
      applyRateLimitHeaders(response.headers, policy, decision);
      applyCorsHeaders(response.headers);
      return response;
    } catch (error) {
      // Full diagnostics stay server-side; the body carries only catalog text.
      console.error("[api-v1] unhandled error", error);

      const response = problemResponse("internal_error", { instance: instancePath(request) });
      response.headers.set("RateLimit-Policy", formatRateLimitPolicyHeader(policy));
      return response;
    }
  };
}

/** Request path + query — never scheme/host (avoids leaking internal hostnames). */
export function instancePath(request: NextRequest): string {
  return `${request.nextUrl.pathname}${request.nextUrl.search}`;
}

/** 405 problem+json stub for non-GET methods on real v1 resources. */
export async function methodNotAllowed(request: NextRequest): Promise<Response> {
  const response = problemResponse("method_not_allowed", {
    instance: instancePath(request),
    headers: { Allow: "GET, HEAD, OPTIONS" },
  });
  response.headers.set("RateLimit-Policy", formatRateLimitPolicyHeader(getAnonRateLimitPolicy()));
  return response;
}

function rateLimitedResponse(request: NextRequest, policy: RateLimitPolicy, decision: RateLimitDecision): Response {
  return problemResponse("rate_limited", {
    instance: instancePath(request),
    detail: `Rate limit exceeded. Retry after ${decision.resetSeconds} seconds.`,
    headers: {
      "Retry-After": String(decision.resetSeconds),
      "RateLimit-Policy": formatRateLimitPolicyHeader(policy),
      RateLimit: formatRateLimitHeader(policy, decision),
    },
  });
}
