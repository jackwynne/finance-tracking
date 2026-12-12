import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCalendar,
  IconFileUpload,
  IconRefresh,
  IconReportAnalytics,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useAction, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  EmptyState,
  formatMoney,
  NativeSelect,
  nzDate,
  PageHeading,
  reportingToday,
  showError,
} from '@/features/finance/finance-ui';
import { reportSearch } from '@/features/finance/report-search';

import { api } from '../../../convex/_generated/api';

export const Route = createFileRoute('/_authenticated/spending')({
  validateSearch: reportSearch.parse,
  component: Spending,
});

const monthName = new Intl.DateTimeFormat('en-NZ', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const monthShort = new Intl.DateTimeFormat('en-NZ', { month: 'short', timeZone: 'UTC' });
const tableMonth = new Intl.DateTimeFormat('en-NZ', { month: 'short', year: '2-digit', timeZone: 'UTC' });

function Spending() {
  const profile = useQuery(api.profiles.current, {});
  const timezone = profile?.timezone ?? 'Pacific/Auckland';
  const report = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = reportingToday(timezone);
  const month = report.through?.slice(0, 7) ?? today.slice(0, 7);
  const currency = report.currency ?? (profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD');
  const refreshRates = useAction(api.fxActions.refresh);
  const [refreshing, setRefreshing] = useState(false);
  const from = month + '-01';
  const to = report.through ?? today;
  const data = useQuery(api.spending.summary, { from, to, currency });

  function changeMonth(next: string) {
    if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(next) || next > today.slice(0, 7)) return;
    const target =
      next === today.slice(0, 7)
        ? today
        : new Date(Date.UTC(Number(next.slice(0, 4)), Number(next.slice(5, 7)), 0)).toISOString().slice(0, 10);
    void navigate({ search: { through: target, currency: report.currency }, replace: true, resetScroll: false });
  }

  return (
    <>
      <PageHeading
        title="Spending"
        description="See where your money went, then compare spending across months and categories."
        action={
          <Link to="/transactions" search={{ month }} className={buttonVariants({ variant: 'outline' })}>
            <IconReportAnalytics /> View transactions
          </Link>
        }
      />
      <section
        aria-label="Spending report options"
        className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border bg-card px-4 py-4 sm:px-6"
      >
        <label className="grid min-w-0 flex-[1_1_10rem] gap-1 text-xs font-medium sm:max-w-48">
          Month
          <Input
            aria-label="Spending month"
            className="h-9 min-w-0"
            type="month"
            value={month}
            min="1000-01"
            max={today.slice(0, 7)}
            onChange={(event) => changeMonth(event.target.value)}
          />
        </label>
        <label className="grid flex-[1_1_6rem] gap-1 text-xs font-medium sm:max-w-32">
          Report currency
          <NativeSelect
            aria-label="Report currency"
            className="h-9"
            value={currency}
            onChange={(event) => {
              const changed = event.target.value === 'AUD' ? 'AUD' : 'NZD';
              void navigate({
                search: { through: report.through, currency: changed },
                replace: true,
                resetScroll: false,
              });
            }}
          >
            <option>NZD</option>
            <option>AUD</option>
          </NativeSelect>
        </label>
        <p className="mr-auto flex items-center gap-2 pb-2 text-xs text-muted-foreground">
          <IconCalendar size={16} aria-hidden="true" /> Through {nzDate(to)}
        </p>
        <Button
          disabled={refreshing}
          variant="ghost"
          className="h-9"
          onClick={() => {
            setRefreshing(true);
            void refreshRates({ from, to })
              .then((result) => toast.success(`Refreshed ${result.stored / 2} published daily rates.`))
              .catch(showError)
              .finally(() => setRefreshing(false));
          }}
        >
          <IconRefresh className={refreshing ? 'motion-safe:animate-spin' : ''} />
          {refreshing ? 'Refreshing rates…' : 'Refresh exchange rates'}
        </Button>
      </section>
      {data ? (
        <>
          <MonthStatement data={data} currency={currency} />
          <AnnualSpending through={to} currency={currency} />
          <ReportSources data={data} />
        </>
      ) : (
        <p role="status" className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          Loading spending report…
        </p>
      )}
    </>
  );
}

type SpendingSummary = FunctionReturnType<typeof api.spending.summary>;

function MonthStatement({ data, currency }: { data: SpendingSummary; currency: 'NZD' | 'AUD' }) {
  const { current, comparison, coverageIncomplete } = data;
  const highest = Math.max(1, ...current.categories.map((item) => Math.abs(Number(item.amountMinor))));
  const format = (value: bigint) => formatMoney(value, currency);
  const incomplete = !current.complete || !comparison.complete || coverageIncomplete;
  if (!current.rowCount && !comparison.rowCount && !current.truncated && !comparison.truncated) {
    return (
      <section className="mb-6 grid justify-items-center rounded-2xl border bg-card p-5">
        <EmptyState
          title={'No activity for ' + monthName.format(new Date(current.to))}
          art="wallet"
          detail="Select a different month, add a transaction or import a statement to see the breakdown."
        />
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            to="/transactions"
            search={{ month: current.to.slice(0, 7) }}
            className={buttonVariants({ variant: 'outline' })}
          >
            Transactions
          </Link>
          <Link to="/imports" className={buttonVariants()}>
            <IconFileUpload />
            Import a statement
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section aria-labelledby="month-statement" className="mb-8 overflow-hidden rounded-xl border bg-card">
      <div className="grid lg:grid-cols-[minmax(17rem,0.75fr)_minmax(0,1.25fr)]">
        <div className="bg-[#214d40] px-5 py-6 text-[#fffdf1] sm:px-7 sm:py-7">
          <h2 id="month-statement" className="font-heading text-xl font-medium">
            {monthName.format(new Date(current.to))}
          </h2>
          <dl className="mt-7">
            <dt className="flex items-center gap-1.5 text-sm text-[#fffdf1]/85">
              <IconArrowUpRight size={16} aria-hidden="true" /> Recorded spending
            </dt>
            <dd className="mt-1 break-words font-heading text-[clamp(2rem,5vw,3.15rem)] leading-tight tabular-nums">
              {current.rowCount > 0 ? format(current.spendingMinor) : 'No activity'}
            </dd>
            <dt className="mt-3 text-xs leading-relaxed text-[#fffdf1]/75">Previous comparable period</dt>
            <dd className="text-sm">
              {comparison.rowCount > 0 ? format(comparison.spendingMinor) : 'No activity'}
              <span className="mt-0.5 block text-xs text-[#fffdf1]/75">
                {nzDate(comparison.from)} to {nzDate(comparison.to)}
              </span>
            </dd>
          </dl>
          <dl className="mt-6 border-t border-white/25 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-sm">
                <IconArrowDownLeft size={16} aria-hidden="true" /> Recorded income
              </dt>
              <dd className="font-heading text-xl tabular-nums">
                {current.rowCount > 0 ? format(current.incomeMinor) : 'No activity'}
              </dd>
            </div>
            {current.transfers > 0 && (
              <div className="mt-1.5 text-xs text-[#fffdf1]/75">
                {current.transfers} confirmed transfer movements excluded
              </div>
            )}
          </dl>
        </div>
        <div className="px-5 py-6 sm:px-7 sm:py-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-heading text-xl font-medium">Spending by category</h3>
            {current.unclassifiedCount > 0 && (
              <span className="rounded-full bg-[#f4e5d4] px-2.5 py-1 text-xs font-medium text-[#713f2a]">
                {current.unclassifiedCount} uncategorised
              </span>
            )}
          </div>
          {current.categories.length > 0 ? (
            <ol className="mt-5 space-y-4">
              {current.categories.map((category) => (
                <li key={category.name}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      {category.name} <span className="ml-1 text-xs text-muted-foreground">({category.count})</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{format(category.amountMinor)}</span>
                  </div>
                  <div aria-hidden="true" className="h-2 overflow-hidden rounded-sm bg-muted">
                    <div
                      className={`h-full rounded-sm ${category.amountMinor < 0n ? 'bg-primary' : 'bg-[#b05632]'}`}
                      style={{ width: `${(Math.abs(Number(category.amountMinor)) / highest) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <>
              <EmptyState
                title="No recorded spending"
                art="wallet"
                detail="Choose another month or import a statement for this period."
              />
              <div className="flex justify-center">
                <Link to="/imports" className={buttonVariants({ variant: 'outline' })}>
                  <IconFileUpload /> Import a statement
                </Link>
              </div>
            </>
          )}
          {current.categories.length > 0 && (
            <p className="mt-5 text-xs text-muted-foreground">Refunds reduce spending in the month they post.</p>
          )}
        </div>
      </div>
      {incomplete && (
        <aside
          aria-label="Incomplete report"
          className="border-t border-[#deceb2] bg-[#faf0dd] px-5 py-4 text-sm leading-relaxed text-[#683f23] sm:px-7"
        >
          <p className="font-semibold">These totals are partial</p>
          {(current.truncated || comparison.truncated) && (
            <p>A period reached the read limit. Check a complete transaction export before relying on these totals.</p>
          )}
          {current.missingFx.map((item) => (
            <p key={item.currency}>
              {item.count} {item.currency} transactions have no supported exchange rate.
            </p>
          ))}
          {coverageIncomplete && (
            <a href="#report-sources" className="underline underline-offset-2">
              Check the statement dates and gaps
            </a>
          )}
        </aside>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-t bg-muted/30 px-5 py-4 sm:px-7">
        <div>
          <h3 className="font-heading text-base font-medium">Other movements</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Interest and bank fees stay in spending. Confirm suggested transfers to exclude them.
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <div>
            <dt className="text-xs text-muted-foreground">Investment contributions</dt>
            <dd className="mt-0.5 text-sm font-medium">{format(current.investmentMinor)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Debt principal</dt>
            <dd className="mt-0.5 text-sm font-medium">{format(current.debtPrincipalMinor)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function AnnualSpending({ through, currency }: { through: string; currency: 'NZD' | 'AUD' }) {
  const trend = useQuery(api.spending.cashFlowTrend, { through, currency });
  if (!trend)
    return (
      <p className="mb-6 text-sm text-muted-foreground" role="status">
        Loading spending history…
      </p>
    );
  const categories = [...new Set(trend.flatMap((row) => row.categories.map((category) => category.name)))];
  const amounts = trend.filter((row) => row.available).map((row) => Number(row.spendingMinor));
  const peak = Math.max(0, ...amounts);
  const floor = Math.min(0, ...amounts);
  const span = Math.max(1, peak - floor);
  const baseline = peak === 0 && floor === 0 ? 100 : (peak / span) * 100;
  const format = new Intl.NumberFormat('en-NZ', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const hasMissingTotals = trend.some((row) => row.truncated || row.missingFx);
  if (!hasMissingTotals && !trend.some((row) => row.available || row.hasRecords)) return null;

  return (
    <section aria-labelledby="annual-spending" className="mb-8 rounded-xl border bg-card">
      <div className="px-5 pt-6 sm:px-7">
        <h2 id="annual-spending" className="font-heading text-2xl font-medium">
          Spending over 12 months
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Amounts in {currency} through {nzDate(through)}.
        </p>
      </div>
      {trend.some((row) => row.available) ? (
        <>
          <div className="px-5 sm:px-7">
            <ol aria-label="Monthly spending totals" className="mt-5 grid grid-cols-12 gap-1.5 pb-4 md:gap-4">
              {trend.map((row, index) => {
                const amount = row.spendingMinor;
                const partial = row.truncated || row.missingFx > 0 || !row.covered;
                const description =
                  monthName.format(new Date(row.to)) +
                  (row.available ? ', ' + formatMoney(amount, currency) : ', no available total') +
                  (partial ? ', incomplete' : '');
                return (
                  <li key={row.to} title={description} className="text-center">
                    <span className="sr-only">{description}</span>
                    <div aria-hidden="true" className="relative h-28">
                      <div
                        className="absolute inset-x-0 border-t border-border"
                        style={{ top: `clamp(1px, ${baseline}%, calc(100% - 1px))` }}
                      />
                      {row.available ? (
                        <div
                          className={`absolute inset-x-0 mx-auto max-w-12 ${amount < 0n ? 'rounded-b-sm bg-[#53775a]' : row.to === through ? 'rounded-t-sm bg-[#a4512e]' : 'rounded-t-sm bg-[#cc865e]'} ${partial ? 'outline-1 -outline-offset-1 outline-dashed outline-[#673d27]' : ''}`}
                          style={{
                            top:
                              amount < 0n
                                ? `${baseline}%`
                                : amount === 0n
                                  ? `clamp(0px, calc(${baseline}% - 2px), calc(100% - 2px))`
                                  : `${((peak - Number(amount)) / span) * 100}%`,
                            height: `max(2px, ${(Math.abs(Number(amount)) / span) * 100}%)`,
                          }}
                        />
                      ) : (
                        <span
                          className="absolute inset-x-0 -translate-y-1/2 text-muted-foreground"
                          style={{ top: `${baseline}%` }}
                        >
                          ·
                        </span>
                      )}
                    </div>
                    <div
                      aria-hidden="true"
                      className={`mt-2 text-[10px] sm:text-xs ${index % 2 === 1 && index !== trend.length - 1 ? 'invisible min-[450px]:visible' : ''}`}
                    >
                      {monthShort.format(new Date(row.to))}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
          <p className="px-5 pb-5 text-xs text-muted-foreground sm:px-7">
            Bars below the line show months where refunds exceeded spending. Dashed bars mark partial totals. A dot
            marks a month without an available total.
          </p>
          <details className="border-t px-5 py-4 sm:px-7">
            <summary className="w-fit cursor-pointer font-medium text-primary">Monthly amounts by category</summary>
            <p className="mt-3 text-xs text-muted-foreground">
              Darker cells show higher spending within each category. An asterisk marks an incomplete month.
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-separate border-spacing-1 text-right text-xs whitespace-nowrap">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-card py-2 text-left" scope="col">
                      Category
                    </th>
                    {trend.map((row) => (
                      <th scope="col" className="min-w-20 p-2" key={row.to}>
                        {tableMonth.format(new Date(row.to))}
                        {row.truncated || row.missingFx || !row.covered ? ' *' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...categories, null].map((name) => {
                    const values = trend.map((row) =>
                      name === null
                        ? row.spendingMinor
                        : (row.categories.find((item) => item.name === name)?.amountMinor ?? 0n),
                    );
                    const high = Math.max(1, ...values.map((amount) => Number(amount)));
                    return (
                      <tr key={name ?? 'total'} className={name === null ? 'font-bold' : ''}>
                        <th
                          scope="row"
                          className="sticky left-0 max-w-36 bg-card py-2 pr-3 text-left whitespace-normal"
                        >
                          {name ?? 'Total'}
                        </th>
                        {trend.map((row, index) => (
                          <td
                            key={row.to}
                            className="rounded-sm px-2 py-2.5 tabular-nums"
                            style={{
                              backgroundColor:
                                row.available && values[index] > 0n
                                  ? `rgb(177 94 52 / ${(Number(values[index]) / high) * 0.25})`
                                  : undefined,
                            }}
                          >
                            {row.available ? format.format(Number(values[index]) / 100) : 'N/A'}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <EmptyState
          title="No spending history for these 12 months"
          art="market"
          detail="Import older statements to compare spending across months."
        />
      )}
      {hasMissingTotals && (
        <div className="border-t px-5 py-4 text-xs text-muted-foreground sm:px-7">
          {trend.some((row) => row.truncated) && (
            <p>The annual report reached a read limit. Open individual months before comparing totals.</p>
          )}
          {trend.some((row) => row.missingFx) && (
            <p>Some entries lack exchange rates. Choose the affected month and refresh its rates.</p>
          )}
        </div>
      )}
    </section>
  );
}

function ReportSources({ data }: { data: SpendingSummary }) {
  return (
    <section id="report-sources" aria-labelledby="report-sources-heading" className="scroll-mt-20 xl:scroll-mt-6">
      <h2 id="report-sources-heading" className="font-heading text-2xl font-medium">
        Statement coverage
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Check which dates are covered before comparing this month with the previous one.
      </p>
      {data.coverage.length === 0 ? (
        <div className="rounded-xl border bg-card px-5 py-6">
          <p className="mb-3 text-sm">No accounts with statement coverage.</p>
          <Link to="/imports" className={buttonVariants({ variant: 'outline' })}>
            Import a statement
          </Link>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {data.coverage.map((account) => {
            const gaps = account.currentGaps.length > 0 || account.comparisonGaps.length > 0;
            return (
              <li className="px-5 py-4 sm:px-7" key={account.id}>
                <details>
                  <summary className="cursor-pointer text-sm font-medium">
                    {account.name} <span className="pl-2 text-xs text-muted-foreground">{account.currency}</span>
                    <span
                      className={`ml-2 rounded-full px-2 py-1 text-xs ${gaps ? 'bg-[#faf0dd] text-[#683f23]' : 'bg-muted text-muted-foreground'}`}
                    >
                      {gaps ? 'Missing dates' : 'Covered'}
                    </span>
                  </summary>
                  <div className="mt-3 grid gap-3 pl-4 text-sm sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-medium">Imported dates</p>
                      {account.ranges.length ? (
                        account.ranges.map((range, index) => (
                          <p key={`${range.source}-${index}`} className="text-muted-foreground">
                            {nzDate(range.from)} to {nzDate(range.to)} ({range.source})
                          </p>
                        ))
                      ) : (
                        <p className="text-muted-foreground">No committed statements.</p>
                      )}
                    </div>
                    {gaps && (
                      <div>
                        {account.currentGaps.length > 0 && (
                          <p>
                            Missing this period:{' '}
                            {account.currentGaps.map((gap) => `${nzDate(gap.from)} to ${nzDate(gap.to)}`).join(', ')}
                          </p>
                        )}
                        {account.comparisonGaps.length > 0 && (
                          <p>
                            Missing in comparison:{' '}
                            {account.comparisonGaps.map((gap) => `${nzDate(gap.from)} to ${nzDate(gap.to)}`).join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      <details className="mt-4 rounded-xl border bg-card px-5 py-4 text-sm sm:px-7">
        <summary className="cursor-pointer font-medium">Exchange rates</summary>
        <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">
          Koru uses daily ECB reference rates from Frankfurter. For each transaction it uses the latest published rate
          on or before the posting date, up to seven days old. {data.current.fallbackRateCount} transactions used an
          earlier rate. Missing rates stay outside converted totals.
        </p>
        {data.current.usedRates.length > 0 && (
          <ul className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
            {data.current.usedRates.map((rate) => (
              <li key={`${rate.from}-${rate.date}`}>
                {rate.from} to {rate.to}, {nzDate(rate.date)} ({rate.source})
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}
