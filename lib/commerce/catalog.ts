import { prisma } from "@/lib/database/prisma";
import type { Product as PrismaProduct, Inventory } from "@prisma/client";
import type { PublicProduct, SearchConstraints, ProductAttributes } from "./types";

type ProductWithInventory = PrismaProduct & { inventory: Inventory | null };

/**
 * Convert a raw Prisma row (with JSON-encoded columns) into the clean,
 * AI/agent-facing shape. This is the ONLY place that should JSON.parse the
 * `attributes`, `tags`, and `compatibleProductIds` columns — keep it
 * centralized so a bad row can't leak a parse error into every caller.
 */
export function toPublicProduct(row: ProductWithInventory): PublicProduct {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    price: row.price,
    rating: row.rating,
    ratingCount: row.ratingCount,
    image: row.image,
    attributes: safeParseJson<ProductAttributes>(row.attributes, {}),
    tags: safeParseJson<string[]>(row.tags, []),
    stock: row.inventory?.stock ?? 0,
    compatibleProductIds: safeParseJson<string[]>(row.compatibleProductIds, []),
  };
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function listCatalog(): Promise<PublicProduct[]> {
  const rows = await prisma.product.findMany({ include: { inventory: true } });
  return rows.map(toPublicProduct);
}

export async function getProductById(id: string): Promise<PublicProduct | null> {
  const row = await prisma.product.findUnique({
    where: { id },
    include: { inventory: true },
  });
  return row ? toPublicProduct(row) : null;
}

export async function getInventory(id: string): Promise<{ productId: string; stock: number } | null> {
  const row = await prisma.inventory.findUnique({ where: { productId: id } });
  if (!row) return null;
  return { productId: row.productId, stock: row.stock };
}

/**
 * Deterministic constraint filter. The AI never ranks or filters products
 * itself — it proposes a SearchConstraints object (parsed from natural
 * language), and this function applies it literally against real DB fields.
 * User constraints (price, battery, category) are hard filters; nothing
 * outside them can appear in results regardless of margin or popularity.
 */
export async function searchCatalog(constraints: SearchConstraints): Promise<PublicProduct[]> {
  const rows = await prisma.product.findMany({
    where: {
      ...(constraints.category ? { category: constraints.category } : {}),
      ...(constraints.maxPricePaise ? { price: { lte: constraints.maxPricePaise } } : {}),
      ...(constraints.minPricePaise ? { price: { gte: constraints.minPricePaise } } : {}),
      ...(constraints.minRating ? { rating: { gte: constraints.minRating } } : {}),
      ...(constraints.query
        ? {
            OR: [
              { name: { contains: constraints.query } },
              { description: { contains: constraints.query } },
              { tags: { contains: constraints.query } },
            ],
          }
        : {}),
    },
    include: { inventory: true },
  });

  let products = rows.map(toPublicProduct);

  if (constraints.requireInStock) {
    products = products.filter((p) => p.stock > 0);
  }
  if (constraints.minBatteryLifeHours) {
    products = products.filter(
      (p) => (p.attributes.batteryLifeHours ?? 0) >= constraints.minBatteryLifeHours!
    );
  }
  if (constraints.useCase) {
    products = products.filter((p) =>
      (p.attributes.useCase ?? []).some(
        (u) => u.toLowerCase() === constraints.useCase!.toLowerCase()
      )
    );
  }

  return products.slice(0, constraints.limit);
}

export async function getComplementaryProducts(productId: string): Promise<PublicProduct[]> {
  const product = await getProductById(productId);
  if (!product || product.compatibleProductIds.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: { id: { in: product.compatibleProductIds } },
    include: { inventory: true },
  });
  return rows.map(toPublicProduct);
}
