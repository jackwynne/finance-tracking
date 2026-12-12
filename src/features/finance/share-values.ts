import type { FunctionArgs, FunctionReturnType } from 'convex/server';

import type { api } from '../../../convex/_generated/api';
import { decimal, decimalText, multiply } from '../../../convex/lib/portfolioMath';

type Exposure = FunctionReturnType<typeof api.portfolio.getExposure>;
export type SharePosition = FunctionArgs<typeof api.portfolio.savePosition>;
export type ShareValueBasis = 'unitPrice' | 'total';

function normalizeAccount(account: string) {
  return account.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function shareKey({
  account,
  instrument,
  currency,
}: Pick<SharePosition, 'account' | 'instrument' | 'currency'>) {
  return `share:${currency}:${encodeURIComponent(instrument.trim().toUpperCase())}:${encodeURIComponent(normalizeAccount(account))}`;
}

export function shareSnapshotValue(unitsText: string, amountText: string, basis: ShareValueBasis) {
  const units = decimal(unitsText.trim());
  const amount = decimal(amountText.trim());
  if (units < 0n) throw new Error('Enter zero or more shares.');
  if (amount < 0n || (basis === 'unitPrice' && amount === 0n)) {
    throw new Error(basis === 'unitPrice' ? 'Enter a price above zero.' : 'Enter a value of zero or more.');
  }
  if (basis === 'total' && units === 0n && amount > 0n)
    throw new Error('A holding with zero shares must have zero value.');
  return decimalText(basis === 'unitPrice' ? multiply(units, amount) : amount);
}

export function shareHoldings({ rows, positions }: Pick<Exposure, 'rows' | 'positions'>) {
  const byId = new Map<string, Exposure['positions'][number]>(positions.map((position) => [position._id, position]));
  return rows.flatMap((row) => {
    const position = byId.get(row.id);
    if (!position || position.debt || position.retirement) return [];
    if (!position.key.startsWith('share:') && decimal(position.units) === 0n && decimal(row.units) === 0n) return [];
    return [{ row, position }];
  });
}

export function shareSubtotals(rows: ReadonlyArray<Pick<Exposure['rows'][number], 'currency' | 'nativeValue'>>) {
  const totals = new Map<string, bigint>();
  for (const row of rows) {
    if (row.nativeValue === null) continue;
    totals.set(row.currency, (totals.get(row.currency) ?? 0n) + decimal(row.nativeValue));
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, value]) => ({
      currency,
      value: decimalText(value),
    }));
}
