import { prisma } from "@/lib/database/prisma";

export type IntentLabel = "LOW" | "MEDIUM" | "HIGH";

export interface PurchaseIntent {
  sessionId: string;
  score: number; // 0-100
  label: IntentLabel;
  signals: {
    recommendationsViewed: number;
    upsellsShown: number;
    cartUpdates: number;
    checkoutAttempts: number;
  };
}

/**
 * Section 12 of the spec: "Purchase intent score" — explicitly a defined
 * heuristic over observable actions in THIS session's audit trail, not a
 * validated probability model. Weights are simple and documented so the
 * number is always explainable:
 *
 *   +10 per recommendation shown  (cap 30)
 *   +15 per upsell shown          (cap 30)
 *   +20 per cart update           (cap 40)
 *   +30 per checkout attempt      (cap 30)
 */
export async function computePurchaseIntent(sessionId: string): Promise<PurchaseIntent> {
  const events = await prisma.auditEvent.findMany({ where: { sessionId } });

  const recommendationsViewed = events.filter((e) => e.event === "Recommendation").length;
  const upsellsShown = events.filter((e) => e.event === "Upsell suggested").length;
  const cartUpdates = events.filter((e) => e.event === "Cart updated").length;
  const checkoutAttempts = events.filter((e) => e.event === "Checkout requested").length;

  const score = Math.min(
    100,
    Math.min(30, recommendationsViewed * 10) +
      Math.min(30, upsellsShown * 15) +
      Math.min(40, cartUpdates * 20) +
      Math.min(30, checkoutAttempts * 30)
  );

  const label: IntentLabel = score >= 70 ? "HIGH" : score >= 35 ? "MEDIUM" : "LOW";

  return {
    sessionId,
    score,
    label,
    signals: { recommendationsViewed, upsellsShown, cartUpdates, checkoutAttempts },
  };
}
