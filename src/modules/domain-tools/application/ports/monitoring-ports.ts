import type {
  DomainNotificationRecord,
  DomainNotificationType,
  MonitoredDomain,
  MonitoredDomainLookupUpdate,
} from "../../domain/monitoring";
import type { EmailMessage } from "@/core/application/ports/i-email-port";

export interface CreateMonitoredDomainInput {
  readonly userId: string;
  readonly domain: string;
  readonly lookup: MonitoredDomainLookupUpdate;
}

export interface DomainMonitoringRepo {
  listByUser(userId: string): Promise<ReadonlyArray<MonitoredDomain>>;
  findByDomainForUser(userId: string, domain: string): Promise<MonitoredDomain | null>;
  create(input: CreateMonitoredDomainInput): Promise<MonitoredDomain>;
  updateLookup(id: string, lookup: MonitoredDomainLookupUpdate): Promise<MonitoredDomain>;
  updateLookupAndQueueNotifications(input: UpdateLookupAndQueueNotificationsInput): Promise<UpdateLookupAndQueueNotificationsResult>;
  deleteForUser(userId: string, id: string): Promise<boolean>;
  listDue(now: Date, limit: number): Promise<ReadonlyArray<MonitoredDomain>>;
  hasNotification(fingerprint: string): Promise<boolean>;
  recordNotification(record: Omit<DomainNotificationRecord, "id" | "sentAt">): Promise<DomainNotificationRecord>;
}

export interface QueuedDomainNotificationInput {
  readonly userId: string;
  readonly monitoredDomainId: string;
  readonly type: DomainNotificationType;
  readonly fingerprint: string;
  readonly message: EmailMessage;
  readonly maxAttempts: number;
}

export interface UpdateLookupAndQueueNotificationsInput {
  readonly monitoredDomainId: string;
  readonly lookup: MonitoredDomainLookupUpdate;
  readonly notifications: ReadonlyArray<QueuedDomainNotificationInput>;
}

export interface UpdateLookupAndQueueNotificationsResult {
  readonly domain: MonitoredDomain;
  readonly queuedCount: number;
}

export interface UserContact {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
}

export interface UserContactPort {
  findContactById(userId: string): Promise<UserContact | null>;
}

export type EmailOutboxStatus = "pending" | "processing" | "sent" | "failed" | "dead";

export interface EmailOutboxItem {
  readonly id: string;
  readonly claimToken: string;
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string | null;
  readonly status: EmailOutboxStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
}

export interface EmailOutboxRepo {
  claimPending(now: Date, limit: number, staleAfterMs: number): Promise<ReadonlyArray<EmailOutboxItem>>;
  markSent(id: string, claimToken: string, now: Date): Promise<void>;
  markFailed(id: string, claimToken: string, error: string, nextRetryAt: Date, now: Date): Promise<void>;
}
