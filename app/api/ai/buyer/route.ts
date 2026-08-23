import { NextResponse } from "next/server";
import { z } from "zod";
import { handleBuyerMessage } from "@/lib/ai/buyerAgent";

const BodySchema = z.object({
  message: z.string().min(1).max(1000),
  sessionId: z.string().optional(),
});

/**
 * POST /api/ai/buyer
 * Body: { message: string, sessionId?: string }
 *
 * Powers the Human -> AI Buyer conversational flow (app/buyer). Runs intent
 * parsing, catalog search, ranking, and bundle suggestion, logging each step
 * to the audit trail. Never touches payments — that's a separate, explicit
 * user-gated step (see /api/ai/payment/request).
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_BODY", message: parsed.error.message }, { status: 400 });
  }

  const result = await handleBuyerMessage(parsed.data.message, parsed.data.sessionId);
  return NextResponse.json(result);
}
