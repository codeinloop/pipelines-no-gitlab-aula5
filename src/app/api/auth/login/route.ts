import { NextResponse, type NextRequest } from "next/server";

import { AUTH_GOOGLE_PATH } from "@/shared/auth-routes";
import { getAppUrl } from "@/shared/env";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const provider = request.nextUrl.searchParams.get("provider") ?? "google";
  if (provider !== "google") {
    return NextResponse.json({ error: "unsupported_provider", message: "Unsupported auth provider.", details: null }, { status: 400 });
  }

  // Base = origem canônica (NEXT_PUBLIC_APP_URL), NUNCA request.url: atrás do
  // ingress o Next enxerga o bind interno (http://0.0.0.0:3000) e o Location
  // vazaria o host interno pro browser. /api/* não passa pelo middleware que
  // normaliza redirects, então a rota precisa resolver a origem sozinha.
  const target = new URL(AUTH_GOOGLE_PATH, getAppUrl());
  copyParam(request, target, "locale");
  copyParam(request, target, "returnTo");

  return NextResponse.redirect(target);
}

function copyParam(request: NextRequest, target: URL, name: string): void {
  const value = request.nextUrl.searchParams.get(name);
  if (value) target.searchParams.set(name, value);
}
