import { NextResponse, type NextRequest } from "next/server";

import { ValidationError } from "@/core/domain/errors";
import { getDomainMonitoringService } from "@/modules/domain-tools/infra/domain-monitoring-factory";
import { rejectCrossOriginMutation, requireAuthenticatedUser } from "../../_shared";

export const runtime = "nodejs";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const forbidden = rejectCrossOriginMutation(request);
  if (forbidden) return forbidden;

  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  try {
    await getDomainMonitoringService().removeDomain(auth.userId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: "not_found", message: "Monitored domain not found.", details: null },
        { status: 404 }
      );
    }
    throw error;
  }
}
