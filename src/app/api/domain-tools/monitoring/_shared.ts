import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUserFromCookieValue, SESSION_COOKIE_NAME } from "@/infra/auth/session";
import { getAppUrl } from "@/shared/env";

export type AuthenticatedRequestContext = {
  userId: string;
};

export async function requireAuthenticatedUser(request: NextRequest): Promise<AuthenticatedRequestContext | NextResponse> {
  const user = await getOptionalAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "unauthorized", message: "Authentication required.", details: null },
      { status: 401 }
    );
  }

  return user;
}

export async function getOptionalAuthenticatedUser(request: NextRequest): Promise<AuthenticatedRequestContext | null> {
  const user = await getCurrentUserFromCookieValue(request.cookies.get(SESSION_COOKIE_NAME)?.value ?? null);
  return user ? { userId: user.id } : null;
}

export function rejectCrossOriginMutation(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (!origin) {
    if (fetchSite === "same-origin" || fetchSite === "same-site") return null;
    return NextResponse.json({ error: "forbidden", message: "Missing request origin.", details: null }, { status: 403 });
  }

  try {
    if (new URL(origin).origin === new URL(getAppUrl()).origin) return null;
  } catch {
    return NextResponse.json({ error: "forbidden", message: "Invalid request origin.", details: null }, { status: 403 });
  }

  return NextResponse.json({ error: "forbidden", message: "Invalid request origin.", details: null }, { status: 403 });
}

export async function readJsonBody(request: NextRequest): Promise<unknown | NextResponse> {
  try {
    return await request.json();
  } catch {
    return NextResponse.json(
      { error: "validation_error", message: "Request body must be valid JSON.", details: null },
      { status: 400 }
    );
  }
}

export function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.DOMAIN_MONITORING_CRON_SECRET?.trim();
  if (!secret) return false;

  const authorization = request.headers.get("authorization");
  const bearer = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length).trim() : null;
  if (!bearer) return false;

  const left = Buffer.from(bearer);
  const right = Buffer.from(secret);
  return left.length === right.length && timingSafeEqual(left, right);
}
