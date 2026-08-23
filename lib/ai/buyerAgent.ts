import { parseIntent } from "./intentParser";
import { callTool } from "./tools";
import { suggestBundle } from "@/lib/commerce/bundle";
import { logAuditEvent } from "@/lib/audit/log";
import type { ScoredProduct } from "@/lib/commerce/matchScore";

export interface BuyerTurnResult {
  summary: string;
  aiSource: "gemini" | "offline-heuristic";
  results: ScoredProduct[];
  topPick: ScoredProduct | null;
  bundle: Awaited<ReturnType<typeof suggestBundle>>;
  sessionId?: string;
}

/**
 * The full "Human -> AI Buyer" turn described in section 2A of the spec:
 * understand intent, search the catalog, rank, explain, and check for a
 * bundle opportunity — logging each step to the audit trail as it happens
 * (not reconstructed afterward). Cart/checkout/payment are separate,
 * explicit steps the user (or calling UI) triggers after reviewing this.
 */
export async function handleBuyerMessage(text: string, sessionId?: string): Promise<BuyerTurnResult> {
  const intent = await parseIntent(text);

  await logAuditEvent({
    sessionId,
    actor: "AI Buyer",
    event: "Intent detected",
    input: text,
    result: intent.summary,
    tool: intent.source === "gemini" ? "gemini-2.5-flash" : "offline-heuristic",
  });

  const searchResult = await callTool("search_products", intent.constraints);
  const results = (searchResult.output as { results: ScoredProduct[] } | undefined)?.results ?? [];

  await logAuditEvent({
    sessionId,
    actor: "Merchant Agent",
    event: "Catalog search",
    tool: "search_products",
    input: intent.constraints,
    result: `${results.length} product(s) found`,
  });

  const topPick = results[0] ?? null;

  if (topPick) {
    await logAuditEvent({
      sessionId,
      actor: "AI Buyer",
      event: "Recommendation",
      decision: topPick.product.name,
      reason: topPick.reasons.join("; "),
      result: `${topPick.matchScore}% match`,
    });
  } else {
    await logAuditEvent({
      sessionId,
      actor: "AI Buyer",
      event: "No match found",
      reason: "No products satisfied the given constraints",
      riskStatus: "WARNING",
    });
  }

  let bundle: Awaited<ReturnType<typeof suggestBundle>> = null;
  if (topPick) {
    bundle = await suggestBundle(topPick.product.id);
    if (bundle) {
      await logAuditEvent({
        sessionId,
        actor: "AI Buyer",
        event: "Upsell suggested",
        tool: "suggest_bundle",
        decision: bundle.addon.name,
        reason: `Complements ${bundle.mainProduct.name}`,
        result: `Bundle saves ₹${(bundle.savings / 100).toFixed(0)}`,
      });
    }
  }

  return {
    summary: intent.summary,
    aiSource: intent.source,
    results,
    topPick,
    bundle,
    sessionId,
  };
}
