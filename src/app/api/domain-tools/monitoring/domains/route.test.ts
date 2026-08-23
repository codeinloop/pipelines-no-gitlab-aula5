import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import type { IUserRepo } from "@/core/application/ports/i-user-repo";
import type { OAuthUserProfile, User } from "@/core/domain/user";
import { createSessionCookieValueForTests, SESSION_COOKIE_NAME } from "@/infra/auth/session";
import { setUserRepoForTests } from "@/infra/auth/postgres-user-repo";
import type { DomainMonitoringService } from "@/modules/domain-tools/application/domain-monitoring-service";
import type { MonitoredDomain } from "@/modules/domain-tools/domain/monitoring";
import { setDomainMonitoringServiceForTests } from "@/modules/domain-tools/infra/domain-monitoring-factory";
import { GET, POST } from "./route";
import { DELETE } from "./[id]/route";

describe("domain monitoring route auth/session boundaries", () => {
  let service: FakeMonitoringService;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-that-is-long-enough-for-hmac";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost";
    service = new FakeMonitoringService();
    setUserRepoForTests(new FakeUserRepo());
    setDomainMonitoringServiceForTests(service as unknown as DomainMonitoringService);
  });

  afterEach(() => {
    setUserRepoForTests(null);
    setDomainMonitoringServiceForTests(null);
    delete process.env.AUTH_SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("unauthenticated users cannot list monitored domains", async () => {
    const response = await GET(new NextRequest("http://localhost/api/domain-tools/monitoring/domains"));

    expect(response.status).toBe(401);
  });

  test("unauthenticated users cannot add monitored domains", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/domain-tools/monitoring/domains", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ domain: "example.com" }),
      })
    );

    expect(response.status).toBe(401);
    expect(service.domains).toHaveLength(0);
  });

  test("unauthenticated users cannot remove monitored domains", async () => {
    service.domains = [domain({ id: "domain-a", userId: "user-a" })];

    const response = await DELETE(
      new NextRequest("http://localhost/api/domain-tools/monitoring/domains/domain-a", {
        method: "DELETE",
        headers: { "sec-fetch-site": "same-origin" },
      }),
      { params: Promise.resolve({ id: "domain-a" }) }
    );

    expect(response.status).toBe(401);
    expect(service.domains).toHaveLength(1);
  });

  test("expired sessions are rejected like logged-out users", async () => {
    const expired = createSessionCookieValueForTests("user-a", new Date(Date.now() - 1000));
    const response = await GET(requestWithCookie(expired));

    expect(response.status).toBe(401);
  });

  test("tampered session cookies are rejected", async () => {
    const tampered = `${createSessionCookieValueForTests("user-a")}x`;
    const response = await GET(requestWithCookie(tampered));

    expect(response.status).toBe(401);
  });

  test("authenticated users can list only their domains", async () => {
    service.domains = [domain({ id: "a", userId: "user-a" }), domain({ id: "b", userId: "user-b" })];

    const response = await GET(requestWithSession("user-a"));
    const payload = (await response.json()) as { domains: MonitoredDomain[] };

    expect(response.status).toBe(200);
    expect(payload.domains.map((item) => item.id)).toEqual(["a"]);
  });

  test("authenticated users can add monitored domains", async () => {
    const response = await POST(
      requestWithSession("user-a", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ domain: "example.com" }),
      })
    );
    const payload = (await response.json()) as { domain: MonitoredDomain };

    expect(response.status).toBe(201);
    expect(payload.domain.userId).toBe("user-a");
  });

  test("authenticated users can remove their own domain", async () => {
    service.domains = [domain({ id: "domain-a", userId: "user-a" })];

    const response = await DELETE(
      requestWithSession("user-a", { method: "DELETE", headers: { "sec-fetch-site": "same-origin" } }),
      { params: Promise.resolve({ id: "domain-a" }) }
    );

    expect(response.status).toBe(200);
    expect(service.domains).toHaveLength(0);
  });

  test("user A cannot remove user B's domain", async () => {
    service.domains = [domain({ id: "domain-b", userId: "user-b" })];

    const response = await DELETE(
      requestWithSession("user-a", { method: "DELETE", headers: { "sec-fetch-site": "same-origin" } }),
      { params: Promise.resolve({ id: "domain-b" }) }
    );

    expect(response.status).toBe(404);
    expect(service.domains).toHaveLength(1);
  });

  test("the same session cookie stays valid across sequential requests", async () => {
    const cookie = createSessionCookieValueForTests("user-a");

    const addResponse = await POST(
      requestWithCookie(cookie, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ domain: "example.com" }),
      })
    );
    const listResponse = await GET(requestWithCookie(cookie));
    const payload = (await listResponse.json()) as { domains: MonitoredDomain[] };

    expect(addResponse.status).toBe(201);
    expect(listResponse.status).toBe(200);
    expect(payload.domains.map((item) => item.domain)).toEqual(["example.com"]);
  });

  test("cross-origin mutations are rejected before touching the service", async () => {
    const response = await POST(
      requestWithSession("user-a", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ domain: "example.com" }),
      })
    );

    expect(response.status).toBe(403);
    expect(service.domains).toHaveLength(0);
  });
});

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
  domains: MonitoredDomain[] = [];

  async listDomains(userId: string): Promise<ReadonlyArray<MonitoredDomain>> {
    return this.domains.filter((item) => item.userId === userId);
  }

  async addDomain(userId: string, input: string): Promise<MonitoredDomain> {
    const created = domain({ id: `domain-${this.domains.length + 1}`, userId, domain: input });
    this.domains.push(created);
    return created;
  }

  async removeDomain(userId: string, id: string): Promise<void> {
    const before = this.domains.length;
    this.domains = this.domains.filter((item) => !(item.userId === userId && item.id === id));
    if (this.domains.length === before) {
      const { ValidationError } = await import("@/core/domain/errors");
      throw new ValidationError([{ field: "id", reason: "domain not found" }]);
    }
  }
}

function requestWithSession(
  userId: string,
  init: { method?: string; headers?: HeadersInit; body?: BodyInit | null } = {}
): NextRequest {
  return requestWithCookie(createSessionCookieValueForTests(userId), init);
}

function requestWithCookie(
  cookieValue: string,
  init: { method?: string; headers?: HeadersInit; body?: BodyInit | null } = {}
): NextRequest {
  const headers = new Headers(init.headers);
  headers.set("cookie", `${SESSION_COOKIE_NAME}=${cookieValue}`);
  return new NextRequest("http://localhost/api/domain-tools/monitoring/domains", { ...init, headers });
}

function domain(overrides: Partial<MonitoredDomain>): MonitoredDomain {
  return {
    id: "domain-1",
    userId: "user-a",
    domain: "example.com",
    registrar: "Example Registrar",
    expirationDate: "2026-08-01T00:00:00.000Z",
    daysUntilExpiration: 26,
    statuses: ["active"],
    nameservers: ["ns1.example.com"],
    currentState: "ok",
    lastError: null,
    failureStartedAt: null,
    lastCheckedAt: "2026-07-06T00:00:00.000Z",
    nextCheckAt: "2026-07-07T00:00:00.000Z",
    createdAt: "2026-07-06T00:00:00.000Z",
    updatedAt: "2026-07-06T00:00:00.000Z",
    ...overrides,
  };
}
