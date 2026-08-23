/**
 * Side-effects de boot exclusivos do runtime Node — carregado pelo
 * instrumentation.ts APENAS no branch nodejs (o bundle edge elimina este
 * módulo por dead-code, então imports de node:fs/pg são seguros aqui).
 */

export async function registerNode(): Promise<void> {
  // Não polui o stdout do `next build` — banner só pra runtime de servidor.
  const phase = process.env.NEXT_PHASE ?? "";
  if (phase.includes("build") || phase.includes("export")) return;

  const { printBanner } = await import("@/shared/banner");
  printBanner();

  await runBootMigrations();
}

/**
 * Aplica as migrations pendentes antes de servir tráfego (deploys K8s).
 * Réplicas concorrentes serializam via advisory lock dentro do runner.
 *
 * Falha NÃO derruba o servidor: as ferramentas públicas não dependem do
 * banco — só auth/monitoramento quebrariam, e o erro fica gritante no log.
 */
async function runBootMigrations(): Promise<void> {
  if (process.env.RUN_MIGRATIONS_ON_BOOT !== "true") return;

  const { getDatabase } = await import("@/infra/db/postgres");
  const { runMigrations } = await import("@/infra/db/run-migrations");

  try {
    const applied = await runMigrations(getDatabase());
    if (applied.length > 0) {
      console.info(`[db] boot migrations applied: ${applied.join(", ")}`);
    } else {
      console.info("[db] boot migrations: nothing pending");
    }
  } catch (error) {
    console.error("[db] BOOT MIGRATIONS FAILED — auth/monitoramento indisponíveis até resolver", error);
  }
}
