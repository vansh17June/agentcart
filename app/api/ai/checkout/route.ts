import { NextResponse } from "next/server";
import { z } from "zod";
import { recalculateCartTotals, CartError } from "@/lib/commerce/cart";
import { logAuditEvent } from "@/lib/audit/log";

const BodySchema = z.object({
  cartId: z.string(),
  sessionId: z.string().optional(),
});

/**
 * POST /api/ai/checkout
 * Body: { cartId, sessionId? }
 *
 * "request_checkout" tool as REST: recomputes authoritative totals for a
 * cart and surfaces price/stock changes up front, BEFORE the user is shown a
 * payment confirmation. Creates no payment or order yet — see
 * /api/ai/payment/request for the user-gated step that does.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_BODY", message: parsed.error.message }, { status: 400 });
  }

  try {
    const totals = await recalculateCartTotals(parsed.data.cartId);

    await logAuditEvent({
      sessionId: parsed.data.sessionId,
      actor: "Merchant Agent",
      event: "Checkout requested",
      tool: "request_checkout",
      result: `Total ₹${(totals.total / 100).toFixed(2)}`,
      reason: totals.priceChanged
        ? "Price changed since item was added"
        : totals.outOfStock
        ? "One or more items are out of stock"
        : undefined,
      riskStatus: totals.priceChanged || totals.outOfStock ? "WARNING" : "OK",
    });

    return NextResponse.json(totals);
  } catch (err) {
    if (err instanceof CartError) {
      return NextResponse.json({ error: err.code, message: err.message }, { status: 404 });
    }
    throw err;
  }
}
