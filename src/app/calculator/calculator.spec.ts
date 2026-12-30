import { describe, expect, it } from 'vitest';
import { distributeCards } from './distribution';
import { allocateProportionally, calculateAdvancedPurchase } from './purchase';
import { formatCents, parseCardCount, parseCents } from './money';

describe('money parsing', () => {
  it('parses and formats cents without floating point arithmetic', () => {
    expect(parseCents('$1,234.5')).toBe(123450n);
    expect(parseCents('0')).toBe(0n);
    expect(formatCents(123450n)).toBe('$1,234.50');
    expect(formatCents(3n)).toBe('$0.03');
    expect(formatCents(-3n)).toBe('-$0.03');
  });

  it('rejects malformed or negative monetary inputs', () => {
    expect(() => parseCents('-1.00')).toThrow();
    expect(() => parseCents('1.001')).toThrow();
    expect(() => parseCents('1,23.00')).toThrow();
    expect(() => parseCardCount('0')).toThrow();
    expect(() => parseCardCount('1.5')).toThrow();
  });
});

describe('distributeCards', () => {
  const examples: [number, number, number, number][] = [
    [12, 799, 7, 67],
    [13, 799, 6, 62],
    [14, 599, 11, 43],
    [14, 750, 8, 54],
    [14, 648, 4, 47],
    [14, 600, 12, 43],
    [16, 620, 12, 39],
    [24, 10722, 18, 447],
    [36, 2861, 17, 80],
    [36, 19296, 36, 536],
    [40, 1611, 11, 41],
    [43, 2100, 36, 49],
    [85, 322, 67, 4],
    [89, 3200, 85, 36],
    [100, 6969, 69, 70],
    [113, 3763, 34, 34],
    [143, 3763, 45, 27],
  ];

  it.each(examples)('matches the supplied %i-card example', (cards, total, highQuantity, highPrice) => {
    const result = distributeCards(BigInt(total), BigInt(cards));
    expect(result.tiers[0].quantity).toBe(BigInt(highQuantity));
    expect(result.tiers[0].priceCents).toBe(BigInt(highPrice));
    expect(result.spreadCents).toBe(highQuantity === cards ? 0n : 1n);
  });

  it('handles zero and totals smaller than the card count', () => {
    expect(distributeCards(0n, 4n).tiers[0]).toEqual({ quantity: 4n, priceCents: 0n });
    expect(distributeCards(3n, 5n).tiers).toEqual([
      { quantity: 3n, priceCents: 1n },
      { quantity: 2n, priceCents: 0n },
    ]);
  });
});

describe('proportional charges', () => {
  it('uses largest remainder and preserves the charge total', () => {
    expect(allocateProportionally(725n, [3999n, 5999n])).toEqual([290n, 435n]);
    expect(allocateProportionally(1n, [1n, 1n, 1n])).toEqual([1n, 0n, 0n]);
  });

  it('calculates the complete two-set example', () => {
    const result = calculateAdvancedPurchase({
      sets: [
        { name: 'A', cardCount: 6n, subtotalCents: 3999n },
        { name: 'B', cardCount: 6n, subtotalCents: 5999n },
      ],
      taxCents: 725n,
    });
    expect(result.calculatedTotalCents).toBe(10723n);
    expect(result.sets.map((set) => set.totalCents)).toEqual([4289n, 6434n]);
    expect(result.sets[0].distribution.tiers).toEqual([
      { quantity: 5n, priceCents: 715n },
      { quantity: 1n, priceCents: 714n },
    ]);
  });
});
