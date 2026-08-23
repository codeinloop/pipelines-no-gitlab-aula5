import { createHash, randomBytes } from "node:crypto";

import type { OAuthUserProfile } from "@/core/domain/user";
import { DEFAULT_LOCALE, isLocale } from "@/shared/types/locale";
import {
  clearOAuthCookies,
  getOAuthCookie,
  getOAuthRedirectUri,
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_VERIFIER_COOKIE_NAME,
  setOAuthCookie,
  signJson,
  verifySignedJson,
} from "./session";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

type OAuthState = {
  nonce: string;
  returnTo: string;
  expiresAt: string;
};

type GoogleTokenResponse = {
  access_token?: string;
  token_type?: string;
};

type GoogleUserInfo = {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

export async function createGoogleAuthorizationUrl(searchParams: URLSearchParams): Promise<URL> {
  const config = getGoogleConfig();
  const localeParam = searchParams.get("locale");
  const locale = typeof localeParam === "string" && isLocale(localeParam) ? localeParam : DEFAULT_LOCALE;
  const returnTo = safeReturnTo(searchParams.get("returnTo"), `/${locale}/tools/domain-tools/monitoring`);
  const nonce = randomToken();
  const verifier = randomToken(64);
  const state = signJson({
    nonce,
    returnTo,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  } satisfies OAuthState);

  await setOAuthCookie(OAUTH_STATE_COOKIE_NAME, nonce);
  await setOAuthCookie(OAUTH_VERIFIER_COOKIE_NAME, verifier);

  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", getOAuthRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");

  return url;
}

export async function completeGoogleOAuth(searchParams: URLSearchParams): Promise<{ profile: OAuthUserProfile; returnTo: string }> {
  const config = getGoogleConfig();
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const expectedNonce = await getOAuthCookie(OAUTH_STATE_COOKIE_NAME);
  const verifier = await getOAuthCookie(OAUTH_VERIFIER_COOKIE_NAME);

  if (!code || !stateParam || !expectedNonce || !verifier) {
    throw new Error("Invalid OAuth callback state");
  }

  const state = verifySignedJson<OAuthState>(stateParam);
  if (!state || state.nonce !== expectedNonce || Date.parse(state.expiresAt) <= Date.now()) {
    throw new Error("OAuth state validation failed");
  }

  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: getOAuthRedirectUri(),
    }),
  });

  if (!tokenResponse.ok) {
    throw new Error(`Google token exchange failed: HTTP ${tokenResponse.status}`);
  }

  const tokens = (await tokenResponse.json()) as GoogleTokenResponse;
  if (!tokens.access_token) {
    throw new Error("Google token response did not include an access token");
  }

  const userInfoResponse = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!userInfoResponse.ok) {
    throw new Error(`Google userinfo request failed: HTTP ${userInfoResponse.status}`);
  }

  const userInfo = (await userInfoResponse.json()) as GoogleUserInfo;
  if (!userInfo.sub || !userInfo.email || userInfo.email_verified !== true) {
    throw new Error("Google account must have a verified email address");
  }

  await clearOAuthCookies();

  return {
    profile: {
      provider: "google",
      providerAccountId: userInfo.sub,
      email: userInfo.email,
      emailVerified: true,
      name: userInfo.name ?? null,
      imageUrl: userInfo.picture ?? null,
    },
    returnTo: state.returnTo,
  };
}

function getGoogleConfig(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required for Google login");
  }

  return { clientId, clientSecret };
}

function safeReturnTo(value: string | null, fallback: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }

  return value;
}

function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

function codeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}
