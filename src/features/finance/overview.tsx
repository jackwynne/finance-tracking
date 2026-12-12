import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconBuildingBank,
  IconChartLine,
  IconChevronRight,
  IconCreditCard,
  IconPigMoney,
  IconChevronDown,
} from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import type { FunctionReturnType } from 'convex/server';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { api } from '../../../convex/_generated/api';
import { nzDate } from './finance-ui';
import { Illustration } from './illustration';

export type WealthMonths = FunctionReturnType<typeof api.portfolio.wealthTrend>;
export type FlowMonths = FunctionReturnType<typeof api.spending.cashFlowTrend>;
type Report = { wealth: WealthMonths; flow: FlowMonths; currency: 'AUD' | 'NZD'; sample?: boolean };
const monthName = (to: string) => new Date(to).toLocaleString('en-AU', { timeZone: 'UTC', month: 'short' });
const compact = new Intl.NumberFormat('en-AU', { notation: 'compact', maximumFractionDigits: 2 });
const axis = { axisLine: false, tickLine: false, tick: { fill: '#5d6f63', fontSize: 12 }, tickMargin: 9 };
const chartMargin = { top: 10, left: 0, right: 15, bottom: 5 };
const colors = { income: '#20634e', expense: '#c85f35', retirement: '#bb8a30', debt: '#944350' };

function Details({
  to,
  children,
  search,
}: {
  to: '/exposure' | '/spending' | '/investments' | '/accounts' | '/imports' | '/updates';
  children: ReactNode;
  search?: { through: string; currency: 'AUD' | 'NZD' };
}) {
  return (
    <Link
      className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      to={to}
      search={search}
    >
      {children}
      <IconChevronRight className="size-4" />
    </Link>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <div className="space-y-1 rounded-lg bg-[#143d32] px-3 py-2 text-sm text-white shadow-md">{children}</div>;
}

function WealthChart({ rows, format }: { rows: WealthMonths; format: (value: number) => string }) {
  const points = rows.map((row) => {
    const amount = row.net === null ? null : Number(row.net);
    const partial = row.unknown > 0 || row.duplicate;
    return { ...row, amount, complete: partial ? null : amount, partial: partial ? amount : null };
  });
  const numbers = points.flatMap((point) => (point.amount === null ? [] : [point.amount]));
  const low = Math.min(...numbers),
    high = Math.max(...numbers);
  const minimumSpan = Math.max(1, Math.abs(high) * 0.06, Math.abs(low) * 0.06);
  const padding = Math.max(0, (minimumSpan - (high - low)) / 2);

  return (
    <ResponsiveContainer width="100%" height={225} minWidth={0}>
      <AreaChart data={points} margin={chartMargin} title="Recorded net worth by month">
        <defs>
          <linearGradient id="wealth-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#458369" stopOpacity={0.26} />
            <stop offset="100%" stopColor="#458369" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#d7ded2" strokeDasharray="3 4" />
        <XAxis {...axis} dataKey="to" tickFormatter={monthName} minTickGap={12} />
        <YAxis
          {...axis}
          width="auto"
          tickCount={4}
          domain={padding > 0 ? [low - padding, high + padding] : ['auto', 'auto']}
          tickFormatter={(value) => compact.format(value)}
        />
        <Tooltip
          isAnimationActive={false}
          content={({ label }) => {
            const point = points.find((item) => item.to === label);
            if (!point) return null;
            return (
              <Hint>
                <div>{nzDate(point.to)}</div>
                <strong>{point.amount === null ? 'No valuation' : format(point.amount)}</strong>
                {(point.unknown > 0 || point.duplicate) && <div>Partial valuation</div>}
                {point.oldest && point.oldest !== point.to && <div>Oldest value {nzDate(point.oldest)}</div>}
              </Hint>
            );
          }}
        />
        <Area
          dataKey="complete"
          type="monotone"
          baseValue="dataMin"
          fill="url(#wealth-fill)"
          stroke={colors.income}
          strokeWidth={3}
          isAnimationActive={false}
          dot={{ r: 3, fill: '#f9f8f2', strokeWidth: 2 }}
          activeDot={{ r: 5 }}
        />

        <Area
          dataKey="partial"
          type="monotone"
          stroke="none"
          fill="none"
          isAnimationActive={false}
          dot={{ r: 4, fill: '#cb8215', stroke: 'white', strokeWidth: 1 }}
          activeDot={{ r: 5 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function FlowChart({ rows, format }: { rows: FlowMonths; format: (value: number) => string }) {
  const bars = rows.map((row) => ({
    ...row,
    income: row.available ? Number(row.incomeMinor) / 100 : null,
    spending: row.available ? Number(row.spendingMinor) / 100 : null,
  }));
  return (
    <ResponsiveContainer width="100%" height={210} minWidth={0}>
      <BarChart data={bars} margin={chartMargin} barGap={3} barCategoryGap="22%" title="Income and spending by month">
        <CartesianGrid vertical={false} stroke="#d7ded2" strokeDasharray="3 4" />
        <XAxis {...axis} dataKey="to" tickFormatter={monthName} minTickGap={12} />
        <YAxis {...axis} width="auto" tickCount={4} tickFormatter={(value) => compact.format(value)} />
        <Tooltip
          cursor={{ fill: '#e9eade' }}
          isAnimationActive={false}
          content={({ label }) => {
            const bar = bars.find((item) => item.to === label);
            if (!bar || bar.income === null || bar.spending === null) return null;
            return (
              <Hint>
                <strong>Through {nzDate(bar.to)}</strong>
                <div>Income {format(bar.income)}</div>
                <div>Spending {format(bar.spending)}</div>
                {(!bar.covered || bar.missingFx > 0 || bar.truncated) && <div>Partial records</div>}
              </Hint>
            );
          }}
        />
        <Bar dataKey="income" fill={colors.income} radius={[2, 2, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        <Bar dataKey="spending" fill={colors.expense} radius={[2, 2, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const title = 'font-heading text-[1.55rem] leading-tight font-[480] tracking-[-.035em]';
const caption = 'text-[13px] leading-5 text-muted-foreground';

export function Overview({ wealth, flow, currency, sample = false }: Report) {
  const [range, setSpan] = useState(12);
  const span = Math.min(range, wealth.length);
  const activeRange = sample && range >= wealth.length ? 12 : range;
  const values = wealth.slice(-span);
  const cash = flow.slice(-span);
  const latest = values.at(-1);
  const current = cash.at(-1);
  const first = values[0];
  const formatter = new Intl.NumberFormat('en-AU', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
  const format = (amount: number) => formatter.format(amount);
  if (!latest || !current) return null;
  const search = { through: latest.to, currency };
  const delta =
    values.length > 1 &&
    first.net !== null &&
    latest.net !== null &&
    values.every((item) => item.net !== null && !item.unknown && !item.duplicate)
      ? Number(latest.net) - Number(first.net)
      : null;
  const breakdown = [
    { name: 'Cash', value: Number(latest.cash), color: colors.income, icon: IconBuildingBank },
    {
      name: 'Investments & other assets',
      value: Number(latest.investments),
      color: colors.expense,
      icon: IconChartLine,
    },
    { name: 'Retirement', value: Number(latest.retirement), color: colors.retirement, icon: IconPigMoney },
    { name: 'Debt', value: -Number(latest.debt) || 0, color: colors.debt, icon: IconCreditCard },
  ];
  const assets = breakdown.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  const recordedMonths = cash.filter((row) => row.available);
  const hasFlow = recordedMonths.length > 0 || cash.some((row) => row.hasRecords);
  const categories = current.categories;
  const max = Math.max(1, ...categories.map((row) => Math.abs(Number(row.amountMinor))));
  const hasCurrent = current.available;
  const missingFx = cash.reduce((sum, row) => sum + row.missingFx, 0);
  const observations = values.filter((item) => item.net !== null);
  const incomplete = observations.some((item) => item.unknown > 0 || item.duplicate) || latest.unknown > 0;
  const month = new Date(current.to).toLocaleString('en-AU', { month: 'long', timeZone: 'UTC' });
  const headline = (
    <div className="sound-copy">
      <h2 className="text-lg font-medium tracking-tight">
        Net worth <span className="ml-1 text-xs font-semibold tracking-wide">{currency}</span>
      </h2>
      {latest.net !== null ? (
        <>
          <p className="statement-value" aria-live="polite">
            {formatter
              .formatToParts(Number(latest.net))
              .map((part, index) =>
                part.type === 'decimal' || part.type === 'fraction' ? (
                  <small key={index}>{part.value}</small>
                ) : (
                  part.value
                ),
              )}
          </p>
          {delta !== null ? (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span
                className={
                  delta < 0
                    ? 'flex items-center font-semibold text-red-700'
                    : 'flex items-center font-semibold text-primary'
                }
              >
                {delta < 0 ? (
                  <IconArrowDownRight className="size-4" />
                ) : delta > 0 ? (
                  <IconArrowUpRight className="size-4" />
                ) : null}
                {format(Math.abs(delta))}
              </span>
              <span className="text-[#40574b]">since {nzDate(first.to)}</span>
            </div>
          ) : (
            <p className={caption}>
              {latest.unknown || latest.duplicate ? 'Partial total' : 'Recorded assets less debt'} through{' '}
              {nzDate(latest.to)}
            </p>
          )}
        </>
      ) : (
        <div className="mt-3 max-w-[22rem] space-y-3">
          <p className="font-heading text-3xl leading-tight tracking-tight">No valuation yet</p>
          <p className="text-sm text-[#40574b]">
            Add a balance or a holding dated by {nzDate(latest.to)} to see your net worth.
          </p>
          <div className="flex flex-wrap gap-4">
            <Details to="/accounts">Add balance</Details>
            <Details to="/investments">Add shares</Details>
          </div>
        </div>
      )}
    </div>
  );
  return (
    <div className="statement">
      <section aria-label="Wealth">
        {!sample && <div className="sound">{headline}</div>}
        <div className="statement-row">
          <div className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              {sample ? headline : <h2 className={title}>Net worth history</h2>}
              <div
                role="group"
                aria-label="Chart period"
                className="flex gap-1 rounded-full border bg-transparent p-0.5"
              >
                {[3, 6, 12].map((count) => (
                  <button
                    type="button"
                    key={count}
                    aria-pressed={activeRange === count}
                    aria-label={
                      count === 12 && sample && wealth.length < 12 ? 'All available months' : count + ' months'
                    }
                    disabled={sample && count !== 12 && count >= wealth.length}
                    onClick={() => setSpan(count)}
                    className="rounded-full px-2.5 py-1.5 disabled:opacity-40 text-xs font-semibold text-muted-foreground hover:bg-accent aria-pressed:bg-primary aria-pressed:text-white"
                  >
                    {count === 12 && sample && wealth.length < 12 ? 'All' : count + 'M'}
                  </button>
                ))}
              </div>
            </div>
            {sample && observations.length === 1 ? (
              <p className="mt-8 text-sm text-muted-foreground">Choose a later month to compare net worth over time.</p>
            ) : observations.length === 1 && latest.net !== null ? (
              <div className="mt-6 rounded-xl bg-muted p-5 text-sm">
                <p className="mb-2 font-medium">First monthly valuation</p>
                <p className="mb-3 text-muted-foreground">
                  Add a balance or holding from an earlier month to see how your net worth has changed.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Details to="/accounts">Add balance</Details>
                  <Details to="/investments">Add shares</Details>
                </div>
              </div>
            ) : observations.length ? (
              <div className="mt-5">
                <WealthChart rows={values} format={format} />
              </div>
            ) : (
              <div className="flex min-h-48 flex-col items-start justify-center gap-3">
                <Illustration name="wallet" className="w-24" />
                <p className="max-w-sm">
                  Your chart starts with a dated balance. Add an older statement to compare months.
                </p>
                <Details to="/imports">Import statements</Details>
              </div>
            )}
            {incomplete && (
              <p className="mt-2 text-sm text-amber-800">
                {latest.duplicate ? 'Possible duplicate accounts affect totals. ' : ''}
                {latest.unknown > 0
                  ? 'Missing a balance, price or exchange rate for ' + latest.unknown + ' records. '
                  : ''}
                {observations.length > 1 ? 'Amber points show partial totals. ' : ''}Missing values are excluded.{' '}
                <Details to="/exposure" search={search}>
                  Check wealth
                </Details>
              </p>
            )}
          </div>
          <div className="statement-aside">
            <div className="flex items-center justify-between gap-2">
              <h2 className={title}>Assets and debt</h2>
              {!sample && (
                <Details to="/exposure" search={search}>
                  Wealth
                </Details>
              )}
            </div>
            <p className={caption}>Through {nzDate(latest.to)}</p>
            {assets > 0 && (
              <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
                {breakdown
                  .filter((item) => item.value > 0)
                  .map((item) => (
                    <div key={item.name} style={{ backgroundColor: item.color, flex: item.value / assets }} />
                  ))}
              </div>
            )}
            <dl className="mt-3 divide-y">
              {breakdown.map(({ name, value, icon: Icon, color }) => (
                <div key={name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <dt className="flex items-center gap-2.5">
                    <span
                      className="grid size-8 place-items-center rounded-full"
                      style={{ backgroundColor: color + '14' }}
                    >
                      <Icon className="size-[19px]" style={{ color }} />
                    </span>
                    {name}
                  </dt>
                  <dd className="font-semibold">{latest.net === null ? 'Unavailable' : format(value)}</dd>
                </div>
              ))}
            </dl>
            {!sample && (
              <p className={caption}>
                {latest.oldest ? 'Oldest value ' + nzDate(latest.oldest) + '. ' : ''}Balances come from dated records.
                Transactions update cash flow separately.
              </p>
            )}
          </div>
        </div>
      </section>
      <section id="cash-flow" className="statement-row" aria-label="Monthly cash flow">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={title}>{month} cash flow</h2>
            {!sample && (
              <Details to="/spending" search={search}>
                Spending report
              </Details>
            )}
          </div>
          {hasFlow ? (
            <>
              <dl className="my-5 flex flex-wrap gap-x-7 gap-y-3 sm:gap-x-12">
                {[
                  { label: 'Income', value: current.incomeMinor, color: colors.income },
                  { label: 'Spending', value: current.spendingMinor, color: colors.expense },
                  { label: 'Net cash flow', value: current.incomeMinor - current.spendingMinor, color: null },
                ].map((item) => (
                  <div key={item.label}>
                    <dt className="flex items-center gap-2 text-[13px] text-muted-foreground">
                      {item.color && <span className="size-2.5 rounded-[3px]" style={{ background: item.color }} />}
                      {item.label}
                    </dt>
                    <dd className="mt-1 font-heading text-xl font-medium tracking-tight sm:text-[1.7rem]">
                      {hasCurrent
                        ? format(Number(item.value) / 100)
                        : current.hasRecords
                          ? 'Unavailable'
                          : 'No records'}
                    </dd>
                  </div>
                ))}
              </dl>
              {recordedMonths.length > 1 ? (
                <FlowChart rows={cash} format={format} />
              ) : recordedMonths.length === 1 && !sample ? (
                <div className="my-4 text-sm">
                  <p className="mb-2">Record another month to compare income and spending.</p>
                  <Details to="/imports">Import earlier statements</Details>
                </div>
              ) : null}
              <p className={caption}>
                Through {nzDate(current.to)}. Spending excludes transfers, investments and debt principal.
              </p>
              {cash.some((row) => !row.covered) && (
                <p className={caption}>Statements do not cover every day. Blank months may have missing records.</p>
              )}
            </>
          ) : (
            <div className="mt-6 space-y-3">
              <p>Record an income or expense, or import a bank statement.</p>
              <Details to="/imports">Import statements</Details>
            </div>
          )}
          {(missingFx > 0 || current.truncated) && (
            <p className="mt-2 text-sm text-amber-800">
              {current.truncated ? 'Read limit reached. Totals may be partial. ' : ''}
              {missingFx > 0 ? missingFx + ' entries excluded for missing rates. ' : ''}
              <Details to="/spending" search={search}>
                Check records
              </Details>
            </p>
          )}
        </div>
        <div className="statement-aside">
          <h2 className={title}>{month} spending</h2>
          <p className={caption}>By category, after refunds</p>
          {!categories.length && (
            <p className="mt-6 text-sm text-muted-foreground">
              {current.missingFx ? 'Some entries need an exchange rate.' : 'No spending recorded for ' + month + '.'}
            </p>
          )}
          <dl className="mt-5 space-y-4">
            {categories.map((row) => (
              <div key={row.name}>
                <div className="mb-1.5 flex justify-between gap-2 text-sm">
                  <dt>{row.name}</dt>
                  <dd className="font-semibold">{format(Number(row.amountMinor) / 100)}</dd>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: (Math.abs(Number(row.amountMinor)) / max) * 100 + '%',
                      background: row.amountMinor < 0n ? colors.income : colors.expense,
                    }}
                  />
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <details id="figures" className="group py-5 text-sm">
        <summary className="flex list-none items-center justify-between gap-2 font-heading text-xl font-medium tracking-tight">
          Monthly figures in {currency}
          <IconChevronDown className="size-5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-right whitespace-nowrap">
            <thead className="bg-muted text-[13px] text-muted-foreground">
              <tr>
                {['Through', 'Net worth', 'Income', 'Spending', 'Income less spending', 'Coverage'].map((name) => (
                  <th key={name} className="px-4 py-3 first:text-left">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cash.map((row, index) => {
                const value = values[index];
                const recorded = row.available;
                return (
                  <tr key={row.to} className="border-t">
                    <td className="px-4 py-3 text-left font-medium">{nzDate(row.to)}</td>
                    <td className="px-4 py-3">{value.net === null ? 'Unavailable' : format(Number(value.net))}</td>
                    {[row.incomeMinor, row.spendingMinor, row.incomeMinor - row.spendingMinor].map((amount, i) => (
                      <td className="px-4 py-3" key={i}>
                        {recorded ? format(Number(amount) / 100) : row.hasRecords ? 'Unavailable' : 'No records'}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      {value.unknown || value.duplicate ? 'Partial wealth. ' : ''}
                      {row.truncated || row.missingFx || !row.covered ? 'Partial cash flow' : 'Full statements'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
