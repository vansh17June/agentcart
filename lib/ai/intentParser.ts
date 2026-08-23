import { getAiProvider } from "./provider";
import { SearchConstraintsSchema, type SearchConstraints } from "@/lib/commerce/types";

export interface ParsedIntent {
  constraints: SearchConstraints;
  summary: string; // one-line human-readable restatement of the request
  source: "gemini" | "offline-heuristic";
}

const SYSTEM_PROMPT = `You convert a shopper's natural-language request into a strict JSON object matching this shape:
{
  "query": string | null,
  "category": "headphones" | "keyboards" | "mice" | "laptop-bags" | "running-shoes" | "sports-accessories" | "smartwatches" | "bottles" | "backpacks" | "gaming-accessories" | null,
  "maxPricePaise": number | null,     // rupees * 100
  "minPricePaise": number | null,
  "minBatteryLifeHours": number | null,
  "minRating": number | null,
  "useCase": string | null,           // e.g. "studying", "gym", "gaming", "travel"
  "summary": string                   // one plain sentence restating what they asked for
}
Only fill fields you're confident about from the text; use null for anything unstated. Respond with ONLY the JSON object, no commentary.`;

/**
 * Turns free text into a validated SearchConstraints object. This is the
 * ONLY thing the LLM is trusted to do here — decide what the person meant.
 * The resulting constraints are then run through the exact same deterministic
 * searchCatalog()/rankProducts() pipeline as the AI-readable API, so a
 * human chatting with the AI Buyer gets identical guarantees to an external
 * agent calling /api/ai/search directly.
 */
export async function parseIntent(text: string): Promise<ParsedIntent> {
  const provider = getAiProvider();

  if (provider.isLive) {
    try {
      const raw = await provider.generateJson<Record<string, unknown>>(text, SYSTEM_PROMPT);
      const constraints = SearchConstraintsSchema.parse(sanitizeNulls(raw));
      return {
        constraints,
        summary: typeof raw.summary === "string" ? raw.summary : text,
        source: "gemini",
      };
    } catch (err) {
      // TEMP DEBUG — remove this console.error once the real cause is found.
      console.error("[AI Buyer] Gemini call failed, falling back to offline mode:", err);
      // Fall through to the offline heuristic on any parse/network failure —
      // the AI Buyer should degrade gracefully, never hard-fail a request.
    }
  }

  return offlineParseIntent(text);
}

function sanitizeNulls(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== null) out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Offline heuristic parser — deterministic keyword/regex based. Used when no
// GEMINI_API_KEY is configured (or the live call fails), so the app works
// end-to-end without network access. Handles the demo's suggested prompts and
// the evaluation suite's synthetic tasks.
// ---------------------------------------------------------------------------

const CATEGORY_KEYWORDS: Record<string, string> = {
  headphone: "headphones",
  headphones: "headphones",
  earbud: "headphones",
  keyboard: "keyboards",
  mouse: "mice",
  mice: "mice",
  "laptop bag": "laptop-bags",
  sleeve: "laptop-bags",
  "running shoe": "running-shoes",
  "running shoes": "running-shoes",
  jogging: "running-shoes",
  sock: "sports-accessories",
  yoga: "sports-accessories",
  "resistance band": "sports-accessories",
  smartwatch: "smartwatches",
  watch: "smartwatches",
  bottle: "bottles",
  backpack: "backpacks",
  bag: "backpacks",
  gaming: "gaming-accessories",
  controller: "gaming-accessories",
  webcam: "gaming-accessories",
};

export function offlineParseIntent(text: string): ParsedIntent {
  const lower = text.toLowerCase();

  let category: SearchConstraints["category"] | undefined;
  for (const [kw, cat] of Object.entries(CATEGORY_KEYWORDS)) {
    if (lower.includes(kw)) {
      category = cat as SearchConstraints["category"];
      break;
    }
  }

  // ₹5,000 / ₹5000 / under 5000 / <5k
  const priceMatch = lower.match(/(?:under|below|less than|<)\s*₹?\s*([\d,]+)(k)?/);
  let maxPricePaise: number | undefined;
  if (priceMatch) {
    let amount = parseInt(priceMatch[1].replace(/,/g, ""), 10);
    if (priceMatch[2] === "k") amount *= 1000;
    maxPricePaise = amount * 100;
  }

  const batteryMatch = lower.match(/(\d+)\s*\+?\s*(?:hour|hr)s?\s*(?:of\s*)?battery|battery.*?(\d+)\s*\+?\s*(?:hour|hr)/);
  const minBatteryLifeHours = batteryMatch
    ? parseInt(batteryMatch[1] ?? batteryMatch[2], 10)
    : undefined;

  let useCase: string | undefined;
  for (const uc of ["studying", "study", "gym", "gaming", "travel", "office", "jogging", "commute"]) {
    if (lower.includes(uc)) {
      useCase = uc === "study" ? "studying" : uc;
      break;
    }
  }

  const constraints = SearchConstraintsSchema.parse({
    query: text,
    category,
    maxPricePaise,
    minBatteryLifeHours,
    useCase,
  });

  return {
    constraints,
    summary: text,
    source: "offline-heuristic",
  };
}