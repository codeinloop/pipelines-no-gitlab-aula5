import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

import { PostgresDatabase, setDatabaseForTests } from "@/infra/db/postgres";
import { runMigrations } from "@/infra/db/run-migrations";
import { getUserRepo, setUserRepoForTests } from "./postgres-user-repo";

const integrationUrl = process.env.INTEGRATION_DATABASE_URL?.trim() ?? "";

describe.skipIf(!integrationUrl)("PostgresUserRepo (integration)", () => {
  let db: PostgresDatabase;

  beforeAll(async () => {
    db = new PostgresDatabase(integrationUrl);
    await runMigrations(db);
    setDatabaseForTests(db);
    setUserRepoForTests(null);
  });

  afterAll(async () => {
    setUserRepoForTests(null);
    setDatabaseForTests(null);
    await db.close();
  });

  beforeEach(async () => {
    await db.query("TRUNCATE users CASCADE");
  });

  test("upsertOAuthUser creates the user and the provider mapping", async () => {
    const repo = getUserRepo();

    const created = await repo.upsertOAuthUser(profile());

    expect(created.email).toBe("ada@example.com");
    expect(await repo.findById(created.id)).toMatchObject({ id: created.id, email: "ada@example.com" });
    expect(await repo.findByProviderAccount("google", "google-sub-1")).toMatchObject({ id: created.id });
  });

  test("upserting the same provider account keeps the internal user id and refreshes the profile", async () => {
    const repo = getUserRepo();

    const first = await repo.upsertOAuthUser(profile());
    const second = await repo.upsertOAuthUser(profile({ email: "ada.new@example.com", name: "Ada L." }));

    expect(second.id).toBe(first.id);
    expect(second.email).toBe("ada.new@example.com");
    expect(second.name).toBe("Ada L.");

    const users = await db.query("SELECT COUNT(*)::int AS count FROM users");
    expect(users.rows[0]).toEqual({ count: 1 });
  });

  test("a new provider account with a known email links to the existing internal user", async () => {
    const repo = getUserRepo();

    const first = await repo.upsertOAuthUser(profile());
    const linked = await repo.upsertOAuthUser(profile({ providerAccountId: "google-sub-2", email: "ADA@example.com" }));

    expect(linked.id).toBe(first.id);

    const accounts = await db.query("SELECT COUNT(*)::int AS count FROM user_oauth_accounts");
    expect(accounts.rows[0]).toEqual({ count: 2 });
  });

  test("findById returns null for unknown users", async () => {
    expect(await getUserRepo().findById("missing")).toBeNull();
  });
});

function profile(overrides: Partial<Parameters<ReturnType<typeof getUserRepo>["upsertOAuthUser"]>[0]> = {}) {
  return {
    provider: "google" as const,
    providerAccountId: "google-sub-1",
    email: "ada@example.com",
    emailVerified: true,
    name: "Ada Lovelace",
    imageUrl: null,
    ...overrides,
  };
}
