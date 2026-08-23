import { getDatabase } from "../src/infra/db/postgres";
import { runMigrations } from "../src/infra/db/run-migrations";

async function main() {
  const applied = await runMigrations(getDatabase());
  for (const file of applied) console.info(`[db] applied ${file}`);
  if (applied.length === 0) console.info("[db] no pending migrations");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
