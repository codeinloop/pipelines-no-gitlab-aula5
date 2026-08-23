import type { IRateLimiter, RateLimitDecision, RateLimitPolicy } from "@/core/application/ports/i-rate-limiter";
import type { DatabaseConnection } from "@/infra/db/postgres";

/**
 * Fixed-window counter em Postgres (tabela rate_limit_counters, migration
 * 0002). Um único statement atômico por request — o UPSERT serializa réplicas
 * concorrentes no lock da linha, correto por construção. Bucketing usa o
 * relógio do BANCO (now()), então réplicas com clock skew concordam na janela.
 *
 * FAIL OPEN: qualquer erro do banco loga um aviso e permite a request
 * (enforced=false) — o banco fora do ar não pode derrubar a API de lookup
 * read-only; o WAF continua sendo o backstop volumétrico.
 */

const UPSERT_SQL = `
INSERT INTO rate_limit_counters (key, window_start, count)
VALUES (
  $1,
  to_timestamp(floor(extract(epoch FROM now()) / $2) * $2),
  1
)
ON CONFLICT (key, window_start)
DO UPDATE SET count = rate_limit_counters.count + 1
RETURNING
  count,
  GREATEST(
    0,
    ceil(extract(epoch FROM window_start) + $2 - extract(epoch FROM now()))
  )::int AS reset_seconds
`;

/** Mantém a janela anterior por perto (upgrade futuro p/ sliding weighted-window). */
const CLEANUP_SQL = `
DELETE FROM rate_limit_counters
WHERE window_start < now() - make_interval(secs => $1 * 2)
`;

const DEFAULT_CLEANUP_PROBABILITY = 0.01;

export class PostgresRateLimiter implements IRateLimiter {
  constructor(
    private readonly db: DatabaseConnection,
    private readonly options: {
      readonly cleanupProbability?: number;
      readonly random?: () => number;
      readonly warn?: (message: string, error: unknown) => void;
    } = {}
  ) {}

  async limit(key: string, policy: RateLimitPolicy): Promise<RateLimitDecision> {
    try {
      const result = await this.db.query<{ count: number; reset_seconds: number }>(UPSERT_SQL, [
        key,
        policy.windowSeconds,
      ]);

      const row = result.rows[0];
      const count = Number(row?.count ?? 0);
      const resetSeconds = Number(row?.reset_seconds ?? policy.windowSeconds);

      this.maybeCleanup(policy.windowSeconds);

      return {
        allowed: count <= policy.limit,
        limit: policy.limit,
        remaining: Math.max(policy.limit - count, 0),
        resetSeconds,
        enforced: true,
      };
    } catch (error) {
      this.warn("[rate-limit] postgres backend failed; failing open", error);
      return {
        allowed: true,
        limit: policy.limit,
        remaining: policy.limit,
        resetSeconds: policy.windowSeconds,
        enforced: false,
      };
    }
  }

  /** Limpeza oportunística (~1/100 requests), fire-and-forget, erros engolidos. */
  private maybeCleanup(windowSeconds: number): void {
    const random = this.options.random ?? Math.random;
    const probability = this.options.cleanupProbability ?? DEFAULT_CLEANUP_PROBABILITY;
    if (random() >= probability) return;

    void this.db.query(CLEANUP_SQL, [windowSeconds]).catch((error) => {
      this.warn("[rate-limit] counter cleanup failed", error);
    });
  }

  private warn(message: string, error: unknown): void {
    const warn = this.options.warn ?? ((msg: string, err: unknown) => console.warn(msg, err));
    warn(message, error);
  }
}
