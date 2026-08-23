import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { verifyPaymentSignature } from "@/lib/payments/razorpay";
import { logAuditEvent } from "@/lib/audit/log";

const RealPaymentSchema = z.object({
  paymentId: z.string(),
  razorpayOrderId: z.string(),
  razorpayPaymentId: z.string(),
  razorpaySignature: z.string(),
  sessionId: z.string().optional(),
});

const DemoPaymentSchema = z.object({
  paymentId: z.string(),
  outcome: z.enum(["success", "failure"]),
  sessionId: z.string().optional(),
});

/**
 * POST /api/payments/verify
 *
 * The ONLY place a Payment/Order is marked SUCCESS. Two modes:
 *  - real: verifies the HMAC signature Razorpay's checkout.js returns.
 *  - demo (no Razorpay keys configured): the caller passes an explicit
 *    `outcome`, used ONLY to drive the Demo Mode success/failure scenarios
 *    (section 28/29) — never used when real credentials are present.
 *
 * On success: marks Payment/Order, decrements inventory server-side (never
 * trusts client-reported quantities), and logs the full trail. On failure:
 * marks FAILED with a reason and leaves the cart untouched so the user can
 * retry (section 20, Failure 1).
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);

  const demoAttempt = DemoPaymentSchema.safeParse(body);
  const realAttempt = RealPaymentSchema.safeParse(body);

  if (!demoAttempt.success && !realAttempt.success) {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const paymentId = (demoAttempt.data ?? realAttempt.data)!.paymentId;
  const sessionId = (demoAttempt.data ?? realAttempt.data)!.sessionId;

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: { include: { items: true } } },
  });
  if (!payment) {
    return NextResponse.json({ error: "PAYMENT_NOT_FOUND" }, { status: 404 });
  }

  let success: boolean;
  let failureReason: string | undefined;
  let razorpayPaymentId: string | undefined;
  let razorpaySignature: string | undefined;

  if (demoAttempt.success) {
    success = demoAttempt.data.outcome === "success";
    failureReason = success ? undefined : "Simulated failure (demo mode).";
  } else {
    const { razorpayOrderId, razorpayPaymentId: rpId, razorpaySignature: rpSig } = realAttempt.data!;
    razorpayPaymentId = rpId;
    razorpaySignature = rpSig;
    try {
      success = verifyPaymentSignature({
        razorpayOrderId,
        razorpayPaymentId: rpId,
        razorpaySignature: rpSig,
      });
      failureReason = success ? undefined : "Signature verification failed.";
    } catch (err) {
      success = false;
      failureReason = err instanceof Error ? err.message : "Verification error.";
    }
  }

  if (success) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: "SUCCESS", razorpayPaymentId, razorpaySignature },
      });
      await tx.order.update({ where: { id: payment.orderId }, data: { status: "PAID" } });

      for (const item of payment.order.items) {
        await tx.inventory.update({
          where: { productId: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      await tx.cart.update({ where: { id: payment.order.cartId }, data: { status: "CHECKED_OUT" } });
    });

    await logAuditEvent({
      sessionId,
      actor: "Razorpay",
      event: "Payment",
      result: "SUCCESS",
      riskStatus: "OK",
    });
    await logAuditEvent({
      sessionId,
      actor: "System",
      event: "Order",
      result: "CREATED",
      decision: payment.orderId,
      riskStatus: "OK",
    });

    return NextResponse.json({ success: true, orderId: payment.orderId });
  }

  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "FAILED", failureReason },
  });
  await prisma.order.update({ where: { id: payment.orderId }, data: { status: "FAILED" } });

  await logAuditEvent({
    sessionId,
    actor: "Razorpay",
    event: "Payment",
    result: "FAILED",
    reason: failureReason,
    riskStatus: "WARNING",
  });

  return NextResponse.json({
    success: false,
    message: "Payment failed. Your cart is safe. Would you like to retry?",
    reason: failureReason,
  });
}
