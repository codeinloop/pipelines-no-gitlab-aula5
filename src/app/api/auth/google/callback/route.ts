import { NextResponse, type NextRequest } from "next/server";

import { getUserRepo } from "@/infra/auth/postgres-user-repo";
import { completeGoogleOAuth } from "@/infra/auth/google-oauth";
import { setSessionCookie } from "@/infra/auth/session";
import { createAuthFailurePath } from "@/shared/auth-routes";
import { getAppUrl } from "@/shared/env";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { profile, returnTo } = await completeGoogleOAuth(request.nextUrl.searchParams);
    const user = await getUserRepo().upsertOAuthUser(profile);
    await setSessionCookie(user.id);

    return NextResponse.redirect(new URL(returnTo, getAppUrl()));
  } catch (error) {
    console.error("[auth] Google OAuth callback failed", error);
    return NextResponse.redirect(new URL(createAuthFailurePath(request.nextUrl.searchParams.get("locale")), getAppUrl()));
  }
}
