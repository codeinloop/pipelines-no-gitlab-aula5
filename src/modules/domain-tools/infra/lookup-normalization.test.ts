import { describe, expect, test } from "bun:test";

import { normalizeRdapIpResponse, normalizeRdapResponse } from "./rdap-fetch-adapter";
import { normalizeWhoisText } from "./whois-tcp-adapter";

describe("lookup normalization", () => {
  test("normalizes RDAP registrar, dates, statuses, and nameservers", () => {
    const result = normalizeRdapResponse(
      "example.com",
      {
        status: ["client transfer prohibited"],
        events: [
          { eventAction: "registration", eventDate: "2020-01-01T00:00:00Z" },
          { eventAction: "expiration", eventDate: "2027-01-01T00:00:00Z" },
        ],
        entities: [
          {
            roles: ["registrar"],
            vcardArray: ["vcard", [["fn", {}, "text", "Example Registrar"]]],
          },
        ],
        nameservers: [{ ldhName: "NS1.EXAMPLE.COM" }],
      },
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.protocol).toBe("rdap");
    expect(result.registrar).toBe("Example Registrar");
    expect(result.expiresAt).toBe("2027-01-01T00:00:00.000Z");
    expect(result.statuses).toEqual(["client transfer prohibited"]);
    expect(result.nameservers).toEqual(["ns1.example.com"]);
  });

  test("extracts the registrant entity (fn, org, adr country) from RDAP", () => {
    const result = normalizeRdapResponse(
      "example.com.br",
      {
        entities: [
          {
            roles: ["registrant"],
            vcardArray: [
              "vcard",
              [
                ["fn", {}, "text", "Danilo Exemplo"],
                ["org", {}, "text", "Dorgam Host"],
                ["adr", { cc: "br" }, "text", ["", "", "", "", "", "", ""]],
              ],
            ],
          },
        ],
      },
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.registrant).toEqual({ name: "Danilo Exemplo", organization: "Dorgam Host", country: "BR" });
  });

  test("finds the registrant nested inside another entity and reads the adr country component", () => {
    const result = normalizeRdapResponse(
      "example.com",
      {
        entities: [
          {
            roles: ["registrar"],
            vcardArray: ["vcard", [["fn", {}, "text", "Example Registrar"]]],
            entities: [
              {
                roles: ["registrant"],
                vcardArray: [
                  "vcard",
                  [["adr", {}, "text", ["", "", "123 Example St", "City", "ST", "00000", "Brazil"]]],
                ],
              },
            ],
          },
        ],
      },
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.registrant).toEqual({ name: null, organization: null, country: "Brazil" });
  });

  test("registrant is null when the entity exists but every field is redacted away", () => {
    const result = normalizeRdapResponse(
      "example.com",
      { entities: [{ roles: ["registrant"], vcardArray: ["vcard", []] }] },
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.registrant).toBeNull();
  });

  test("normalizes WHOIS registrar, expiration, status, and nameservers", () => {
    const result = normalizeWhoisText(
      "example.com",
      [
        "Registrar: Example Registrar LLC",
        "Registry Expiry Date: 2027-01-01T00:00:00Z",
        "Domain Status: clientTransferProhibited https://icann.org/epp#clientTransferProhibited",
        "Name Server: NS1.EXAMPLE.COM",
      ].join("\n"),
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.protocol).toBe("whois");
    expect(result.registrar).toBe("Example Registrar LLC");
    expect(result.expiresAt).toBe("2027-01-01T00:00:00.000Z");
    expect(result.statuses).toEqual(["clientTransferProhibited"]);
    expect(result.nameservers).toEqual(["ns1.example.com"]);
  });

  test("extracts the registrant from gTLD-style WHOIS text", () => {
    const result = normalizeWhoisText(
      "example.com",
      [
        "Registrant Name: REDACTED FOR PRIVACY",
        "Registrant Organization: Example Corp",
        "Registrant Country: US",
      ].join("\n"),
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.registrant).toEqual({
      name: "REDACTED FOR PRIVACY",
      organization: "Example Corp",
      country: "US",
    });
  });

  test("extracts the registrant from ccTLD owner-style WHOIS text (.br)", () => {
    const result = normalizeWhoisText(
      "example.com.br",
      ["owner: Danilo Exemplo", "ownerid: 000.000.000-00"].join("\n"),
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.registrant).toEqual({ name: "Danilo Exemplo", organization: null, country: null });
  });

  test("registrant is null when the WHOIS text has no holder fields", () => {
    const result = normalizeWhoisText("example.com", "Registrar: Example Registrar LLC", "2026-07-06T00:00:00.000Z");

    expect(result.registrant).toBeNull();
  });

  test("normalizes an RDAP IP allocation into ipNetwork (org, cidr, country, rir)", () => {
    const result = normalizeRdapIpResponse(
      "8.8.8.8",
      {
        handle: "NET-8-8-8-0-2",
        name: "GOGL",
        startAddress: "8.8.8.0",
        endAddress: "8.8.8.255",
        country: "US",
        status: ["active"],
        cidr0_cidrs: [{ v4prefix: "8.8.8.0", length: 24 }],
        entities: [
          {
            roles: ["registrant"],
            vcardArray: ["vcard", [["org", {}, "text", "Google LLC"]]],
          },
        ],
      },
      "https://rdap.arin.net/registry/",
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.protocol).toBe("rdap");
    expect(result.registrar).toBeNull();
    expect(result.nameservers).toEqual([]);
    expect(result.statuses).toEqual(["active"]);
    expect(result.ipNetwork).toEqual({
      handle: "NET-8-8-8-0-2",
      name: "GOGL",
      organization: "Google LLC",
      cidr: "8.8.8.0/24",
      startAddress: "8.8.8.0",
      endAddress: "8.8.8.255",
      country: "US",
      rir: "arin",
    });
  });

  test("derives the CIDR from start/end when cidr0_cidrs is absent", () => {
    const result = normalizeRdapIpResponse(
      "8.8.8.8",
      { handle: "H", name: "N", startAddress: "8.8.8.0", endAddress: "8.8.8.255", entities: [] },
      "https://rdap.db.ripe.net/",
      "2026-07-06T00:00:00.000Z"
    );

    expect(result.ipNetwork?.cidr).toBe("8.8.8.0/24");
    expect(result.ipNetwork?.rir).toBe("ripe");
    expect(result.ipNetwork?.organization).toBeNull();
  });
});
