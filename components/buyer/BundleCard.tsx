"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { formatPaise, type BundleSuggestionClient } from "./types";

export function BundleCard({
  bundle,
  onAccept,
  adding = false,
}: {
  bundle: BundleSuggestionClient;
  onAccept: () => void;
  adding?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.1 }}
    >
      <Card className="flex flex-col gap-3 border-accent-violet/25 p-5">
        <div className="flex items-center gap-2 text-accent-violet">
          <Sparkles size={16} />
          <span className="text-[13px] font-semibold uppercase tracking-wide">
            Bundle suggestion
          </span>
        </div>

        <p className="text-[14px] text-text-primary">
          Add <span className="font-semibold">{bundle.addon.name}</span> —
          pairs well with {bundle.mainProduct.name}.
        </p>

        <div className="flex items-center gap-2 text-[13px] text-text-muted">
          <span className="line-through">{formatPaise(bundle.combinedPriceBeforeDiscount)}</span>
          <span className="data-figure font-semibold text-text-primary">
            {formatPaise(bundle.bundlePrice)}
          </span>
          <span className="ml-auto rounded-full bg-accent-success-soft px-2 py-0.5 text-xs font-medium text-accent-success">
            You save {formatPaise(bundle.savings)}
          </span>
        </div>

        <Button variant="secondary" size="sm" onClick={onAccept} disabled={adding}>
          {adding ? "Adding…" : "Add bundle to cart"}
        </Button>
      </Card>
    </motion.div>
  );
}
