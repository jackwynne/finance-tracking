import { IconPlus } from '@tabler/icons-react';
import { useMutation } from 'convex/react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { financeErrorMessage } from '@/lib/finance-error';

import { api } from '../../../convex/_generated/api';
import { date, decimal, decimalText, SCALE } from '../../../convex/lib/portfolioMath';
import { exposureMoney } from './exposure-format';
import { NativeSelect } from './finance-ui';
import { shareKey, shareSnapshotValue } from './share-values';
import type { SharePosition, ShareValueBasis } from './share-values';

type HoldingUpdate = { position: SharePosition; units: string };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export function ShareEntry({
  existing,
  positions,
  today,
  baseCurrency,
}: {
  existing?: HoldingUpdate;
  positions: ReadonlyArray<SharePosition>;
  today: string;
  baseCurrency: 'AUD' | 'NZD';
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [basis, setBasis] = useState<ShareValueBasis>('unitPrice');
  const [units, setUnits] = useState(existing?.units ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(existing?.position.currency ?? baseCurrency);
  const savePosition = useMutation(api.portfolio.savePosition);

  let preview: string | null = null;
  if (units && amount) {
    try {
      preview = exposureMoney(shareSnapshotValue(units, amount, basis), currency);
    } catch {
      // Field validation on submit explains how to fix incomplete or invalid inputs.
    }
  }

  function onOpenChange(nextOpen: boolean) {
    if (saving) return;
    if (nextOpen) {
      setError(null);
      setBasis('unitPrice');
      setUnits(existing?.units ?? '');
      setAmount('');
      setCurrency(existing?.position.currency ?? baseCurrency);
    }
    setOpen(nextOpen);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    try {
      const fields = new FormData(event.currentTarget);
      const previous = existing?.position;
      const name = String(fields.get('name') ?? '').trim();
      const instrument =
        previous?.instrument ??
        String(fields.get('instrument') ?? '')
          .trim()
          .toUpperCase();
      const account = previous?.account ?? String(fields.get('account') ?? '').trim();
      const source = String(fields.get('source') ?? '').trim();
      if (!name || !instrument || !account || !source)
        throw new Error('Enter a holding name, ticker, account and price or statement source.');

      const snapshotDate = date(String(fields.get('snapshotDate') ?? ''));
      if (snapshotDate > today) throw new Error('Use a valuation date on or before today.');

      const ownershipPercentage = String(fields.get('ownershipPercentage') ?? '').trim();
      const owned = decimal(ownershipPercentage);
      if (owned <= 0n || owned > 100n * SCALE || owned % 100n !== 0n)
        throw new Error('Enter an ownership percentage above 0 and up to 100, with at most 10 decimal places.');
      const ownershipShare = decimalText(owned / 100n);
      const value = shareSnapshotValue(units, amount, basis);
      const key = previous?.key ?? shareKey({ account, instrument, currency });
      if (!previous && positions.some((position) => shareKey(position) === key || position.key === key))
        throw new Error('This holding already exists. Use Update next to it, or open Wealth to find it.');

      const valuation = basis === 'unitPrice' ? `${currency} ${amount.trim()} per share` : `${currency} ${value} total`;
      setSaving(true);
      await savePosition({
        key,
        name,
        account,
        instrument,
        currency,
        retirement: previous?.retirement ?? false,
        debt: previous?.debt ?? false,
        ownershipShare,
        snapshotDate,
        basis: fields.get('dateBasis') === 'settlement' ? 'settlement' : 'trade',
        sameDayCovered: fields.get('sameDayCovered') !== 'off',
        units: units.trim(),
        value,
        source,
        evidence: `${source}. ${units.trim()} shares. ${valuation} as of ${snapshotDate}.`,
      });
      setOpen(false);
      toast.success(previous ? 'Holding updated' : 'Holding added');
    } catch (cause) {
      setError(financeErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  const priorOwnership = existing?.position.ownershipShare;
  const ownershipPercentage = priorOwnership ? decimalText(decimal(priorOwnership) * 100n) : '100';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={<Button type="button" variant={existing ? 'outline' : 'default'} size={existing ? 'sm' : 'default'} />}
        aria-label={existing ? `Update ${existing.position.name}` : undefined}
      >
        {existing ? (
          'Update'
        ) : (
          <>
            <IconPlus /> Add holding
          </>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">{existing ? 'Update holding' : 'Add holding'}</DialogTitle>
          <DialogDescription>
            {existing
              ? `${existing.position.instrument} in ${existing.position.account}. Enter the total shares held on the valuation date.`
              : 'Enter the shares and value on a date you can verify, using your broker or statement.'}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
          <Field label="Holding name">
            <Input
              name="name"
              required
              maxLength={100}
              defaultValue={existing?.position.name}
              placeholder="Vanguard Australian Shares"
            />
          </Field>
          {!existing && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ticker or fund code">
                <Input name="instrument" required maxLength={100} placeholder="ASX:VAS" />
              </Field>
              <Field label="Broker or account">
                <Input name="account" required maxLength={100} placeholder="Personal brokerage" />
              </Field>
            </div>
          )}
          <fieldset className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3 border-t pt-3">
            <legend className="pr-3 text-sm font-semibold">Valuation</legend>
            <Field label="Valuation date">
              <Input name="snapshotDate" type="date" required max={today} defaultValue={today} className="min-w-0" />
            </Field>
            <Field label="Shares held">
              <Input
                inputMode="decimal"
                required
                value={units}
                onChange={(event) => setUnits(event.target.value)}
                maxLength={50}
                placeholder="12.5"
              />
            </Field>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <Field label="Valuation method">
              <NativeSelect
                value={basis}
                onChange={(event) => setBasis(event.target.value === 'total' ? 'total' : 'unitPrice')}
              >
                <option value="unitPrice">Price per share</option>
                <option value="total">Total holding value</option>
              </NativeSelect>
            </Field>
            <Field label={basis === 'unitPrice' ? 'Price per share' : 'Total holding value'}>
              <Input
                inputMode="decimal"
                required
                value={amount}
                maxLength={50}
                onChange={(event) => setAmount(event.target.value)}
                placeholder={basis === 'unitPrice' ? '34.25' : '428.13'}
              />
            </Field>
            <Field label="Currency">
              <NativeSelect
                value={currency}
                disabled={Boolean(existing)}
                onChange={(event) => setCurrency(event.target.value)}
              >
                <option value="AUD">AUD</option>
                <option value="NZD">NZD</option>
              </NativeSelect>
            </Field>
          </div>
          {preview && (
            <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d1dccb] bg-[#e7eddf] px-3 py-2 text-sm text-[#163e34]">
              Total before ownership share{' '}
              <strong className="font-heading text-lg font-medium tabular-nums">{preview}</strong>
            </p>
          )}
          <Field label="Statement or price source">
            <Input required name="source" maxLength={250} placeholder="Broker statement, exchange or price URL" />
          </Field>
          <details className="space-y-3 rounded-lg border bg-muted/35 p-3 text-sm">
            <summary className="cursor-pointer font-medium text-foreground">Ownership and statement coverage</summary>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your ownership, as a percentage">
                <Input
                  name="ownershipPercentage"
                  inputMode="decimal"
                  defaultValue={ownershipPercentage}
                  maxLength={16}
                />
              </Field>
              <Field label="Date basis">
                <NativeSelect name="dateBasis" defaultValue={existing?.position.basis ?? 'trade'}>
                  <option value="trade">Trade date</option>
                  <option value="settlement">Settlement date</option>
                </NativeSelect>
              </Field>
            </div>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="sameDayCovered" value="off" className="mt-1 accent-primary" />
              Statement excludes trades on the valuation date
            </label>
          </details>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={saving} />}>Cancel</DialogClose>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save holding'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
