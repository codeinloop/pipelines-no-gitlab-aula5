import type { DomainStatusResult } from "./lookup-types";

export type MonitoredDomainState = "ok" | "warning" | "error";

export interface MonitoredDomain {
  readonly id: string;
  readonly userId: string;
  readonly domain: string;
  readonly registrar: string | null;
  readonly expirationDate: string | null;
  readonly daysUntilExpiration: number | null;
  readonly statuses: ReadonlyArray<string>;
  readonly nameservers: ReadonlyArray<string>;
  readonly currentState: MonitoredDomainState;
  readonly lastError: string | null;
  readonly failureStartedAt: string | null;
  readonly lastCheckedAt: string | null;
  readonly nextCheckAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MonitoredDomainLookupUpdate {
  readonly registrar: string | null;
  readonly expirationDate: string | null;
  readonly daysUntilExpiration: number | null;
  readonly statuses: ReadonlyArray<string>;
  readonly nameservers: ReadonlyArray<string>;
  readonly currentState: MonitoredDomainState;
  readonly lastError: string | null;
  readonly failureStartedAt: string | null;
  readonly lastCheckedAt: string;
  readonly nextCheckAt: string;
  readonly updatedAt: string;
}

export type DomainNotificationType =
  | "expiration_threshold"
  | "expiration_changed"
  | "registrar_changed"
  | "lookup_failed";

export interface DomainNotificationRecord {
  readonly id: string;
  readonly userId: string;
  readonly monitoredDomainId: string;
  readonly type: DomainNotificationType;
  readonly fingerprint: string;
  readonly sentAt: string;
}

export function createLookupUpdate(
  result: DomainStatusResult,
  previous: MonitoredDomain | null,
  now: Date,
  nextCheckAt: Date,
  warningThresholdDays: number
): MonitoredDomainLookupUpdate {
  const checkedAt = now.toISOString();
  const isLookupError = result.status !== "ok";
  const currentState = deriveState(result, warningThresholdDays);
  const failureStartedAt = isLookupError ? previous?.failureStartedAt ?? checkedAt : null;

  return {
    registrar: result.registrar,
    expirationDate: result.expiresAt,
    daysUntilExpiration: result.daysUntilExpiration,
    statuses: result.domainStatuses,
    nameservers: result.nameservers,
    currentState,
    lastError: isLookupError ? result.warnings[0]?.message ?? `Lookup returned ${result.status}` : null,
    failureStartedAt,
    lastCheckedAt: checkedAt,
    nextCheckAt: nextCheckAt.toISOString(),
    updatedAt: checkedAt,
  };
}

function deriveState(result: DomainStatusResult, warningThresholdDays: number): MonitoredDomainState {
  if (result.status !== "ok") return "error";
  if (result.daysUntilExpiration !== null && result.daysUntilExpiration <= warningThresholdDays) return "warning";
  if (!result.expiresAt) return "warning";
  return "ok";
}
