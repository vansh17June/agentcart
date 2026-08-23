import { prisma } from "./prisma";

const DEMO_USER_ID = "demo-user";
const DEMO_USER_EMAIL = "demo@agentcart.dev";

/**
 * Hackathon-appropriate "auth": one fixed demo user shared across the app,
 * created on first use. Real accounts, sessions, and login are explicitly
 * out of scope per the build spec (section 4 — Authentication).
 */
export async function getOrCreateDemoUser() {
  return prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    update: {},
    create: { id: DEMO_USER_ID, name: "Demo Shopper", email: DEMO_USER_EMAIL },
  });
}

export async function createShoppingSession(experimentId?: string) {
  const user = await getOrCreateDemoUser();
  return prisma.shoppingSession.create({
    data: { userId: user.id, experimentId },
  });
}
