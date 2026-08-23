import { NextResponse } from "next/server";
import { getProductById, getComplementaryProducts } from "@/lib/commerce/catalog";

/**
 * GET /api/ai/products/:id
 *
 * Returns full detail for one product, including its complementary/bundle
 * candidates. This is what an AI buyer agent calls after `search_catalog`
 * narrows down to a specific id (the `get_product` tool).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    return NextResponse.json(
      { error: "PRODUCT_NOT_FOUND", message: `No product with id "${id}"` },
      { status: 404 }
    );
  }

  const complementary = await getComplementaryProducts(id);

  return NextResponse.json({ product, complementary });
}
