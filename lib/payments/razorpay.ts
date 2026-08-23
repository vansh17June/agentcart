import Razorpay from "razorpay";
import crypto from "crypto";

/**
 * TEST MODE ONLY. Get keys from Razorpay Dashboard > Settings > API Keys with
 * "Test Mode" toggled on (test key ids start with `rzp_test_`). Never put
 * live keys in this project. Secret key is read from the server-only env var
 * and never sent to the client — the client only ever receives a
 * `razorpayOrderId`, the public `keyId`, and the (already Payment-Guard-
 * validated) amount.
 */

let client: Razorpay | null = null;

function getClient(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new RazorpayNotConfiguredError();
  }
  if (!client) {
    client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return client;
}

export class RazorpayNotConfiguredError extends Error {
  constructor() {
    super(
      "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set. Add TEST MODE credentials to .env, or use Demo Mode to see the flow without a real Razorpay account."
    );
    this.name = "RazorpayNotConfiguredError";
  }
}

export interface CreateTestOrderInput {
  amountPaise: number; // already Payment-Guard-validated — this function does NOT re-derive it
  receipt: string;
  notes?: Record<string, string>;
}

export async function createTestOrder(input: CreateTestOrderInput) {
  const razorpay = getClient();
  const order = await razorpay.orders.create({
    amount: input.amountPaise, // Razorpay's `amount` is already the minor unit (paise) for INR
    currency: "INR",
    receipt: input.receipt,
    notes: input.notes,
  });
  return order;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function getPublicKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID ?? null;
}

/**
 * Verifies the HMAC-SHA256 signature Razorpay's checkout.js returns after a
 * (test) payment completes. This is the ONLY way a payment is marked
 * SUCCESS server-side — a client claiming success without a valid signature
 * is never trusted.
 */
export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new RazorpayNotConfiguredError();

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");

  return expected === params.razorpaySignature;
}
