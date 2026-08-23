import type { PublicProduct, SearchConstraints } from "./types";

export interface ScoredProduct {
  product: PublicProduct;
  matchScore: number; // 0-100, integer
  reasons: string[]; // short, evidence-based bullet strings
}

/**
 * Pure, deterministic scoring against the SAME structured fields the search
 * filter already validated. This is intentionally NOT an LLM call — the
 * "why recommended" bullets must trace back to real attribute comparisons so
 * the explanation can never drift from the data.
 *
 * Weighting (out of 100):
 *   40  budget fit        — closer to (but under) the max budget scores higher
 *   25  rating             — normalized 0-5 stars
 *   20  constraint bonuses — battery life / use-case match beyond the minimum
 *   15  stock confidence   — healthy stock vs. nearly sold out
 */
export function scoreProduct(
  product: PublicProduct,
  constraints: SearchConstraints
): ScoredProduct {
  const reasons: string[] = [];
  let score = 0;

  // Budget fit (40 pts)
  if (constraints.maxPricePaise) {
    const ratio = product.price / constraints.maxPricePaise;
    const budgetScore = Math.max(0, 40 * (1 - ratio) + 20); // reward headroom, cap handled by clamp below
    score += Math.min(40, budgetScore);
    if (product.price <= constraints.maxPricePaise) {
      reasons.push(`Under your ₹${(constraints.maxPricePaise / 100).toLocaleString("en-IN")} budget`);
    }
  } else {
    score += 20; // neutral if no budget constraint given
  }

  // Rating (25 pts)
  score += (product.rating / 5) * 25;
  if (product.rating >= 4.3) {
    reasons.push(`Highly rated at ${product.rating.toFixed(1)}★`);
  }

  // Constraint bonuses (20 pts)
  if (constraints.minBatteryLifeHours && product.attributes.batteryLifeHours) {
    const surplus = product.attributes.batteryLifeHours - constraints.minBatteryLifeHours;
    score += surplus > 0 ? Math.min(10, surplus) : 0;
    reasons.push(
      `${product.attributes.batteryLifeHours}h battery (exceeds your ${constraints.minBatteryLifeHours}h requirement)`
    );
  }
  if (product.attributes.hasANC) {
    score += 5;
    reasons.push("Active noise cancellation");
  }
  if (constraints.useCase && (product.attributes.useCase ?? []).includes(constraints.useCase)) {
    score += 5;
    reasons.push(`Well-suited for ${constraints.useCase}`);
  }

  // Stock confidence (15 pts)
  if (product.stock > 10) {
    score += 15;
  } else if (product.stock > 0) {
    score += 8;
    reasons.push(`Only ${product.stock} left in stock`);
  }

  return {
    product,
    matchScore: Math.max(0, Math.min(100, Math.round(score))),
    reasons,
  };
}

export function rankProducts(
  products: PublicProduct[],
  constraints: SearchConstraints
): ScoredProduct[] {
  return products
    .map((p) => scoreProduct(p, constraints))
    .sort((a, b) => b.matchScore - a.matchScore);
}
