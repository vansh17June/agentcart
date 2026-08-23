import { NextResponse } from "next/server";
import { getAuditTrail } from "@/lib/audit/log";

/**
 * GET /api/audit?sessionId=xyz&limit=200
 *
 * Powers the audit trail page. Without a sessionId, returns the most recent
 * events across all sessions (useful for the merchant-facing "everything
 * that just happened" view during a live demo).
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId") ?? undefined;
  const limit = Number(searchParams.get("limit") ?? 200);

  const events = await getAuditTrail(sessionId, limit);
  return NextResponse.json({ count: events.length, events });
}
