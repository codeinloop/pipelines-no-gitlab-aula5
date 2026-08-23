import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const REQUIRED_TABLES = [
  "users",
  "user_oauth_accounts",
  "monitored_domains",
  "domain_notifications",
  "email_outbox",
  "rate_limit_counters",
] as const;

async function main() {
  const migrationsDir = path.join(process.cwd(), "migrations");
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  if (files.length === 0) throw new Error("No SQL migration files found");

  const combined = (
    await Promise.all(files.map((file) => readFile(path.join(migrationsDir, file), "utf8")))
  ).join("\n");

  for (const table of REQUIRED_TABLES) {
    if (!combined.includes(`CREATE TABLE IF NOT EXISTS ${table}`)) {
      throw new Error(`Missing required table in migrations: ${table}`);
    }
  }

  for (const invariant of [
    "status TEXT NOT NULL CHECK",
    "attempt_count INTEGER NOT NULL DEFAULT 0 CHECK",
    "ON DELETE CASCADE",
    "email_outbox_stale_processing_idx",
  ]) {
    if (!combined.includes(invariant)) throw new Error(`Migration invariant missing: ${invariant}`);
  }

  console.info(`[db] validated ${files.length} migration(s)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
