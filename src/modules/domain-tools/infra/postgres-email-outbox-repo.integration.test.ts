import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

import { PostgresDatabase, setDatabaseForTests } from "@/infra/db/postgres";
import { runMigrations } from "@/infra/db/run-migrations";
import { getEmailOutboxRepo, setEmailOutboxRepoForTests } from "./postgres-email-outbox-repo";

const integrationUrl = process.env.INTEGRATION_DATABASE_URL?.trim() ?? "";

const NOW = new Date("2026-07-06T12:00:00.000Z");
const STALE_AFTER_MS = 10 * 60 * 1000;

describe.skipIf(!integrationUrl)("PostgresEmailOutboxRepo (integration)", () => {
  let db: PostgresDatabase;

  beforeAll(async () => {
    db = new PostgresDatabase(integrationUrl);
    await runMigrations(db);
    setDatabaseForTests(db);
    setEmailOutboxRepoForTests(null);
  });

  afterAll(async () => {
    setEmailOutboxRepoForTests(null);
    setDatabaseForTests(null);
    await db.close();
  });

  beforeEach(async () => {
    await db.query("TRUNCATE email_outbox CASCADE");
  });

  test("claimPending claims due rows, marks them processing, and does not double-claim", async () => {
    const repo = getEmailOutboxRepo();
    await insertOutbox({ id: "msg-1" });
    await insertOutbox({ id: "msg-2" });

    const claimed = await repo.claimPending(NOW, 10, STALE_AFTER_MS);
    const claimedAgain = await repo.claimPending(NOW, 10, STALE_AFTER_MS);

    expect(claimed.map((item) => item.id).sort()).toEqual(["msg-1", "msg-2"]);
    expect(claimed.every((item) => item.status === "processing")).toBe(true);
    expect(claimedAgain).toHaveLength(0);
  });

  test("concurrent claims never hand the same row to two workers", async () => {
    const repo = getEmailOutboxRepo();
    for (let index = 0; index < 10; index += 1) {
      await insertOutbox({ id: `msg-${index}` });
    }

    const [left, right] = await Promise.all([
      repo.claimPending(NOW, 5, STALE_AFTER_MS),
      repo.claimPending(NOW, 5, STALE_AFTER_MS),
    ]);

    const leftIds = new Set(left.map((item) => item.id));
    const overlap = right.filter((item) => leftIds.has(item.id));

    expect(overlap).toHaveLength(0);
    expect(left.length + right.length).toBe(10);
  });

  test("markSent finalizes a claimed row and rejects a stale claim token", async () => {
    const repo = getEmailOutboxRepo();
    await insertOutbox({ id: "msg-1" });
    const [claimed] = await repo.claimPending(NOW, 1, STALE_AFTER_MS);

    await repo.markSent(claimed.id, claimed.claimToken, NOW);

    const row = await db.query<{ status: string; sent_at: Date | string | null }>(
      "SELECT status, sent_at FROM email_outbox WHERE id = $1",
      [claimed.id]
    );
    expect(row.rows[0].status).toBe("sent");
    expect(row.rows[0].sent_at).not.toBeNull();

    let thrown: unknown = null;
    try {
      await repo.markSent(claimed.id, randomUUID(), NOW);
    } catch (error) {
      thrown = error;
    }
    expect(String(thrown)).toContain("claim lost");
  });

  test("markFailed schedules a retry and the row is only claimable after next_retry_at", async () => {
    const repo = getEmailOutboxRepo();
    await insertOutbox({ id: "msg-1", maxAttempts: 3 });
    const [claimed] = await repo.claimPending(NOW, 1, STALE_AFTER_MS);
    const retryAt = new Date(NOW.getTime() + 15 * 60 * 1000);

    await repo.markFailed(claimed.id, claimed.claimToken, "smtp timeout", retryAt, NOW);

    const row = await db.query<{ status: string; attempt_count: number; last_error: string | null }>(
      "SELECT status, attempt_count, last_error FROM email_outbox WHERE id = $1",
      [claimed.id]
    );
    expect(row.rows[0]).toMatchObject({ status: "failed", attempt_count: 1, last_error: "smtp timeout" });

    expect(await repo.claimPending(new Date(retryAt.getTime() - 1000), 10, STALE_AFTER_MS)).toHaveLength(0);
    expect((await repo.claimPending(new Date(retryAt.getTime() + 1000), 10, STALE_AFTER_MS)).map((item) => item.id)).toEqual([
      "msg-1",
    ]);
  });

  test("rows dead-letter at max attempts and are never claimed again", async () => {
    const repo = getEmailOutboxRepo();
    await insertOutbox({ id: "msg-1", maxAttempts: 1 });
    const [claimed] = await repo.claimPending(NOW, 1, STALE_AFTER_MS);

    await repo.markFailed(claimed.id, claimed.claimToken, "hard bounce", new Date(NOW.getTime() + 1000), NOW);

    const row = await db.query<{ status: string; attempt_count: number }>(
      "SELECT status, attempt_count FROM email_outbox WHERE id = $1",
      [claimed.id]
    );
    expect(row.rows[0]).toMatchObject({ status: "dead", attempt_count: 1 });

    const farFuture = new Date(NOW.getTime() + 365 * 24 * 60 * 60 * 1000);
    expect(await repo.claimPending(farFuture, 10, STALE_AFTER_MS)).toHaveLength(0);
  });

  test("stale processing claims are reclaimed by a new worker", async () => {
    const repo = getEmailOutboxRepo();
    const staleClaimedAt = new Date(NOW.getTime() - STALE_AFTER_MS - 1000);
    await insertOutbox({ id: "msg-1", status: "processing", claimedAt: staleClaimedAt, claimToken: randomUUID() });

    const reclaimed = await repo.claimPending(NOW, 10, STALE_AFTER_MS);

    expect(reclaimed.map((item) => item.id)).toEqual(["msg-1"]);
    expect(reclaimed[0].status).toBe("processing");
  });

  async function insertOutbox(input: {
    id: string;
    status?: "pending" | "processing";
    maxAttempts?: number;
    nextRetryAt?: Date;
    claimedAt?: Date | null;
    claimToken?: string | null;
  }): Promise<void> {
    const createdAt = new Date(NOW.getTime() - 60 * 1000).toISOString();
    await db.query(
      `
        INSERT INTO email_outbox (
          id, notification_id, to_email, subject, text_body, html_body, status,
          attempt_count, max_attempts, last_error, next_retry_at, claimed_at, claim_token,
          sent_at, created_at, updated_at
        )
        VALUES ($1, NULL, 'ada@example.com', 'subject', 'body', NULL, $2, 0, $3, NULL, $4, $5, $6, NULL, $7, $7)
      `,
      [
        input.id,
        input.status ?? "pending",
        input.maxAttempts ?? 3,
        (input.nextRetryAt ?? new Date(NOW.getTime() - 60 * 1000)).toISOString(),
        input.claimedAt ? input.claimedAt.toISOString() : null,
        input.claimToken ?? null,
        createdAt,
      ]
    );
  }
});
