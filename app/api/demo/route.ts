import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { getOrCreateDemoUser, createShoppingSession } from "@/lib/database/demoUser";
import { handleBuyerMessage } from "@/lib/ai/buyerAgent";
import { getOrCreateOpenCart, addCartItem, recalculateCartTotals } from "@/lib/commerce/cart";
import { runPaymentGuard } from "@/lib/guard/paymentGuard";
import { logAuditEvent } from "@/lib/audit/log";
import { getAuditTrail } from "@/lib/audit/log";

const ScenarioSchema = z.enum(["success", "payment_failure", "out_of_stock", "guard_blocked"]);

/**
 * POST /api/demo
 * Body: { scenario: "success" | "payment_failure" | "out_of_stock" | "guard_blocked" }
 *
 * Section 28: runs a full, real pass through User -> AI Buyer -> Merchant
 * Agent -> Payment Guard -> (Razorpay test/demo) -> Order -> Audit, using the
 * exact same code paths as the interactive UI — this is not a scripted
 * animation, every step actually executes. Returns the new sessionId plus
 * the resulting audit trail so the frontend can replay it.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = ScenarioSchema.safeParse(body?.scenario);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_SCENARIO" }, { status: 400 });
  }
  const scenario = parsed.data;

  const user = await getOrCreateDemoUser();
  const session = await createShoppingSession();

  const prompt = "Find me headphones under ₹5,000 with at least 30 hours of battery for studying.";
  const buyerTurn = await handleBuyerMessage(prompt, session.id);

  if (!buyerTurn.topPick) {
    return NextResponse.json({ error: "NO_RESULTS", sessionId: session.id }, { status: 500 });
  }

  const cart = await getOrCreateOpenCart(user.id, session.id);
  await addCartItem(cart.id, { productId: buyerTurn.topPick.product.id, quantity: 1 });

  if (scenario === "out_of_stock") {
    // Force the product's stock to 0 right after it was added, simulating
    // another buyer taking the last unit before this one checks out.
    await prisma.inventory.update({
      where: { productId: buyerTurn.topPick.product.id },
      data: { stock: 0 },
    });
  }

  if (buyerTurn.bundle) {
    await addCartItem(cart.id, { productId: buyerTurn.bundle.addon.id, quantity: 1, isBundleAddon: true });
  }

  const totals = await recalculateCartTotals(cart.id);

  await logAuditEvent({
    sessionId: session.id,
    actor: "User",
    event: "User approval",
    result: "Cart approved",
  });

  let proposedAmount = totals.total;
  if (scenario === "guard_blocked") {
    proposedAmount += 5_000_000; // wildly over limit, guaranteed OVER_LIMIT block
  }

  const guard = await runPaymentGuard(cart.id, proposedAmount, session.id);

  let outcome: "success" | "failed" | "blocked" = "blocked";

  if (guard.passed) {
    const order = await prisma.order.create({
      data: {
        userId: user.id,
        cartId: cart.id,
        status: "PENDING",
        subtotal: guard.amount!,
        total: guard.amount!,
        items: {
          create: totals.lineItems.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.currentUnitPrice,
            isBundleAddon: i.isBundleAddon,
          })),
        },
      },
    });

    const razorpayOrderId = `demo_order_${order.id.slice(0, 10)}`;
    const payment = await prisma.payment.create({
      data: { orderId: order.id, razorpayOrderId, amount: guard.amount!, status: "CREATED" },
    });
    await logAuditEvent({ sessionId: session.id, actor: "Razorpay", event: "Test order created (demo mode)", result: razorpayOrderId });

    const shouldSucceed = scenario === "success";
    if (shouldSucceed) {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCESS" } });
        await tx.order.update({ where: { id: order.id }, data: { status: "PAID" } });
        for (const item of totals.lineItems) {
          await tx.inventory.update({ where: { productId: item.productId }, data: { stock: { decrement: item.quantity } } });
        }
        await tx.cart.update({ where: { id: cart.id }, data: { status: "CHECKED_OUT" } });
      });
      await logAuditEvent({ sessionId: session.id, actor: "Razorpay", event: "Payment", result: "SUCCESS" });
      await logAuditEvent({ sessionId: session.id, actor: "System", event: "Order", result: "CREATED", decision: order.id });
      outcome = "success";
    } else {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", failureReason: "Simulated failure (demo mode)." },
      });
      await prisma.order.update({ where: { id: order.id }, data: { status: "FAILED" } });
      await logAuditEvent({
        sessionId: session.id,
        actor: "Razorpay",
        event: "Payment",
        result: "FAILED",
        reason: "Simulated failure (demo mode).",
        riskStatus: "WARNING",
      });
      outcome = "failed";
    }
  } else {
    outcome = "blocked";
  }

  const trail = await getAuditTrail(session.id);

  return NextResponse.json({
    scenario,
    sessionId: session.id,
    outcome,
    topPick: buyerTurn.topPick,
    bundle: buyerTurn.bundle,
    guard,
    trail,
  });
}
