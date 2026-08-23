/**
 * Generates a SYNTHETIC controlled dataset of simulated shopping sessions
 * split into CONTROL (traditional discovery) and TREATMENT (AI agent
 * commerce) groups, per section 23 of the build spec. This is explicitly
 * fake data for demo purposes — the merchant dashboard labels anything
 * sourced from it "Synthetic evaluation". It is never mixed with real
 * Order/Payment rows (those come from actual checkout flows only).
 *
 * Run with: npm run seed:experiment
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

const SESSIONS_PER_GROUP = 120;
const EXPERIMENT_NAME = "Control vs AI Agent Commerce";

// Target distributions (documented, not hidden) — chosen to be directionally
// consistent with the spec's illustrative table, but every session is
// independently sampled, so the printed summary is a real aggregation of
// this run's random draws, not a copied constant.
const CONTROL = { conversionRate: 0.182, aovMeanPaise: 280_000, aovStdPaise: 40_000 };
const TREATMENT = {
  conversionRate: 0.257,
  aovMeanPaise: 342_000,
  aovStdPaise: 45_000,
  upsellRate: 0.284,
};

function randomNormal(mean: number, std: number): number {
  // Box-Muller transform
  const u1 = Math.random() || 1e-9;
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, mean + z * std);
}

async function main() {
  const user = await prisma.user.upsert({
    where: { id: "demo-user" },
    update: {},
    create: { id: "demo-user", name: "Demo Shopper", email: "demo@agentcart.dev" },
  });

  const experiment = await prisma.experiment.upsert({
    where: { id: "seed-experiment" },
    update: {},
    create: { id: "seed-experiment", name: EXPERIMENT_NAME },
  });

  console.log(`Seeding ${SESSIONS_PER_GROUP * 2} synthetic sessions for "${EXPERIMENT_NAME}"...`);

  for (const group of ["CONTROL", "TREATMENT"] as const) {
    const config = group === "CONTROL" ? CONTROL : TREATMENT;

    for (let i = 0; i < SESSIONS_PER_GROUP; i++) {
      const session = await prisma.shoppingSession.create({
        data: { userId: user.id, experimentId: experiment.id },
      });

      const converted = Math.random() < config.conversionRate;
      const aov = converted ? randomNormal(config.aovMeanPaise, config.aovStdPaise) : 0;
      const revenue = aov; // per-session revenue is 0 unless converted

      await prisma.experimentEvent.create({
        data: {
          experimentId: experiment.id,
          sessionId: session.id,
          group,
          metric: "conversion",
          value: converted ? 1 : 0,
        },
      });
      await prisma.experimentEvent.create({
        data: {
          experimentId: experiment.id,
          sessionId: session.id,
          group,
          metric: "revenue_paise",
          value: revenue,
        },
      });
      if (converted) {
        await prisma.experimentEvent.create({
          data: {
            experimentId: experiment.id,
            sessionId: session.id,
            group,
            metric: "aov_paise",
            value: aov,
          },
        });
      }
      if (group === "TREATMENT" && converted) {
        const upsellAccepted = Math.random() < TREATMENT.upsellRate;
        await prisma.experimentEvent.create({
          data: {
            experimentId: experiment.id,
            sessionId: session.id,
            group,
            metric: "upsell_accepted",
            value: upsellAccepted ? 1 : 0,
          },
        });
      }
    }
  }

  console.log("Synthetic experiment dataset seeded.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
