import { IconChartCandle, IconSearch } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { useQuery } from 'convex/react';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { api } from '../../../convex/_generated/api';
import { exposureMoney, exposurePercent } from './exposure-format';
import { EmptyState, nzDate, reportingToday } from './finance-ui';
import { ShareEntry } from './share-entry';
import { shareHoldings, shareSubtotals } from './share-values';

const allocationColors = ['#246353', '#648976', '#b78540', '#a75435', '#8c7788', '#567782'];
const percent = (value: number) => exposurePercent(String(value));

export function ShareHoldings() {
  const profile = useQuery(api.profiles.current);
  const [search, setSearch] = useState('');
  const currency = profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD';
  const asOf = reportingToday(profile?.timezone);
  const exposure = useQuery(
    api.portfolio.getExposure,
    profile
      ? { asOf, currency, assetScope: 'investments', retirement: 'accessible', includeAssumptions: false }
      : 'skip',
  );

  if (!exposure)
    return (
      <p role="status" className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Loading holdings…
      </p>
    );

  const holdings = shareHoldings(exposure).sort((a, b) => a.position.name.localeCompare(b.position.name));
  const rows = holdings.map(({ row }) => row);
  const subtotals = shareSubtotals(rows);
  const missingValues = rows.filter((row) => row.nativeValue === null).length;
  const matching = holdings.filter(({ position }) =>
    [position.name, position.instrument, position.account].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );

  return (
    <section aria-label="Shares and funds" className="space-y-7">
      {subtotals.length > 0 && (
        <section
          aria-labelledby="holdings-value"
          className="rounded-xl border border-[#d1dccb] bg-[#e7eddf] p-4 sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="holdings-value" className="font-heading text-2xl text-[#163e34]">
                Portfolio value
              </h2>
              <p className="mt-1 text-sm text-[#3e5e50]">Shares and funds by original currency</p>
            </div>
            {missingValues > 0 && (
              <p className="w-fit rounded-full bg-[#fff0d9] px-3 py-1 text-xs font-medium text-[#773a21]">
                {missingValues} {missingValues === 1 ? 'holding needs' : 'holdings need'} a valuation
              </p>
            )}
          </div>
          <div className={subtotals.length > 1 ? 'grid gap-x-8 gap-y-5 lg:grid-cols-2' : 'grid'}>
            {subtotals.map((total) => {
              const held = rows
                .filter((row) => row.currency === total.currency && Number(row.nativeValue) > 0)
                .sort((a, b) => Number(b.nativeValue) - Number(a.nativeValue));
              const heldValue = held.reduce((sum, row) => sum + Number(row.nativeValue), 0);
              let angle = 0;
              const arcs = held.map((row, index) => {
                const lastAngle = angle;
                angle += (360 * Number(row.nativeValue)) / heldValue;
                return `${allocationColors[index % allocationColors.length]} ${lastAngle}deg ${angle}deg`;
              });
              return (
                <div
                  key={total.currency}
                  className="grid min-w-0 gap-x-8 gap-y-4 border-t border-[#c5d3c2] pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-heading text-[clamp(1.5rem,4vw,2.35rem)] leading-tight tracking-tight text-[#163e34] wrap-anywhere">
                      {exposureMoney(total.value, total.currency)}
                    </p>
                    {held.length > 0 && (
                      <div className="mt-3">
                        <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-white sm:hidden">
                          {held.map((row, index) => (
                            <span
                              key={row.id}
                              style={{
                                flexGrow: Number(row.nativeValue),
                                flexBasis: 0,
                                backgroundColor: allocationColors[index % allocationColors.length],
                              }}
                            />
                          ))}
                        </div>
                        <ul
                          aria-label={total.currency + ' largest holdings'}
                          className="mt-3 grid gap-x-6 gap-y-1.5 lg:grid-cols-2"
                        >
                          {held.slice(0, 4).map((row, index) => (
                            <li key={row.id} className="flex min-w-0 items-center gap-2 text-xs text-[#2e4e42]">
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: allocationColors[index % allocationColors.length] }}
                              />
                              <span className="min-w-0 flex-1 truncate" title={row.name}>
                                {row.name}
                              </span>
                              <span className="shrink-0 font-semibold">
                                {percent((Number(row.nativeValue) * 100) / heldValue)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {held.length > 4 && (
                          <p className="mt-2 text-xs text-[#3e5e50]">
                            And {held.length - 4} more in the holdings register
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="relative hidden min-w-32 items-center justify-center justify-self-end rounded-full sm:grid md:min-w-40">
                    <div
                      aria-hidden="true"
                      className="grid aspect-square w-32 place-items-center rounded-full border border-[#c5d3c2] md:w-36"
                      style={{ background: arcs.length ? `conic-gradient(${arcs.join(', ')})` : '#c5d3c2' }}
                    >
                      <div className="size-[80%] rounded-full border border-white/30 bg-[#edf1e7]" />
                    </div>
                    <div className="pointer-events-none absolute inset-0 grid content-center justify-items-center leading-none text-[#163e34]">
                      <span className="font-heading text-4xl">{held.length}</span>
                      <span className="mt-1 text-xs">
                        {held.length === 1 ? 'holding with value' : 'holdings with value'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <section aria-labelledby="share-holdings-title" className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
          <div>
            <h2 className="font-heading text-2xl" id="share-holdings-title">
              Holdings register
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {holdings.length} {holdings.length === 1 ? 'holding' : 'holdings'} as of {nzDate(asOf)}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {holdings.length > 0 && (
              <label className="relative min-w-36 flex-1">
                <IconSearch
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  aria-label="Search holdings"
                  placeholder="Find a holding"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9 sm:w-48"
                />
              </label>
            )}
            <ShareEntry positions={exposure.positions} today={asOf} baseCurrency={currency} />
          </div>
        </div>
        {holdings.length === 0 ? (
          <EmptyState
            art="mountain"
            title="No holdings yet"
            detail="Add a dated holding or statement to include its value in Wealth."
          />
        ) : matching.length === 0 ? (
          <EmptyState art="review" title="No matching holdings" detail="Try a holding name, instrument or account." />
        ) : (
          <ul aria-label="Holdings" className="divide-y">
            {matching.map(({ row, position }) => (
              <li
                key={row.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(7rem,1fr)_minmax(9rem,1fr)_auto]"
              >
                <div className="min-w-0 lg:flex lg:items-center lg:gap-3">
                  <div className="hidden size-9 shrink-0 place-items-center rounded-full bg-[#e8eee4] text-[#246353] md:grid">
                    <IconChartCandle className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold wrap-anywhere">{position.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
                      {position.instrument} / {position.account}
                    </p>
                  </div>
                </div>
                <div className="hidden text-sm lg:block">
                  {row.holdingsDate ? `${row.units} shares` : 'Shares unrecorded'}
                  {row.holdingsDate && (
                    <time dateTime={row.holdingsDate} className="mt-0.5 block text-xs text-muted-foreground">
                      {nzDate(row.holdingsDate)}
                    </time>
                  )}
                </div>
                <div className="text-right lg:text-left">
                  <p className="text-sm font-semibold">
                    {row.nativeValue === null ? 'Value needed' : exposureMoney(row.nativeValue, row.currency)}
                  </p>
                  {row.date && row.nativeValue !== null && (
                    <time dateTime={row.date} className="mt-0.5 block text-xs text-muted-foreground">
                      {nzDate(row.date)}
                    </time>
                  )}
                </div>
                <p className="text-xs text-muted-foreground lg:hidden">
                  {row.holdingsDate ? `${row.units} shares on ${nzDate(row.holdingsDate)}` : 'Shares unrecorded'}
                </p>
                <div className="justify-self-end">
                  <ShareEntry
                    existing={{ position, units: row.holdingsDate ? row.units : '' }}
                    positions={exposure.positions}
                    today={asOf}
                    baseCurrency={currency}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">
          Shares are also included in your net worth, alongside cash, retirement and debts.
        </p>
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/exposure">
          View wealth
        </Link>
      </div>
    </section>
  );
}
