import type { IRateLimiter, RateLimitPolicy } from "@/core/application/ports/i-rate-limiter";
import { getDatabase } from "@/infra/db/postgres";
import { PostgresRateLimiter } from "./postgres-rate-limiter";
import { WafDelegatedRateLimiter } from "./waf-delegated-rate-limiter";

/**
 * Seleção por env (RATE_LIMIT_BACKEND): "waf" (default — enforcement no
 * WAF/ingress, app só anuncia a policy) | "postgres" (enforcement in-app).
 * Valor desconhecido → default waf + um aviso (nunca crashar rollout por typo,
 * nunca passar a enforcar por acidente).
 */

const DEFAULT_RPM = 60;
const DEFAULT_WINDOW_SECONDS = 60;

/** Nome da policy é parte do contrato público da API, não config de deploy. */
const ANON_POLICY_NAME = "anon";

let cached: IRateLimiter | null = null;
let warnedUnknownBackend = false;

export function getRateLimiter(): IRateLimiter {
  if (!cached) {
    cached = createRateLimiter();
  }
  return cached;
}

export function setRateLimiterForTests(limiter: IRateLimiter | null): void {
  cached = limiter;
  warnedUnknownBackend = false;
}

/** Policy anônima anunciada/aplicada — manter em sincronia com a regra do WAF. */
export function getAnonRateLimitPolicy(): RateLimitPolicy {
  return {
    name: ANON_POLICY_NAME,
    limit: parsePositiveInt(process.env.RATE_LIMIT_RPM, DEFAULT_RPM),
    windowSeconds: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_SECONDS, DEFAULT_WINDOW_SECONDS),
  };
}

function createRateLimiter(): IRateLimiter {
  const backend = process.env.RATE_LIMIT_BACKEND?.trim().toLowerCase() || "waf";

  if (backend === "postgres") {
    return new PostgresRateLimiter(getDatabase());
  }

  if (backend !== "waf" && !warnedUnknownBackend) {
    warnedUnknownBackend = true;
    console.warn(`[rate-limit] unknown RATE_LIMIT_BACKEND "${backend}"; defaulting to "waf" (no in-app enforcement)`);
  }

  return new WafDelegatedRateLimiter();
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw?.trim());
  return Number.isInteger(value) && value > 0 ? value : fallback;
}
