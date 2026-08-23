import { describe, expect, test } from "bun:test";
import type { QueryResult, QueryResultRow } from "pg";

import type { DatabaseConnection } from "@/infra/db/postgres";
import { PostgresRateLimiter } from "./postgres-rate-limiter";

const POLICY = { name: "anon", limit: 60, windowSeconds: 60 } as const;

describe("PostgresRateLimiter", () => {
  test("allows while the window counter is at or below the limit", async () => {
    const db = new FakeDb([{ count: 3, reset_seconds: 42 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 1 });

    const decision = await limiter.limit("ip:1.2.3.4", POLICY);

    expect(decision).toEqual({
      allowed: true,
      limit: 60,
      remaining: 57,
      resetSeconds: 42,
      enforced: true,
    });
  });

  test("passes the key and window seconds to the atomic UPSERT", async () => {
    const db = new FakeDb([{ count: 1, reset_seconds: 60 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 1 });

    await limiter.limit("ip:1.2.3.4", POLICY);

    expect(db.queries).toHaveLength(1);
    expect(db.queries[0].sql).toContain("INSERT INTO rate_limit_counters");
    expect(db.queries[0].sql).toContain("ON CONFLICT (key, window_start)");
    expect(db.queries[0].params).toEqual(["ip:1.2.3.4", 60]);
  });

  test("denies with remaining 0 once the counter exceeds the limit", async () => {
    const db = new FakeDb([{ count: 61, reset_seconds: 17 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 1 });

    const decision = await limiter.limit("ip:1.2.3.4", POLICY);

    expect(decision.allowed).toBe(false);
    expect(decision.remaining).toBe(0);
    expect(decision.resetSeconds).toBe(17);
    expect(decision.enforced).toBe(true);
  });

  test("the limit boundary itself is still allowed", async () => {
    const db = new FakeDb([{ count: 60, reset_seconds: 1 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 1 });

    const decision = await limiter.limit("ip:1.2.3.4", POLICY);

    expect(decision.allowed).toBe(true);
    expect(decision.remaining).toBe(0);
  });

  test("FAILS OPEN with a warning when the database errors", async () => {
    const db = new FakeDb([]);
    db.fail = true;
    const warnings: string[] = [];
    const limiter = new PostgresRateLimiter(db, { random: () => 1, warn: (message) => warnings.push(message) });

    const decision = await limiter.limit("ip:1.2.3.4", POLICY);

    expect(decision).toEqual({
      allowed: true,
      limit: 60,
      remaining: 60,
      resetSeconds: 60,
      enforced: false,
    });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("failing open");
  });

  test("opportunistically cleans up expired windows (fire-and-forget)", async () => {
    const db = new FakeDb([{ count: 1, reset_seconds: 60 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 0 });

    await limiter.limit("ip:1.2.3.4", POLICY);

    expect(db.queries).toHaveLength(2);
    expect(db.queries[1].sql).toContain("DELETE FROM rate_limit_counters");
    expect(db.queries[1].params).toEqual([60]);
  });

  test("skips cleanup outside the sampled probability", async () => {
    const db = new FakeDb([{ count: 1, reset_seconds: 60 }]);
    const limiter = new PostgresRateLimiter(db, { random: () => 0.5 });

    await limiter.limit("ip:1.2.3.4", POLICY);

    expect(db.queries).toHaveLength(1);
  });

  test("a failing cleanup never rejects the request", async () => {
    const db = new FakeDb([{ count: 1, reset_seconds: 60 }]);
    db.failNextCleanup = true;
    const warnings: string[] = [];
    const limiter = new PostgresRateLimiter(db, { random: () => 0, warn: (message) => warnings.push(message) });

    const decision = await limiter.limit("ip:1.2.3.4", POLICY);
    await Bun.sleep(0); // let the fire-and-forget rejection settle

    expect(decision.allowed).toBe(true);
    expect(warnings.some((message) => message.includes("cleanup"))).toBe(true);
  });
});

class FakeDb implements DatabaseConnection {
  queries: Array<{ sql: string; params: ReadonlyArray<unknown> }> = [];
  fail = false;
  failNextCleanup = false;

  constructor(private readonly rows: Array<Record<string, unknown>>) {}

  async query<TRow extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: ReadonlyArray<unknown> = []
  ): Promise<QueryResult<TRow>> {
    if (this.fail) throw new Error("connection refused");
    this.queries.push({ sql, params });

    if (this.failNextCleanup && sql.includes("DELETE")) {
      throw new Error("cleanup failed");
    }

    return {
      rows: this.rows as unknown as TRow[],
      rowCount: this.rows.length,
      command: "",
      oid: 0,
      fields: [],
    };
  }

  async transaction<TResult>(callback: (db: DatabaseConnection) => Promise<TResult>): Promise<TResult> {
    return callback(this);
  }
}
