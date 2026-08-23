import { getEmailPort } from "@/infra/email/email-factory";
import { EmailOutboxService, type EmailOutboxConfig } from "../application/email-outbox-service";
import { getEmailOutboxRepo } from "./postgres-email-outbox-repo";

let cached: EmailOutboxService | null = null;

export function getEmailOutboxService(): EmailOutboxService {
  if (!cached) cached = new EmailOutboxService(getEmailOutboxRepo(), getEmailPort(), getEmailOutboxConfig());
  return cached;
}

export function getEmailOutboxConfig(): EmailOutboxConfig {
  return {
    batchLimit: parsePositiveNumber(process.env.EMAIL_OUTBOX_BATCH_LIMIT, 50),
    retryIntervalMs: parsePositiveNumber(process.env.EMAIL_OUTBOX_RETRY_INTERVAL_MS, 15 * 60 * 1000),
    claimStaleAfterMs: parsePositiveNumber(process.env.EMAIL_OUTBOX_CLAIM_STALE_MS, 10 * 60 * 1000),
  };
}

function parsePositiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
