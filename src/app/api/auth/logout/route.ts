import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE_NAME } from "@/infra/auth/session";
import { getAppUrl, isProduction } from "@/shared/env";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (!origin && fetchSite !== "same-origin" && fetchSite !== "same-site") {
    return NextResponse.json({ error: "forbidden", message: "Missing request origin.", details: null }, { status: 403 });
  }

  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(getAppUrl()).origin) {
        return NextResponse.json({ error: "forbidden", message: "Invalid request origin.", details: null }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "forbidden", message: "Invalid request origin.", details: null }, { status: 403 });
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
  return response;
}
