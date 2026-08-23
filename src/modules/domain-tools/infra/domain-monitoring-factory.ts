import { getUserRepo } from "@/infra/auth/postgres-user-repo";
import { getEmailPort } from "@/infra/email/email-factory";
import { DomainMonitoringService, type DomainMonitoringConfig } from "../application/domain-monitoring-service";
import { EmailNotificationService } from "../application/email-notification-service";
import type { UserContactPort } from "../application/ports/monitoring-ports";
import { getDomainLookupService } from "./domain-lookup-factory";
import { getDomainMonitoringRepo } from "./postgres-domain-monitoring-repo";

let cached: DomainMonitoringService | null = null;

export function getDomainMonitoringService(): DomainMonitoringService {
  if (!cached) {
    cached = new DomainMonitoringService(
      getDomainMonitoringRepo(),
      getDomainLookupService(),
      new EmailNotificationService(getEmailPort()),
      createUserContactPort(),
      getMonitoringConfig()
    );
  }

  return cached;
}

export function setDomainMonitoringServiceForTests(service: DomainMonitoringService | null): void {
  cached = service;
}

export function getMonitoringConfig(): DomainMonitoringConfig {
  return {
    thresholdsDays: parseThresholds(process.env.DOMAIN_MONITORING_THRESHOLDS_DAYS ?? "30,15,7,1"),
    checkIntervalHours: parsePositiveNumber(process.env.DOMAIN_MONITORING_INTERVAL_HOURS, 24),
    batchLimit: parsePositiveNumber(process.env.DOMAIN_MONITORING_BATCH_LIMIT, 100),
    emailOutboxMaxAttempts: parsePositiveNumber(process.env.EMAIL_OUTBOX_MAX_ATTEMPTS, 3),
  };
}

function createUserContactPort(): UserContactPort {
  const repo = getUserRepo();
  return {
    async findContactById(userId) {
      const user = await repo.findById(userId);
      return user ? { id: user.id, email: user.email, name: user.name } : null;
    },
  };
}

function parseThresholds(value: string): number[] {
  const thresholds = value
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item) && item > 0)
    .sort((a, b) => b - a);

  return thresholds.length > 0 ? thresholds : [30, 15, 7, 1];
}

function parsePositiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
