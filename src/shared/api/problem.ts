/**
 * RFC 9457 Problem Details for the public API (/api/v1).
 *
 * Every non-2xx v1 response is `application/problem+json` with the extension
 * members `code` (stable machine key — the contract's backbone) and, when a
 * domain was parsed from the path, `domain`. Clients are documented to match
 * on `code`, never on `type` (varies per environment) nor `title`/`detail`.
 */

import { applyCorsHeaders } from "./cors";
import { getAppUrl } from "../env";

export type ProblemCode =
  | "validation_error"
  | "unsupported_tld"
  | "endpoint_not_found"
  | "method_not_allowed"
  | "rate_limited"
  | "upstream_rate_limited"
  | "upstream_timeout"
  | "upstream_unavailable"
  | "internal_error"
  | "invalid_api_key";

export interface ProblemDef {
  readonly code: ProblemCode;
  readonly status: number;
  readonly title: string;
  /** Fallback `detail` when the caller does not provide a more specific one. */
  readonly defaultDetail: string;
}

export const PROBLEM_CATALOG: Readonly<Record<ProblemCode, ProblemDef>> = {
  validation_error: {
    code: "validation_error",
    status: 400,
    title: "Invalid domain",
    defaultDetail: "The domain path parameter is not a valid domain name.",
  },
  unsupported_tld: {
    code: "unsupported_tld",
    status: 422,
    title: "TLD not supported",
    defaultDetail: "Registration data lookups are not supported for this TLD.",
  },
  endpoint_not_found: {
    code: "endpoint_not_found",
    status: 404,
    title: "Endpoint not found",
    defaultDetail: "No API endpoint matches this path. See /api/openapi.json for the available endpoints.",
  },
  method_not_allowed: {
    code: "method_not_allowed",
    status: 405,
    title: "Method not allowed",
    defaultDetail: "This endpoint only supports GET, HEAD and OPTIONS.",
  },
  rate_limited: {
    code: "rate_limited",
    status: 429,
    title: "Too many requests",
    defaultDetail: "Rate limit exceeded. Retry after the interval indicated by the Retry-After header.",
  },
  upstream_rate_limited: {
    code: "upstream_rate_limited",
    status: 503,
    title: "Registry rate limited",
    defaultDetail: "The upstream registry is rate limiting lookups. Try again shortly.",
  },
  upstream_timeout: {
    code: "upstream_timeout",
    status: 504,
    title: "Upstream timed out",
    defaultDetail: "The registry did not respond in time. Try again shortly.",
  },
  upstream_unavailable: {
    code: "upstream_unavailable",
    status: 503,
    title: "Upstream unavailable",
    defaultDetail: "The upstream lookup service is unavailable. Try again shortly.",
  },
  internal_error: {
    code: "internal_error",
    status: 500,
    title: "Internal error",
    defaultDetail: "An unexpected error occurred while processing the request.",
  },
  invalid_api_key: {
    code: "invalid_api_key",
    status: 401,
    title: "Invalid API key",
    defaultDetail: "The presented API key is invalid or has been revoked.",
  },
} as const;

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

/** Deterministic-per-URL 4xx problems are CDN-cacheable to absorb garbage floods. */
const CACHEABLE_PROBLEM_STATUSES = new Set([400, 404, 405, 422]);
const CACHEABLE_PROBLEM_CACHE_CONTROL = "public, max-age=0, s-maxage=60";

export interface ProblemOptions {
  /** Request path + query (never scheme/host — avoids leaking internal hostnames). */
  readonly instance: string;
  /** Overrides the catalog's default detail. MUST NOT contain internals. */
  readonly detail?: string;
  /** The parsed domain from the path, when available. */
  readonly domain?: string;
  /** Extra headers (e.g. Allow, Retry-After, RateLimit). */
  readonly headers?: Readonly<Record<string, string>>;
}

export interface ProblemBody {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: ProblemCode;
  readonly domain?: string;
}

/** `type` URI — dereferenceable to the error catalog on the category landing (anchor id === code). */
export function problemTypeUri(code: ProblemCode): string {
  return `${getAppUrl()}/tools/domain-tools#${code}`;
}

export function problemResponse(code: ProblemCode, options: ProblemOptions): Response {
  const def = PROBLEM_CATALOG[code];

  const body: ProblemBody = {
    type: problemTypeUri(code),
    title: def.title,
    status: def.status,
    detail: options.detail ?? def.defaultDetail,
    instance: options.instance,
    code,
    ...(options.domain !== undefined ? { domain: options.domain } : {}),
  };

  const headers = new Headers(options.headers);
  headers.set("Content-Type", PROBLEM_CONTENT_TYPE);
  headers.set(
    "Cache-Control",
    CACHEABLE_PROBLEM_STATUSES.has(def.status) ? CACHEABLE_PROBLEM_CACHE_CONTROL : "no-store"
  );
  applyCorsHeaders(headers);

  return new Response(JSON.stringify(body), { status: def.status, headers });
}
