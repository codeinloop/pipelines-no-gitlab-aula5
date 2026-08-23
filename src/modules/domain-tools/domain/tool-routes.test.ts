import { describe, expect, test } from "bun:test";

import { isDomainToolSlug, PUBLIC_DOMAIN_TOOL_SLUGS } from "./tool-routes";

describe("domain tool slugs", () => {
  test("recognizes every public domain tool slug", () => {
    for (const slug of PUBLIC_DOMAIN_TOOL_SLUGS) {
      expect(isDomainToolSlug(slug)).toBe(true);
    }
  });

  test("rejects unknown slugs", () => {
    expect(isDomainToolSlug("monitoring")).toBe(false);
    expect(isDomainToolSlug("json-formatter")).toBe(false);
    expect(isDomainToolSlug("")).toBe(false);
  });
});
