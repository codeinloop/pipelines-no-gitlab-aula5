/**
 * GET /api/openapi.json — the OpenAPI 3.1.1 document for the public API.
 *
 * Unversioned URL (the one document describes all live API versions). The
 * literal `openapi.json` folder segment is served as-is by the App Router —
 * dots in static segment names are plain characters, not a convention.
 *
 * The document is assembled once per process (module-level lazy cache, keyed
 * by the canonical app URL so tests/env changes rebuild) and served with CDN
 * caching + wildcard CORS (Swagger UI et al. fetch cross-origin).
 */

import { DOMAIN_TOOLS_API_TAG, DOMAIN_TOOLS_V1_ENDPOINTS } from "@/modules/domain-tools/api/endpoint-registry";
import { applyCorsHeaders, preflightResponse } from "@/shared/api/cors";
import { buildOpenApiDocument } from "@/shared/api/openapi";
import { getAppUrl } from "@/shared/env";

export const runtime = "nodejs";

const CACHE_CONTROL = "public, s-maxage=3600";

let cached: { serverUrl: string; json: string } | null = null;

function openApiJson(): string {
  const serverUrl = getAppUrl();
  if (cached === null || cached.serverUrl !== serverUrl) {
    const document = buildOpenApiDocument({
      serverUrl,
      endpoints: DOMAIN_TOOLS_V1_ENDPOINTS,
      tags: [DOMAIN_TOOLS_API_TAG],
    });
    cached = { serverUrl, json: JSON.stringify(document, null, 2) };
  }
  return cached.json;
}

export function GET(): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": CACHE_CONTROL,
  });
  applyCorsHeaders(headers);
  return new Response(openApiJson(), { status: 200, headers });
}

export { GET as HEAD };

export function OPTIONS(): Response {
  return preflightResponse();
}
