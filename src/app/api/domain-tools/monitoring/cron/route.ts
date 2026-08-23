import { NextResponse, type NextRequest } from "next/server";

import { getDomainMonitoringService } from "@/modules/domain-tools/infra/domain-monitoring-factory";
import { getEmailOutboxService } from "@/modules/domain-tools/infra/email-outbox-factory";
import { isAuthorizedCron } from "../_shared";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: "unauthorized", message: "Invalid or missing cron secret.", details: null },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const checks = await getDomainMonitoringService().runDueChecks();
  const emails = await getEmailOutboxService().processPending();
  return NextResponse.json({ ok: true, checks, emails }, { headers: { "Cache-Control": "no-store" } });
}
