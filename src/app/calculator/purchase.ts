import { MoneyInputError } from './money';
import { distributeCards, DistributionResult } from './distribution';

export interface SetCalculationInput {
  name: string;
  cardCount: bigint;
  subtotalCents: bigint;
}

export interface SetCalculationResult {
  name: string;
  cardCount: bigint;
  subtotalCents: bigint;
  taxCents: bigint;
  shippingCents: bigint;
  totalCents: bigint;
  distribution: DistributionResult;
}

export interface AdvancedCalculationInput {
  sets: SetCalculationInput[];
  taxCents: bigint;
  shippingCents?: bigint;
  paidCents?: bigint;
}

export interface AdvancedCalculationResult {
  sets: SetCalculationResult[];
  subtotalCents: bigint;
  taxCents: bigint;
  shippingCents: bigint;
  calculatedTotalCents: bigint;
  paidCents?: bigint;
  differenceCents?: bigint;
}

interface Allocation {
  amount: bigint;
  remainder: bigint;
  index: number;
}

/**
 * Allocates a charge by largest remainder. The input order is the deterministic
 * tie breaker, and the returned values always add up to the original charge.
 */
export function allocateProportionally(
  chargeCents: bigint,
  subtotals: readonly bigint[],
): bigint[] {
  if (chargeCents < 0n) {
    throw new MoneyInputError('Shared charges cannot be negative.');
  }
  if (subtotals.some((subtotal) => subtotal < 0n)) {
    throw new MoneyInputError('Set subtotals cannot be negative.');
  }

  const totalSubtotal = subtotals.reduce((total, subtotal) => total + subtotal, 0n);
  if (chargeCents === 0n) {
    return subtotals.map(() => 0n);
  }
  if (totalSubtotal === 0n) {
    throw new MoneyInputError('A positive shared charge needs at least one positive set subtotal.');
  }

  const allocations: Allocation[] = subtotals.map((subtotal, index) => {
    const product = chargeCents * subtotal;
    return {
      amount: product / totalSubtotal,
      remainder: product % totalSubtotal,
      index,
    };
  });

  let undistributed = chargeCents - allocations.reduce((sum, item) => sum + item.amount, 0n);
  allocations
    .sort((left, right) => {
      if (left.remainder === right.remainder) {
        return left.index - right.index;
      }
      return left.remainder > right.remainder ? -1 : 1;
    })
    .forEach((allocation) => {
      if (undistributed > 0n) {
        allocation.amount += 1n;
        undistributed -= 1n;
      }
    });

  if (undistributed !== 0n) {
    throw new Error('Internal charge allocation invariant failed.');
  }
  return allocations.sort((left, right) => left.index - right.index).map((item) => item.amount);
}

export function calculateAdvancedPurchase(input: AdvancedCalculationInput): AdvancedCalculationResult {
  if (input.sets.length === 0) {
    throw new MoneyInputError('Add at least one set.');
  }
  const shippingCents = input.shippingCents ?? 0n;
  if (input.taxCents < 0n || shippingCents < 0n) {
    throw new MoneyInputError('Shared charges cannot be negative.');
  }

  const subtotals = input.sets.map((set) => set.subtotalCents);
  const taxAllocations = allocateProportionally(input.taxCents, subtotals);
  const shippingAllocations = allocateProportionally(shippingCents, subtotals);
  const results = input.sets.map((set, index) => {
    if (set.cardCount <= 0n) {
      throw new MoneyInputError(`Set ${index + 1} must have a positive card count.`);
    }
    if (set.subtotalCents < 0n) {
      throw new MoneyInputError(`Set ${index + 1} subtotal cannot be negative.`);
    }
    const totalCents = set.subtotalCents + taxAllocations[index] + shippingAllocations[index];
    return {
      name: set.name.trim() || `Set ${index + 1}`,
      cardCount: set.cardCount,
      subtotalCents: set.subtotalCents,
      taxCents: taxAllocations[index],
      shippingCents: shippingAllocations[index],
      totalCents,
      distribution: distributeCards(totalCents, set.cardCount),
    };
  });

  const subtotalCents = subtotals.reduce((sum, amount) => sum + amount, 0n);
  const calculatedTotalCents = results.reduce((sum, set) => sum + set.totalCents, 0n);
  const result: AdvancedCalculationResult = {
    sets: results,
    subtotalCents,
    taxCents: input.taxCents,
    shippingCents,
    calculatedTotalCents,
  };
  if (input.paidCents !== undefined) {
    result.paidCents = input.paidCents;
    result.differenceCents = input.paidCents - calculatedTotalCents;
  }
  return result;
}
