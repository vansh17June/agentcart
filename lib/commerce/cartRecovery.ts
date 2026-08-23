import { prisma } from "@/lib/database/prisma";
import { computePurchaseIntent } from "@/lib/analytics/intent";
import { suggestBundle } from "./bundle";
import { logAuditEvent } from "@/lib/audit/log";

const ABANDON_THRESHOLD_MINUTES = 10;
const MAX_RECOVERY_ATTEMPTS = 1;

export interface RecoveryAction {
  cartId: string;
  sessionId: string | null;
  action: "reminder" | "alternative" | "bundle_incentive";
  message: string;
}

/**
 * Section 13: scans OPEN carts idle past the threshold, and for any with a
 * HIGH purchase-intent session, proposes exactly ONE bounded recovery
 * action (never more — recoveryAttempts is capped at MAX_RECOVERY_ATTEMPTS
 * and enforced here, not just in the UI). Marks the cart ABANDONED so the
 * merchant dashboard can show "High-intent cart abandoned."
 */
export async function detectAndRecoverAbandonedCarts(): Promise<RecoveryAction[]> {
  const cutoff = new Date(Date.now() - ABANDON_THRESHOLD_MINUTES * 60 * 1000);

  const staleCarts = await prisma.cart.findMany({
    where: {
      status: "OPEN",
      updatedAt: { lt: cutoff },
      recoveryAttempts: { lt: MAX_RECOVERY_ATTEMPTS },
    },
    include: { items: true },
  });

  const actions: RecoveryAction[] = [];

  for (const cart of staleCarts) {
    if (cart.items.length === 0) continue;
    if (!cart.sessionId) continue;

    const intent = await computePurchaseIntent(cart.sessionId);
    if (intent.label !== "HIGH") continue;

    await logAuditEvent({
      sessionId: cart.sessionId,
      actor: "System",
      event: "Cart abandonment detected",
      result: "High-intent cart abandoned.",
      reason: `Purchase intent score ${intent.score} (HIGH), cart idle > ${ABANDON_THRESHOLD_MINUTES}m`,
      riskStatus: "WARNING",
    });

    const bundle = await suggestBundle(cart.items[0].productId);
    const action: RecoveryAction["action"] = bundle ? "bundle_incentive" : "reminder";
    const message = bundle
      ? `Still interested? Bundle it with ${bundle.addon.name} and save ₹${(bundle.savings / 100).toFixed(0)}.`
      : "You left something in your cart — it's still available.";

    await prisma.cart.update({
      where: { id: cart.id },
      data: { status: "ABANDONED", recoveryAttempts: { increment: 1 } },
    });

    await logAuditEvent({
      sessionId: cart.sessionId,
      actor: "Merchant Agent",
      event: "Cart recovery attempt",
      decision: action,
      result: message,
      riskStatus: "OK",
    });

    actions.push({ cartId: cart.id, sessionId: cart.sessionId, action, message });
  }

  return actions;
}
