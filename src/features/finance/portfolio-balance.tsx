import { IconArrowDownRight, IconBuildingBank, IconChevronDown, IconPigMoney } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import type { FunctionReturnType } from 'convex/server';

import { buttonVariants } from '@/components/ui/button';

import type { api } from '../../../convex/_generated/api';
import { exposureMoney, exposurePercent } from './exposure-format';
import { nzDate } from './finance-ui';
import { Illustration } from './illustration';

type Summary = FunctionReturnType<typeof api.portfolio.getExposure>;
type Row = Summary['rows'][number];

export function PortfolioBalance({
  summary,
  currency,
  asOf,
  filtered,
}: {
  summary: Summary;
  currency: string;
  asOf: string;
  filtered: boolean;
}) {
  if (!summary.rows.length) return null;
  const hasValues = summary.rows.some((row) => row.value !== null);
  const retirement = Number(summary.retirementValue);
  const accessible = Number(summary.accessibleValue);
  const positiveMix = accessible >= 0 && retirement >= 0 && retirement + accessible > 0;
  const retirementShare = positiveMix ? (retirement / (retirement + accessible)) * 100 : 0;
  const formatted = (value: string) => (hasValues ? exposureMoney(value, currency) : 'Unavailable');

  return (
    <section
      aria-labelledby="net-value"
      className="relative isolate overflow-hidden rounded-xl bg-[#173f34] p-5 text-[#f7f8ec] sm:p-7 lg:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-72 -z-10 size-[38rem] rounded-full border border-white/12 ring-1 ring-white/8 ring-offset-24 ring-offset-transparent"
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0">
          <p className="text-sm text-[#d1e0ce]">Valuation as of {nzDate(asOf)}</p>
          <h2 id="net-value" className="mt-3 text-sm font-medium text-[#e4ecde]">
            {filtered ? 'Net value of selected assets' : 'Net recorded wealth'}
          </h2>
          <p className="mt-1 font-heading text-[clamp(1.55rem,5.2vw,3.65rem)] leading-tight tracking-[-.04em] wrap-anywhere">
            {formatted(summary.net)}
          </p>
          <div className="mt-5 flex flex-wrap items-start gap-x-7 gap-y-3 border-t border-white/25 pt-4">
            <div>
              <p className="text-xs text-[#d1e0ce]">Recorded assets</p>
              <p className="mt-1 text-sm font-semibold">{formatted(summary.gross)}</p>
            </div>
            <div>
              <p className="text-xs text-[#d1e0ce]">Less debt</p>
              <p className="mt-1 text-sm font-semibold">{formatted(summary.debt)}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 border-t border-white/25 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <h3 className="font-heading text-xl">Asset mix</h3>
          <p className="mt-1 text-xs text-[#d1e0ce]">Recorded assets before debts</p>
          {positiveMix && (
            <div className="mt-4 flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">
              <span className="bg-[#aac39e]" style={{ flexBasis: 100 - retirementShare + '%' }} />
              <span className="bg-[#e4b870]" style={{ flexBasis: retirementShare + '%' }} />
            </div>
          )}
          <dl className="mt-3 divide-y divide-white/20 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
              <dt className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#aac39e]" />
                Outside retirement
              </dt>
              <dd className="font-semibold">{formatted(summary.accessibleValue)}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
              <dt className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#e4b870]" />
                Retirement savings
              </dt>
              <dd className="font-semibold">{formatted(summary.retirementValue)}</dd>
            </div>
          </dl>
          {positiveMix && (
            <p className="mt-2 text-xs text-[#d1e0ce]">
              {exposurePercent(String(retirementShare))} of valued assets are in retirement savings. Other assets may
              also have withdrawal limits.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function PortfolioAssetRegister({
  rows,
  currency,
  asOf,
}: {
  rows: Summary['rows'];
  currency: string;
  asOf: string;
}) {
  const groups = [
    { title: 'Outside retirement', rows: rows.filter((row) => !row.retirement && !row.debt), icon: IconBuildingBank },
    { title: 'Retirement savings', rows: rows.filter((row) => row.retirement && !row.debt), icon: IconPigMoney },
    { title: 'Debts', rows: rows.filter((row) => row.debt), icon: IconArrowDownRight },
  ];

  return (
    <section aria-labelledby="wealth-register" className="overflow-hidden rounded-xl border bg-card">
      <div className="border-b p-4 sm:px-6">
        <h2 id="wealth-register" className="font-heading text-2xl">
          Assets and debts
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Open a record to see its valuation dates and source.</p>
      </div>
      {rows.length === 0 ? (
        <div className="grid justify-items-start gap-3 p-6 sm:p-8">
          <Illustration name="mountain" className="w-32" />
          <p className="font-heading text-lg">No records in this view</p>
          <p className="text-sm text-muted-foreground">
            Change your filters or add a dated balance or holding. Add other assets in Assets and rates.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link className={buttonVariants({ variant: 'outline' })} to="/accounts">
              Accounts
            </Link>
            <Link className={buttonVariants({ variant: 'outline' })} to="/investments">
              Shares
            </Link>
          </div>
        </div>
      ) : (
        groups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="flex items-center gap-2 border-b bg-muted/65 px-4 py-2 text-sm font-semibold sm:px-6">
                <group.icon className="size-4 text-primary" aria-hidden="true" /> {group.title}
              </h3>
              <div className="divide-y">
                {group.rows.map((row) => (
                  <AssetRow key={row.id} row={row} currency={currency} asOf={asOf} />
                ))}
              </div>
            </section>
          ))
      )}
    </section>
  );
}

function AssetRow({ row, currency, asOf }: { row: Row; currency: string; asOf: string }) {
  const needsRate = row.currency !== currency;
  const stale = row.date && (Date.parse(asOf) - Date.parse(row.date)) / 86400000 > 90;
  return (
    <details className="group border-b last:border-b-0">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 px-4 py-3.5 hover:bg-muted/45 group-open:bg-muted/45 sm:gap-x-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <p className="font-semibold wrap-anywhere">{row.name}</p>
          {row.accountIdentity && (
            <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">{row.accountIdentity}</p>
          )}
          {row.potentialDuplicate && <p className="text-xs text-amber-800">Possible duplicate</p>}
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold">{exposureMoney(row.value, currency)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{row.date ? nzDate(row.date) : 'Valuation needed'}</p>
        </div>
        <IconChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t bg-muted/25 px-4 py-4 text-sm sm:px-6">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Original value</dt>
            <dd className="mt-1 font-medium">{exposureMoney(row.nativeValue, row.currency)}</dd>
          </div>
          {row.units && (
            <div>
              <dt className="text-xs text-muted-foreground">Units held</dt>
              <dd className="mt-1 font-medium">{row.units}</dd>
              {row.holdingsDate && <dd className="text-xs text-muted-foreground">{nzDate(row.holdingsDate)}</dd>}
            </div>
          )}
          {needsRate && (
            <div>
              <dt className="text-xs text-muted-foreground">Exchange rate date</dt>
              <dd className="mt-1 font-medium">{row.fxDate ? nzDate(row.fxDate) : 'Unavailable'}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">Source</dt>
            <dd className="mt-1 font-medium wrap-anywhere">{row.source}</dd>
            {row.sourceIdentity && (
              <dd className="text-xs text-muted-foreground">Source identity {row.sourceIdentity.slice(-12)}</dd>
            )}
          </div>
        </dl>
        {row.futureBalanceDate && (
          <p className="text-xs text-amber-800">
            Balance dated {nzDate(row.futureBalanceDate)} comes after this report.
          </p>
        )}
        {stale && <p className="text-xs text-amber-800">The valuation is more than 90 days old.</p>}
      </div>
    </details>
  );
}
