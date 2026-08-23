import { randomUUID } from "node:crypto";

import { getDatabase, type DatabaseConnection } from "@/infra/db/postgres";
import type { EmailOutboxItem, EmailOutboxRepo } from "../application/ports/monitoring-ports";

type EmailOutboxRow = {
  id: string;
  claim_token: string;
  to_email: string;
  subject: string;
  text_body: string;
  html_body: string | null;
  status: EmailOutboxItem["status"];
  attempt_count: number;
  max_attempts: number;
};

class PostgresEmailOutboxRepo implements EmailOutboxRepo {
  constructor(private readonly db: DatabaseConnection) {}

  async claimPending(now: Date, limit: number, staleAfterMs: number): Promise<ReadonlyArray<EmailOutboxItem>> {
    const claimToken = randomUUID();
    const nowIso = now.toISOString();
    const staleBefore = new Date(now.getTime() - staleAfterMs).toISOString();

    const result = await this.db.query<EmailOutboxRow>(
      `
        WITH candidates AS (
          SELECT id
          FROM email_outbox
          WHERE (
            (status IN ('pending', 'failed') AND next_retry_at <= $1)
            OR (status = 'processing' AND claimed_at IS NOT NULL AND claimed_at <= $2)
          )
          LIMIT $3
          FOR UPDATE SKIP LOCKED
        )
        UPDATE email_outbox e
        SET status = 'processing', claimed_at = $1, claim_token = $4, updated_at = $1
        FROM candidates
        WHERE e.id = candidates.id
        RETURNING e.*
      `,
      [nowIso, staleBefore, limit, claimToken]
    );

    return result.rows.map(mapOutboxItem);
  }

  async markSent(id: string, claimToken: string, now: Date): Promise<void> {
    const nowIso = now.toISOString();
    const result = await this.db.query(
      `
        UPDATE email_outbox
        SET status = 'sent', sent_at = $1, updated_at = $1, last_error = NULL, claimed_at = NULL, claim_token = NULL
        WHERE id = $2 AND claim_token = $3 AND status = 'processing'
      `,
      [nowIso, id, claimToken]
    );
    if (!result.rowCount) throw new Error(`Email outbox claim lost before marking sent: ${id}`);
  }

  async markFailed(id: string, claimToken: string, error: string, nextRetryAt: Date, now: Date): Promise<void> {
    const nowIso = now.toISOString();
    const result = await this.db.query(
      `
        UPDATE email_outbox
        SET attempt_count = attempt_count + 1,
            status = CASE WHEN attempt_count + 1 >= max_attempts THEN 'dead' ELSE 'failed' END,
            last_error = $1,
            next_retry_at = CASE WHEN attempt_count + 1 >= max_attempts THEN next_retry_at ELSE $2 END,
            claimed_at = NULL,
            claim_token = NULL,
            updated_at = $3
        WHERE id = $4 AND claim_token = $5 AND status = 'processing'
      `,
      [error, nextRetryAt.toISOString(), nowIso, id, claimToken]
    );
    if (!result.rowCount) throw new Error(`Email outbox claim lost before marking failed: ${id}`);
  }
}

let cached: EmailOutboxRepo | null = null;

export function getEmailOutboxRepo(): EmailOutboxRepo {
  if (!cached) cached = new PostgresEmailOutboxRepo(getDatabase());
  return cached;
}

export function setEmailOutboxRepoForTests(repo: EmailOutboxRepo | null): void {
  cached = repo;
}

function mapOutboxItem(row: EmailOutboxRow): EmailOutboxItem {
  return {
    id: row.id,
    claimToken: row.claim_token,
    to: row.to_email,
    subject: row.subject,
    text: row.text_body,
    html: row.html_body,
    status: row.status,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
  };
}
