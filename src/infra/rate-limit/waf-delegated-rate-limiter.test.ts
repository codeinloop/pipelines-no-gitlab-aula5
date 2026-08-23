import { describe, expect, test } from "bun:test";

import { WafDelegatedRateLimiter } from "./waf-delegated-rate-limiter";

describe("WafDelegatedRateLimiter", () => {
  test("always allows and never claims enforcement", async () => {
    const limiter = new WafDelegatedRateLimiter();

    const decision = await limiter.limit("ip:1.2.3.4", { name: "anon", limit: 60, windowSeconds: 60 });

    expect(decision).toEqual({
      allowed: true,
      limit: 60,
      remaining: 60,
      resetSeconds: 60,
      enforced: false,
    });
  });
});
