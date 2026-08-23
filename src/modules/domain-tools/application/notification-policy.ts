import type { DomainNotificationType, MonitoredDomain } from "../domain/monitoring";

export interface DomainNotificationCandidate {
  readonly type: DomainNotificationType;
  readonly fingerprint: string;
  readonly subject: string;
  readonly reason: string;
}

export function evaluateDomainNotifications(input: {
  readonly before: MonitoredDomain | null;
  readonly after: MonitoredDomain;
  readonly thresholdsDays: ReadonlyArray<number>;
}): DomainNotificationCandidate[] {
  const candidates: DomainNotificationCandidate[] = [];
  const { before, after } = input;

  const threshold = selectExpirationThreshold(after.daysUntilExpiration, input.thresholdsDays);
  if (after.expirationDate && threshold !== null) {
    const dateKey = after.expirationDate.slice(0, 10);
    candidates.push({
      type: "expiration_threshold",
      fingerprint: `${after.id}:expiration:${dateKey}:${threshold}`,
      subject: `${after.domain} expires in ${after.daysUntilExpiration} day${after.daysUntilExpiration === 1 ? "" : "s"}`,
      reason: `The domain is within the ${threshold}-day expiration alert threshold.`,
    });
  }

  if (before?.expirationDate && after.expirationDate && before.expirationDate !== after.expirationDate) {
    candidates.push({
      type: "expiration_changed",
      fingerprint: `${after.id}:expiration-changed:${after.expirationDate.slice(0, 10)}`,
      subject: `${after.domain} expiration date changed`,
      reason: `Expiration changed from ${before.expirationDate.slice(0, 10)} to ${after.expirationDate.slice(0, 10)}.`,
    });
  }

  if (before?.registrar && after.registrar && normalize(before.registrar) !== normalize(after.registrar)) {
    candidates.push({
      type: "registrar_changed",
      fingerprint: `${after.id}:registrar-changed:${normalize(after.registrar)}`,
      subject: `${after.domain} registrar changed`,
      reason: `Registrar changed from ${before.registrar} to ${after.registrar}.`,
    });
  }

  if (before?.currentState !== "error" && after.currentState === "error") {
    candidates.push({
      type: "lookup_failed",
      fingerprint: `${after.id}:lookup-failed:${after.failureStartedAt ?? after.updatedAt}`,
      subject: `${after.domain} lookup started failing`,
      reason: after.lastError ?? "The monitoring lookup failed after previously working.",
    });
  }

  return candidates;
}

function selectExpirationThreshold(daysUntilExpiration: number | null, thresholdsDays: ReadonlyArray<number>): number | null {
  if (daysUntilExpiration === null || daysUntilExpiration < 0) return null;

  const sorted = [...thresholdsDays].filter((value) => value > 0).sort((a, b) => a - b);
  return sorted.find((threshold) => daysUntilExpiration <= threshold) ?? null;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}
