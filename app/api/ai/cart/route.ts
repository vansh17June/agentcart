import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateDemoUser } from "@/lib/database/demoUser";
import { getOrCreateOpenCart, addCartItem, recalculateCartTotals, CartError } from "@/lib/commerce/cart";
import { logAuditEvent } from "@/lib/audit/log";

const BodySchema = z.object({
  sessionId: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive().optional(),
        isBundleAddon: z.boolean().optional(),
      })
    )
    .min(1),
});

/**
 * POST /api/ai/cart
 * Body: { sessionId?, items: [{ productId, quantity?, isBundleAddon? }] }
 *
 * Adds items to the demo user's open cart and returns authoritative,
 * server-computed totals. This is the `create_cart` tool exposed as REST for
 * an external agent (or the buyer UI) to call directly.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_BODY", message: parsed.error.message }, { status: 400 });
  }

  const user = await getOrCreateDemoUser();
  const cart = await getOrCreateOpenCart(user.id, parsed.data.sessionId);

  try {
    for (const item of parsed.data.items) {
      await addCartItem(cart.id, item);
    }
  } catch (err) {
    if (err instanceof CartError) {
      return NextResponse.json({ error: err.code, message: err.message }, { status: 400 });
    }
    throw err;
  }

  const totals = await recalculateCartTotals(cart.id);

  await logAuditEvent({
    sessionId: parsed.data.sessionId,
    actor: "User",
    event: "Cart updated",
    tool: "create_cart",
    input: parsed.data.items,
    result: `${totals.lineItems.length} line item(s), total ₹${(totals.total / 100).toFixed(2)}`,
  });

  return NextResponse.json(totals);
}
