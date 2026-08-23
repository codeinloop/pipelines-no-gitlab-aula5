import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import type { DatabaseConnection } from "./postgres";

// Chave do advisory lock de migração (arbitrária, única por app no cluster PG).
const MIGRATION_LOCK_KEY = 727_001;

/**
 * Aplica as migrations pendentes de `migrations/` em UMA transação, guardada
 * por `pg_advisory_xact_lock`: réplicas subindo em paralelo (HPA, rollout)
 * serializam — a primeira migra, as demais veem `schema_migrations` preenchida
 * e não fazem nada. O lock é transacional (solta sozinho no commit/rollback).
 */
export async function runMigrations(
  db: DatabaseConnection,
  migrationsDir = path.join(process.cwd(), "migrations")
): Promise<ReadonlyArray<string>> {
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
  const applied: string[] = [];

  await db.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK_KEY]);

    await tx.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL
      )
    `);

    for (const file of files) {
      const existing = await tx.query("SELECT filename FROM schema_migrations WHERE filename = $1", [file]);
      if (existing.rowCount && existing.rowCount > 0) continue;

      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      await tx.query(sql);
      await tx.query("INSERT INTO schema_migrations (filename, applied_at) VALUES ($1, $2)", [
        file,
        new Date().toISOString(),
      ]);
      applied.push(file);
    }
  });

  return applied;
}
