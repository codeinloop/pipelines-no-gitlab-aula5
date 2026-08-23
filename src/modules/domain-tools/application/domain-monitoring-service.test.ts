import { describe, expect, test } from "bun:test";

import type { IEmailPort } from "@/core/application/ports/i-email-port";
import type { DomainStatusResult } from "../domain/lookup-types";
import type { DomainNotificationRecord, MonitoredDomain, MonitoredDomainLookupUpdate } from "../domain/monitoring";
import { DomainMonitoringService } from "./domain-monitoring-service";
import type { DomainLookupService } from "./domain-lookup-service";
import { EmailNotificationService } from "./email-notification-service";
import type {
  CreateMonitoredDomainInput,
  DomainMonitoringRepo,
  QueuedDomainNotificationInput,
  UpdateLookupAndQueueNotificationsInput,
  UpdateLookupAndQueueNotificationsResult,
  UserContactPort,
} from "./ports/monitoring-ports";

describe("DomainMonitoringService", () => {
  test("prevents duplicate notifications with stored fingerprints", async () => {
    const now = new Date("2026-07-06T00:00:00.000Z");
    const repo = new FakeMonitoringRepo([
      domain({
        expirationDate: "2026-07-13T00:00:00.000Z",
        daysUntilExpiration: 7,
        nextCheckAt: null,
      }),
    ]);
    const email = new FakeEmailPort();
    const service = new DomainMonitoringService(
      repo,
      lookupService({
        domain: "example.com",
        source: "rdap",
        status: "ok",
        checkedAt: now.toISOString(),
        registrar: "Example Registrar",
        expiresAt: "2026-07-13T00:00:00.000Z",
        daysUntilExpiration: 7,
        domainStatuses: ["active"],
        nameservers: ["ns1.example.com"],
        warnings: [],
      }),
      new EmailNotificationService(email),
      userContacts(),
      { thresholdsDays: [30, 15, 7, 1], checkIntervalHours: 24, batchLimit: 10, emailOutboxMaxAttempts: 3 }
    );

    await expect(service.runDueChecks(now)).resolves.toMatchObject({ checked: 1, failed: 0, notified: 1 });
    repo.domains[0] = { ...repo.domains[0], nextCheckAt: null };
    await expect(service.runDueChecks(now)).resolves.toMatchObject({ checked: 1, failed: 0, notified: 0 });
    expect(email.sent).toHaveLength(0);
    expect(repo.outbox).toHaveLength(1);
  });
});

class FakeMonitoringRepo implements DomainMonitoringRepo {
  notifications: DomainNotificationRecord[] = [];
  outbox: QueuedDomainNotificationInput[] = [];

  constructor(public domains: MonitoredDomain[]) {}

  async listByUser(userId: string): Promise<ReadonlyArray<MonitoredDomain>> {
    return this.domains.filter((domain) => domain.userId === userId);
  }

  async findByDomainForUser(userId: string, name: string): Promise<MonitoredDomain | null> {
    return this.domains.find((domain) => domain.userId === userId && domain.domain === name) ?? null;
  }

  async create(input: CreateMonitoredDomainInput): Promise<MonitoredDomain> {
    const created = domain({ id: `domain-${this.domains.length + 1}`, userId: input.userId, domain: input.domain, ...input.lookup });
    this.domains.push(created);
    return created;
  }

  async updateLookup(id: string, lookup: MonitoredDomainLookupUpdate): Promise<MonitoredDomain> {
    const index = this.domains.findIndex((domain) => domain.id === id);
    if (index < 0) throw new Error("not found");
    this.domains[index] = { ...this.domains[index], ...lookup };
    return this.domains[index];
  }

  async updateLookupAndQueueNotifications(
    input: UpdateLookupAndQueueNotificationsInput
  ): Promise<UpdateLookupAndQueueNotificationsResult> {
    const domain = await this.updateLookup(input.monitoredDomainId, input.lookup);
    let queuedCount = 0;

    for (const notification of input.notifications) {
      if (this.notifications.some((existing) => existing.fingerprint === notification.fingerprint)) continue;
      this.notifications.push({
        id: `notification-${this.notifications.length + 1}`,
        userId: notification.userId,
        monitoredDomainId: notification.monitoredDomainId,
        type: notification.type,
        fingerprint: notification.fingerprint,
        sentAt: new Date().toISOString(),
      });
      this.outbox.push(notification);
      queuedCount += 1;
    }

    return { domain, queuedCount };
  }

  async deleteForUser(userId: string, id: string): Promise<boolean> {
    const before = this.domains.length;
    this.domains = this.domains.filter((domain) => !(domain.userId === userId && domain.id === id));
    return this.domains.length !== before;
  }

  async listDue(now: Date, limit: number): Promise<ReadonlyArray<MonitoredDomain>> {
    return this.domains
      .filter((domain) => !domain.nextCheckAt || Date.parse(domain.nextCheckAt) <= now.getTime())
      .slice(0, limit);
  }

  async hasNotification(fingerprint: string): Promise<boolean> {
    return this.notifications.some((notification) => notification.fingerprint === fingerprint);
  }

  async recordNotification(record: Omit<DomainNotificationRecord, "id" | "sentAt">): Promise<DomainNotificationRecord> {
    const notification = { ...record, id: `notification-${this.notifications.length + 1}`, sentAt: new Date().toISOString() };
    this.notifications.push(notification);
    return notification;
  }
}

class FakeEmailPort implements IEmailPort {
  sent: string[] = [];

  async send(message: { subject: string }): Promise<void> {
    this.sent.push(message.subject);
  }
}

function lookupService(result: DomainStatusResult): DomainLookupService {
  return {
    async lookupStatus() {
      return result;
    },
  } as unknown as DomainLookupService;
}

function userContacts(): UserContactPort {
  return {
    async findContactById(userId) {
      return { id: userId, email: "user@example.com", name: "User" };
    },
  };
}

function domain(overrides: Partial<MonitoredDomain>): MonitoredDomain {
  return {
    id: "domain-1",
    userId: "user-1",
    domain: "example.com",
    registrar: "Example Registrar",
    expirationDate: "2026-08-01T00:00:00.000Z",
    daysUntilExpiration: 26,
    statuses: ["active"],
    nameservers: ["ns1.example.com"],
    currentState: "ok",
    lastError: null,
    failureStartedAt: null,
    lastCheckedAt: "2026-07-06T00:00:00.000Z",
    nextCheckAt: "2026-07-06T00:00:00.000Z",
    createdAt: "2026-07-06T00:00:00.000Z",
    updatedAt: "2026-07-06T00:00:00.000Z",
    ...overrides,
  };
}
