import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { createShoppingSession } from "@/lib/database/demoUser";
import { assignExperimentGroup } from "@/lib/analytics/experiment";

const BodySchema = z.object({
  joinExperiment: z.boolean().optional(),
});

/**
 * POST /api/session
 *
 * Creates a new ShoppingSession for the demo user. When joinExperiment is
 * true, also assigns it to the CONTROL/TREATMENT A/B experiment (section 23)
 * so events logged against this session count toward that group's synthetic
 * metrics.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = BodySchema.safeParse(body);
  const joinExperiment = parsed.success ? parsed.data.joinExperiment ?? false : false;

  let experimentId: string | undefined;
  let group: "CONTROL" | "TREATMENT" | undefined;

  if (joinExperiment) {
    const assignment = await assignExperimentGroup();
    experimentId = assignment.experimentId;
    group = assignment.group;
  }

  const session = await createShoppingSession(experimentId);

  return NextResponse.json({ sessionId: session.id, experimentId, group });
}

export async function GET() {
  const recent = await prisma.shoppingSession.findMany({
    orderBy: { startedAt: "desc" },
    take: 20,
  });
  return NextResponse.json({ sessions: recent });
}
