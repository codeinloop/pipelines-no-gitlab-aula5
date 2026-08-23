/**
 * GET /api/v1/ip — echoes the caller's public IP, like checkip.amazonaws.com.
 *
 * Plain text by default (`<ip>\n`); JSON (`{ "ip", "version" }`) when the client
 * sends `Accept: application/json`. Works for both IPv4 and IPv6 callers: behind
 * Cloudflare the true client IP (either family) arrives in `CF-Connecting-IP`,
 * which the trusted-proxy resolver honors at TRUSTED_PROXY_HOPS >= 2.
 *
 * Never cached (`no-store`): the answer is per-caller and must not be served
 * from a shared CDN cache.
 */

import type { NextRequest } from "next/server";

import { preflightResponse } from "@/shared/api/cors";

import { deriveClientIpAddress } from "../_lib/client-key";
import { methodNotAllowed, withApiV1 } from "../_lib/with-api-v1";

export const runtime = "nodejs";

export const GET = withApiV1(async (request: NextRequest) => {
  const ip = deriveClientIpAddress(request);

  if (prefersJson(request)) {
    const version = ip === "unknown" ? null : ip.includes(":") ? 6 : 4;
    return new Response(JSON.stringify({ ip, version }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(`${ip}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
});

export { GET as HEAD };

export function OPTIONS(): Response {
  return preflightResponse();
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;

/** JSON only when explicitly requested — the default (curl/`*​/*`) stays plain text. */
function prefersJson(request: NextRequest): boolean {
  return (request.headers.get("accept") ?? "").toLowerCase().includes("application/json");
}
