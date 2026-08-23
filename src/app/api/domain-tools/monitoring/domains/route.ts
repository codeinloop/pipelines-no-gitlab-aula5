import { NextResponse, type NextRequest } from "next/server";

import { ValidationError } from "@/core/domain/errors";
import { getDomainMonitoringService } from "@/modules/domain-tools/infra/domain-monitoring-factory";
import { readJsonBody, rejectCrossOriginMutation, requireAuthenticatedUser } from "../_shared";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  const domains = await getDomainMonitoringService().listDomains(auth.userId);
  return NextResponse.json({ domains });
}

export async function POST(request: NextRequest) {
  const forbidden = rejectCrossOriginMutation(request);
  if (forbidden) return forbidden;

  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  const body = await readJsonBody(request);
  if (body instanceof NextResponse) return body;

  const domain = typeof body === "object" && body !== null && "domain" in body ? (body as { domain?: unknown }).domain : null;
  if (typeof domain !== "string") {
    return NextResponse.json(
      { error: "validation_error", message: "Domain must be a string.", details: null },
      { status: 400 }
    );
  }

  try {
    const monitoredDomain = await getDomainMonitoringService().addDomain(auth.userId, domain);
    return NextResponse.json({ domain: monitoredDomain }, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: error.code, message: error.message, details: { invalidParams: error.invalidParams } },
        { status: 400 }
      );
    }
    throw error;
  }
}
