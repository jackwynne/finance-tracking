import { useQuery } from 'convex/react';
import { useState } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { api } from '../../../convex/_generated/api';
import { FinanceObservationChart } from './finance-charts';
import { EmptyState, NativeSelect, nzDate } from './finance-ui';

export function PortfolioHistory({ asOf }: { asOf: string }) {
  const series = useQuery(api.portfolioHistory.recordedBalances, { asOf });
  const [choice, setChoice] = useState('');
  const available = series?.filter((item) => item.observations.length > 0) ?? [];
  const selected =
    available.find((item) => item.id === choice) ??
    available.find((item) => item.observations.length > 1) ??
    available.at(0);
  const formatValue = (value: number) =>
    new Intl.NumberFormat('en-NZ', {
      style: 'currency',
      currency: selected?.currency ?? 'NZD',
      maximumFractionDigits: 0,
    }).format(value);
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Recorded balance history</CardTitle>
          <CardDescription>
            Compare dated statements for one account or holding in its original currency. Gaps between observations
            remain unfilled.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!series ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading balance history…
            </p>
          ) : !selected ? (
            <EmptyState
              title="No dated balances"
              detail="Record a bank balance or a holding valuation to start its history."
            />
          ) : (
            <>
              <label className="block text-sm">
                Account or holding
                <NativeSelect
                  aria-label="Balance history account or holding"
                  className="mt-1 block"
                  value={selected.id}
                  onChange={(event) => setChoice(event.target.value)}
                >
                  {available.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.currency}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <FinanceObservationChart
                rows={selected.observations.map((item) => ({ date: item.date, value: Number(item.value) }))}
                title={`${selected.name} recorded balances in ${selected.currency}`}
                formatValue={formatValue}
              />
              <p className="text-sm text-muted-foreground">
                {selected.observations.length === 1
                  ? 'Only one dated observation is available. Load earlier statements to see a trend. '
                  : ''}
                Balance changes include deposits, withdrawals and valuation changes. They do not measure investment
                returns or total net worth. {selected.truncated ? 'Only the latest 120 source records are shown.' : ''}
              </p>
              <details className="rounded-lg border bg-muted/30 p-3">
                <summary className="cursor-pointer text-sm font-medium">Dated observations and sources</summary>
                <div className="mt-3 max-h-96 overflow-auto rounded-lg border">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-muted">
                      <tr>
                        <th className="p-2">Date</th>
                        <th className="p-2">Recorded balance</th>
                        <th className="p-2">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.observations.map((item) => (
                        <tr key={item.date} className="border-t">
                          <td className="p-2 whitespace-nowrap">{nzDate(item.date)}</td>
                          <td className="p-2">
                            {selected.currency} {item.value}
                          </td>
                          <td className="p-2">{item.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </CardContent>
      </Card>
      <RecordedUnitActivity asOf={asOf} />
    </>
  );
}

function RecordedUnitActivity({ asOf }: { asOf: string }) {
  const series = useQuery(api.portfolioHistory.recordedUnitActivity, { asOf });
  const [choice, setChoice] = useState('');
  const selected = series?.find((item) => item.id === choice) ?? series?.at(0);
  const formatUnits = (value: number) =>
    `${new Intl.NumberFormat('en-NZ', { maximumFractionDigits: 4 }).format(value)} units`;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Investment activity over time</CardTitle>
        <CardDescription>
          Net units added by imported transactions, grouped by source account and instrument. Purchases, sales and
          transfers retain their signed units.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!series ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading investment history…
          </p>
        ) : !selected ? (
          <EmptyState
            title="No unit movements recorded"
            detail="Import an investment export to see purchases, sales and transfers."
          />
        ) : (
          <>
            <label className="block text-sm">
              Source account and instrument
              <NativeSelect
                aria-label="Investment activity source account and instrument"
                className="mt-1 block"
                value={selected.id}
                onChange={(event) => setChoice(event.target.value)}
              >
                {series.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.instrument ?? 'Fund unspecified'} · {item.account}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <FinanceObservationChart
              rows={selected.observations.map((row) => ({ date: row.date, value: Number(row.netUnits) }))}
              title={`Net recorded units for ${selected.instrument ?? 'fund'} in ${selected.account}`}
              formatValue={formatUnits}
            />
            <p className="text-sm text-muted-foreground">
              The cumulative total starts at zero to measure net imported activity. An opening holding may be missing,
              so this is not a confirmed holding balance, market value or investment return. A transfer out reduces this
              source account's recorded units and may still be held in another account.
            </p>
            {!selected.instrument && (
              <p className="text-sm text-amber-700">
                This export does not identify the fund. Switches between different funds use different unit prices, so
                their units may not be comparable. Use fund-specific exports before relying on this total.
              </p>
            )}
            <details className="rounded-lg border bg-muted/30 p-3">
              <summary className="cursor-pointer text-sm font-medium">Dated unit movements</summary>
              <div className="mt-3 max-h-96 overflow-auto rounded-lg border">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="p-2">Date</th>
                      <th className="p-2">Units added or removed</th>
                      <th className="p-2">Net units recorded</th>
                      <th className="p-2">Transaction types</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.observations.map((row) => (
                      <tr key={row.date} className="border-t">
                        <td className="p-2 whitespace-nowrap">{nzDate(row.date)}</td>
                        <td className="p-2">{row.delta}</td>
                        <td className="p-2">{row.netUnits}</td>
                        <td className="p-2">
                          {row.types.join(', ')} · {row.count} rows
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  );
}
