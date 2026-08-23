import { describe, expect, test } from "bun:test";

import type { DomainLookupService } from "./domain-lookup-service";
import { lookupPublicDomainTool } from "./public-domain-tool-lookup";

describe("lookupPublicDomainTool", () => {
  test("runs DNS lookup for domain-specific GET routes", async () => {
    const lookup = new FakeLookupService();

    await lookupPublicDomainTool(lookup as unknown as DomainLookupService, "dns-lookup", "google.com");

    expect(lookup.domains).toEqual(["google.com"]);
  });
});

class FakeLookupService {
  domains: string[] = [];

  dns = {
    lookup: async (domain: string) => {
      this.domains.push(domain);
      return {
        domain,
        protocol: "dns" as const,
        status: "ok" as const,
        checkedAt: "2026-07-06T00:00:00.000Z",
        records: [],
        warnings: [],
      };
    },
  };
}
