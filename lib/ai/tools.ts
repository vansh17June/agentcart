import { z } from "zod";
import {
  searchCatalog,
  getProductById,
  getInventory,
  listCatalog,
} from "@/lib/commerce/catalog";
import { rankProducts } from "@/lib/commerce/matchScore";
import { suggestBundle } from "@/lib/commerce/bundle";
import { getOrCreateOpenCart, addCartItem, recalculateCartTotals } from "@/lib/commerce/cart";
import { SearchConstraintsSchema } from "@/lib/commerce/types";

/**
 * The complete, closed set of actions an AI agent (internal AI Buyer or an
 * external agent hitting the AI-readable API) may take. The model cannot
 * invent a tool — every call is dispatched through `callTool` below, which
 * looks the name up in this map and rejects anything not listed here. Each
 * tool validates its own input with Zod before touching the database.
 *
 * Notably absent: anything that creates a payment. Payment creation is
 * reached only via lib/guard/paymentGuard.ts, which sits behind explicit
 * user confirmation (see app/api/ai/payment/request/route.ts) — it is never
 * exposed as a directly callable tool.
 */

const toolSchemas = {
  search_products: SearchConstraintsSchema,
  get_product: z.object({ productId: z.string() }),
  check_inventory: z.object({ productId: z.string() }),
  compare_products: z.object({ productIds: z.array(z.string()).min(2).max(5) }),
  suggest_bundle: z.object({ productId: z.string() }),
  create_cart: z.object({
    userId: z.string(),
    sessionId: z.string().optional(),
    items: z.array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive().optional(),
        isBundleAddon: z.boolean().optional(),
      })
    ),
  }),
  request_checkout: z.object({ cartId: z.string() }),
} as const;

export type ToolName = keyof typeof toolSchemas;

export const TOOL_DEFINITIONS: Record<ToolName, { description: string }> = {
  search_products: { description: "Search the catalog with deterministic constraints (price, category, battery life, use case)." },
  get_product: { description: "Get full detail for one product by id." },
  check_inventory: { description: "Check live stock for one product." },
  compare_products: { description: "Fetch 2-5 products side by side for comparison." },
  suggest_bundle: { description: "Get the merchant-configured complementary product + bundle price for a product." },
  create_cart: { description: "Create a cart (or add items to the user's open cart)." },
  request_checkout: { description: "Recalculate authoritative totals for a cart, ready for payment confirmation." },
};

export interface ToolCallResult {
  tool: ToolName;
  ok: boolean;
  output?: unknown;
  error?: string;
}

export async function callTool(name: string, rawInput: unknown): Promise<ToolCallResult> {
  if (!(name in toolSchemas)) {
    return { tool: name as ToolName, ok: false, error: `Unknown tool "${name}" — not in the allowlist.` };
  }
  const toolName = name as ToolName;
  const schema = toolSchemas[toolName];
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    return { tool: toolName, ok: false, error: parsed.error.message };
  }

  try {
    const output = await dispatch(toolName, parsed.data);
    return { tool: toolName, ok: true, output };
  } catch (err) {
    return { tool: toolName, ok: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function dispatch(toolName: ToolName, input: any) {
  switch (toolName) {
    case "search_products": {
      const products = await searchCatalog(input);
      const ranked = rankProducts(products, input);
      return { count: ranked.length, results: ranked };
    }
    case "get_product": {
      const product = await getProductById(input.productId);
      if (!product) throw new Error(`No product with id "${input.productId}"`);
      return product;
    }
    case "check_inventory": {
      const inv = await getInventory(input.productId);
      if (!inv) throw new Error(`No product with id "${input.productId}"`);
      return inv;
    }
    case "compare_products": {
      const all = await listCatalog();
      const found = all.filter((p) => input.productIds.includes(p.id));
      return { products: found };
    }
    case "suggest_bundle": {
      return await suggestBundle(input.productId);
    }
    case "create_cart": {
      const cart = await getOrCreateOpenCart(input.userId, input.sessionId);
      for (const item of input.items) {
        await addCartItem(cart.id, item);
      }
      return await recalculateCartTotals(cart.id);
    }
    case "request_checkout": {
      return await recalculateCartTotals(input.cartId);
    }
    default:
      throw new Error(`Tool "${toolName}" has no dispatcher.`);
  }
}
