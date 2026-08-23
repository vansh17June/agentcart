import { getProductById, getComplementaryProducts } from "./catalog";

export interface BundleSuggestion {
  mainProduct: { id: string; name: string; price: number };
  addon: { id: string; name: string; price: number };
  bundleDiscountPaise: number;
  combinedPriceBeforeDiscount: number;
  bundlePrice: number;
  savings: number;
}

const FLAT_BUNDLE_DISCOUNT_PAISE = 19900; // ₹199 — matches the discount lib/commerce/cart.ts applies at checkout

/**
 * Looks up the merchant-configured complementary product for `productId`
 * (Product.compatibleProductIds, set in the seed data — e.g. headphones ->
 * case, keyboard -> mouse) and computes the bundle math. Deterministic: no
 * LLM call. The AI Buyer only decides whether to *mention* this suggestion
 * to the user, never the price.
 */
export async function suggestBundle(productId: string): Promise<BundleSuggestion | null> {
  const main = await getProductById(productId);
  if (!main) return null;

  const complements = await getComplementaryProducts(productId);
  const addon = complements.find((c) => c.stock > 0);
  if (!addon) return null;

  const combined = main.price + addon.price;
  const discount = Math.min(FLAT_BUNDLE_DISCOUNT_PAISE, addon.price);
  const bundlePrice = combined - discount;

  return {
    mainProduct: { id: main.id, name: main.name, price: main.price },
    addon: { id: addon.id, name: addon.name, price: addon.price },
    bundleDiscountPaise: discount,
    combinedPriceBeforeDiscount: combined,
    bundlePrice,
    savings: discount,
  };
}
