/**
 * Shared plumbing for the four v1 lookup routes: path-param decode +
 * validation (before the service runs — problems need the validation reason
 * for `detail`) and DomainLookupStatus → HTTP mapping per the v1 contract.
 */

import type { NextRequest } from "next/server";

import { classifyLookupTarget, isIpTarget } from "@/modules/domain-tools/domain/lookup-target";
import type { PublicDomainToolLookupResult } from "@/modules/domain-tools/application/public-domain-tool-lookup";
import type { V1CachePolicy } from "@/modules/domain-tools/api/endpoints";
import { problemResponse } from "@/shared/api/problem";

import { instancePath } from "./with-api-v1";

const UPSTREAM_RATE_LIMITED_RETRY_AFTER_SECONDS = 30;

export type DomainParamResult =
  | { ok: true; domain: string; isIp: boolean }
  | { ok: false; response: Response };

/**
 * Percent-decodes and validates the `[domain]` path segment. Accepts both
 * domains and IP addresses (a malformed `%` sequence is a validation_error,
 * never a 500). `isIp` lets IP-agnostic post-processing (e.g. the DNS
 * `?types=` filter) be skipped for reverse lookups.
 */
export function resolveDomainParam(request: NextRequest, rawParam: string): DomainParamResult {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawParam);
  } catch {
    return {
      ok: false,
      response: problemResponse("validation_error", {
        instance: instancePath(request),
        detail: "The domain path segment is not valid percent-encoding.",
        domain: rawParam,
      }),
    };
  }

  const classified = classifyLookupTarget(decoded);
  if (!classified.ok) {
    return {
      ok: false,
      response: problemResponse("validation_error", {
        instance: instancePath(request),
        detail: classified.reason,
        domain: decoded.trim().toLowerCase(),
      }),
    };
  }

  return { ok: true, domain: classified.target.value, isIp: isIpTarget(classified.target) };
}

/**
 * Maps a lookup DTO to the v1 HTTP contract:
 * - ok / not_found → 200 with the DTO verbatim (an unregistered domain is a
 *   successful answer — 404 strictly means "no such API endpoint");
 * - unavailable WITH a missing_data warning → 200 (the registry redacted the
 *   field; the lookup itself succeeded);
 * - invalid → 400; unsupported → 422; upstream rate_limited → 503 (429 is
 *   reserved for OUR limiter); timeout → 504; unavailable → 503.
 */
export function lookupResultResponse(
  request: NextRequest,
  result: PublicDomainToolLookupResult,
  cache: V1CachePolicy
): Response {
  const instance = instancePath(request);

  switch (result.status) {
    case "ok":
    case "not_found":
      return successResponse(result, cache);
    case "invalid":
      return problemResponse("validation_error", {
        instance,
        detail: invalidReason(result),
        domain: result.domain,
      });
    case "unsupported":
      return problemResponse("unsupported_tld", { instance, domain: result.domain });
    case "rate_limited":
      return problemResponse("upstream_rate_limited", {
        instance,
        domain: result.domain,
        headers: { "Retry-After": String(UPSTREAM_RATE_LIMITED_RETRY_AFTER_SECONDS) },
      });
    case "timeout":
      return problemResponse("upstream_timeout", { instance, domain: result.domain });
    case "unavailable":
      // Derived registrar/expiration case: whois succeeded but the registry
      // redacted the field — a successful answer, not a transport failure.
      if (result.warnings.some((warning) => warning.code === "missing_data")) {
        return successResponse(result, cache);
      }
      return problemResponse("upstream_unavailable", { instance, domain: result.domain });
  }
}

function successResponse(result: PublicDomainToolLookupResult, cache: V1CachePolicy): Response {
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=0, s-maxage=${cache.sMaxAge}, stale-while-revalidate=${cache.staleWhileRevalidate}`,
    },
  });
}

function invalidReason(result: PublicDomainToolLookupResult): string | undefined {
  const issue = result.warnings.find((warning) => warning.code === "invalid_domain");
  return issue?.message;
}
