/**
 * Centralized env access. Read once, fall back sensibly for dev.
 */

export function getAppUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (url && url.length > 0) {
    return url.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

export function isSentryTestEnabled(): boolean {
  return process.env.ENABLE_SENTRY_TEST === "true";
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
