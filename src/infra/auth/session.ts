import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";

import type { User } from "@/core/domain/user";
import { getAppUrl, isProduction } from "@/shared/env";
import { getUserRepo } from "./postgres-user-repo";

export const SESSION_COOKIE_NAME = "codetools_session";
export const OAUTH_STATE_COOKIE_NAME = "codetools_oauth_state";
export const OAUTH_VERIFIER_COOKIE_NAME = "codetools_oauth_verifier";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const OAUTH_MAX_AGE_SECONDS = 60 * 10;

type SessionPayload = {
  userId: string;
  expiresAt: string;
};

let developmentSecret: string | null = null;

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const session = verifySignedJson<SessionPayload>(cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null);

  if (!session || Date.parse(session.expiresAt) <= Date.now()) return null;

  return getUserRepo().findById(session.userId);
}

export async function getCurrentUserFromCookieValue(value: string | null): Promise<User | null> {
  const session = verifySignedJson<SessionPayload>(value);
  if (!session || Date.parse(session.expiresAt) <= Date.now()) return null;
  return getUserRepo().findById(session.userId);
}

export async function setSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  cookieStore.set(SESSION_COOKIE_NAME, signJson({ userId, expiresAt } satisfies SessionPayload), {
    ...cookieOptions(),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function setOAuthCookie(name: typeof OAUTH_STATE_COOKIE_NAME | typeof OAUTH_VERIFIER_COOKIE_NAME, value: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(name, value, { ...cookieOptions(), maxAge: OAUTH_MAX_AGE_SECONDS });
}

export async function getOAuthCookie(name: typeof OAUTH_STATE_COOKIE_NAME | typeof OAUTH_VERIFIER_COOKIE_NAME): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(name)?.value ?? null;
}

export async function clearOAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);
  cookieStore.delete(OAUTH_VERIFIER_COOKIE_NAME);
}

export function signJson(payload: object): string {
  const body = base64Url(Buffer.from(JSON.stringify(payload), "utf8"));
  const signature = sign(body);
  return `${body}.${signature}`;
}

export function createSessionCookieValueForTests(userId: string, expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000)): string {
  return signJson({ userId, expiresAt: expiresAt.toISOString() } satisfies SessionPayload);
}

export function verifySignedJson<TPayload>(value: string | null): TPayload | null {
  if (!value) return null;

  const [body, signature] = value.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  if (!safeEqual(signature, expected)) return null;

  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TPayload;
  } catch {
    return null;
  }
}

export function getOAuthRedirectUri(): string {
  return `${getAppUrl()}/api/auth/google/callback`;
}

function sign(value: string): string {
  return base64Url(createHmac("sha256", getAuthSecret()).update(value).digest());
}

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) {
    if (configured.length < 32) {
      throw new Error("AUTH_SECRET must contain at least 32 characters of random secret material");
    }
    return configured;
  }

  if (isProduction()) {
    throw new Error("AUTH_SECRET is required in production");
  }

  if (!developmentSecret) {
    // Determinístico em dev: bundles de rota diferentes (dev/turbopack) carregam
    // instâncias separadas deste módulo — um segredo aleatório por instância faria
    // o state OAuth assinado em /api/auth/google falhar a validação no callback.
    developmentSecret = createHash("sha256").update(`codetools-dev-secret:${getAppUrl()}`).digest("hex");
    console.warn("[auth] AUTH_SECRET is not set; using a deterministic development-only secret. Set AUTH_SECRET in .env.");
  }

  return developmentSecret;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction(),
    path: "/",
  };
}

function base64Url(value: Buffer): string {
  return value.toString("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}
