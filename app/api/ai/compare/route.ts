import { NextResponse } from "next/server";
import { callTool } from "@/lib/ai/tools";

/**
 * GET /api/ai/compare?ids=hp-sonic-x-pro,hp-airwave-lite
 *
 * REST surface for the `compare_products` tool, so an external AI buyer
 * agent can compare 2-5 products without needing N separate get_product calls.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const ids = (searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  const result = await callTool("compare_products", { productIds: ids });
  if (!result.ok) {
    return NextResponse.json({ error: "COMPARE_FAILED", message: result.error }, { status: 400 });
  }
  return NextResponse.json(result.output);
}
