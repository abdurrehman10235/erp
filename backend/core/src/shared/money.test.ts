/**
 * Money helper tests (pure, no DB)
 */

import { round2, toCents, sumMoney } from './money';

describe('money helpers', () => {
  it('round2 rounds to cents', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(10.994)).toBe(10.99);
    expect(round2(-1.005)).toBe(-1);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });

  it('toCents produces exact integers', () => {
    expect(toCents(0.1)).toBe(10);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });

  it('sumMoney avoids float drift', () => {
    // Plain reduce gives 0.30000000000000004
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(sumMoney([0.01, 0.02, 0.03, 0.04])).toBe(0.1);
    expect(sumMoney([])).toBe(0);
  });
});
