import { NextResponse } from "next/server";
import { getInventory } from "@/lib/commerce/catalog";

/**
 * GET /api/ai/inventory/:id
 *
 * Live stock lookup. The Payment Guard re-calls this immediately before
 * checkout — never trusts a stock number an agent cached earlier in the
 * conversation (see lib/guard).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const inventory = await getInventory(id);

  if (!inventory) {
    return NextResponse.json(
      { error: "PRODUCT_NOT_FOUND", message: `No product with id "${id}"` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    productId: inventory.productId,
    stock: inventory.stock,
    inStock: inventory.stock > 0,
  });
}
