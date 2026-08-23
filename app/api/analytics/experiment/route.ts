import { NextResponse } from "next/server";
import { getExperimentSummary } from "@/lib/analytics/experiment";

/**
 * GET /api/analytics/experiment
 *
 * Returns the CONTROL vs TREATMENT comparison table. Always labeled
 * "Synthetic evaluation" in the UI that renders this — see section 23.
 */
export async function GET() {
  const summary = await getExperimentSummary();
  return NextResponse.json({ label: "Synthetic evaluation", groups: summary });
}
