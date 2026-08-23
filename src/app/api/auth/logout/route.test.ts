import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { SESSION_COOKIE_NAME } from "@/infra/auth/session";
import { POST } from "./route";

describe("POST /api/auth/logout", () => {
  test("clears the session cookie", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost";
    const response = await POST(
      new NextRequest("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { "sec-fetch-site": "same-origin" },
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie") ?? "").toContain(`${SESSION_COOKIE_NAME}=`);
    expect(response.headers.get("set-cookie") ?? "").toContain("Max-Age=0");
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  test("rejects malformed origins", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost";
    const response = await POST(
      new NextRequest("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { origin: "%%%" },
      })
    );

    expect(response.status).toBe(403);
    delete process.env.NEXT_PUBLIC_APP_URL;
  });
});
