import type { ReactNode, SelectHTMLAttributes } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { financeErrorMessage } from '@/lib/finance-error';
import { cn } from '@/lib/utils';

import { Illustration } from './illustration';
import type { IllustrationName } from './illustration';

export const money = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' });

export function formatMoney(value: bigint | number | undefined, currency = 'NZD') {
  if (value === undefined) return '—';
  const formatter = currency === 'NZD' ? money : new Intl.NumberFormat('en-NZ', { style: 'currency', currency });
  return formatter.format(Number(value) / 100);
}

export function nzDate(value: string | undefined) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-NZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Pacific/Auckland',
  }).format(new Date(`${value}T12:00:00+12:00`));
}

export function reportingToday(timeZone = 'Pacific/Auckland') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function oneYearEarlier(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const previousYear = year - 1;
  const lastDayOfMonth = new Date(Date.UTC(previousYear, month, 0)).getUTCDate();
  return [previousYear, month, Math.min(day, lastDayOfMonth)]
    .map((part, index) => (index === 0 ? String(part) : String(part).padStart(2, '0')))
    .join('-');
}

export function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/([A-Z])/g, ' $1').replace(/^./, (value) => value.toUpperCase());
  const tone =
    status === 'committed'
      ? 'default'
      : status === 'failed'
        ? 'destructive'
        : status === 'rolledBack'
          ? 'secondary'
          : 'outline';
  return <Badge variant={tone}>{label}</Badge>;
}

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 sm:mb-7">
      <div className="min-w-0 flex-auto">
        <h1 className="font-heading text-[clamp(2rem,3vw,2.65rem)] leading-[1.12] font-[490] tracking-[-.045em]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-[0.925rem] leading-snug text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ImportStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/70 bg-muted/55 px-4 py-3">
      <div className="font-heading text-2xl font-medium tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export function NativeSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        'h-9 min-w-0 max-w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none hover:border-primary/50 focus:ring-2 focus:ring-ring/40',
        props.className,
      )}
    />
  );
}

export function EmptyState({
  title,
  detail,
  art = 'folder',
}: {
  title: string;
  detail: string;
  art?: IllustrationName;
}) {
  return (
    <div className="grid min-h-40 place-items-center p-6 text-center">
      <div>
        <Illustration name={art} className="mx-auto mb-4 w-28" />
        <div className="font-heading text-xl font-medium tracking-tight">{title}</div>
        <div className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{detail}</div>
      </div>
    </div>
  );
}

// Promise rejection values are untyped; Error narrows the message at the notification boundary.
// eslint-disable-next-line anti-slop/no-unknown-parameters
export function showError(error: unknown) {
  toast.error(financeErrorMessage(error));
}
