/**
 * All monetary values are stored and computed server-side in paise (INR minor
 * unit, 1 rupee = 100 paise) to avoid floating-point rounding bugs. The
 * frontend only ever displays money via `formatPaise` — it never does its own
 * arithmetic on prices.
 */

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paiseToRupees(paise));
}
