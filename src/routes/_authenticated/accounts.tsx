import {
  IconBuildingBank,
  IconCreditCard,
  IconFileUpload,
  IconPencil,
  IconPigMoney,
  IconPlus,
  IconWallet,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  reportingToday,
  EmptyState,
  formatMoney,
  nzDate,
  PageHeading,
  showError,
} from '@/features/finance/finance-ui';

import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';
import { toMinorUnits } from '../../../convex/lib/finance';

export const Route = createFileRoute('/_authenticated/accounts')({
  component: Accounts,
});

const accountTypes = {
  checking: { name: 'Everyday', icon: IconBuildingBank, background: 'bg-[#214d40]', tint: '#8cb490' },
  savings: { name: 'Savings', icon: IconPigMoney, background: 'bg-[#3f5641]', tint: '#b5bf8f' },
  creditCard: { name: 'Credit card', icon: IconCreditCard, background: 'bg-[#693e35]', tint: '#d7967a' },
  loan: { name: 'Loan', icon: IconBuildingBank, background: 'bg-[#6b4c34]', tint: '#d4b483' },
  cash: { name: 'Cash', icon: IconWallet, background: 'bg-[#365348]', tint: '#a0bb9e' },
  other: { name: 'Other', icon: IconWallet, background: 'bg-[#3b504d]', tint: '#a1b8ae' },
} satisfies Record<
  Doc<'accounts'>['type'],
  { name: string; icon: typeof IconWallet; background: string; tint: string }
>;

function Accounts() {
  const accounts = useQuery(api.finance.listAccounts, {});
  const profile = useQuery(api.profiles.current);
  const [accountType, setAccountType] = useState<FunctionArgs<typeof api.finance.createAccount>['type']>('checking');
  const [currencyChoice, setCurrency] = useState<string | null>(null);
  const currency = currencyChoice ?? (profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD');
  const createAccount = useMutation(api.finance.createAccount);
  const addBalance = useMutation(api.finance.addBalanceSnapshot);
  const updateAccount = useMutation(api.finance.updateAccount);
  const mergeAccount = useMutation(api.accountMerge.merge);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const recordedCount = accounts?.filter((account) => account.balanceAsOf).length ?? 0;
  return (
    <>
      <PageHeading
        title="Accounts"
        description="Manage your cash and debt accounts. Dated balances feed your net worth history."
        action={
          <Button aria-expanded={showCreate} onClick={() => setShowCreate((value) => !value)}>
            <IconPlus />
            {showCreate ? 'Close form' : 'Add account'}
          </Button>
        }
      />
      {showCreate && (
        <Card className="mb-6 border-t-[3px] border-t-primary">
          <CardHeader>
            <CardTitle>Create an account</CardTitle>
            <CardDescription>Imports can also detect and create accounts for you.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (creating) return;
                setCreating(true);
                void createAccount({ name, type: accountType, currency, mask: 'Manual' })
                  .then(() => {
                    setName('');
                    setShowCreate(false);
                    toast.success('Account created.');
                  })
                  .catch(showError)
                  .finally(() => setCreating(false));
              }}
            >
              <fieldset
                className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_6rem_auto] sm:items-end"
                disabled={creating}
              >
                <label className="grid gap-1.5 text-xs font-medium">
                  Name
                  <Input
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Everyday account"
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-medium">
                  Account type
                  <NativeSelect
                    aria-label="Account type"
                    value={accountType}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (
                        value === 'checking' ||
                        value === 'savings' ||
                        value === 'creditCard' ||
                        value === 'loan' ||
                        value === 'cash' ||
                        value === 'other'
                      )
                        setAccountType(value);
                    }}
                  >
                    {Object.entries(accountTypes).map(([type, details]) => (
                      <option key={type} value={type}>
                        {details.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="grid gap-1.5 text-xs font-medium">
                  Currency
                  <NativeSelect
                    aria-label="Account currency"
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value)}
                  >
                    <option>AUD</option>
                    <option>NZD</option>
                  </NativeSelect>
                </label>
                <Button type="submit">{creating ? 'Creating…' : 'Create account'}</Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      {accounts && accounts.length > 0 && (
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b pb-3">
          <h2 className="font-heading text-2xl font-medium">Active accounts</h2>
          <p className="text-sm text-muted-foreground">
            {recordedCount} of {accounts.length} have dated balances
          </p>
        </div>
      )}
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {accounts?.length ? (
          accounts.map((account) => (
            <AccountCard
              key={account._id}
              account={account}
              duplicate={accounts.find(
                (candidate) =>
                  candidate._id !== account._id &&
                  candidate._creationTime < account._creationTime &&
                  candidate.sourceKeyHash &&
                  candidate.sourceKeyHash === account.sourceKeyHash &&
                  candidate.currency === account.currency &&
                  candidate.type === account.type,
              )}
              onMerge={async (targetId) => {
                await mergeAccount({ sourceId: account._id, targetId });
                toast.success('Accounts merged. History and source files preserved.');
              }}
              onEdit={async (accountName, institution) => {
                await updateAccount({ accountId: account._id, name: accountName, institution });
                toast.success('Account details saved.');
              }}
              timezone={profile?.timezone}
              onBalance={async (date, ledgerMinor) => {
                await addBalance({ accountId: account._id, date, ledgerMinor });
              }}
              onArchive={async () => {
                await updateAccount({ accountId: account._id, archived: true });
                toast.success('Account archived.');
              }}
            />
          ))
        ) : accounts === undefined ? (
          <p className="col-span-full py-8 text-sm text-muted-foreground" role="status">
            Loading accounts…
          </p>
        ) : (
          <Card className="col-span-full pb-7">
            <EmptyState
              title="No accounts yet"
              art="wallet"
              detail="Add an account for cash, savings or debt. Koru can also detect accounts when you import a statement."
            />
            <div className="flex flex-wrap justify-center gap-2 px-4">
              {!showCreate && (
                <Button onClick={() => setShowCreate(true)}>
                  <IconPlus /> Add account
                </Button>
              )}
              <Link to="/imports" className={buttonVariants({ variant: 'outline' })}>
                <IconFileUpload /> Import a statement
              </Link>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

type Account = FunctionReturnType<typeof api.finance.listAccounts>[number];
type AccountForm = 'balance' | 'details' | 'archive';

function AccountCard({
  account,
  onBalance,
  onArchive,
  duplicate,
  onMerge,
  onEdit,
  timezone,
}: {
  account: Account;
  onBalance: (date: string, ledgerMinor: bigint) => Promise<void>;
  onArchive: () => Promise<void>;
  duplicate?: Account;
  onMerge: (targetId: Account['_id']) => Promise<void>;
  onEdit: (name: string, institution: string) => Promise<void>;
  timezone?: string;
}) {
  const [form, setForm] = useState<AccountForm | null>(null);
  const [pending, setPending] = useState(false);
  const type = accountTypes[account.type];
  const Icon = type.icon;

  function save(update: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    void Promise.resolve()
      .then(update)
      .then(() => setForm(null))
      .catch(showError)
      .finally(() => setPending(false));
  }

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border bg-card">
      <div className={`relative isolate overflow-hidden px-5 pt-5 pb-6 text-[#fffdf1] ${type.background}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-30"
          style={{
            backgroundImage: `repeating-radial-gradient(ellipse at 100% 145%, transparent 0, transparent 15px, ${type.tint} 16px, transparent 17px)`,
          }}
        />
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-medium">
            <Icon size={19} aria-hidden="true" />
            {type.name}
          </span>
          <span className="rounded-full border border-white/35 px-2.5 py-1 text-xs font-medium">
            {account.currency}
          </span>
        </div>
        <h3 className="relative break-words font-heading text-xl font-medium">{account.name}</h3>
        <p className="mt-0.5 break-words text-xs text-[#fffdf1]/80">
          {[account.institution, account.mask].filter(Boolean).join(' / ')}
        </p>
        <dl className="mt-6">
          <dt className="text-xs text-[#fffdf1]/80">Statement balance</dt>
          <dd className="mt-1 break-words font-heading text-3xl leading-tight tabular-nums">
            {account.currentLedgerMinor === undefined
              ? 'No balance'
              : formatMoney(account.currentLedgerMinor, account.currency)}
          </dd>
          <dd className="mt-2 min-h-4 text-xs text-[#fffdf1]/85">
            {account.balanceAsOf ? (
              <time dateTime={account.balanceAsOf}>As of {nzDate(account.balanceAsOf)}</time>
            ) : (
              'Record a dated balance to include this account in net worth.'
            )}
          </dd>
        </dl>
      </div>
      <div className="px-4 pt-4 pb-4 sm:px-5">
        {account.currentAvailableMinor !== undefined && (
          <p className="mb-3 flex flex-wrap justify-between gap-2 text-sm">
            <span className="text-muted-foreground">Available balance</span>
            <span className="font-medium tabular-nums">
              {formatMoney(account.currentAvailableMinor, account.currency)}
            </span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={account.balanceAsOf ? 'outline' : 'default'}
            aria-expanded={form === 'balance'}
            disabled={pending}
            onClick={() => setForm(form === 'balance' ? null : 'balance')}
          >
            <IconPlus /> Record balance
          </Button>
          <Button
            variant="ghost"
            aria-expanded={form === 'details'}
            disabled={pending}
            onClick={() => setForm(form === 'details' ? null : 'details')}
          >
            <IconPencil /> Edit details
          </Button>
        </div>
        {form === 'balance' && (
          <form
            className="mt-4 border-t pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              save(async () => {
                await onBalance(String(data.get('date')), toMinorUnits(String(data.get('balance'))));
                toast.success('Balance updated.');
              });
            }}
          >
            <fieldset
              disabled={pending}
              className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            >
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Balance ({account.currency})
                <Input
                  name="balance"
                  aria-label={`Balance for ${account.name}`}
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  required
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium">
                Statement date
                <Input
                  name="date"
                  aria-label={`Balance date for ${account.name}`}
                  type="date"
                  defaultValue={reportingToday(timezone)}
                  required
                />
              </label>
              <Button type="submit" className="col-span-full justify-self-start">
                {pending ? 'Saving…' : 'Save balance'}
              </Button>
            </fieldset>
          </form>
        )}
        {form === 'details' && (
          <form
            className="mt-4 border-t pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              save(() => onEdit(String(data.get('name')), String(data.get('institution'))));
            }}
          >
            <fieldset disabled={pending} className="grid gap-3">
              <label className="grid gap-1.5 text-xs font-medium">
                Account name
                <Input name="name" defaultValue={account.name} required />
              </label>
              <label className="grid gap-1.5 text-xs font-medium">
                Institution
                <Input name="institution" defaultValue={account.institution} />
              </label>
              <Button type="submit" className="justify-self-start">
                {pending ? 'Saving…' : 'Save details'}
              </Button>
            </fieldset>
          </form>
        )}
        {form === 'archive' ? (
          <div className="mt-4 rounded-lg border border-[#d6bba9] bg-[#faf1e7] p-3 text-sm">
            <p className="mb-3">
              Archive {account.name}? The account will leave this list. Its transaction history stays in Koru.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => save(onArchive)}>
                {pending ? 'Archiving…' : 'Confirm archive'}
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setForm(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            className="mt-2 -ml-2 text-muted-foreground"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => setForm('archive')}
          >
            Archive account
          </Button>
        )}
        {duplicate && (
          <div className="mt-3 rounded-lg border border-[#d6bba9] bg-[#faf1e7] p-3 text-sm">
            <p className="font-medium">Possible duplicate</p>
            <p className="mt-1 mb-3 text-muted-foreground">
              Shares a bank identity with {duplicate.name} ({duplicate._id.slice(-6)}). Merging moves this history to
              that account and archives this one.
            </p>
            <Button disabled={pending} variant="outline" onClick={() => save(() => onMerge(duplicate._id))}>
              Merge into {duplicate._id.slice(-6)}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
