import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { POST } from "./route";

describe("POST /api/domain-tools/monitoring/cron", () => {
  test("rejects requests without bearer cron secret", async () => {
    process.env.DOMAIN_MONITORING_CRON_SECRET = "test-secret";

    const response = await POST(
      new NextRequest("http://localhost/api/domain-tools/monitoring/cron", {
        method: "POST",
      })
    );

    expect(response.status).toBe(401);
    delete process.env.DOMAIN_MONITORING_CRON_SECRET;
  });
});
