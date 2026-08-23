import { NextResponse } from "next/server";
import { computePurchaseIntent } from "@/lib/analytics/intent";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "MISSING_SESSION_ID" }, { status: 400 });
  }
  const intent = await computePurchaseIntent(sessionId);
  return NextResponse.json(intent);
}
