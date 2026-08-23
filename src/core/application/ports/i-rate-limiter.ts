/**
 * Port para rate limiting do API público (/api/v1). Implementações concretas
 * em `src/infra/rate-limit/` (WAF-delegated por padrão; Postgres fixed-window
 * quando o enforcement precisar ser in-app).
 *
 * Mantém o domínio independente do backend, no mesmo espírito de ITelemetry.
 */

/** A named quota: `limit` requests per `windowSeconds` per key. */
export interface RateLimitPolicy {
  /** Short token used as the policy name in RateLimit-Policy (sf-string). */
  readonly name: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly limit: number;
  /** Requests left in the current window (0 when denied). */
  readonly remaining: number;
  /** Seconds until the current window resets (Retry-After / t param). */
  readonly resetSeconds: number;
  /**
   * false when the backend does not actually count/enforce (WAF-delegated).
   * The HTTP wrapper uses this to decide whether to emit the RateLimit
   * current-state header (the policy header is always emitted).
   */
  readonly enforced: boolean;
}

export interface IRateLimiter {
  /**
   * Registers one request for `key` under `policy` and decides.
   * MUST be safe under concurrent calls from multiple replicas.
   * Implementations MUST fail open (allowed=true, enforced=false) on backend
   * errors — availability of a free lookup API beats strictness; the WAF
   * remains the volumetric backstop.
   */
  limit(key: string, policy: RateLimitPolicy): Promise<RateLimitDecision>;
}
