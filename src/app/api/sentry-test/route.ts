import { NextResponse } from "next/server";

import { isSentryTestEnabled } from "@/shared/env";

const NOINDEX_HEADERS = { "X-Robots-Tag": "noindex" } as const;

/**
 * Diagnostic endpoint that throws to verify Sentry capture in dev/staging.
 * Always sends `X-Robots-Tag: noindex` (defense-in-depth alongside robots.txt) — CA-28.
 *
 * Behavior matrix (CA-8 parcial; track-infra wires SDK):
 *   - dev / non-production         → throws → 500 captured by Sentry
 *   - prod & ENABLE_SENTRY_TEST=true → throws → 500 captured by Sentry
 *   - prod & ENABLE_SENTRY_TEST!=true → 404 (not registered)
 */
export function GET() {
  if (process.env.NODE_ENV === "production" && !isSentryTestEnabled()) {
    return new NextResponse(null, { status: 404, headers: NOINDEX_HEADERS });
  }

  // Throw so the route returns a real 500 with stack trace for Sentry SDK to capture.
  // Next 16's error boundary will set the response status; the X-Robots-Tag here is
  // belt-and-suspenders since the 500 page may not preserve our headers.
  throw new Error("sentry-test");
}
