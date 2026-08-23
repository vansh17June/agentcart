import { prisma } from "@/lib/database/prisma";

export type AuditActor =
  | "AI Buyer"
  | "Merchant Agent"
  | "Payment Guard"
  | "Razorpay"
  | "User"
  | "System";

export type RiskStatus = "OK" | "BLOCKED" | "WARNING";

export interface LogAuditEventInput {
  sessionId?: string;
  actor: AuditActor;
  event: string;
  input?: unknown;
  decision?: string;
  reason?: string;
  tool?: string;
  result?: string;
  riskStatus?: RiskStatus;
}

/**
 * Every consequential step in the AI Buyer -> Merchant Agent -> Payment Guard
 * -> Razorpay pipeline calls this. This is the single write path for
 * AuditEvent rows so the audit page can trust it's a complete, ordered
 * record of what actually happened — not a reconstruction.
 */
export async function logAuditEvent(input: LogAuditEventInput) {
  return prisma.auditEvent.create({
    data: {
      sessionId: input.sessionId,
      actor: input.actor,
      event: input.event,
      input: input.input !== undefined ? JSON.stringify(input.input) : null,
      decision: input.decision,
      reason: input.reason,
      tool: input.tool,
      result: input.result,
      riskStatus: input.riskStatus ?? "OK",
    },
  });
}

export async function getAuditTrail(sessionId?: string, limit = 200) {
  const rows = await prisma.auditEvent.findMany({
    where: sessionId ? { sessionId } : undefined,
    orderBy: { timestamp: "asc" },
    take: limit,
  });

  return rows.map((r) => ({
    id: r.id,
    timestamp: r.timestamp,
    actor: r.actor,
    event: r.event,
    input: safeParse(r.input),
    decision: r.decision,
    reason: r.reason,
    tool: r.tool,
    result: r.result,
    riskStatus: r.riskStatus,
  }));
}

function safeParse(raw: string | null) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
