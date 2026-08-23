/**
 * Client identity for rate limiting on /api/v1.
 *
 * Precedence: `Authorization: Bearer <token>` > `X-API-Key` > client IP.
 * API keys do not exist yet, but keys presented today already bucket separately
 * (namespaced `key:` prefix), so shipping keys later is purely additive.
 *
 * IP derivation uses the trusted-proxy model: take the entry
 * TRUSTED_PROXY_HOPS positions from the RIGHT of X-Forwarded-For. The leftmost
 * entry is client-supplied and trivially spoofable — never trust it.
 */

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

const DEFAULT_TRUSTED_PROXY_HOPS = 1;
const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/u;
const IPV4_WITH_PORT_PATTERN = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/u;
const IPV4_MAPPED_IPV6_PATTERN = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/iu;

export function deriveClientKey(request: NextRequest): string {
  const token = bearerToken(request.headers.get("authorization")) ?? apiKeyHeader(request);
  if (token) return `key:${keyId(token)}`;

  return `ip:${deriveClientIp(request)}`;
}

/**
 * Rate-limit IP key: the picked client IP, IPv6 bucketed to /64.
 * Full-fidelity address (for echoing back to the caller) → deriveClientIpAddress.
 */
export function deriveClientIp(request: NextRequest): string {
  const raw = pickClientIpRaw(request);
  return raw ? normalizeIp(raw) : "unknown";
}

/**
 * The caller's real IP, full fidelity (IPv6 NOT bucketed) — for a
 * "what is my IP" response. Same trusted-proxy selection as the rate-limit
 * key, so it is equally unspoofable, but keeps the complete address.
 */
export function deriveClientIpAddress(request: NextRequest): string {
  const raw = pickClientIpRaw(request);
  return raw ? canonicalizeIp(raw) : "unknown";
}

/**
 * Picks the raw client-IP string per the trusted-proxy model: trust
 * `CF-Connecting-IP` only when Cloudflare actually fronts the ingress
 * (hops >= 2, else a client-forgeable header); otherwise take the entry
 * TRUSTED_PROXY_HOPS positions from the RIGHT of X-Forwarded-For. The leftmost
 * XFF entry is client-supplied and trivially spoofable — never trust it.
 */
function pickClientIpRaw(request: NextRequest): string | null {
  const hops = trustedProxyHops();

  const cf = request.headers.get("cf-connecting-ip");
  if (cf && hops >= 2) return cf;

  const entries = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  return entries[entries.length - hops] ?? null;
}

/**
 * Lowercases, strips brackets/ports/zone ids and unwraps IPv4-mapped IPv6,
 * returning the COMPLETE address (IPv6 not bucketed). `"unknown"` when empty.
 */
export function canonicalizeIp(raw: string): string {
  let ip = raw.trim().toLowerCase();
  if (ip.length === 0) return "unknown";

  // [2001:db8::1]:443 → 2001:db8::1
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    ip = end > 0 ? ip.slice(1, end) : ip.slice(1);
  }

  // Zone id (fe80::1%eth0) is link-local noise.
  const zoneIndex = ip.indexOf("%");
  if (zoneIndex >= 0) ip = ip.slice(0, zoneIndex);

  const withPort = IPV4_WITH_PORT_PATTERN.exec(ip);
  if (withPort) return withPort[1];

  const mapped = IPV4_MAPPED_IPV6_PATTERN.exec(ip);
  if (mapped) return mapped[1];

  return ip;
}

/**
 * Rate-limit normalization: `canonicalizeIp` then buckets IPv6 to its /64 —
 * per-address IPv6 keys are evasion-trivial (a residential user rotates freely
 * inside the /64).
 */
export function normalizeIp(raw: string): string {
  const ip = canonicalizeIp(raw);
  if (!IPV4_PATTERN.test(ip) && ip.includes(":")) return ipv6Bucket64(ip);
  return ip;
}

function trustedProxyHops(): number {
  const value = Number(process.env.TRUSTED_PROXY_HOPS?.trim());
  return Number.isInteger(value) && value >= 1 ? value : DEFAULT_TRUSTED_PROXY_HOPS;
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/iu.exec(header.trim());
  return match ? match[1] : null;
}

function apiKeyHeader(request: NextRequest): string | null {
  const value = request.headers.get("x-api-key")?.trim();
  return value ? value : null;
}

/** Stable id derived from the token — the raw secret NEVER becomes a key. */
function keyId(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 16);
}

/** First 4 hextets, zero-compressed input expanded, e.g. `2001:db8:1:2::/64`. */
function ipv6Bucket64(address: string): string {
  const [head = "", tail = ""] = address.split("::", 2);
  const headGroups = head.length > 0 ? head.split(":") : [];
  const tailGroups = tail.length > 0 ? tail.split(":") : [];
  const missing = Math.max(8 - headGroups.length - tailGroups.length, 0);
  const groups = [...headGroups, ...Array<string>(missing).fill("0"), ...tailGroups];

  const prefix = groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/u, "") || "0")
    .join(":");

  return `${prefix}::/64`;
}
