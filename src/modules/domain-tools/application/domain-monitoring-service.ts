import { ValidationError } from "@/core/domain/errors";
import { createLookupUpdate, type MonitoredDomain } from "../domain/monitoring";
import { toRegistrableDomain, validateDomain } from "../domain/domain-name";
import type { DomainLookupService } from "./domain-lookup-service";
import type { EmailNotificationService } from "./email-notification-service";
import { evaluateDomainNotifications } from "./notification-policy";
import type { DomainMonitoringRepo, QueuedDomainNotificationInput, UserContactPort } from "./ports/monitoring-ports";

export interface DomainMonitoringConfig {
  readonly thresholdsDays: ReadonlyArray<number>;
  readonly checkIntervalHours: number;
  readonly batchLimit: number;
  readonly emailOutboxMaxAttempts: number;
}

export interface MonitoringBatchResult {
  readonly checked: number;
  readonly failed: number;
  readonly notified: number;
}

export class DomainMonitoringService {
  constructor(
    private readonly repo: DomainMonitoringRepo,
    private readonly lookup: DomainLookupService,
    private readonly emailNotifications: EmailNotificationService,
    private readonly users: UserContactPort,
    private readonly config: DomainMonitoringConfig
  ) {}

  async listDomains(userId: string): Promise<ReadonlyArray<MonitoredDomain>> {
    return this.repo.listByUser(userId);
  }

  async addDomain(userId: string, input: string): Promise<MonitoredDomain> {
    const validation = validateDomain(input);
    if (!validation.ok) {
      throw new ValidationError([{ field: "domain", reason: validation.reason }]);
    }

    // Monitoramento opera no nível do registro — subdomínio é salvo como o domínio registrável.
    const domain = toRegistrableDomain(validation.domain) ?? validation.domain;

    const existing = await this.repo.findByDomainForUser(userId, domain);
    if (existing) return existing;

    const now = new Date();
    const status = await this.lookup.lookupStatus(domain, now);
    const lookup = createLookupUpdate(status, null, now, this.nextCheckAt(now), this.warningThresholdDays());

    return this.repo.create({ userId, domain, lookup });
  }

  async removeDomain(userId: string, id: string): Promise<void> {
    const removed = await this.repo.deleteForUser(userId, id);
    if (!removed) throw new ValidationError([{ field: "id", reason: "domain not found" }]);
  }

  async runDueChecks(now = new Date()): Promise<MonitoringBatchResult> {
    const due = await this.repo.listDue(now, this.config.batchLimit);
    let checked = 0;
    let failed = 0;
    let notified = 0;

    for (const domain of due) {
      try {
        notified += await this.checkDomain(domain, now);
        checked += 1;
      } catch (error) {
        failed += 1;
        console.error("[domain-monitoring] failed to check domain", { domain: domain.domain, error });
      }
    }

    return { checked, failed, notified };
  }

  private async checkDomain(previous: MonitoredDomain, now: Date): Promise<number> {
    const status = await this.lookup.lookupStatus(previous.domain, now);
    const lookup = createLookupUpdate(status, previous, now, this.nextCheckAt(now), this.warningThresholdDays());
    const updated = { ...previous, ...lookup } satisfies MonitoredDomain;
    const user = await this.users.findContactById(previous.userId);

    if (!user) {
      await this.repo.updateLookupAndQueueNotifications({
        monitoredDomainId: previous.id,
        lookup,
        notifications: [],
      });
      return 0;
    }

    const candidates = evaluateDomainNotifications({
      before: previous,
      after: updated,
      thresholdsDays: this.config.thresholdsDays,
    });

    const notifications: QueuedDomainNotificationInput[] = [];
    for (const candidate of candidates) {
      notifications.push({
        userId: updated.userId,
        monitoredDomainId: updated.id,
        type: candidate.type,
        fingerprint: candidate.fingerprint,
        message: this.emailNotifications.createDomainAlert({ user, domain: updated, candidate }),
        maxAttempts: this.config.emailOutboxMaxAttempts,
      });
    }

    const result = await this.repo.updateLookupAndQueueNotifications({
      monitoredDomainId: previous.id,
      lookup,
      notifications,
    });

    return result.queuedCount;
  }

  private nextCheckAt(now: Date): Date {
    return new Date(now.getTime() + this.config.checkIntervalHours * 60 * 60 * 1000);
  }

  private warningThresholdDays(): number {
    return Math.max(...this.config.thresholdsDays, 30);
  }
}
