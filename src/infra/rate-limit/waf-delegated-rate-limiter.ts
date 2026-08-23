import type { IRateLimiter, RateLimitDecision, RateLimitPolicy } from "@/core/application/ports/i-rate-limiter";

/**
 * Backend padrão: o enforcement fica no WAF/ingress (decisão de produto).
 * O app só anuncia a policy via RateLimit-Policy; nunca conta nem bloqueia.
 * Zero I/O, zero estado — trivialmente seguro em multi-replica.
 */
export class WafDelegatedRateLimiter implements IRateLimiter {
  async limit(_key: string, policy: RateLimitPolicy): Promise<RateLimitDecision> {
    return {
      allowed: true,
      limit: policy.limit,
      remaining: policy.limit,
      resetSeconds: policy.windowSeconds,
      enforced: false,
    };
  }
}
