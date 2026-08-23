import { recalculateCartTotals } from "@/lib/commerce/cart";
import { logAuditEvent } from "@/lib/audit/log";

const MAX_TRANSACTION_AMOUNT_PAISE = Number(
  process.env.MAX_TRANSACTION_AMOUNT_PAISE ?? 1_000_000 // ₹10,000 default
);

export type GuardFailureCode =
  | "CART_NOT_FOUND"
  | "OUT_OF_STOCK"
  | "PRICE_CHANGED"
  | "AMOUNT_MISMATCH"
  | "OVER_LIMIT"
  | "EMPTY_CART";

export interface GuardResult {
  passed: boolean;
  amount?: number; // paise — the ONLY number that may ever be sent to Razorpay
  code?: GuardFailureCode;
  reason?: string;
  details?: unknown;
}

/**
 * The mandatory checkpoint between "AI/user proposes a payment" and "a
 * Razorpay order gets created". Implements the flow in section 16 of the
 * spec exactly:
 *
 *   proposed payment -> validate product -> validate price -> validate stock
 *   -> calculate amount server-side -> check spending limit
 *   -> (caller checks user confirmation) -> create Razorpay order
 *
 * The frontend/AI may SUGGEST an amount (`proposedAmountPaise`), but this
 * function recomputes the true total from the database independently and
 * rejects any mismatch — the proposed number is never trusted, only checked.
 */
export async function runPaymentGuard(
  cartId: string,
  proposedAmountPaise: number,
  sessionId?: string
): Promise<GuardResult> {
  let totals;
  try {
    totals = await recalculateCartTotals(cartId);
  } catch {
    return fail("CART_NOT_FOUND", "Cart does not exist.", sessionId);
  }

  if (totals.lineItems.length === 0) {
    return fail("EMPTY_CART", "Cart has no items.", sessionId);
  }

  if (totals.outOfStock) {
    const unavailable = totals.lineItems.filter((i) => !i.inStock);
    return fail(
      "OUT_OF_STOCK",
      "One or more items are no longer available in the requested quantity.",
      sessionId,
      { unavailable }
    );
  }

  if (totals.priceChanged) {
    const changed = totals.lineItems.filter((i) => i.priceChanged);
    return fail(
      "PRICE_CHANGED",
      "The price of one or more items changed since it was added to the cart.",
      sessionId,
      { changed }
    );
  }

  if (proposedAmountPaise !== totals.total) {
    return fail(
      "AMOUNT_MISMATCH",
      `Requested amount (₹${(proposedAmountPaise / 100).toFixed(2)}) does not match the server-calculated cart total (₹${(totals.total / 100).toFixed(2)}).`,
      sessionId,
      { proposedAmountPaise, serverTotal: totals.total }
    );
  }

  if (totals.total > MAX_TRANSACTION_AMOUNT_PAISE) {
    return fail(
      "OVER_LIMIT",
      `Transaction of ₹${(totals.total / 100).toFixed(2)} exceeds the configured limit of ₹${(MAX_TRANSACTION_AMOUNT_PAISE / 100).toFixed(2)}.`,
      sessionId,
      { amount: totals.total, limit: MAX_TRANSACTION_AMOUNT_PAISE }
    );
  }

  await logAuditEvent({
    sessionId,
    actor: "Payment Guard",
    event: "Validation passed",
    tool: "payment_guard",
    input: { cartId, proposedAmountPaise },
    decision: "PASSED",
    result: `Authorized ₹${(totals.total / 100).toFixed(2)}`,
    riskStatus: "OK",
  });

  return { passed: true, amount: totals.total };
}

async function fail(
  code: GuardFailureCode,
  reason: string,
  sessionId: string | undefined,
  details?: unknown
): Promise<GuardResult> {
  await logAuditEvent({
    sessionId,
    actor: "Payment Guard",
    event: "Action blocked",
    tool: "payment_guard",
    decision: "BLOCKED",
    reason,
    result: code,
    riskStatus: "BLOCKED",
    input: details,
  });
  return { passed: false, code, reason, details };
}

export { MAX_TRANSACTION_AMOUNT_PAISE };
