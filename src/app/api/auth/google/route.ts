import { NextResponse, type NextRequest } from "next/server";

import { createGoogleAuthorizationUrl } from "@/infra/auth/google-oauth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    return NextResponse.redirect(await createGoogleAuthorizationUrl(request.nextUrl.searchParams));
  } catch (error) {
    console.error("[auth] could not start Google OAuth", error);
    return NextResponse.json(
      { error: "auth_unavailable", message: "Google login is not configured.", details: null },
      { status: 503 }
    );
  }
}
