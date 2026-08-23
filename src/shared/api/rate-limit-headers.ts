/**
 * IETF draft-ietf-httpapi-ratelimit-headers-11 header helpers
 * (two-field structured form: `RateLimit-Policy` + `RateLimit`).
 *
 * Kept in shared/ (imports nothing internal); the shapes below are structural
 * so the core `IRateLimiter` port types satisfy them without an import.
 */

export interface RateLimitPolicyHeaderInput {
  /** Policy name (sf-string), e.g. "anon". */
  readonly name: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

export interface RateLimitStateHeaderInput {
  readonly remaining: number;
  readonly resetSeconds: number;
  readonly enforced: boolean;
}

/** `RateLimit-Policy: "anon";q=60;w=60` — emitted on every v1 response. */
export function formatRateLimitPolicyHeader(policy: RateLimitPolicyHeaderInput): string {
  return `"${policy.name}";q=${policy.limit};w=${policy.windowSeconds}`;
}

/** `RateLimit: "anon";r=42;t=17` — emitted only when the backend actually counts. */
export function formatRateLimitHeader(policy: RateLimitPolicyHeaderInput, state: RateLimitStateHeaderInput): string {
  return `"${policy.name}";r=${state.remaining};t=${state.resetSeconds}`;
}

/**
 * Applies the rate-limit headers to a response. The policy header always goes
 * out (it is client-independent, so it caches fine); the current-state header
 * only when `enforced` — a WAF-delegated backend has no counter state and must
 * not fabricate one.
 */
export function applyRateLimitHeaders(
  headers: Headers,
  policy: RateLimitPolicyHeaderInput,
  state: RateLimitStateHeaderInput
): void {
  headers.set("RateLimit-Policy", formatRateLimitPolicyHeader(policy));
  if (state.enforced) {
    headers.set("RateLimit", formatRateLimitHeader(policy, state));
  }
}
