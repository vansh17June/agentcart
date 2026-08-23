"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingBag,
  Percent,
  Gift,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  PlayCircle,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { MetricCard } from "@/components/merchant/MetricCard";
import { RevenueChart, type DailyRevenuePoint } from "@/components/merchant/RevenueChart";
import { formatPaise } from "@/components/buyer/types";

interface DashboardMetrics {
  revenueInfluencedByAiPaise: number;
  aiAssistedOrders: number;
  averageOrderValuePaise: number;
  conversionRatePct: number;
  upsellRevenuePaise: number;
  bundleAcceptancePct: number;
  cartRecoveryAttempts: number;
  blockedActions: number;
  paymentSuccessRatePct: number;
  totalSessions: number;
  totalCarts: number;
  abandonedCarts: number;
}

interface ExperimentGroup {
  group: "CONTROL" | "TREATMENT";
  sessions: number;
  conversionPct: number;
  aovPaise: number;
  upsellRatePct: number;
  revenuePerSessionPaise: number;
}

const SCENARIOS: { id: string; label: string; description: string }[] = [
  { id: "success", label: "Successful payment", description: "Full happy-path flow end to end" },
  { id: "payment_failure", label: "Payment failure", description: "Razorpay declines, cart is preserved" },
  { id: "out_of_stock", label: "Out of stock", description: "Product sells out mid-checkout" },
  { id: "guard_blocked", label: "AI action blocked", description: "Payment Guard rejects an over-limit request" },
];

export default function MerchantPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [dailyRevenue, setDailyRevenue] = useState<DailyRevenuePoint[]>([]);
  const [experiment, setExperiment] = useState<ExperimentGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningScenario, setRunningScenario] = useState<string | null>(null);
  const [lastDemoResult, setLastDemoResult] = useState<{
    scenario: string;
    outcome: string;
    sessionId: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, expRes] = await Promise.all([
        fetch("/api/analytics/dashboard"),
        fetch("/api/analytics/experiment"),
      ]);
      const dash = await dashRes.json();
      const exp = await expRes.json();
      setMetrics(dash.metrics);
      setDailyRevenue(dash.dailyRevenue ?? []);
      setExperiment(exp.groups ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial data fetch on mount — not derived state, so the
    // set-state-in-effect lint rule's concern doesn't apply here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function runScenario(scenario: string) {
    setRunningScenario(scenario);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const data = await res.json();
      setLastDemoResult({ scenario, outcome: data.outcome ?? data.error, sessionId: data.sessionId });
      await load();
    } finally {
      setRunningScenario(null);
    }
  }

  return (
    <div className="ambient-glow flex min-h-screen flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Merchant dashboard</h1>
            <p className="mt-1 text-sm text-text-muted">
              Every figure below is a live aggregation over real Order, Payment, and AuditEvent rows.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>

        {metrics && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Revenue influenced by AI"
                value={metrics.revenueInfluencedByAiPaise / 100}
                prefix="₹"
                icon={<TrendingUp size={15} className="text-accent-primary" />}
              />
              <MetricCard
                label="AI-assisted orders"
                value={metrics.aiAssistedOrders}
                icon={<ShoppingBag size={15} className="text-accent-violet" />}
              />
              <MetricCard
                label="Average order value"
                value={metrics.averageOrderValuePaise / 100}
                prefix="₹"
                icon={<TrendingUp size={15} className="text-accent-primary" />}
              />
              <MetricCard
                label="Conversion rate"
                value={metrics.conversionRatePct}
                suffix="%"
                decimals={1}
                icon={<Percent size={15} className="text-accent-success" />}
              />
              <MetricCard
                label="Upsell revenue"
                value={metrics.upsellRevenuePaise / 100}
                prefix="₹"
                icon={<Gift size={15} className="text-accent-violet" />}
              />
              <MetricCard
                label="Bundle acceptance"
                value={metrics.bundleAcceptancePct}
                suffix="%"
                decimals={1}
                icon={<Gift size={15} className="text-accent-violet" />}
              />
              <MetricCard
                label="Blocked actions"
                value={metrics.blockedActions}
                icon={<ShieldAlert size={15} className="text-accent-danger" />}
              />
              <MetricCard
                label="Payment success rate"
                value={metrics.paymentSuccessRatePct}
                suffix="%"
                decimals={1}
                icon={<CheckCircle2 size={15} className="text-accent-success" />}
              />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
              <RevenueChart data={dailyRevenue} />
              <Card className="flex flex-col gap-3 p-5">
                <h3 className="text-sm font-semibold text-text-primary">Sessions & carts</h3>
                <Row label="Total sessions" value={metrics.totalSessions} />
                <Row label="Total carts" value={metrics.totalCarts} />
                <Row label="Abandoned carts" value={metrics.abandonedCarts} />
                <Row label="Cart recovery attempts" value={metrics.cartRecoveryAttempts} />
              </Card>
            </div>
          </>
        )}

        {/* A/B experiment */}
        <div className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-lg font-semibold text-text-primary">Control vs AI Agent Commerce</h2>
            <Badge tone="warning">Synthetic evaluation</Badge>
          </div>
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-text-faint">
                  <th className="px-5 py-3 font-medium">Metric</th>
                  {experiment.map((g) => (
                    <th key={g.group} className="px-5 py-3 font-medium">
                      {g.group === "CONTROL" ? "Control" : "AI Agent"}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-text-primary">
                <TableRow label="Sessions" groups={experiment} field="sessions" />
                <TableRow label="Conversion" groups={experiment} field="conversionPct" suffix="%" />
                <TableRow label="AOV" groups={experiment} field="aovPaise" money />
                <TableRow label="Upsell rate" groups={experiment} field="upsellRatePct" suffix="%" />
                <TableRow label="Revenue / session" groups={experiment} field="revenuePerSessionPaise" money />
              </tbody>
            </table>
          </Card>
        </div>

        {/* Demo mode */}
        <div className="mt-10">
          <div className="mb-3 flex items-center gap-2">
            <PlayCircle size={18} className="text-accent-primary" />
            <h2 className="text-lg font-semibold text-text-primary">Demo mode</h2>
          </div>
          <p className="mb-4 text-sm text-text-muted">
            Runs a full, real pass through the AI Buyer → Merchant Agent →
            Payment Guard → Order pipeline for the chosen scenario — not a
            scripted animation.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SCENARIOS.map((s) => (
              <Card key={s.id} className="flex flex-col gap-2 p-4">
                <p className="text-[13px] font-semibold text-text-primary">{s.label}</p>
                <p className="flex-1 text-xs text-text-muted">{s.description}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={runningScenario !== null}
                  onClick={() => runScenario(s.id)}
                >
                  {runningScenario === s.id ? "Running…" : "Run"}
                </Button>
              </Card>
            ))}
          </div>

          {lastDemoResult && (
            <Card className="mt-4 flex items-center justify-between p-4 text-[13px]">
              <span className="text-text-muted">
                Scenario <span className="text-text-primary">{lastDemoResult.scenario}</span> finished
                with outcome{" "}
                <Badge
                  tone={
                    lastDemoResult.outcome === "success"
                      ? "success"
                      : lastDemoResult.outcome === "blocked"
                      ? "danger"
                      : "warning"
                  }
                >
                  {lastDemoResult.outcome}
                </Badge>
              </span>
              <Link href="/audit" className="text-accent-primary hover:underline">
                View audit trail →
              </Link>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-[13px]">
      <span className="text-text-muted">{label}</span>
      <span className="data-figure text-text-primary">{value}</span>
    </div>
  );
}

function TableRow({
  label,
  groups,
  field,
  suffix,
  money,
}: {
  label: string;
  groups: ExperimentGroup[];
  field: keyof ExperimentGroup;
  suffix?: string;
  money?: boolean;
}) {
  return (
    <tr className="border-b border-border-subtle last:border-b-0">
      <td className="px-5 py-3 text-text-muted">{label}</td>
      {groups.map((g) => (
        <td key={g.group} className="data-figure px-5 py-3">
          {money ? formatPaise(g[field] as number) : `${g[field]}${suffix ?? ""}`}
        </td>
      ))}
    </tr>
  );
}
