import type { IEmailPort } from "@/core/application/ports/i-email-port";
import type { EmailOutboxRepo } from "./ports/monitoring-ports";

export interface EmailOutboxConfig {
  readonly batchLimit: number;
  readonly retryIntervalMs: number;
  readonly claimStaleAfterMs: number;
}

export interface EmailOutboxProcessResult {
  readonly claimed: number;
  readonly sent: number;
  readonly failed: number;
}

export class EmailOutboxService {
  constructor(
    private readonly repo: EmailOutboxRepo,
    private readonly email: IEmailPort,
    private readonly config: EmailOutboxConfig
  ) {}

  async processPending(now = new Date()): Promise<EmailOutboxProcessResult> {
    const claimed = await this.repo.claimPending(now, this.config.batchLimit, this.config.claimStaleAfterMs);
    let sent = 0;
    let failed = 0;

    for (const item of claimed) {
      try {
        await this.email.send({
          to: item.to,
          subject: item.subject,
          text: item.text,
          html: item.html ?? undefined,
        });
        await this.repo.markSent(item.id, item.claimToken, new Date());
        sent += 1;
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : "Unknown email sending failure";
        await this.repo.markFailed(item.id, item.claimToken, message, new Date(Date.now() + this.config.retryIntervalMs), new Date());
        console.error("[email-outbox] failed to send email", { id: item.id, error });
      }
    }

    return { claimed: claimed.length, sent, failed };
  }
}
