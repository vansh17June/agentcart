"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ShieldCheck, ShieldAlert, CheckCircle2, XCircle, X } from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { formatPaise, type CartTotalsClient } from "./types";

type Stage = "confirm" | "guard" | "razorpay" | "success" | "failed" | "blocked";

export function PaymentConfirmModal({
  cart,
  onClose,
  onConfirm,
  onSimulateOutcome,
  stage,
  guardReason,
  orderId,
}: {
  cart: CartTotalsClient;
  onClose: () => void;
  onConfirm: () => void;
  onSimulateOutcome: (outcome: "success" | "failure") => void;
  stage: Stage;
  guardReason?: string;
  orderId?: string;
}) {
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={stage === "confirm" ? onClose : undefined}
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md"
        >
          <Card className="relative overflow-hidden p-6">
            {stage === "confirm" && (
              <button
                onClick={onClose}
                className="absolute right-4 top-4 text-text-faint hover:text-text-primary"
              >
                <X size={18} />
              </button>
            )}

            {stage === "confirm" && <ConfirmView cart={cart} onConfirm={onConfirm} />}
            {stage === "guard" && <GuardView />}
            {stage === "razorpay" && (
              <RazorpayView onSimulateOutcome={onSimulateOutcome} amount={cart.total} />
            )}
            {stage === "success" && <SuccessView orderId={orderId} onClose={onClose} />}
            {stage === "failed" && (
              <FailedView onRetry={() => onSimulateOutcome("success")} onClose={onClose} />
            )}
            {stage === "blocked" && <BlockedView reason={guardReason} onClose={onClose} />}
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function ConfirmView({ cart, onConfirm }: { cart: CartTotalsClient; onConfirm: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-lg font-semibold text-text-primary">Confirm purchase</h3>

      <div className="flex flex-col gap-2 rounded-xl bg-elevated/60 p-4">
        {cart.lineItems.map((line) => (
          <div key={line.productId} className="flex justify-between text-[13px]">
            <span className="text-text-muted">
              {line.name} × {line.quantity}
            </span>
            <span className="data-figure text-text-primary">
              {formatPaise(line.currentUnitPrice * line.quantity)}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-text-muted">Total</span>
        <span className="data-figure text-2xl font-semibold text-text-primary">
          {formatPaise(cart.total)}
        </span>
      </div>

      <p className="text-xs text-text-faint">
        You&apos;ll be redirected to Razorpay TEST checkout. No real money moves.
      </p>

      <Button variant="primary" size="md" className="w-full" onClick={onConfirm}>
        Confirm Payment
      </Button>
    </div>
  );
}

function GuardView() {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <motion.div
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1, repeat: Infinity }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-primary-soft text-accent-primary"
      >
        <ShieldCheck size={28} />
      </motion.div>
      <div>
        <p className="font-semibold text-text-primary">Payment Guard reviewing…</p>
        <p className="mt-1 text-[13px] text-text-muted">
          Validating product, price, stock, and spending limit
        </p>
      </div>
    </div>
  );
}

function RazorpayView({
  onSimulateOutcome,
  amount,
}: {
  onSimulateOutcome: (outcome: "success" | "failure") => void;
  amount: number;
}) {
  const [busy, setBusy] = useState<"success" | "failure" | null>(null);
  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center">
      <Badge tone="violet">Razorpay TEST MODE</Badge>
      <p className="data-figure text-2xl font-semibold text-text-primary">{formatPaise(amount)}</p>
      <p className="text-[13px] text-text-muted">
        No live Razorpay test keys are configured in this environment — use
        the buttons below to simulate the checkout outcome exactly as a real
        test-mode payment would resolve.
      </p>
      <div className="flex w-full gap-3">
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          disabled={busy !== null}
          onClick={() => {
            setBusy("failure");
            onSimulateOutcome("failure");
          }}
        >
          {busy === "failure" ? "Processing…" : "Simulate failure"}
        </Button>
        <Button
          variant="primary"
          size="sm"
          className="flex-1"
          disabled={busy !== null}
          onClick={() => {
            setBusy("success");
            onSimulateOutcome("success");
          }}
        >
          {busy === "success" ? "Processing…" : "Simulate success"}
        </Button>
      </div>
    </div>
  );
}

function SuccessView({ orderId, onClose }: { orderId?: string; onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-success-soft text-accent-success"
      >
        <CheckCircle2 size={30} />
      </motion.div>
      <div>
        <p className="font-semibold text-text-primary">Payment successful</p>
        {orderId && <p className="mt-1 font-mono text-xs text-text-faint">Order {orderId}</p>}
      </div>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}

function FailedView({ onRetry, onClose }: { onRetry: () => void; onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-danger-soft text-accent-danger">
        <XCircle size={28} />
      </div>
      <div>
        <p className="font-semibold text-text-primary">Payment failed</p>
        <p className="mt-1 text-[13px] text-text-muted">Your cart is safe. Would you like to retry?</p>
      </div>
      <div className="flex gap-3">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Not now
        </Button>
        <Button variant="primary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  );
}

function BlockedView({ reason, onClose }: { reason?: string; onClose: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-danger-soft text-accent-danger">
        <ShieldAlert size={28} />
      </div>
      <div>
        <p className="font-semibold text-text-primary">Action blocked</p>
        <p className="mt-1 text-[13px] text-text-muted">
          {reason ?? "The Payment Guard rejected this request."}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}
