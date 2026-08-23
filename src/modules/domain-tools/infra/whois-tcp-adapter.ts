import { createConnection } from "node:net";

import type { WhoisLookupPort } from "../application/ports/lookup-ports";
import { parseDateToIso } from "../domain/date";
import { getDomainTld } from "../domain/domain-name";
import type { DomainIssue, RegistrantContact, WhoisLookupResult } from "../domain/lookup-types";

const IANA_WHOIS_SERVER = "whois.iana.org";
const DEFAULT_TIMEOUT_MS = 6_000;

const serverCache = new Map<string, string | null>();

export class TcpWhoisLookupAdapter implements WhoisLookupPort {
  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  async lookup(domain: string): Promise<WhoisLookupResult> {
    const checkedAt = new Date().toISOString();

    try {
      const server = await this.resolveWhoisServer(domain);
      if (!server) {
        return emptyWhoisResult(domain, "unsupported", checkedAt, [
          {
            code: "whois_unsupported_tld",
            message: "No WHOIS server was found for this TLD.",
            severity: "warning",
          },
        ]);
      }

      const text = await queryWhois(server, domain, this.timeoutMs);
      return normalizeWhoisText(domain, text, checkedAt);
    } catch (error) {
      return emptyWhoisResult(domain, isTimeoutError(error) ? "timeout" : "unavailable", checkedAt, [
        {
          code: isTimeoutError(error) ? "whois_timeout" : "whois_unavailable",
          message: isTimeoutError(error) ? "The WHOIS request timed out." : "The WHOIS lookup failed.",
          severity: "warning",
        },
      ]);
    }
  }

  private async resolveWhoisServer(domain: string): Promise<string | null> {
    const tld = getDomainTld(domain);
    if (serverCache.has(tld)) return serverCache.get(tld) ?? null;

    const response = await queryWhois(IANA_WHOIS_SERVER, tld, this.timeoutMs);
    const match = /^whois:\s*(\S+)\s*$/imu.exec(response);
    const server = match?.[1]?.trim().toLowerCase() ?? null;

    serverCache.set(tld, server);
    return server;
  }
}

export function normalizeWhoisText(domain: string, text: string, checkedAt: string): WhoisLookupResult {
  if (/\b(no match|not found|no data found|domain not found)\b/iu.test(text)) {
    return emptyWhoisResult(domain, "not_found", checkedAt, [
      {
        code: "whois_not_found",
        message: "The WHOIS server did not find this domain.",
        severity: "warning",
      },
    ]);
  }

  const lines = text.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);

  return {
    domain,
    protocol: "whois",
    status: "ok",
    checkedAt,
    registrar: firstValue(lines, [/^registrar:\s*(.+)$/iu, /^registrar name:\s*(.+)$/iu, /^sponsoring registrar:\s*(.+)$/iu]),
    registrant: extractRegistrant(lines),
    createdAt: firstDate(lines, [/^creation date:\s*(.+)$/iu, /^created on:\s*(.+)$/iu, /^created:\s*(.+)$/iu]),
    updatedAt: firstDate(lines, [/^updated date:\s*(.+)$/iu, /^last updated on:\s*(.+)$/iu, /^changed:\s*(.+)$/iu]),
    expiresAt: firstDate(lines, [
      /^registry expiry date:\s*(.+)$/iu,
      /^registrar registration expiration date:\s*(.+)$/iu,
      /^expiration date:\s*(.+)$/iu,
      /^expiry date:\s*(.+)$/iu,
      /^expires:\s*(.+)$/iu,
      /^paid-till:\s*(.+)$/iu,
    ]),
    statuses: unique(allValues(lines, [/^domain status:\s*([^\s]+).*$/iu, /^status:\s*([^\s]+).*$/iu]).map(cleanStatus)),
    nameservers: unique(allValues(lines, [/^name server:\s*(\S+).*$/iu, /^nserver:\s*(\S+).*$/iu]).map((value) => value.toLowerCase())),
    ipNetwork: null,
    warnings: [],
  };
}

async function queryWhois(server: string, query: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: server, port: 43 });
    const chunks: Buffer[] = [];
    let settled = false;

    const timeout = setTimeout(() => {
      settle(new Error("ETIMEOUT"));
    }, timeoutMs);

    function settle(error?: Error): void {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      socket.destroy();

      if (error) {
        reject(error);
      } else {
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    }

    socket.on("connect", () => {
      socket.write(`${query}\r\n`);
    });
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.on("error", (error) => settle(error));
    socket.on("end", () => settle());
    socket.on("close", () => settle());
  });
}

/**
 * Titular no WHOIS textual: chaves `Registrant *` (gTLDs), `owner:`/`org:`
 * (ccTLDs como .br) e `holder:`. Valores placeholder de privacidade
 * (REDACTED FOR PRIVACY etc.) passam adiante como estão — são a resposta
 * real do registro. `null` quando nenhuma chave apareceu.
 */
function extractRegistrant(lines: ReadonlyArray<string>): RegistrantContact | null {
  const name = firstValue(lines, [/^registrant name:\s*(.+)$/iu, /^registrant:\s*(.+)$/iu, /^owner:\s*(.+)$/iu, /^holder:\s*(.+)$/iu]);
  const organization = firstValue(lines, [/^registrant organi[sz]ation:\s*(.+)$/iu, /^org:\s*(.+)$/iu]);
  const country = firstValue(lines, [/^registrant country:\s*(.+)$/iu]);

  return name || organization || country ? { name, organization, country } : null;
}

function firstValue(lines: ReadonlyArray<string>, patterns: ReadonlyArray<RegExp>): string | null {
  return allValues(lines, patterns)[0] ?? null;
}

function allValues(lines: ReadonlyArray<string>, patterns: ReadonlyArray<RegExp>): string[] {
  const values: string[] = [];

  for (const line of lines) {
    for (const pattern of patterns) {
      const value = pattern.exec(line)?.[1]?.trim();
      if (value) values.push(value);
    }
  }

  return values;
}

function firstDate(lines: ReadonlyArray<string>, patterns: ReadonlyArray<RegExp>): string | null {
  for (const value of allValues(lines, patterns)) {
    const date = parseDateToIso(value);
    if (date) return date;
  }

  return null;
}

function emptyWhoisResult(
  domain: string,
  status: WhoisLookupResult["status"],
  checkedAt: string,
  warnings: ReadonlyArray<DomainIssue>
): WhoisLookupResult {
  return {
    domain,
    protocol: "whois",
    status,
    checkedAt,
    registrar: null,
    registrant: null,
    createdAt: null,
    updatedAt: null,
    expiresAt: null,
    statuses: [],
    nameservers: [],
    ipNetwork: null,
    warnings,
  };
}

function cleanStatus(status: string): string {
  return status.replace(/^https?:\/\/icann\.org\/epp#/iu, "").trim();
}

function unique(values: ReadonlyArray<string>): string[] {
  return [...new Set(values.filter(Boolean))];
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.message === "ETIMEOUT";
}
