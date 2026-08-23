"use client";

import { motion } from "framer-motion";
import { Check, Star, Package } from "lucide-react";
import { Button, Badge, Card } from "@/components/ui/primitives";
import { formatPaise, type ScoredProductClient } from "./types";

export function ProductCard({
  scored,
  featured = false,
  onAddToCart,
  adding = false,
}: {
  scored: ScoredProductClient;
  featured?: boolean;
  onAddToCart: () => void;
  adding?: boolean;
}) {
  const { product, matchScore, reasons } = scored;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Card
        className={`flex h-full flex-col gap-4 p-5 ${
          featured ? "border-accent-primary/40 shadow-[0_0_0_1px_rgba(91,141,239,0.25)]" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold leading-snug text-text-primary">
              {product.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-[13px] text-text-muted">{product.description}</p>
          </div>
          <Badge tone={matchScore >= 85 ? "success" : matchScore >= 65 ? "violet" : "neutral"}>
            {matchScore}% match
          </Badge>
        </div>

        <div className="flex items-center gap-4 text-[13px] text-text-muted">
          <span className="data-figure text-lg font-semibold text-text-primary">
            {formatPaise(product.price)}
          </span>
          <span className="flex items-center gap-1">
            <Star size={13} className="fill-accent-warning text-accent-warning" />
            {product.rating.toFixed(1)}
          </span>
          <span className="flex items-center gap-1">
            <Package size={13} />
            {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
          </span>
        </div>

        {reasons.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {reasons.slice(0, 4).map((reason) => (
              <li key={reason} className="flex items-start gap-2 text-[13px] text-text-muted">
                <Check size={14} className="mt-0.5 shrink-0 text-accent-success" />
                {reason}
              </li>
            ))}
          </ul>
        )}

        <Button
          variant={featured ? "primary" : "secondary"}
          size="sm"
          className="mt-auto w-full"
          disabled={product.stock === 0 || adding}
          onClick={onAddToCart}
        >
          {adding ? "Adding…" : product.stock === 0 ? "Out of stock" : "Add to cart"}
        </Button>
      </Card>
    </motion.div>
  );
}
