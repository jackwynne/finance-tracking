import { Link } from '@tanstack/react-router';
import { useQuery } from 'convex/react';

import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { api } from '../../../convex/_generated/api';
import { exposureMoney } from './exposure-format';
import { nzDate, reportingToday } from './finance-ui';
import { ShareEntry } from './share-entry';
import { shareHoldings, shareSubtotals } from './share-values';

export function ShareHoldings() {
  const profile = useQuery(api.profiles.current);
  const currency = profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD';
  const asOf = reportingToday(profile?.timezone);
  const exposure = useQuery(
    api.portfolio.getExposure,
    profile
      ? { asOf, currency, assetScope: 'investments', retirement: 'accessible', includeAssumptions: false }
      : 'skip',
  );

  if (!exposure)
    return <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Loading holdings…</p>;

  const holdings = shareHoldings(exposure).sort((a, b) => a.position.name.localeCompare(b.position.name));
  const rows = holdings.map(({ row }) => row);
  const subtotals = shareSubtotals(rows);
  const missingValues = rows.filter((row) => row.nativeValue === null).length;

  return (
    <section aria-labelledby="share-holdings-title">
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold" id="share-holdings-title">
              Shares and funds
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Dated holdings and your share of their value.</p>
          </div>
          <ShareEntry positions={exposure.positions} today={asOf} baseCurrency={currency} />
        </div>
        {subtotals.length > 0 && (
          <dl className="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y bg-muted/45 px-4 py-3 sm:px-5">
            {subtotals.map((total) => (
              <div key={total.currency}>
                <dt className="text-xs text-muted-foreground">{total.currency} recorded value</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">
                  {exposureMoney(total.value, total.currency)}
                </dd>
              </div>
            ))}
            {missingValues > 0 && (
              <div>
                <dt className="text-xs text-muted-foreground">Value needed</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{missingValues}</dd>
              </div>
            )}
          </dl>
        )}
        {holdings.length === 0 ? (
          <div className="border-t p-6 sm:p-8">
            <p className="font-medium">No holdings yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a holding using a dated price or statement. Its value will also appear in Wealth.
            </p>
          </div>
        ) : (
          <Table aria-label="Shares and funds">
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="pl-4 sm:pl-5">
                  Holding
                </TableHead>
                <TableHead scope="col" className="hidden text-right lg:table-cell">
                  Shares
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Statement date
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Recorded value
                </TableHead>
                <TableHead scope="col">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {holdings.map(({ row, position }) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-52 py-3 pl-4 whitespace-normal sm:max-w-80 sm:pl-5">
                    <div className="font-medium wrap-anywhere">{position.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
                      {position.instrument} / {position.account}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground lg:hidden">
                      {row.holdingsDate ? `${row.units} shares` : 'Shares unrecorded'}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums lg:table-cell">
                    {row.holdingsDate ? row.units : 'Unrecorded'}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {row.holdingsDate ? nzDate(row.holdingsDate) : 'Unrecorded'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.nativeValue === null ? (
                      <div className="text-muted-foreground">Value needed</div>
                    ) : (
                      <>
                        <div className="font-semibold">{exposureMoney(row.nativeValue, row.currency)}</div>
                        <time dateTime={row.date} className="mt-0.5 block text-xs text-muted-foreground">
                          {nzDate(row.date)}
                        </time>
                      </>
                    )}
                  </TableCell>
                  <TableCell className="w-px pr-4 text-right sm:pr-5">
                    <ShareEntry
                      existing={{ position, units: row.holdingsDate ? row.units : '' }}
                      positions={exposure.positions}
                      today={asOf}
                      baseCurrency={currency}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <p className="mt-4 text-sm text-muted-foreground">
        Find retirement savings, cash, and debts in{' '}
        <Link className="font-medium text-foreground underline underline-offset-4" to="/exposure">
          Wealth
        </Link>
        .
      </p>
    </section>
  );
}
