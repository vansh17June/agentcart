import { prisma } from "@/lib/database/prisma";

const EXPERIMENT_NAME = "Control vs AI Agent Commerce";

async function getOrCreateDefaultExperiment() {
  const existing = await prisma.experiment.findFirst({ where: { name: EXPERIMENT_NAME } });
  if (existing) return existing;
  return prisma.experiment.create({ data: { name: EXPERIMENT_NAME } });
}

export async function assignExperimentGroup(): Promise<{
  experimentId: string;
  group: "CONTROL" | "TREATMENT";
}> {
  const experiment = await getOrCreateDefaultExperiment();
  const group = Math.random() < 0.5 ? "CONTROL" : "TREATMENT";
  return { experimentId: experiment.id, group };
}

export interface ExperimentGroupSummary {
  group: "CONTROL" | "TREATMENT";
  sessions: number;
  conversionPct: number;
  aovPaise: number;
  upsellRatePct: number;
  revenuePerSessionPaise: number;
}

/**
 * Aggregates ExperimentEvent rows (metric/value pairs tagged CONTROL or
 * TREATMENT) into the comparison table shown in section 23. This reads real
 * rows written by scripts/seedExperiment.ts — a clearly-labeled synthetic
 * dataset (see that script's header comment) — never numbers invented at
 * render time.
 */
export async function getExperimentSummary(): Promise<ExperimentGroupSummary[]> {
  const experiment = await prisma.experiment.findFirst({ where: { name: EXPERIMENT_NAME } });
  if (!experiment) return [];

  const events = await prisma.experimentEvent.findMany({ where: { experimentId: experiment.id } });

  const groups: Array<"CONTROL" | "TREATMENT"> = ["CONTROL", "TREATMENT"];
  return groups.map((group) => {
    const groupEvents = events.filter((e) => e.group === group);
    const sessionIds = new Set(groupEvents.map((e) => e.sessionId).filter(Boolean));
    const sessions = sessionIds.size;

    const conversions = groupEvents.filter((e) => e.metric === "conversion");
    const conversionPct = avgPct(conversions);

    const aovs = groupEvents.filter((e) => e.metric === "aov_paise");
    const aovPaise = avg(aovs);

    const upsells = groupEvents.filter((e) => e.metric === "upsell_accepted");
    const upsellRatePct = avgPct(upsells);

    const revenues = groupEvents.filter((e) => e.metric === "revenue_paise");
    const revenuePerSessionPaise = sessions > 0 ? sum(revenues) / sessions : 0;

    return {
      group,
      sessions,
      conversionPct: round1(conversionPct),
      aovPaise: Math.round(aovPaise),
      upsellRatePct: round1(upsellRatePct),
      revenuePerSessionPaise: Math.round(revenuePerSessionPaise),
    };
  });
}

function avg(events: { value: number }[]): number {
  if (events.length === 0) return 0;
  return sum(events) / events.length;
}
function sum(events: { value: number }[]): number {
  return events.reduce((s, e) => s + e.value, 0);
}
function avgPct(events: { value: number }[]): number {
  if (events.length === 0) return 0;
  return (events.filter((e) => e.value === 1).length / events.length) * 100;
}
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
