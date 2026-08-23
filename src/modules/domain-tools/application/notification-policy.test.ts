import { describe, expect, test } from "bun:test";

import type { MonitoredDomain } from "../domain/monitoring";
import { evaluateDomainNotifications } from "./notification-policy";

describe("evaluateDomainNotifications", () => {
  test("selects the nearest expiration threshold", () => {
    const after = domain({ daysUntilExpiration: 6, expirationDate: "2026-07-12T00:00:00.000Z" });

    expect(evaluateDomainNotifications({ before: null, after, thresholdsDays: [30, 15, 7, 1] })).toMatchObject([
      { type: "expiration_threshold", fingerprint: "domain-1:expiration:2026-07-12:7" },
    ]);
  });

  test("detects registrar changes and lookup failure transitions", () => {
    const before = domain({ registrar: "Old Registrar", currentState: "ok" });
    const after = domain({ registrar: "New Registrar", currentState: "error", lastError: "RDAP failed" });

    const candidates = evaluateDomainNotifications({ before, after, thresholdsDays: [30, 15, 7, 1] });

    expect(candidates.map((candidate) => candidate.type)).toContain("registrar_changed");
    expect(candidates.map((candidate) => candidate.type)).toContain("lookup_failed");
  });
});

function domain(overrides: Partial<MonitoredDomain>): MonitoredDomain {
  return {
    id: "domain-1",
    userId: "user-1",
    domain: "example.com",
    registrar: "Example Registrar",
    expirationDate: "2026-08-01T00:00:00.000Z",
    daysUntilExpiration: 26,
    statuses: [],
    nameservers: [],
    currentState: "ok",
    lastError: null,
    failureStartedAt: null,
    lastCheckedAt: "2026-07-06T00:00:00.000Z",
    nextCheckAt: null,
    createdAt: "2026-07-06T00:00:00.000Z",
    updatedAt: "2026-07-06T00:00:00.000Z",
    ...overrides,
  };
}
