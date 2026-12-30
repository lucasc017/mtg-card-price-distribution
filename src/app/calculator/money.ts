export class MoneyInputError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'MoneyInputError';
  }
}

/**
 * Parses a non-negative USD value without converting it through a binary float.
 */
export function parseCents(value: string, label = 'Amount'): bigint {
  const input = value.trim();
  if (!input) {
    throw new MoneyInputError(`${label} is required.`);
  }

  const match = /^\$?(?:(?:\d{1,3}(?:,\d{3})+)|\d+)(?:\.\d{1,2})?$/.exec(input);
  if (!match) {
    throw new MoneyInputError(`${label} must be a dollar amount with no more than two decimal places.`);
  }

  const unsigned = input.startsWith('$') ? input.slice(1) : input;
  const [wholePart, fractionalPart = ''] = unsigned.split('.');
  const whole = wholePart.replaceAll(',', '');
  const cents = `${fractionalPart}0`.slice(0, 2);

  try {
    return BigInt(whole) * 100n + BigInt(cents);
  } catch {
    throw new MoneyInputError(`${label} is too large to process.`);
  }
}

export function parseOptionalCents(value: string, label: string): bigint {
  return value.trim() ? parseCents(value, label) : 0n;
}

export function parseCardCount(value: string, label = 'Number of cards'): bigint {
  const input = value.trim();
  if (!/^\d+$/.test(input) || BigInt(input) <= 0n) {
    throw new MoneyInputError(`${label} must be a positive whole number.`);
  }
  return BigInt(input);
}

export function formatCents(cents: bigint): string {
  if (cents < 0n) {
    return `-${formatCents(-cents)}`;
  }
  const dollars = cents / 100n;
  const remainder = (cents % 100n).toString().padStart(2, '0');
  const groupedDollars = dollars
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${groupedDollars}.${remainder}`;
}
