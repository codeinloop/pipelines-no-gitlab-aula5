import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

import { PostgresDatabase, setDatabaseForTests } from "@/infra/db/postgres";
import { runMigrations } from "@/infra/db/run-migrations";
import type { QueuedDomainNotificationInput } from "../application/ports/monitoring-ports";
import type { MonitoredDomainLookupUpdate } from "../domain/monitoring";
import { getDomainMonitoringRepo, setDomainMonitoringRepoForTests } from "./postgres-domain-monitoring-repo";

const integrationUrl = process.env.INTEGRATION_DATABASE_URL?.trim() ?? "";

describe.skipIf(!integrationUrl)("PostgresDomainMonitoringRepo (integration)", () => {
  let db: PostgresDatabase;

  beforeAll(async () => {
    db = new PostgresDatabase(integrationUrl);
    await runMigrations(db);
    setDatabaseForTests(db);
    setDomainMonitoringRepoForTests(null);
  });

  afterAll(async () => {
    setDomainMonitoringRepoForTests(null);
    setDatabaseForTests(null);
    await db.close();
  });

  beforeEach(async () => {
    await db.query("TRUNCATE users CASCADE");
    await createUser("user-a");
    await createUser("user-b");
  });

  test("create persists the domain and listByUser only returns the owner's domains", async () => {
    const repo = getDomainMonitoringRepo();

    const created = await repo.create({ userId: "user-a", domain: "example.com", lookup: lookup() });
    await repo.create({ userId: "user-b", domain: "other.com", lookup: lookup() });

    expect(created.userId).toBe("user-a");
    expect((await repo.listByUser("user-a")).map((item) => item.domain)).toEqual(["example.com"]);
    expect(await repo.findByDomainForUser("user-a", "example.com")).toMatchObject({ id: created.id });
    expect(await repo.findByDomainForUser("user-b", "example.com")).toBeNull();
  });

  test("creating the same (user, domain) twice upserts instead of duplicating", async () => {
    const repo = getDomainMonitoringRepo();

    const first = await repo.create({ userId: "user-a", domain: "example.com", lookup: lookup() });
    const second = await repo.create({
      userId: "user-a",
      domain: "example.com",
      lookup: lookup({ registrar: "New Registrar" }),
    });

    expect(second.id).toBe(first.id);
    expect(second.registrar).toBe("New Registrar");

    const rows = await db.query("SELECT COUNT(*)::int AS count FROM monitored_domains");
    expect(rows.rows[0]).toEqual({ count: 1 });
  });

  test("deleteForUser refuses to delete another user's domain", async () => {
    const repo = getDomainMonitoringRepo();
    const domainB = await repo.create({ userId: "user-b", domain: "other.com", lookup: lookup() });

    expect(await repo.deleteForUser("user-a", domainB.id)).toBe(false);
    expect(await repo.deleteForUser("user-b", domainB.id)).toBe(true);
  });

  test("listDue returns only due domains ordered by next check, respecting the limit", async () => {
    const repo = getDomainMonitoringRepo();
    const now = new Date("2026-07-06T12:00:00.000Z");

    await repo.create({ userId: "user-a", domain: "due-late.com", lookup: lookup({ nextCheckAt: "2026-07-06T11:00:00.000Z" }) });
    await repo.create({ userId: "user-a", domain: "due-early.com", lookup: lookup({ nextCheckAt: "2026-07-06T10:00:00.000Z" }) });
    await repo.create({ userId: "user-a", domain: "not-due.com", lookup: lookup({ nextCheckAt: "2026-07-07T12:00:00.000Z" }) });

    const due = await repo.listDue(now, 10);
    expect(due.map((item) => item.domain)).toEqual(["due-early.com", "due-late.com"]);

    const limited = await repo.listDue(now, 1);
    expect(limited.map((item) => item.domain)).toEqual(["due-early.com"]);
  });

  test("updateLookupAndQueueNotifications queues an outbox row once per fingerprint", async () => {
    const repo = getDomainMonitoringRepo();
    const domain = await repo.create({ userId: "user-a", domain: "example.com", lookup: lookup() });
    const notification = queuedNotification(domain.id);

    const first = await repo.updateLookupAndQueueNotifications({
      monitoredDomainId: domain.id,
      lookup: lookup({ registrar: "Changed Registrar" }),
      notifications: [notification],
    });
    const second = await repo.updateLookupAndQueueNotifications({
      monitoredDomainId: domain.id,
      lookup: lookup({ registrar: "Changed Registrar" }),
      notifications: [notification],
    });

    expect(first.queuedCount).toBe(1);
    expect(first.domain.registrar).toBe("Changed Registrar");
    expect(second.queuedCount).toBe(0);

    const outbox = await db.query<{ status: string; to_email: string }>("SELECT status, to_email FROM email_outbox");
    expect(outbox.rows).toEqual([{ status: "pending", to_email: "ada@example.com" }]);
  });

  test("a failed notification insert rolls back the lookup update atomically", async () => {
    const repo = getDomainMonitoringRepo();
    const domain = await repo.create({ userId: "user-a", domain: "example.com", lookup: lookup() });
    const broken = {
      ...queuedNotification(domain.id),
      message: { to: null as unknown as string, subject: "s", text: "t" },
    };

    let thrown: unknown = null;
    try {
      await repo.updateLookupAndQueueNotifications({
        monitoredDomainId: domain.id,
        lookup: lookup({ registrar: "Should Not Persist" }),
        notifications: [broken],
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);

    const persisted = await repo.findByDomainForUser("user-a", "example.com");
    expect(persisted?.registrar).toBe("Registrar Inc");

    const notifications = await db.query("SELECT COUNT(*)::int AS count FROM domain_notifications");
    expect(notifications.rows[0]).toEqual({ count: 0 });
  });

  async function createUser(id: string): Promise<void> {
    const now = new Date().toISOString();
    await db.query("INSERT INTO users (id, email, name, image_url, created_at, updated_at) VALUES ($1, $2, $3, NULL, $4, $4)", [
      id,
      `${id}@example.com`,
      id,
      now,
    ]);
  }
});

function lookup(overrides: Partial<MonitoredDomainLookupUpdate> = {}): MonitoredDomainLookupUpdate {
  const now = new Date().toISOString();
  return {
    registrar: "Registrar Inc",
    expirationDate: "2026-12-01T00:00:00.000Z",
    daysUntilExpiration: 148,
    statuses: ["active"],
    nameservers: ["ns1.example.com"],
    currentState: "ok",
    lastError: null,
    failureStartedAt: null,
    lastCheckedAt: now,
    nextCheckAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    updatedAt: now,
    ...overrides,
  };
}

function queuedNotification(monitoredDomainId: string): QueuedDomainNotificationInput {
  return {
    userId: "user-a",
    monitoredDomainId,
    type: "registrar_changed",
    fingerprint: `registrar_changed:${monitoredDomainId}:${randomUUID()}`,
    message: { to: "ada@example.com", subject: "Registrar changed", text: "Registrar changed for example.com" },
    maxAttempts: 3,
  };
}
