import { prisma } from "@/lib/database/prisma";
import { getProductById } from "./catalog";

export interface AddCartItemInput {
  productId: string;
  quantity?: number;
  isBundleAddon?: boolean;
}

export class CartError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function getOrCreateOpenCart(userId: string, sessionId?: string) {
  const existing = await prisma.cart.findFirst({
    where: { userId, status: "OPEN" },
    orderBy: { createdAt: "desc" },
  });
  if (existing) return existing;

  return prisma.cart.create({
    data: { userId, sessionId, status: "OPEN" },
  });
}

/**
 * Adds (or increments) a line item. Price is snapshotted at add-time for
 * display purposes, but is ALWAYS re-read from the product table at checkout
 * (see recalculateCartTotals) — the snapshot is never trusted for the final
 * charge. Stock is checked here too, but re-checked again by the Payment
 * Guard immediately before payment, since it can change between add-to-cart
 * and checkout.
 */
export async function addCartItem(cartId: string, input: AddCartItemInput) {
  const product = await getProductById(input.productId);
  if (!product) throw new CartError("PRODUCT_NOT_FOUND", `No product with id "${input.productId}"`);

  const quantity = input.quantity ?? 1;
  if (product.stock < quantity) {
    throw new CartError(
      "INSUFFICIENT_STOCK",
      `Only ${product.stock} of "${product.name}" in stock, requested ${quantity}`
    );
  }

  const existing = await prisma.cartItem.findFirst({
    where: { cartId, productId: input.productId },
  });

  if (existing) {
    return prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    });
  }

  return prisma.cartItem.create({
    data: {
      cartId,
      productId: input.productId,
      quantity,
      isBundleAddon: input.isBundleAddon ?? false,
      unitPriceSnapshot: product.price,
    },
  });
}

export async function removeCartItem(cartId: string, productId: string) {
  await prisma.cartItem.deleteMany({ where: { cartId, productId } });
}

export interface CartTotals {
  cartId: string;
  subtotal: number; // paise, sum of CURRENT product prices (not snapshots)
  discount: number; // paise, bundle discounts applied
  total: number; // paise
  lineItems: Array<{
    productId: string;
    name: string;
    quantity: number;
    currentUnitPrice: number;
    snapshotUnitPrice: number;
    priceChanged: boolean;
    inStock: boolean;
    availableStock: number;
    isBundleAddon: boolean;
  }>;
  priceChanged: boolean;
  outOfStock: boolean;
}

/**
 * The single source of truth for "what does this cart cost right now". Re-
 * reads every product's live price and stock from the DB — never trusts the
 * unitPriceSnapshot on the cart item for the total. This is what the Payment
 * Guard calls to compute the authoritative charge amount.
 */
export async function recalculateCartTotals(cartId: string): Promise<CartTotals> {
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: { items: { include: { product: { include: { inventory: true } } } } },
  });
  if (!cart) throw new CartError("CART_NOT_FOUND", `No cart with id "${cartId}"`);

  let subtotal = 0;
  let discount = 0;
  let priceChanged = false;
  let outOfStock = false;

  const lineItems = cart.items.map((item) => {
    const currentPrice = item.product.price;
    const stock = item.product.inventory?.stock ?? 0;
    const changed = currentPrice !== item.unitPriceSnapshot;
    const inStock = stock >= item.quantity;

    if (changed) priceChanged = true;
    if (!inStock) outOfStock = true;

    subtotal += currentPrice * item.quantity;

    // Bundle discount: a flat ₹1.99 (199 paise... actually 19900 paise = ₹199)
    // off any line item explicitly added as a bundle addon, capped at the
    // addon's own price so a discount can never make a line negative.
    if (item.isBundleAddon) {
      const addonDiscount = Math.min(19900, currentPrice * item.quantity);
      discount += addonDiscount;
    }

    return {
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      currentUnitPrice: currentPrice,
      snapshotUnitPrice: item.unitPriceSnapshot,
      priceChanged: changed,
      inStock,
      availableStock: stock,
      isBundleAddon: item.isBundleAddon,
    };
  });

  return {
    cartId,
    subtotal,
    discount,
    total: subtotal - discount,
    lineItems,
    priceChanged,
    outOfStock,
  };
}
