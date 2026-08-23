import { NextResponse } from "next/server";
import { z } from "zod";
import { searchCatalog } from "@/lib/commerce/catalog";
import { rankProducts } from "@/lib/commerce/matchScore";
import { SearchConstraintsSchema } from "@/lib/commerce/types";

// Query params arrive as strings — coerce the numeric/boolean ones before
// validating against the shared SearchConstraintsSchema.
const QueryParamsSchema = z.object({
  query: z.string().optional(),
  category: z.string().optional(),
  maxPricePaise: z.coerce.number().int().positive().optional(),
  minPricePaise: z.coerce.number().int().nonnegative().optional(),
  minBatteryLifeHours: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  requireInStock: z.coerce.boolean().optional(),
  useCase: z.string().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});

/**
 * GET /api/ai/search?maxPricePaise=500000&minBatteryLifeHours=30&category=headphones&useCase=studying
 *
 * The `search_catalog` tool an AI buyer agent calls after turning a natural
 * -language request into structured constraints. Filtering is deterministic
 * (lib/commerce/catalog.ts); ranking/match-score is deterministic too
 * (lib/commerce/matchScore.ts) — the LLM never sorts or scores results itself.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = Object.fromEntries(searchParams.entries());

  const parsedParams = QueryParamsSchema.safeParse(raw);
  if (!parsedParams.success) {
    return NextResponse.json(
      { error: "INVALID_QUERY", message: parsedParams.error.message },
      { status: 400 }
    );
  }

  const constraints = SearchConstraintsSchema.safeParse(parsedParams.data);
  if (!constraints.success) {
    return NextResponse.json(
      { error: "INVALID_CONSTRAINTS", message: constraints.error.message },
      { status: 400 }
    );
  }

  const products = await searchCatalog(constraints.data);
  const ranked = rankProducts(products, constraints.data);

  return NextResponse.json({
    constraints: constraints.data,
    count: ranked.length,
    results: ranked.map((r) => ({
      product: r.product,
      matchScore: r.matchScore,
      reasons: r.reasons,
    })),
  });
}
