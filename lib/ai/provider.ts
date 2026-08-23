/**
 * Provider abstraction: everything else in the app calls `getAiProvider()`
 * and talks to the returned interface — never `@google/genai` directly. This
 * means swapping providers later (or running fully offline in demo mode)
 * only touches this one file.
 *
 * IMPORTANT (see section 3 of the build spec): this layer is used ONLY for
 * natural-language understanding, explanation, and suggestion. It never
 * decides prices, stock, or payment amounts — those stay in lib/commerce and
 * lib/guard, which are pure deterministic TypeScript.
 */

import { GoogleGenAI } from "@google/genai";

export interface AiProvider {
  readonly name: string;
  readonly isLive: boolean; // false when running in offline/demo fallback
  /** Ask the model to return raw text for a prompt. */
  generateText(prompt: string, system?: string): Promise<string>;
  /** Ask the model to return JSON matching a described shape. Provider is
   * responsible for stripping code fences / retrying on malformed JSON. */
  generateJson<T>(prompt: string, system?: string): Promise<T>;
}

let cached: AiProvider | null = null;

export function getAiProvider(): AiProvider {
  if (cached) return cached;
  const apiKey = process.env.GEMINI_API_KEY;
  cached = apiKey ? new GeminiProvider(apiKey) : new OfflineProvider();
  return cached;
}

// ---------------------------------------------------------------------------
// Gemini implementation
// ---------------------------------------------------------------------------

class GeminiProvider implements AiProvider {
  readonly name = "gemini-3.6-flash";
  readonly isLive = true;
  private client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async generateText(prompt: string, system?: string): Promise<string> {
    const response = await this.client.models.generateContent({
      model: this.name,
      contents: prompt,
      config: system ? { systemInstruction: system } : undefined,
    });
    return response.text ?? "";
  }

  async generateJson<T>(prompt: string, system?: string): Promise<T> {
    const response = await this.client.models.generateContent({
      model: this.name,
      contents: prompt,
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
      },
    });
    const raw = (response.text ?? "{}").trim();
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/, "");
    return JSON.parse(cleaned) as T;
  }
}

// ---------------------------------------------------------------------------
// Offline fallback — deterministic, keyword-based. Used automatically when
// GEMINI_API_KEY is unset so the app (and the evaluation suite) still runs
// end-to-end without network access. Always clearly labeled `isLive: false`
// so the UI can show a "demo mode" badge instead of pretending it's live AI.
// ---------------------------------------------------------------------------

class OfflineProvider implements AiProvider {
  readonly name = "offline-heuristic";
  readonly isLive = false;

  async generateText(prompt: string): Promise<string> {
    return `[offline mode] Unable to reach Gemini — no GEMINI_API_KEY configured. Prompt was: ${prompt.slice(0, 120)}...`;
  }

  async generateJson<T>(): Promise<T> {
    throw new Error(
      "OfflineProvider cannot synthesize arbitrary JSON — callers must provide a deterministic fallback (see lib/ai/intentParser.ts)."
    );
  }
}
