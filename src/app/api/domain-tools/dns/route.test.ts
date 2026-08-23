import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { POST } from "./route";

describe("POST /api/domain-tools/dns", () => {
  test("is public but still validates domain input", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/domain-tools/dns", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain: "https://example.com" }),
      })
    );

    expect(response.status).toBe(400);
  });
});
