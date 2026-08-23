import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("PostgresEmailOutboxRepo", () => {
  test("uses atomic SKIP LOCKED claiming", () => {
    const source = readFileSync(path.join(process.cwd(), "src/modules/domain-tools/infra/postgres-email-outbox-repo.ts"), "utf8");

    expect(source).toContain("FOR UPDATE SKIP LOCKED");
    expect(source).toContain("SET status = 'processing'");
    expect(source).toContain("claim_token = $3");
    expect(source).toContain("claim_token = $5");
  });
});
