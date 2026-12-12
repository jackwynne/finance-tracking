import { IconFileUpload } from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from 'convex/react';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { CashEntryButton } from '@/features/finance/cash-entry';
import { NativeSelect, reportingToday } from '@/features/finance/finance-ui';
import { Overview } from '@/features/finance/overview';

import { api } from '../../../convex/_generated/api';

export const Route = createFileRoute('/_authenticated/dashboard')({ component: Dashboard });

function Dashboard() {
  const profile = useQuery(api.profiles.current);
  const today = reportingToday(profile?.timezone);
  const [selected, setSelected] = useState('');
  const [choice, setChoice] = useState<'AUD' | 'NZD' | null>(null);
  const month = selected || today.slice(0, 7);
  const currency = choice ?? (profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD');
  const through =
    month === today.slice(0, 7)
      ? today
      : new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const wealth = useQuery(api.portfolio.wealthTrend, { through, currency });
  const flow = useQuery(api.spending.cashFlowTrend, { through, currency });
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-3xl font-medium tracking-tight">Overview</h1>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Through month"
            className="h-9 w-44 rounded-lg border border-input bg-background px-2.5 text-sm"
            min="1901-01"
            max={today.slice(0, 7)}
            value={month}
            onChange={(event) => {
              const value = event.target.value;
              if (/^\d{4}-\d{2}$/.test(value) && value >= '1901-01' && value <= today.slice(0, 7)) setSelected(value);
            }}
          />
          <NativeSelect
            aria-label="Display currency"
            className="h-9"
            value={currency}
            onChange={(event) => setChoice(event.target.value === 'AUD' ? 'AUD' : 'NZD')}
          >
            <option>NZD</option>
            <option>AUD</option>
          </NativeSelect>
          <Link to="/imports" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            <IconFileUpload />
            Import
          </Link>
          <CashEntryButton className="h-9 px-4" />
        </div>
      </div>
      {wealth && flow ? (
        <Overview wealth={wealth} flow={flow} currency={currency} />
      ) : (
        <p role="status">Loading monthly figures...</p>
      )}
    </>
  );
}
