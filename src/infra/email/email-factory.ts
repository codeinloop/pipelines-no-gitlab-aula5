import type { IEmailPort } from "@/core/application/ports/i-email-port";
import { isProduction } from "@/shared/env";
import { ConsoleEmailAdapter } from "./console-email-adapter";
import { SmtpEmailAdapter, type SmtpConfig, type SmtpSecurity } from "./smtp-email-adapter";

let cached: IEmailPort | null = null;

export function getEmailPort(): IEmailPort {
  if (!cached) {
    const config = getSmtpConfig();
    if (!config && isProduction()) {
      throw new Error("SMTP_HOST and SMTP_FROM are required in production for email notifications");
    }
    cached = config ? new SmtpEmailAdapter(config) : new ConsoleEmailAdapter();
  }

  return cached;
}

function getSmtpConfig(): SmtpConfig | null {
  return parseSmtpConfig(process.env, process.env.NODE_ENV);
}

export function parseSmtpConfig(
  env: Record<string, string | undefined>,
  nodeEnv: string | undefined
): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim();
  const from = env.SMTP_FROM?.trim();
  if (!host || !from) return null;

  const security = parseSecurity(env);
  const port = Number(env.SMTP_PORT ?? (security === "tls" ? "465" : "587"));
  const timeoutMs = Number(env.SMTP_TIMEOUT_MS ?? "10000");
  const user = env.SMTP_USERNAME?.trim() || env.SMTP_USER?.trim() || null;
  const password = env.SMTP_PASSWORD ?? null;
  const fromName = env.SMTP_FROM_NAME?.trim() || null;

  if ((user || password) && security === "plain" && nodeEnv === "production") {
    throw new Error("SMTP auth with SMTP_SECURITY=plain is not allowed in production");
  }

  return {
    host,
    port: Number.isFinite(port) ? port : 25,
    security,
    user,
    password,
    from,
    fromName,
    timeoutMs: Number.isFinite(timeoutMs) ? timeoutMs : 10_000,
  };
}

function parseSecurity(env: Record<string, string | undefined>): SmtpSecurity {
  const configured = env.SMTP_SECURITY?.trim().toLowerCase();
  if (configured === "plain" || configured === "starttls" || configured === "tls") return configured;
  if (env.SMTP_STARTTLS === "true") return "starttls";
  if (env.SMTP_SECURE === "true") return "tls";
  return "starttls";
}
