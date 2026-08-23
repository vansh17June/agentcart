"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Card } from "@/components/ui/primitives";

export interface DailyRevenuePoint {
  date: string;
  revenuePaise: number;
  orders: number;
}

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  const chartData = data.map((d) => ({
    date: d.date.slice(5), // MM-DD
    revenue: Math.round(d.revenuePaise / 100),
    orders: d.orders,
  }));

  return (
    <Card className="p-5">
      <h3 className="mb-4 text-sm font-semibold text-text-primary">Revenue / day (₹)</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
            <XAxis
              dataKey="date"
              stroke="var(--text-faint)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis stroke="var(--text-faint)" fontSize={11} tickLine={false} axisLine={false} width={40} />
            <Tooltip
              contentStyle={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 12,
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--text-muted)" }}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--accent-primary)"
              strokeWidth={2}
              fill="url(#revenueFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
