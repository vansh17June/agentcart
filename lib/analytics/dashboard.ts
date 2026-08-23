import { prisma } from "@/lib/database/prisma";

export interface DashboardMetrics {
  revenueInfluencedByAiPaise: number;
  aiAssistedOrders: number;
  averageOrderValuePaise: number;
  conversionRatePct: number; // paid orders / shopping sessions
  upsellRevenuePaise: number;
  bundleAcceptancePct: number; // bundle-containing orders / upsell-suggested events
  cartRecoveryAttempts: number;
  blockedActions: number;
  paymentSuccessRatePct: number;
  totalSessions: number;
  totalCarts: number;
  abandonedCarts: number;
}

/**
 * Every field here is a straight aggregation over real rows — Order,
 * Payment, AuditEvent, ShoppingSession, Cart. Nothing is randomly generated
 * or hardcoded. On a freshly seeded DB with no orders yet, most of these are
 * legitimately zero; that's correct, not a bug (see spec section 39 — never
 * fake revenue or metrics).
 */
export async function computeDashboardMetrics(): Promise<DashboardMetrics> {
  const [paidOrders, allSessions, allCarts, abandonedCarts, payments, blockedEvents, upsellEvents] =
    await Promise.all([
      prisma.order.findMany({ where: { status: "PAID" }, include: { items: true } }),
      prisma.shoppingSession.count(),
      prisma.cart.count(),
      prisma.cart.count({ where: { status: "ABANDONED" } }),
      prisma.payment.findMany({ where: { status: { in: ["SUCCESS", "FAILED"] } } }),
      prisma.auditEvent.count({ where: { riskStatus: "BLOCKED" } }),
      prisma.auditEvent.count({ where: { event: "Upsell suggested" } }),
    ]);

  const revenueInfluencedByAiPaise = paidOrders.reduce((sum, o) => sum + o.total, 0);
  const aiAssistedOrders = paidOrders.length;
  const averageOrderValuePaise = aiAssistedOrders > 0 ? Math.round(revenueInfluencedByAiPaise / aiAssistedOrders) : 0;
  const conversionRatePct = allSessions > 0 ? (aiAssistedOrders / allSessions) * 100 : 0;

  const upsellRevenuePaise = paidOrders.reduce((sum, o) => {
    const bundleItems = o.items.filter((i) => i.isBundleAddon);
    return sum + bundleItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  }, 0);

  const ordersWithBundle = paidOrders.filter((o) => o.items.some((i) => i.isBundleAddon)).length;
  const bundleAcceptancePct = upsellEvents > 0 ? Math.min(100, (ordersWithBundle / upsellEvents) * 100) : 0;

  const cartRecoveryAttempts = await prisma.cart
    .aggregate({ _sum: { recoveryAttempts: true } })
    .then((r) => r._sum.recoveryAttempts ?? 0);

  const successPayments = payments.filter((p) => p.status === "SUCCESS").length;
  const paymentSuccessRatePct = payments.length > 0 ? (successPayments / payments.length) * 100 : 0;

  return {
    revenueInfluencedByAiPaise,
    aiAssistedOrders,
    averageOrderValuePaise,
    conversionRatePct: round1(conversionRatePct),
    upsellRevenuePaise,
    bundleAcceptancePct: round1(bundleAcceptancePct),
    cartRecoveryAttempts,
    blockedActions: blockedEvents,
    paymentSuccessRatePct: round1(paymentSuccessRatePct),
    totalSessions: allSessions,
    totalCarts: allCarts,
    abandonedCarts,
  };
}

export interface DailyRevenuePoint {
  date: string; // YYYY-MM-DD
  revenuePaise: number;
  orders: number;
}

export async function computeDailyRevenue(days = 14): Promise<DailyRevenuePoint[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const orders = await prisma.order.findMany({
    where: { status: "PAID", createdAt: { gte: since } },
    select: { createdAt: true, total: true },
  });

  const byDay = new Map<string, DailyRevenuePoint>();
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    byDay.set(key, { date: key, revenuePaise: 0, orders: 0 });
  }

  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const point = byDay.get(key);
    if (point) {
      point.revenuePaise += o.total;
      point.orders += 1;
    }
  }

  return Array.from(byDay.values());
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
