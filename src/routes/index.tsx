import { IconArrowUpRight, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { getAuth } from '@workos/authkit-tanstack-react-start';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { Brand } from '@/features/finance/brand';
import { NativeSelect } from '@/features/finance/finance-ui';
import { Overview } from '@/features/finance/overview';
import type { FlowMonths, WealthMonths } from '@/features/finance/overview';

import { reportMonths } from '../../convex/lib/months';

export const Route = createFileRoute('/')({
  component: Welcome,
  loader: async () => {
    const { user } = await getAuth();
    if (user) throw redirect({ to: '/dashboard' });
  },
});

const months = reportMonths('2026-10-31');
const portfolio = [128350, 130240, 129780, 132510, 136820, 137120, 134810, 138160, 139020, 142880, 141350, 145280];
const spending = [3760, 4580, 3280, 3180, 3610, 4130, 3020, 3850, 4410, 3920, 3640, 3420];
const income = [6400, 6850, 6400, 6400, 6900, 6400, 6500, 6750, 6500, 6550, 6500, 6920];

const wealth: WealthMonths = months.map(({ to }, index) => {
  const cash = 22420 + index * 400,
    retirement = 30620 + index * 300,
    debt = 4400 - index * 200;
  return {
    to,
    net: String(portfolio[index]),
    cash: String(cash),
    investments: String(portfolio[index] - cash - retirement + debt),
    retirement: String(retirement),
    debt: String(debt),
    unknown: 0,
    oldest: to,
    duplicate: false,
  };
});
const flow: FlowMonths = months.map(({ to }, index) => {
  const groceries = 715 + ((index % 4) - 3) * 25;
  const dining = 470 + ((index % 3) - 2) * 40;
  const transport = 385 + ((index % 5) - 1) * 20;
  const other = spending[index] - 1640 - groceries - dining - transport;
  return {
    to,
    hasRecords: true,
    available: true,
    covered: true,
    truncated: false,
    missingFx: 0,
    incomeMinor: BigInt(income[index] * 100),
    spendingMinor: BigInt(spending[index] * 100),
    categories: [
      { name: 'Housing & bills', amountMinor: 164000n, count: 4 },
      { name: 'Groceries', amountMinor: BigInt(groceries * 100), count: 9 },
      { name: 'Dining', amountMinor: BigInt(dining * 100), count: 8 },
      { name: 'Transport', amountMinor: BigInt(transport * 100), count: 6 },
      { name: 'Other', amountMinor: BigInt(other * 100), count: 4 },
    ],
  };
});

function Welcome() {
  const [end, setEnd] = useState(months.length);
  const monthLabel = new Intl.DateTimeFormat('en-NZ', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="welcome min-h-screen">
      <header className="koru-mast">
        <div className="mx-auto flex h-[76px] max-w-[1344px] items-center justify-between px-4 sm:px-8 lg:px-12">
          <Brand />
          <nav aria-label="Statement" className="hidden gap-9 text-sm font-medium md:flex">
            <a href="#wealth">Net worth</a>
            <a href="#cash-flow">Cash flow</a>
            <a
              href="#figures"
              onClick={() => {
                const table = document.querySelector('details#figures');
                if (table instanceof HTMLDetailsElement) table.open = true;
              }}
            >
              Monthly figures
            </a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <a className={buttonVariants({ variant: 'ghost', size: 'lg' })} href="/sign-in">
              Sign in
            </a>
            <a
              className={buttonVariants({ size: 'lg', className: 'sm:px-4 max-[365px]:text-xs max-[365px]:px-2' })}
              href="/sign-up"
            >
              Create account
            </a>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1344px] px-4 pt-5 pb-12 sm:px-8 sm:pt-7 lg:px-12">
        <div className="sound introduction">
          <div className="sound-copy">
            <h1 className="font-heading font-[460] tracking-[-.052em]">
              A ledger for life
              <br /> across the Tasman.
            </h1>
            <p className="mt-4 max-w-[26rem] text-pretty text-[0.975rem] leading-relaxed">
              Track spending, shares and net worth in AUD and NZD. Have your agent draft updates, then approve the
              changes yourself.
            </p>
            <a
              href="/sign-in"
              className="mt-5 inline-flex items-center gap-1.5 border-b border-primary pb-0.5 text-sm font-bold text-primary"
            >
              Open my ledger <IconArrowUpRight className="size-4" />
            </a>
          </div>
        </div>
        <div
          id="wealth"
          className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#bac6b7] pb-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2 rounded-full bg-[#bf6137]" />
            Sample statement
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous month"
              className="grid size-9 place-items-center rounded-full hover:bg-accent disabled:opacity-30"
              disabled={end === 1}
              onClick={() => setEnd(end - 1)}
            >
              <IconChevronLeft size={18} />
            </button>
            <NativeSelect
              aria-label="Sample month"
              className="bg-transparent font-medium"
              value={end}
              onChange={(event) => setEnd(Number(event.target.value))}
            >
              {months.map(({ to }, index) => (
                <option key={to} value={index + 1}>
                  {monthLabel.format(new Date(to))}
                </option>
              ))}
            </NativeSelect>
            <button
              type="button"
              aria-label="Next month"
              className="grid size-9 place-items-center rounded-full hover:bg-accent disabled:opacity-30"
              disabled={end === months.length}
              onClick={() => setEnd(end + 1)}
            >
              <IconChevronRight size={18} />
            </button>
          </div>
        </div>
        <Overview sample wealth={wealth.slice(0, end)} flow={flow.slice(0, end)} currency="AUD" />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-[1344px] flex-wrap items-center justify-between gap-4 px-4 py-7 sm:px-8 lg:px-12">
          <Brand />
          <a
            href="/sign-up"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            Start your own ledger <IconArrowUpRight className="size-4" />
          </a>
        </div>
      </footer>
    </div>
  );
}
