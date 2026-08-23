/**
 * CORS helpers for the public API (/api/v1).
 *
 * Public, credential-less API: wildcard origin is correct (no cookies are ever
 * read by v1 handlers). `Authorization`/`X-API-Key` are pre-allowed so shipping
 * API keys later requires no CORS change.
 */

export const CORS_ALLOW_ORIGIN = "*";
export const CORS_ALLOW_METHODS = "GET, HEAD, OPTIONS";
export const CORS_ALLOW_HEADERS = "Content-Type, Authorization, X-API-Key";
export const CORS_EXPOSE_HEADERS = "RateLimit, RateLimit-Policy, Retry-After, Deprecation, Sunset, Link";
export const CORS_MAX_AGE_SECONDS = 86_400;

/** Headers present on EVERY v1 response (success and problems alike). */
export function applyCorsHeaders(headers: Headers): void {
  headers.set("Access-Control-Allow-Origin", CORS_ALLOW_ORIGIN);
  headers.set("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
}

/**
 * Explicit OPTIONS response — Next's auto-implemented OPTIONS only sends
 * `Allow`, which is not sufficient for browser preflights.
 */
export function preflightResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": CORS_ALLOW_ORIGIN,
      "Access-Control-Allow-Methods": CORS_ALLOW_METHODS,
      "Access-Control-Allow-Headers": CORS_ALLOW_HEADERS,
      "Access-Control-Max-Age": String(CORS_MAX_AGE_SECONDS),
    },
  });
}
