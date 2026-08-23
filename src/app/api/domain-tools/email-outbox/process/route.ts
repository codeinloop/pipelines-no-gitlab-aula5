import { NextResponse, type NextRequest } from "next/server";

import { getEmailOutboxService } from "@/modules/domain-tools/infra/email-outbox-factory";
import { isAuthorizedCron } from "../../monitoring/_shared";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: "unauthorized", message: "Invalid or missing cron secret.", details: null },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await getEmailOutboxService().processPending();
  return NextResponse.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
}
