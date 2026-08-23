import { randomUUID } from "node:crypto";

import { getDatabase, type DatabaseConnection } from "@/infra/db/postgres";
import type {
  DomainNotificationRecord,
  MonitoredDomain,
  MonitoredDomainLookupUpdate,
} from "../domain/monitoring";
import type {
  CreateMonitoredDomainInput,
  DomainMonitoringRepo,
  UpdateLookupAndQueueNotificationsInput,
  UpdateLookupAndQueueNotificationsResult,
} from "../application/ports/monitoring-ports";

type MonitoredDomainRow = {
  id: string;
  user_id: string;
  domain: string;
  registrar: string | null;
  expiration_date: Date | string | null;
  days_until_expiration: number | null;
  statuses: unknown;
  nameservers: unknown;
  current_state: "ok" | "warning" | "error";
  last_error: string | null;
  failure_started_at: Date | string | null;
  last_checked_at: Date | string | null;
  next_check_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

type NotificationRow = {
  id: string;
  user_id: string;
  monitored_domain_id: string;
  type: DomainNotificationRecord["type"];
  fingerprint: string;
  created_at: Date | string;
};

class PostgresDomainMonitoringRepo implements DomainMonitoringRepo {
  constructor(private readonly db: DatabaseConnection) {}

  async listByUser(userId: string): Promise<ReadonlyArray<MonitoredDomain>> {
    const result = await this.db.query<MonitoredDomainRow>(
      "SELECT * FROM monitored_domains WHERE user_id = $1 ORDER BY domain ASC",
      [userId]
    );
    return result.rows.map(mapDomain);
  }

  async findByDomainForUser(userId: string, domain: string): Promise<MonitoredDomain | null> {
    const result = await this.db.query<MonitoredDomainRow>(
      "SELECT * FROM monitored_domains WHERE user_id = $1 AND domain = $2",
      [userId, domain]
    );
    return result.rows[0] ? mapDomain(result.rows[0]) : null;
  }

  async create(input: CreateMonitoredDomainInput): Promise<MonitoredDomain> {
    const now = new Date().toISOString();
    const result = await this.db.query<MonitoredDomainRow>(
      `
        INSERT INTO monitored_domains (
          id, user_id, domain, registrar, expiration_date, days_until_expiration,
          statuses, nameservers, current_state, last_error, failure_started_at,
          last_checked_at, next_check_at, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11, $12, $13, $14, $15)
        ON CONFLICT (user_id, domain) DO UPDATE
        SET registrar = EXCLUDED.registrar,
            expiration_date = EXCLUDED.expiration_date,
            days_until_expiration = EXCLUDED.days_until_expiration,
            statuses = EXCLUDED.statuses,
            nameservers = EXCLUDED.nameservers,
            current_state = EXCLUDED.current_state,
            last_error = EXCLUDED.last_error,
            failure_started_at = EXCLUDED.failure_started_at,
            last_checked_at = EXCLUDED.last_checked_at,
            next_check_at = EXCLUDED.next_check_at,
            updated_at = EXCLUDED.updated_at
        RETURNING *
      `,
      [
        randomUUID(),
        input.userId,
        input.domain,
        input.lookup.registrar,
        input.lookup.expirationDate,
        input.lookup.daysUntilExpiration,
        JSON.stringify(input.lookup.statuses),
        JSON.stringify(input.lookup.nameservers),
        input.lookup.currentState,
        input.lookup.lastError,
        input.lookup.failureStartedAt,
        input.lookup.lastCheckedAt,
        input.lookup.nextCheckAt,
        now,
        input.lookup.updatedAt,
      ]
    );
    return mapDomain(result.rows[0]);
  }

  async updateLookup(id: string, lookup: MonitoredDomainLookupUpdate): Promise<MonitoredDomain> {
    const result = await this.updateLookupAndQueueNotifications({ monitoredDomainId: id, lookup, notifications: [] });
    return result.domain;
  }

  async updateLookupAndQueueNotifications(
    input: UpdateLookupAndQueueNotificationsInput
  ): Promise<UpdateLookupAndQueueNotificationsResult> {
    return this.db.transaction(async (tx) => {
      const updated = await updateLookup(tx, input.monitoredDomainId, input.lookup);
      let queuedCount = 0;
      const now = new Date().toISOString();

      for (const notification of input.notifications) {
        const notificationId = randomUUID();
        const inserted = await tx.query<{ id: string }>(
          `
            INSERT INTO domain_notifications (id, user_id, monitored_domain_id, type, fingerprint, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $6)
            ON CONFLICT (fingerprint) DO NOTHING
            RETURNING id
          `,
          [
            notificationId,
            notification.userId,
            notification.monitoredDomainId,
            notification.type,
            notification.fingerprint,
            now,
          ]
        );

        if (!inserted.rows[0]) continue;

        await tx.query(
          `
            INSERT INTO email_outbox (
              id, notification_id, to_email, subject, text_body, html_body, status,
              attempt_count, max_attempts, next_retry_at, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, 'pending', 0, $7, $8, $8, $8)
          `,
          [
            randomUUID(),
            inserted.rows[0].id,
            notification.message.to,
            notification.message.subject,
            notification.message.text,
            notification.message.html ?? null,
            notification.maxAttempts,
            now,
          ]
        );
        queuedCount += 1;
      }

      return { domain: updated, queuedCount };
    });
  }

  async deleteForUser(userId: string, id: string): Promise<boolean> {
    const result = await this.db.query("DELETE FROM monitored_domains WHERE user_id = $1 AND id = $2", [userId, id]);
    return Boolean(result.rowCount && result.rowCount > 0);
  }

  async listDue(now: Date, limit: number): Promise<ReadonlyArray<MonitoredDomain>> {
    const result = await this.db.query<MonitoredDomainRow>(
      `
        SELECT * FROM monitored_domains
        WHERE next_check_at IS NULL OR next_check_at <= $1
        ORDER BY COALESCE(next_check_at, created_at) ASC
        LIMIT $2
      `,
      [now.toISOString(), limit]
    );
    return result.rows.map(mapDomain);
  }

  async hasNotification(fingerprint: string): Promise<boolean> {
    const result = await this.db.query("SELECT 1 FROM domain_notifications WHERE fingerprint = $1", [fingerprint]);
    return Boolean(result.rowCount && result.rowCount > 0);
  }

  async recordNotification(record: Omit<DomainNotificationRecord, "id" | "sentAt">): Promise<DomainNotificationRecord> {
    const now = new Date().toISOString();
    const result = await this.db.query<NotificationRow>(
      `
        INSERT INTO domain_notifications (id, user_id, monitored_domain_id, type, fingerprint, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $6)
        ON CONFLICT (fingerprint) DO UPDATE SET updated_at = EXCLUDED.updated_at
        RETURNING *
      `,
      [randomUUID(), record.userId, record.monitoredDomainId, record.type, record.fingerprint, now]
    );
    return mapNotification(result.rows[0]);
  }
}

let cached: DomainMonitoringRepo | null = null;

export function getDomainMonitoringRepo(): DomainMonitoringRepo {
  if (!cached) cached = new PostgresDomainMonitoringRepo(getDatabase());
  return cached;
}

export function setDomainMonitoringRepoForTests(repo: DomainMonitoringRepo | null): void {
  cached = repo;
}

async function updateLookup(
  db: DatabaseConnection,
  id: string,
  lookup: MonitoredDomainLookupUpdate
): Promise<MonitoredDomain> {
  const result = await db.query<MonitoredDomainRow>(
    `
      UPDATE monitored_domains
      SET registrar = $1,
          expiration_date = $2,
          days_until_expiration = $3,
          statuses = $4::jsonb,
          nameservers = $5::jsonb,
          current_state = $6,
          last_error = $7,
          failure_started_at = $8,
          last_checked_at = $9,
          next_check_at = $10,
          updated_at = $11
      WHERE id = $12
      RETURNING *
    `,
    [
      lookup.registrar,
      lookup.expirationDate,
      lookup.daysUntilExpiration,
      JSON.stringify(lookup.statuses),
      JSON.stringify(lookup.nameservers),
      lookup.currentState,
      lookup.lastError,
      lookup.failureStartedAt,
      lookup.lastCheckedAt,
      lookup.nextCheckAt,
      lookup.updatedAt,
      id,
    ]
  );

  if (!result.rows[0]) throw new Error(`Monitored domain not found: ${id}`);
  return mapDomain(result.rows[0]);
}

function mapDomain(row: MonitoredDomainRow): MonitoredDomain {
  return {
    id: row.id,
    userId: row.user_id,
    domain: row.domain,
    registrar: row.registrar,
    expirationDate: toIsoOrNull(row.expiration_date),
    daysUntilExpiration: row.days_until_expiration,
    statuses: asStringArray(row.statuses),
    nameservers: asStringArray(row.nameservers),
    currentState: row.current_state,
    lastError: row.last_error,
    failureStartedAt: toIsoOrNull(row.failure_started_at),
    lastCheckedAt: toIsoOrNull(row.last_checked_at),
    nextCheckAt: toIsoOrNull(row.next_check_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapNotification(row: NotificationRow): DomainNotificationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    monitoredDomainId: row.monitored_domain_id,
    type: row.type,
    fingerprint: row.fingerprint,
    sentAt: toIso(row.created_at),
  };
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toIsoOrNull(value: Date | string | null): string | null {
  return value ? toIso(value) : null;
}
