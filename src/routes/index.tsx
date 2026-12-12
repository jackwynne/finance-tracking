import { createFileRoute, redirect } from '@tanstack/react-router';
import { getAuth } from '@workos/authkit-tanstack-react-start';

import { buttonVariants } from '@/components/ui/button';
import { Brand } from '@/features/finance/brand';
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
const flow: FlowMonths = months.map(({ to }, index) => ({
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
    { name: 'Groceries', amountMinor: 71500n, count: 9 },
    { name: 'Dining', amountMinor: 47000n, count: 8 },
    { name: 'Transport', amountMinor: 38500n, count: 6 },
    { name: 'Other', amountMinor: 21000n, count: 4 },
  ],
}));

function Welcome() {
  return (
    <div className="min-h-screen bg-[#f4f7fa]">
      <header className="border-b bg-white">
        <div className="mx-auto flex h-[74px] max-w-[1344px] items-center justify-between px-4 sm:px-8 lg:px-12">
          <Brand />
          <div className="flex items-center gap-2">
            <a className={buttonVariants({ variant: 'ghost', size: 'lg' })} href="/sign-in">
              Sign in
            </a>
            <a className={buttonVariants({ size: 'lg' })} href="/sign-up">
              Create account
            </a>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1344px] px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Your finances at a glance</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track income, expenses and shares. Review your AI agent’s changes before they affect your totals.
            </p>
          </div>
          <span className="rounded-lg border bg-white px-3 py-2 text-sm font-medium text-muted-foreground">
            Sample data · October 2026
          </span>
        </div>
        <Overview sample wealth={wealth} flow={flow} currency="AUD" />
      </main>
    </div>
  );
}
