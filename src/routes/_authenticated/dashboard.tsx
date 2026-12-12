import { IconFileUpload, IconArrowUpRight } from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from 'convex/react';

import { buttonVariants } from '@/components/ui/button';
import { CashEntryButton } from '@/features/finance/cash-entry';
import { NativeSelect, reportingToday } from '@/features/finance/finance-ui';
import { Illustration } from '@/features/finance/illustration';
import { Overview } from '@/features/finance/overview';
import { reportSearch } from '@/features/finance/report-search';

import { api } from '../../../convex/_generated/api';

export const Route = createFileRoute('/_authenticated/dashboard')({
  validateSearch: reportSearch.parse,
  component: Dashboard,
});

function Dashboard() {
  const profile = useQuery(api.profiles.current);
  const today = reportingToday(profile?.timezone);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const month =
    search.through && search.through <= today && search.through >= '1901-01-01'
      ? search.through.slice(0, 7)
      : today.slice(0, 7);
  const currency = search.currency ?? (profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD');
  const through =
    month === today.slice(0, 7)
      ? today
      : new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const wealth = useQuery(api.portfolio.wealthTrend, { through, currency });
  const flow = useQuery(api.spending.cashFlowTrend, { through, currency });
  const noHistory =
    wealth?.every((row) => row.net === null && !row.unknown && !row.duplicate) &&
    flow?.every((row) => !row.hasRecords && !row.available && !row.truncated && !row.missingFx);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 sm:mb-6">
        <h1 className="font-heading text-[clamp(2rem,3vw,2.65rem)] leading-[1.12] font-[490] tracking-[-.045em]">
          Overview
        </h1>
        <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <input
            type="month"
            aria-label="Through month"
            className="h-10 min-w-0 w-full sm:w-44 rounded-lg border border-input bg-card px-2.5 text-sm"
            min="1901-01"
            max={today.slice(0, 7)}
            value={month}
            onChange={(event) => {
              const value = event.target.value;
              if (/^\d{4}-\d{2}$/.test(value) && value >= '1901-01' && value <= today.slice(0, 7))
                void navigate({ search: { ...search, through: value + '-01' }, replace: true, resetScroll: false });
            }}
          />
          <NativeSelect
            aria-label="Display currency"
            className="h-10"
            value={currency}
            onChange={(event) =>
              void navigate({
                search: { ...search, currency: event.target.value === 'AUD' ? 'AUD' : 'NZD' },
                replace: true,
                resetScroll: false,
              })
            }
          >
            <option>NZD</option>
            <option>AUD</option>
          </NativeSelect>
          <CashEntryButton className="h-10 px-3 sm:order-last sm:px-4" />
          <Link to="/imports" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            <IconFileUpload />
            Import
          </Link>
        </div>
      </div>
      {noHistory ? (
        <StartLedger />
      ) : wealth && flow ? (
        <Overview wealth={wealth} flow={flow} currency={currency} />
      ) : (
        <div role="status" className="sound">
          <p className="sound-copy font-heading text-xl">Loading monthly figures…</p>
        </div>
      )}
    </>
  );
}

function StartLedger() {
  const tasks = [
    {
      art: 'wallet',
      name: 'Record a balance',
      description: 'Add a bank account and a dated balance to start tracking net worth.',
      to: '/accounts',
    },
    {
      art: 'folder',
      name: 'Import transactions',
      description: 'Bring in a bank statement to see income and spending by month.',
      to: '/imports',
    },
    {
      art: 'mountain',
      name: 'Add your shares',
      description: 'Record the units and value of a holding from your latest statement.',
      to: '/investments',
    },
  ] as const;
  return (
    <section>
      <div className="sound">
        <div className="sound-copy space-y-3">
          <h2 className="font-heading text-4xl tracking-tight sm:text-[2.6rem]">Start your ledger</h2>
          <p className="max-w-[21rem] text-sm leading-relaxed">
            There are no records for this period. Choose a different month or add a balance, statement or holding.
          </p>
          <Link
            to="/setup"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Read the setup guide <IconArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {tasks.map((task) => (
          <Link
            key={task.to}
            to={task.to}
            className="group rounded-2xl border bg-card p-5 transition-colors hover:border-primary/60 sm:p-6"
          >
            <Illustration name={task.art} className="mb-5 w-28" />
            <h3 className="flex items-center justify-between gap-2 font-heading text-xl font-medium tracking-tight">
              {task.name}
              <IconArrowUpRight className="size-5 shrink-0 text-primary" />
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{task.description}</p>
          </Link>
        ))}
      </div>
      <Link
        to="/updates"
        className="mt-5 flex items-center gap-4 rounded-xl border bg-[#e8eddf] px-5 py-4 hover:border-primary/60"
      >
        <Illustration name="letter" className="hidden w-20 sm:block" />
        <div>
          <h3 className="font-heading text-xl font-medium tracking-tight">Working with an agent?</h3>
          <p className="mt-1 text-sm">Prepare a review file or connect ChatGPT to draft updates.</p>
        </div>
        <IconArrowUpRight className="ml-auto size-5 shrink-0" />
      </Link>
    </section>
  );
}
