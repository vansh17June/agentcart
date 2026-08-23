import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/database/prisma";
import { getOrCreateDemoUser } from "@/lib/database/demoUser";
import { runPaymentGuard } from "@/lib/guard/paymentGuard";
import { createTestOrder, isRazorpayConfigured, getPublicKeyId } from "@/lib/payments/razorpay";
import { logAuditEvent } from "@/lib/audit/log";

const BodySchema = z.object({
  cartId: z.string(),
  proposedAmountPaise: z.number().int().nonnegative(),
  userConfirmed: z.boolean(),
  sessionId: z.string().optional(),
});

/**
 * POST /api/ai/payment/request
 *
 * The ONLY path by which money moves in this app:
 *
 *   AI/UI proposes { cartId, proposedAmountPaise } -> requires userConfirmed
 *   === true -> Payment Guard revalidates product/price/stock and
 *   recomputes the amount independently -> only on PASS do we create a
 *   PENDING Order + a Razorpay TEST order.
 *
 * If Razorpay TEST credentials aren't configured, falls back to a clearly-
 * labeled `demoMode` response with a synthetic order id, so the flow can
 * still be demoed end-to-end (see /api/demo and the checkout UI) — this is
 * NEVER presented as a real payment.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_BODY", message: parsed.error.message }, { status: 400 });
  }
  const { cartId, proposedAmountPaise, userConfirmed, sessionId } = parsed.data;

  if (!userConfirmed) {
    await logAuditEvent({
      sessionId,
      actor: "Payment Guard",
      event: "Action blocked",
      decision: "BLOCKED",
      reason: "Payment requested without explicit user confirmation.",
      result: "NO_USER_CONFIRMATION",
      riskStatus: "BLOCKED",
    });
    return NextResponse.json(
      { blocked: true, code: "NO_USER_CONFIRMATION", reason: "User confirmation is required before payment." },
      { status: 400 }
    );
  }

  const guard = await runPaymentGuard(cartId, proposedAmountPaise, sessionId);
  if (!guard.passed) {
    return NextResponse.json(
      { blocked: true, code: guard.code, reason: guard.reason, details: guard.details },
      { status: 422 }
    );
  }

  const user = await getOrCreateDemoUser();
  const cart = await prisma.cart.findUniqueOrThrow({
    where: { id: cartId },
    include: { items: true },
  });

  const order = await prisma.order.create({
    data: {
      userId: user.id,
      cartId,
      status: "PENDING",
      subtotal: guard.amount!, // guard already validated subtotal/discount consistency via totals
      total: guard.amount!,
      items: {
        create: cart.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPriceSnapshot,
          isBundleAddon: i.isBundleAddon,
        })),
      },
    },
  });

  const receipt = `agentcart_${order.id}`;

  if (!isRazorpayConfigured()) {
    const demoRazorpayOrderId = `demo_order_${randomUUID().slice(0, 12)}`;
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        razorpayOrderId: demoRazorpayOrderId,
        amount: guard.amount!,
        status: "CREATED",
      },
    });

    await logAuditEvent({
      sessionId,
      actor: "Razorpay",
      event: "Test order created (demo mode)",
      result: demoRazorpayOrderId,
      reason: "RAZORPAY_KEY_ID/SECRET not configured — using a simulated order id.",
    });

    return NextResponse.json({
      demoMode: true,
      orderId: order.id,
      paymentId: payment.id,
      razorpayOrderId: demoRazorpayOrderId,
      amount: guard.amount,
      currency: "INR",
      keyId: null,
    });
  }

  const razorpayOrder = await createTestOrder({
    amountPaise: guard.amount!,
    receipt,
    notes: { orderId: order.id },
  });

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      razorpayOrderId: razorpayOrder.id,
      amount: guard.amount!,
      status: "CREATED",
    },
  });

  await logAuditEvent({
    sessionId,
    actor: "Razorpay",
    event: "Test order created",
    result: razorpayOrder.id,
  });

  return NextResponse.json({
    demoMode: false,
    orderId: order.id,
    paymentId: payment.id,
    razorpayOrderId: razorpayOrder.id,
    amount: guard.amount,
    currency: "INR",
    keyId: getPublicKeyId(),
  });
}
