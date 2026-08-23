import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("domain tools migration", () => {
  test("creates required persistence and outbox tables", () => {
    const sql = readFileSync(path.join(process.cwd(), "migrations", "0001_domain_tools.sql"), "utf8");

    for (const table of ["users", "user_oauth_accounts", "monitored_domains", "domain_notifications", "email_outbox"]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }

    expect(sql).toContain("fingerprint TEXT NOT NULL UNIQUE");
    expect(sql).toContain("attempt_count INTEGER NOT NULL DEFAULT 0");
    expect(sql).toContain("notification_id TEXT REFERENCES domain_notifications(id) ON DELETE CASCADE");
    expect(sql).toContain("status TEXT NOT NULL CHECK");
    expect(sql).toContain("email_outbox_stale_processing_idx");
  });
});
