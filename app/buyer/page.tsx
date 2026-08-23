"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Send, Sparkles } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { ProcessingPipeline } from "@/components/animations/ProcessingPipeline";
import { ProductCard } from "@/components/buyer/ProductCard";
import { BundleCard } from "@/components/buyer/BundleCard";
import { CartPanel } from "@/components/buyer/CartPanel";
import { PaymentConfirmModal } from "@/components/buyer/PaymentConfirmModal";
import { Button, Badge, Card } from "@/components/ui/primitives";
import type {
  BuyerTurnResultClient,
  CartTotalsClient,
  PaymentRequestResponse,
  PaymentBlockedResponse,
} from "@/components/buyer/types";

const SUGGESTED_PROMPTS = [
  "Find headphones under ₹5,000 with 30+ hours battery.",
  "Build me a gaming setup under ₹15,000.",
  "I need running shoes for daily jogging under ₹4,000.",
  "Find a laptop bag for a 15.6-inch laptop.",
];

type ModalStage = "confirm" | "guard" | "razorpay" | "success" | "failed" | "blocked";

export default function BuyerPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turn, setTurn] = useState<BuyerTurnResultClient | null>(null);
  const [cart, setCart] = useState<CartTotalsClient | null>(null);
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutWarning, setCheckoutWarning] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalStage, setModalStage] = useState<ModalStage>("confirm");
  const [payment, setPayment] = useState<PaymentRequestResponse | null>(null);
  const [guardReason, setGuardReason] = useState<string | undefined>();
  const [orderId, setOrderId] = useState<string | undefined>();

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then((r) => r.json())
      .then((d) => setSessionId(d.sessionId))
      .catch(() => {});
  }, []);

  async function submit(message: string) {
    if (!message.trim() || loading) return;
    setLoading(true);
    setTurn(null);
    try {
      const res = await fetch("/api/ai/buyer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, sessionId }),
      });
      const data: BuyerTurnResultClient = await res.json();
      setTurn(data);
      setInput("");
    } finally {
      setLoading(false);
    }
  }

  async function addToCart(productId: string, isBundleAddon = false) {
    setAddingProductId(productId);
    try {
      const res = await fetch("/api/ai/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          items: [{ productId, quantity: 1, isBundleAddon }],
        }),
      });
      const data: CartTotalsClient = await res.json();
      setCart(data);
    } finally {
      setAddingProductId(null);
    }
  }

  async function startCheckout() {
    if (!cart) return;
    setCheckingOut(true);
    setCheckoutWarning(null);
    try {
      const res = await fetch("/api/ai/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartId: cart.cartId, sessionId }),
      });
      const totals: CartTotalsClient = await res.json();
      setCart(totals);

      if (totals.outOfStock) {
        setCheckoutWarning("This product is no longer available. No payment was created.");
        return;
      }
      if (totals.priceChanged) {
        setCheckoutWarning("The price of an item changed. Please review before continuing.");
        return;
      }

      setModalStage("confirm");
      setModalOpen(true);
    } finally {
      setCheckingOut(false);
    }
  }

  async function confirmPayment() {
    if (!cart) return;
    setModalStage("guard");

    const res = await fetch("/api/ai/payment/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cartId: cart.cartId,
        proposedAmountPaise: cart.total,
        userConfirmed: true,
        sessionId,
      }),
    });

    if (!res.ok) {
      const blocked: PaymentBlockedResponse = await res.json();
      setGuardReason(blocked.reason);
      setModalStage("blocked");
      return;
    }

    const data: PaymentRequestResponse = await res.json();
    setPayment(data);
    setOrderId(data.orderId);
    // Brief guard pause already shown; move straight to the (test-mode)
    // Razorpay step now that a real test order exists.
    setTimeout(() => setModalStage("razorpay"), 500);
  }

  async function simulateOutcome(outcome: "success" | "failure") {
    if (!payment) return;
    const res = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId: payment.paymentId, outcome, sessionId }),
    });
    const data = await res.json();
    if (data.success) {
      setModalStage("success");
      setCart(null);
    } else {
      setModalStage("failed");
    }
  }

  function closeModal() {
    setModalOpen(false);
    setPayment(null);
    setCheckoutWarning(null);
  }

  return (
    <div className="ambient-glow flex min-h-screen flex-col">
      <TopNav />

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-6 py-10 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {/* Composer */}
          <Card className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-2 text-accent-violet">
              <Sparkles size={16} />
              <span className="text-sm font-medium">What are you looking for?</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit(input);
              }}
              className="flex gap-2"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. Find headphones under ₹5,000 with 30+ hours battery"
                className="flex-1 rounded-full border border-border-subtle bg-elevated/60 px-4 py-2.5 text-sm text-text-primary outline-none placeholder:text-text-faint focus:border-accent-primary/50"
              />
              <Button type="submit" variant="primary" size="md" disabled={loading}>
                <Send size={15} />
              </Button>
            </form>

            {!turn && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => submit(p)}
                    className="rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-accent-primary/40 hover:text-text-primary"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <ProcessingPipeline active={loading} />

          {/* Results */}
          {turn && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-5">
              <div className="flex items-center gap-2">
                <p className="text-sm text-text-muted">
                  Showing results for <span className="text-text-primary">{turn.summary}</span>
                </p>
                <Badge tone={turn.aiSource === "gemini" ? "violet" : "neutral"}>
                  {turn.aiSource === "gemini" ? "Gemini" : "Offline heuristic"}
                </Badge>
              </div>

              {turn.results.length === 0 ? (
                <Card className="p-6 text-center text-sm text-text-muted">
                  No products matched those constraints. Try loosening the budget or battery requirement.
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {turn.results.slice(0, 4).map((scored, i) => (
                    <ProductCard
                      key={scored.product.id}
                      scored={scored}
                      featured={i === 0}
                      adding={addingProductId === scored.product.id}
                      onAddToCart={() => addToCart(scored.product.id)}
                    />
                  ))}
                </div>
              )}

              {turn.bundle && (
                <BundleCard
                  bundle={turn.bundle}
                  adding={addingProductId === turn.bundle.addon.id}
                  onAccept={() => addToCart(turn.bundle!.addon.id, true)}
                />
              )}
            </motion.div>
          )}
        </div>

        {/* Cart sidebar */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <CartPanel cart={cart} onCheckout={startCheckout} checkingOut={checkingOut} />
          {checkoutWarning && (
            <Card className="border-accent-warning/30 p-4 text-[13px] text-accent-warning">
              {checkoutWarning}
            </Card>
          )}
        </div>
      </main>

      {modalOpen && cart && (
        <PaymentConfirmModal
          cart={cart}
          stage={modalStage}
          guardReason={guardReason}
          orderId={orderId}
          onClose={closeModal}
          onConfirm={confirmPayment}
          onSimulateOutcome={simulateOutcome}
        />
      )}
    </div>
  );
}
