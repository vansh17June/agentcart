import { NextResponse } from "next/server";
import { computeDashboardMetrics, computeDailyRevenue } from "@/lib/analytics/dashboard";

export async function GET() {
  const [metrics, dailyRevenue] = await Promise.all([
    computeDashboardMetrics(),
    computeDailyRevenue(14),
  ]);
  return NextResponse.json({ metrics, dailyRevenue });
}
