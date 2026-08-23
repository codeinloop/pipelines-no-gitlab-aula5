import { describe, expect, test } from "bun:test";

import type { IEmailPort } from "@/core/application/ports/i-email-port";
import { EmailOutboxService } from "./email-outbox-service";
import type { EmailOutboxItem, EmailOutboxRepo } from "./ports/monitoring-ports";

describe("EmailOutboxService", () => {
  test("marks claimed messages as sent", async () => {
    const repo = new FakeOutboxRepo([item({ id: "email-1" })]);
    const email = new FakeEmailPort();
    const service = new EmailOutboxService(repo, email, {
      batchLimit: 10,
      retryIntervalMs: 1000,
      claimStaleAfterMs: 1000,
    });

    await expect(service.processPending(new Date("2026-07-06T00:00:00.000Z"))).resolves.toEqual({
      claimed: 1,
      sent: 1,
      failed: 0,
    });
    expect(repo.sentIds).toEqual(["email-1"]);
  });

  test("schedules retry on provider failure", async () => {
    const repo = new FakeOutboxRepo([item({ id: "email-1" })]);
    const email = new FakeEmailPort(true);
    const service = new EmailOutboxService(repo, email, {
      batchLimit: 10,
      retryIntervalMs: 1000,
      claimStaleAfterMs: 1000,
    });

    const originalError = console.error;
    console.error = () => undefined;
    try {
      await expect(service.processPending(new Date("2026-07-06T00:00:00.000Z"))).resolves.toMatchObject({
        claimed: 1,
        sent: 0,
        failed: 1,
      });
    } finally {
      console.error = originalError;
    }
    expect(repo.failedIds).toEqual(["email-1"]);
  });
});

class FakeOutboxRepo implements EmailOutboxRepo {
  sentIds: string[] = [];
  failedIds: string[] = [];

  constructor(private readonly items: EmailOutboxItem[]) {}

  async claimPending(): Promise<ReadonlyArray<EmailOutboxItem>> {
    return this.items;
  }

  async markSent(id: string): Promise<void> {
    this.sentIds.push(id);
  }

  async markFailed(id: string): Promise<void> {
    this.failedIds.push(id);
  }
}

class FakeEmailPort implements IEmailPort {
  constructor(private readonly shouldFail = false) {}

  async send(): Promise<void> {
    if (this.shouldFail) throw new Error("SMTP failed");
  }
}

function item(overrides: Partial<EmailOutboxItem>): EmailOutboxItem {
  return {
    id: "email-1",
    claimToken: "claim-1",
    to: "user@example.com",
    subject: "Subject",
    text: "Body",
    html: null,
    status: "pending",
    attemptCount: 0,
    maxAttempts: 3,
    ...overrides,
  };
}
