/**
 * Next.js instrumentation hook (file convention).
 * Chamado uma vez no startup do server (next dev / next start),
 * antes do primeiro request.
 *
 * Boot (runtime Node): banner ASCII + migrations (RUN_MIGRATIONS_ON_BOOT=true).
 *
 * O branch por NEXT_RUNTIME segue o padrão da doc oficial: a env é substituída
 * estaticamente por bundle, então o require do módulo node é eliminado do
 * bundle edge (que não tem node:fs/pg).
 */

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- padrão da doc do Next pra split por runtime
    const { registerNode } = require("./instrumentation-node") as typeof import("./instrumentation-node");
    await registerNode();
  }
}
