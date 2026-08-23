"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ShoppingCart, AlertTriangle } from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { formatPaise, type CartTotalsClient } from "./types";

export function CartPanel({
  cart,
  onCheckout,
  checkingOut,
}: {
  cart: CartTotalsClient | null;
  onCheckout: () => void;
  checkingOut: boolean;
}) {
  const itemCount = cart?.lineItems.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center gap-2">
        <ShoppingCart size={16} className="text-text-muted" />
        <h3 className="text-sm font-semibold text-text-primary">Cart</h3>
        {itemCount > 0 && (
          <span className="data-figure ml-auto text-xs text-text-muted">
            {itemCount} item{itemCount !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {!cart || cart.lineItems.length === 0 ? (
        <p className="text-[13px] text-text-faint">
          Nothing here yet — ask the AI Buyer for something and add it to your cart.
        </p>
      ) : (
        <>
          <AnimatePresence initial={false}>
            <div className="flex flex-col gap-3">
              {cart.lineItems.map((line) => (
                <motion.div
                  key={line.productId + String(line.isBundleAddon)}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-start justify-between gap-3 text-[13px]"
                >
                  <div>
                    <p className="text-text-primary">
                      {line.name}
                      {line.isBundleAddon && (
                        <Badge tone="violet" className="ml-2">
                          bundle
                        </Badge>
                      )}
                    </p>
                    <p className="text-text-faint">Qty {line.quantity}</p>
                    {line.priceChanged && (
                      <p className="mt-0.5 flex items-center gap-1 text-accent-warning">
                        <AlertTriangle size={12} /> Price changed since added
                      </p>
                    )}
                    {!line.inStock && (
                      <p className="mt-0.5 flex items-center gap-1 text-accent-danger">
                        <AlertTriangle size={12} /> No longer available
                      </p>
                    )}
                  </div>
                  <span className="data-figure shrink-0 text-text-primary">
                    {formatPaise(line.currentUnitPrice * line.quantity)}
                  </span>
                </motion.div>
              ))}
            </div>
          </AnimatePresence>

          <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-4 text-[13px]">
            <div className="flex justify-between text-text-muted">
              <span>Subtotal</span>
              <span className="data-figure">{formatPaise(cart.subtotal)}</span>
            </div>
            {cart.discount > 0 && (
              <div className="flex justify-between text-accent-success">
                <span>Bundle discount</span>
                <span className="data-figure">−{formatPaise(cart.discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 text-[15px] font-semibold text-text-primary">
              <span>Total</span>
              <span className="data-figure">{formatPaise(cart.total)}</span>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            className="w-full"
            onClick={onCheckout}
            disabled={checkingOut}
          >
            {checkingOut ? "Reviewing…" : "Proceed to checkout"}
          </Button>
        </>
      )}
    </Card>
  );
}
