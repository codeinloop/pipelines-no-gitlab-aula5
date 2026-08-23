import { NextResponse, type NextRequest } from "next/server";

import { getDomainLookupService } from "@/modules/domain-tools/infra/domain-lookup-factory";

import { readDomainFromRequest, statusToHttpStatus } from "../_shared";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const input = await readDomainFromRequest(request);
  if (input instanceof NextResponse) return input;

  const result = await getDomainLookupService().expiration.lookup(input.domain);
  return NextResponse.json({ result }, { status: statusToHttpStatus(result.status) });
}
