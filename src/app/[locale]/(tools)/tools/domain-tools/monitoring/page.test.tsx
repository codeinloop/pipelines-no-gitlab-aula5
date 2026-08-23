import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { IUserRepo } from "@/core/application/ports/i-user-repo";
import type { OAuthUserProfile, User } from "@/core/domain/user";
import { createSessionCookieValueForTests, SESSION_COOKIE_NAME } from "@/infra/auth/session";
import { setUserRepoForTests } from "@/infra/auth/postgres-user-repo";
import type { DomainMonitoringService } from "@/modules/domain-tools/application/domain-monitoring-service";
import { setDomainMonitoringServiceForTests } from "@/modules/domain-tools/infra/domain-monitoring-factory";

let sessionCookieValue: string | null = null;

mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME && sessionCookieValue !== null ? { name, value: sessionCookieValue } : undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
}));

mock.module("next-intl/server", () => ({
  setRequestLocale: () => undefined,
}));

describe("domain monitoring page session boundary", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-that-is-long-enough-for-hmac";
    sessionCookieValue = null;
    setUserRepoForTests(new FakeUserRepo());
    setDomainMonitoringServiceForTests(new FakeMonitoringService() as unknown as DomainMonitoringService);
  });

  afterEach(() => {
    setUserRepoForTests(null);
    setDomainMonitoringServiceForTests(null);
    delete process.env.AUTH_SECRET;
  });

  test("unauthenticated visitors are redirected to the login route", async () => {
    const { default: DomainMonitoringPage } = await import("./page");

    const redirect = await captureRedirect(() => DomainMonitoringPage({ params: Promise.resolve({ locale: "en" }) }));

    expect(redirect).not.toBeNull();
    expect(redirect).toContain("/api/auth/login");
    expect(redirect).toContain(encodeURIComponent("/en/tools/domain-tools/monitoring"));
  });

  test("visitors with an invalidated session are redirected again after logout", async () => {
    const { default: DomainMonitoringPage } = await import("./page");
    sessionCookieValue = createSessionCookieValueForTests("user-a", new Date(Date.now() - 1000));

    const redirect = await captureRedirect(() => DomainMonitoringPage({ params: Promise.resolve({ locale: "pt" }) }));

    expect(redirect).not.toBeNull();
    expect(redirect).toContain("/api/auth/login");
    expect(redirect).toContain(encodeURIComponent("/pt/tools/domain-tools/monitoring"));
  });

  test("authenticated visitors get the monitoring dashboard", async () => {
    const { default: DomainMonitoringPage } = await import("./page");
    sessionCookieValue = createSessionCookieValueForTests("user-a");

    const element = await DomainMonitoringPage({ params: Promise.resolve({ locale: "en" }) });

    expect(element).not.toBeNull();
    expect(typeof element).toBe("object");
  });
});

async function captureRedirect(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? "";
    if (!digest.startsWith("NEXT_REDIRECT")) throw error;
    return digest;
  }
}

class FakeUserRepo implements IUserRepo {
  async findById(id: string): Promise<User | null> {
    return {
      id,
      email: `${id}@example.com`,
      name: id,
      imageUrl: null,
      createdAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
    };
  }

  async findByProviderAccount(): Promise<User | null> {
    return null;
  }

  async upsertOAuthUser(profile: OAuthUserProfile): Promise<User> {
    return {
      id: profile.providerAccountId,
      email: profile.email,
      name: profile.name,
      imageUrl: profile.imageUrl,
      createdAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
    };
  }
}

class FakeMonitoringService {
  async listDomains(): Promise<ReadonlyArray<never>> {
    return [];
  }
}
