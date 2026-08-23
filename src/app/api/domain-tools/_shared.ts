import { NextResponse, type NextRequest } from "next/server";

import type { DomainLookupStatus } from "@/modules/domain-tools/domain/lookup-types";

type ErrorResponse = {
  error: string;
  message: string;
  details: object | null;
};

export async function readDomainFromRequest(
  request: NextRequest
): Promise<{ domain: string } | NextResponse<ErrorResponse>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return validationResponse("Request body must be JSON with a domain field.");
  }

  if (typeof body !== "object" || body === null || !("domain" in body)) {
    return validationResponse("Request body must include a domain field.");
  }

  const domain = (body as { domain?: unknown }).domain;
  if (typeof domain !== "string") {
    return validationResponse("Domain must be a string.");
  }

  return { domain };
}

export function statusToHttpStatus(status: DomainLookupStatus): number {
  switch (status) {
    case "invalid":
      return 400;
    case "rate_limited":
      return 429;
    case "timeout":
      return 504;
    case "unavailable":
      return 503;
    default:
      return 200;
  }
}

function validationResponse(message: string): NextResponse<ErrorResponse> {
  return NextResponse.json<ErrorResponse>(
    {
      error: "validation_error",
      message,
      details: null,
    },
    { status: 400 }
  );
}
