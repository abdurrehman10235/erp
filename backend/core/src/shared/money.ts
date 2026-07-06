/**
 * Money helpers
 * Amounts are stored as decimal(14,2); in JS they pass through as floats,
 * so every computed amount must be rounded to cents before persisting and
 * every comparison must happen in integer cents.
 */

/** Round to 2 decimal places, avoiding float drift (e.g. 1.005 -> 1.01). */
export function round2(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/** Integer cents for exact comparison/summation. */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/** Sum a list of amounts exactly, returning a 2dp number. */
export function sumMoney(amounts: number[]): number {
  const cents = amounts.reduce((sum, a) => sum + toCents(a), 0);
  return cents / 100;
}
