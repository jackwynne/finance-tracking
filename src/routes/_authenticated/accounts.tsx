import { IconBuildingBank, IconRefresh } from '@tabler/icons-react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { toMinorUnits } from '../../../convex/lib/finance';

export const Route = createFileRoute('/_authenticated/accounts')({
  component: Accounts,
});

function Accounts() {
  const accounts = useQuery(api.finance.listAccounts, {});
  const profile = useQuery(api.profiles.current);
  const [accountType, setAccountType] = useState<FunctionArgs<typeof api.finance.createAccount>['type']>('checking');
  const [currency, setCurrency] = useState(profile?.baseCurrency === 'AUD' ? 'AUD' : 'NZD');
  const createAccount = useMutation(api.finance.createAccount);
  const addBalance = useMutation(api.finance.addBalanceSnapshot);
  const updateAccount = useMutation(api.finance.updateAccount);
  const mergeAccount = useMutation(api.accountMerge.merge);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  return (
    <>
      <PageHeading
        title="Accounts"
        description="Record balances on their statement dates. Net worth uses the latest balance on or before each report date."
        action={
          <Button onClick={() => setShowCreate((value) => !value)}>
            <IconBuildingBank />
            Add account
          </Button>
        }
      />
      {showCreate && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Create an account</CardTitle>
            <CardDescription>Imports can also detect and create accounts for you.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-3 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                void createAccount({ name, type: accountType, currency, mask: 'Manual' })
                  .then(() => {
                    setName('');
                    setShowCreate(false);
                    toast.success('Account created.');
                  })
                  .catch(showError);
              }}
            >
              <Input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Account name"
              />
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
                <option value="checking">Everyday</option>
                <option value="savings">Savings</option>
                <option value="cash">Cash</option>
                <option value="creditCard">Credit card</option>
                <option value="loan">Loan</option>
                <option value="other">Other</option>
              </NativeSelect>
              <NativeSelect
                aria-label="Account currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
              >
                <option>AUD</option>
                <option>NZD</option>
              </NativeSelect>
              <Button type="submit">Create account</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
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
              onBalance={async (date, ledgerMinor) => {
                await addBalance({ accountId: account._id, date, ledgerMinor });
              }}
              onArchive={async () => {
                await updateAccount({ accountId: account._id, archived: true });
              }}
            />
          ))
        ) : (
          <Card className="md:col-span-2 xl:col-span-3">
            <EmptyState
              title="No accounts yet"
              detail="Create one manually or confirm the account detected during your first import."
            />
          </Card>
        )}
      </div>
    </>
  );
}

function AccountCard({
  account,
  onBalance,
  onArchive,
  duplicate,
  onMerge,
  onEdit,
}: {
  account: NonNullable<ReturnType<typeof useQuery<typeof api.finance.listAccounts>>>[number];
  onBalance: (date: string, ledgerMinor: bigint) => Promise<void>;
  onArchive: () => Promise<void>;
  duplicate?: NonNullable<ReturnType<typeof useQuery<typeof api.finance.listAccounts>>>[number];
  onMerge: (
    targetId: NonNullable<ReturnType<typeof useQuery<typeof api.finance.listAccounts>>>[number]['_id'],
  ) => Promise<void>;
  onEdit: (name: string, institution: string) => Promise<void>;
}) {
  const [balance, setBalance] = useState('');
  const profile = useQuery(api.profiles.current);
  const [date, setDate] = useState(reportingToday(profile?.timezone));
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name);
  const [institution, setInstitution] = useState(account.institution ?? '');
  const [merging, setMerging] = useState(false);
  return (
    <Card>
      <CardHeader>
        <div className="mb-4 flex items-start justify-between">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <IconBuildingBank />
          </div>
          <Badge variant="outline">{account.type}</Badge>
        </div>
        <CardTitle>
          {account.name} · {account._id.slice(-6)}
        </CardTitle>
        <CardDescription>
          {account.institution ? `${account.institution} · ` : ''}
          {account.mask}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="mb-2 text-xs text-muted-foreground">{account.currency}</p>
        {editing && (
          <form
            className="mb-4 grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void onEdit(name, institution)
                .then(() => setEditing(false))
                .catch(showError);
            }}
          >
            <Input aria-label="Account name" required value={name} onChange={(event) => setName(event.target.value)} />
            <Input
              aria-label="Institution"
              value={institution}
              onChange={(event) => setInstitution(event.target.value)}
            />
            <Button type="submit">Save details</Button>
          </form>
        )}
        <Button variant="ghost" size="sm" onClick={() => setEditing(!editing)}>
          Edit details
        </Button>
        <div className="mb-5 font-heading text-2xl font-semibold">
          {formatMoney(account.currentLedgerMinor, account.currency)}
        </div>
        <div className="mb-4 flex justify-between text-xs text-muted-foreground">
          <span>Available {formatMoney(account.currentAvailableMinor, account.currency)}</span>
          <span>{nzDate(account.balanceAsOf)}</span>
        </div>
        <form
          className="grid grid-cols-[1fr_1fr_auto] gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void Promise.resolve()
              .then(() => onBalance(date, toMinorUnits(balance)))
              .then(() => {
                setBalance('');
                toast.success('Balance updated.');
              })
              .catch(showError);
          }}
        >
          <Input
            aria-label={`Balance for ${account.name}`}
            type="number"
            step="0.01"
            placeholder="Balance"
            value={balance}
            onChange={(event) => setBalance(event.target.value)}
            required
          />
          <Input
            aria-label={`Balance date for ${account.name}`}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
          <Button type="submit" aria-label="Save balance" size="icon">
            <IconRefresh />
          </Button>
        </form>
        <Button className="mt-3 w-full" variant="ghost" size="sm" onClick={() => void onArchive().catch(showError)}>
          Archive account
        </Button>
        {duplicate && (
          <div className="mt-3 rounded-lg border p-3 text-sm">
            <p className="mb-2">
              Same bank identity as {duplicate.name} · {duplicate._id.slice(-6)}. Move this history into that account
              and archive this duplicate.
            </p>
            <Button
              disabled={merging}
              variant="outline"
              onClick={() => {
                setMerging(true);
                void onMerge(duplicate._id)
                  .catch(showError)
                  .finally(() => setMerging(false));
              }}
            >
              Merge into {duplicate._id.slice(-6)}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
