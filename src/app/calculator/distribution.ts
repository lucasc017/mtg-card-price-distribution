import { MoneyInputError } from './money';

export interface DistributionTier {
  quantity: bigint;
  priceCents: bigint;
}

export interface DistributionResult {
  totalCents: bigint;
  cardCount: bigint;
  tiers: DistributionTier[];
  spreadCents: bigint;
}

export function distributeCards(totalCents: bigint, cardCount: bigint): DistributionResult {
  if (totalCents < 0n) {
    throw new MoneyInputError('Total cannot be negative.');
  }
  if (cardCount <= 0n) {
    throw new MoneyInputError('Number of cards must be positive.');
  }

  const baseCents = totalCents / cardCount;
  const remainder = totalCents % cardCount;
  const tiers: DistributionTier[] = [];

  if (remainder > 0n) {
    tiers.push({ quantity: remainder, priceCents: baseCents + 1n });
  }
  if (cardCount - remainder > 0n) {
    tiers.push({ quantity: cardCount - remainder, priceCents: baseCents });
  }

  const calculatedCents = tiers.reduce(
    (total, tier) => total + tier.quantity * tier.priceCents,
    0n,
  );
  const calculatedCards = tiers.reduce((total, tier) => total + tier.quantity, 0n);
  if (calculatedCents !== totalCents || calculatedCards !== cardCount) {
    throw new Error('Internal distribution invariant failed.');
  }

  return {
    totalCents,
    cardCount,
    tiers,
    spreadCents: remainder > 0n ? 1n : 0n,
  };
}

export function totalOfDistribution(result: DistributionResult): bigint {
  return result.tiers.reduce(
    (total, tier) => total + tier.quantity * tier.priceCents,
    0n,
  );
}
