import { NextResponse } from "next/server";
import { detectAndRecoverAbandonedCarts } from "@/lib/commerce/cartRecovery";

export async function POST() {
  const actions = await detectAndRecoverAbandonedCarts();
  return NextResponse.json({ recoveredCount: actions.length, actions });
}
