"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/primitives";
import { StatCounter } from "@/components/ui/StatCounter";

export function MetricCard({
  label,
  value,
  prefix,
  suffix,
  decimals = 0,
  icon,
}: {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  icon?: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-2 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-text-muted">{label}</span>
        {icon}
      </div>
      <StatCounter
        value={value}
        prefix={prefix}
        suffix={suffix}
        decimals={decimals}
        className="text-2xl font-semibold text-text-primary"
      />
    </Card>
  );
}
