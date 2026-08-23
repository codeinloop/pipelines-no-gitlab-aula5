import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { GET } from "./route";

describe("GET /api/auth/login", () => {
  test("centralizes Google login redirects", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/auth/login?locale=pt&returnTo=%2Fpt%2Ftools%2Fdomain-tools%2Fmonitoring")
    );
    const location = response.headers.get("location");

    expect(response.status).toBe(307);
    expect(location).not.toBeNull();

    const target = new URL(location!);
    expect(target.pathname).toBe("/api/auth/google");
    expect(target.searchParams.get("locale")).toBe("pt");
    expect(target.searchParams.get("returnTo")).toBe("/pt/tools/domain-tools/monitoring");
  });

  test("rejects unsupported auth providers", async () => {
    const response = await GET(new NextRequest("http://localhost/api/auth/login?provider=github"));

    expect(response.status).toBe(400);
  });

  test("redirect usa a origem canônica, não o host interno do request", async () => {
    // Atrás do ingress o Next enxerga http://0.0.0.0:3000 — o Location não
    // pode vazar esse host pro browser (regressão: login em prd ia pra
    // http://0.0.0.0:3000/api/auth/google).
    process.env.NEXT_PUBLIC_APP_URL = "https://codetools.dev";
    try {
      const response = await GET(
        new NextRequest("http://0.0.0.0:3000/api/auth/login?locale=en&returnTo=%2Fen")
      );
      const location = response.headers.get("location");

      expect(location).not.toBeNull();
      const target = new URL(location!);
      expect(target.origin).toBe("https://codetools.dev");
      expect(target.pathname).toBe("/api/auth/google");
      expect(target.searchParams.get("returnTo")).toBe("/en");
    } finally {
      delete process.env.NEXT_PUBLIC_APP_URL;
    }
  });
});
