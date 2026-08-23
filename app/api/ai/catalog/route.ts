import { NextResponse } from "next/server";
import { listCatalog } from "@/lib/commerce/catalog";

/**
 * GET /api/ai/catalog
 *
 * Returns the full public catalog. Intended for AI/agent consumption —
 * structured JSON only, no HTML, no auth required for read access (this is
 * a public storefront catalog, same as a merchant's product feed).
 */
export async function GET() {
  const products = await listCatalog();
  return NextResponse.json({
    count: products.length,
    products,
  });
}
