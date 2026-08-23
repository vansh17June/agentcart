"use client";

import { motion } from "framer-motion";
import { Badge, Card } from "@/components/ui/primitives";

export interface AuditEventClient {
  id: string;
  timestamp: string;
  actor: string;
  event: string;
  input?: unknown;
  decision?: string | null;
  reason?: string | null;
  tool?: string | null;
  result?: string | null;
  riskStatus: "OK" | "BLOCKED" | "WARNING";
}

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "violet";

const ACTOR_COLORS: Record<string, BadgeTone> = {
  "AI Buyer": "violet",
  "Merchant Agent": "neutral",
  "Payment Guard": "warning",
  Razorpay: "success",
  User: "neutral",
  System: "neutral",
};

export function AuditTimeline({ events }: { events: AuditEventClient[] }) {
  if (events.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-text-muted">
        No events yet — run a shopping flow on the AI Buyer page, or try Demo Mode, to populate the trail.
      </Card>
    );
  }

  return (
    <div className="flex flex-col">
      {events.map((event, i) => (
        <motion.div
          key={event.id}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: Math.min(i * 0.04, 0.6) }}
          className="relative flex gap-4 pb-6 pl-2 last:pb-0"
        >
          <div className="relative flex flex-col items-center">
            <span
              className={`z-10 mt-1.5 h-2.5 w-2.5 rounded-full ${
                event.riskStatus === "BLOCKED"
                  ? "bg-accent-danger"
                  : event.riskStatus === "WARNING"
                  ? "bg-accent-warning"
                  : "bg-accent-primary"
              }`}
            />
            {i < events.length - 1 && (
              <span className="mt-1 w-px flex-1 bg-border-subtle" />
            )}
          </div>

          <div className="flex-1 pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-text-faint">
                {new Date(event.timestamp).toLocaleTimeString("en-IN", { hour12: false })}
              </span>
              <Badge tone={ACTOR_COLORS[event.actor] ?? "neutral"}>{event.actor}</Badge>
              <span className="text-[13px] font-medium text-text-primary">{event.event}</span>
              {event.riskStatus !== "OK" && (
                <Badge tone={event.riskStatus === "BLOCKED" ? "danger" : "warning"}>
                  {event.riskStatus}
                </Badge>
              )}
            </div>

            {(event.decision || event.result) && (
              <p className="mt-1 text-[13px] text-text-primary">
                {event.decision ?? event.result}
              </p>
            )}
            {event.reason && (
              <p className="mt-0.5 text-[13px] text-text-muted">{event.reason}</p>
            )}
            {event.tool && (
              <p className="mt-1 font-mono text-[11px] text-text-faint">tool: {event.tool}</p>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
