import { IconPlus } from '@tabler/icons-react';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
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
import { NativeSelect, reportingToday } from '@/features/finance/finance-ui';
import { financeErrorMessage } from '@/lib/finance-error';

import { api } from '../../../convex/_generated/api';
import type { CashEntryKind } from '../../../convex/lib/cashEntries';
import { toMinorUnits } from '../../../convex/lib/finance';

type CashCurrency = 'AUD' | 'NZD';

type CashEntryButtonProps = {
  kind?: CashEntryKind;
  label?: string;
  className?: string;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
};

export function CashEntryButton({ kind, label, className, variant }: CashEntryButtonProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const title = kind ? `Add ${kind}` : 'Add transaction';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) setOpen(nextOpen);
      }}
    >
      <DialogTrigger render={<Button type="button" className={className} variant={variant} />}>
        <IconPlus />
        {label ?? title}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>To update a balance, record it separately in Accounts.</DialogDescription>
        </DialogHeader>
        {open && <CashEntryDetails kind={kind} saving={saving} setSaving={setSaving} onSave={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

type CashEntryDetailsProps = {
  kind?: CashEntryKind;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onSave: () => void;
};

function CashEntryDetails(props: CashEntryDetailsProps) {
  const profile = useQuery(api.profiles.current, {});
  const accounts = useQuery(api.finance.listAccounts, {});
  const categories = useQuery(api.finance.listCategories, {});
  if (profile === undefined || accounts === undefined || categories === undefined)
    return (
      <p className="text-muted-foreground" role="status">
        Loading accounts and categories…
      </p>
    );
  return (
    <CashEntryForm
      {...props}
      accounts={accounts}
      categories={categories}
      currency={profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD'}
      timezone={profile?.timezone ?? 'Pacific/Auckland'}
    />
  );
}

function CashEntryForm({
  kind,
  saving,
  setSaving,
  onSave,
  accounts,
  categories,
  currency,
  timezone,
}: CashEntryDetailsProps & {
  accounts: FunctionReturnType<typeof api.finance.listAccounts>;
  categories: FunctionReturnType<typeof api.finance.listCategories>;
  currency: CashCurrency;
  timezone: string;
}) {
  const createEntry = useMutation(api.finance.createCashEntry);
  const [typeChoice, setTypeChoice] = useState<CashEntryKind>(kind ?? 'expense');
  const [accountChoice, setAccountChoice] = useState<string>(accounts[0]?._id ?? 'new');
  const [categoryChoice, setCategoryChoice] = useState('');
  const [newCurrency, setNewCurrency] = useState(currency);
  const [error, setError] = useState('');
  const account = accounts.find((item) => item._id === accountChoice);
  const editingNewAccount = accountChoice === 'new';
  const groups = categories.filter((group) => group.kind === typeChoice && group.categories.length > 0);
  const category = groups.flatMap((group) => group.categories).find((item) => item._id === categoryChoice);
  const today = reportingToday(timezone);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    const amount = field('amount');
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(amount)) {
      setError('Enter a positive amount with up to two decimal places.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const amountMinor = toMinorUnits(amount.startsWith('.') ? `0${amount}` : amount);
      const details = {
        kind: typeChoice,
        categoryId: category?._id,
        description: field('description'),
        postedDate: field('date'),
        amountMinor,
      };
      if (editingNewAccount) {
        await createEntry({ ...details, account: { kind: 'new', name: field('accountName'), currency: newCurrency } });
      } else if (account) {
        await createEntry({ ...details, account: { kind: 'existing', accountId: account._id } });
      } else {
        throw new Error('Choose an active account.');
      }
      onSave();
      toast.success(typeChoice === 'expense' ? 'Expense added.' : 'Income added.');
    } catch (cause) {
      setError(financeErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
      <fieldset className="grid gap-4" disabled={saving}>
        {!kind && (
          <CashField label="Type">
            <NativeSelect
              value={typeChoice}
              onChange={(event) => {
                setTypeChoice(event.target.value === 'income' ? 'income' : 'expense');
                setCategoryChoice('');
              }}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </NativeSelect>
          </CashField>
        )}
        {accounts.length > 0 && (
          <CashField label="Account">
            <NativeSelect value={accountChoice} onChange={(event) => setAccountChoice(event.target.value)}>
              {accounts.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name} ({item.currency})
                </option>
              ))}
              <option value="new">Create an account</option>
            </NativeSelect>
          </CashField>
        )}
        {editingNewAccount && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <CashField label="New account name">
              <Input name="accountName" required maxLength={100} placeholder="Everyday account" />
            </CashField>
            <CashField label="Currency">
              <NativeSelect
                value={newCurrency}
                onChange={(event) => setNewCurrency(event.target.value === 'AUD' ? 'AUD' : 'NZD')}
              >
                <option value="NZD">NZD</option>
                <option value="AUD">AUD</option>
              </NativeSelect>
            </CashField>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <CashField label={`Amount (${account?.currency ?? newCurrency})`}>
            <Input
              name="amount"
              required
              inputMode="decimal"
              maxLength={22}
              placeholder="0.00"
              className="tabular-nums"
            />
          </CashField>
          <CashField label="Date">
            <Input type="date" name="date" required defaultValue={today} />
          </CashField>
        </div>
        <CashField label="Description">
          <Input
            name="description"
            required
            maxLength={200}
            placeholder={typeChoice === 'expense' ? 'Groceries' : 'Salary'}
          />
        </CashField>
        <CashField label="Category">
          <NativeSelect value={categoryChoice} onChange={(event) => setCategoryChoice(event.target.value)}>
            <option value="">Uncategorized</option>
            {groups.map((group) => (
              <optgroup key={group._id} label={group.name}>
                {group.categories.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </NativeSelect>
        </CashField>
      </fieldset>
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={saving} />}>Cancel</DialogClose>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : `Save ${typeChoice}`}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CashField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
