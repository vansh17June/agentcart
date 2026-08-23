"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { Button, Card } from "@/components/ui/primitives";
import { AuditTimeline, type AuditEventClient } from "@/components/audit/AuditTimeline";

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEventClient[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/audit?limit=100");
      const data = await res.json();
      setEvents(data.events ?? []);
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

  return (
    <div className="ambient-glow flex min-h-screen flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Audit trail</h1>
            <p className="mt-1 text-sm text-text-muted">
              Every AI Buyer, Merchant Agent, Payment Guard, and Razorpay
              action, in the order it actually happened.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>

        <Card className="p-6">
          <AuditTimeline events={events} />
        </Card>
      </main>
    </div>
  );
}
