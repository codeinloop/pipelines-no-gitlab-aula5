import { describe, expect, test } from "bun:test";

import { parseSmtpConfig } from "./email-factory";

describe("parseSmtpConfig", () => {
  test("supports STARTTLS configuration", () => {
    expect(
      parseSmtpConfig(
        {
          SMTP_HOST: "smtp.example.com",
          SMTP_FROM: "noreply@example.com",
          SMTP_SECURITY: "starttls",
          SMTP_USERNAME: "user",
          SMTP_PASSWORD: "password",
        },
        "production"
      )
    ).toMatchObject({ security: "starttls", port: 587, user: "user" });
  });

  test("parses the optional sender display name", () => {
    expect(
      parseSmtpConfig(
        {
          SMTP_HOST: "smtp-relay.brevo.com",
          SMTP_FROM: "noreply@codetools.dev",
          SMTP_FROM_NAME: "Codetools.dev",
        },
        "production"
      )
    ).toMatchObject({ from: "noreply@codetools.dev", fromName: "Codetools.dev" });

    expect(
      parseSmtpConfig({ SMTP_HOST: "smtp.example.com", SMTP_FROM: "noreply@example.com" }, "production")
    ).toMatchObject({ fromName: null });
  });

  test("rejects plaintext auth in production", () => {
    expect(() =>
      parseSmtpConfig(
        {
          SMTP_HOST: "smtp.example.com",
          SMTP_FROM: "noreply@example.com",
          SMTP_SECURITY: "plain",
          SMTP_USERNAME: "user",
          SMTP_PASSWORD: "password",
        },
        "production"
      )
    ).toThrow("SMTP auth with SMTP_SECURITY=plain is not allowed in production");
  });
});
