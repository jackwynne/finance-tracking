import { IconArrowDownLeft, IconArrowUpRight, IconFileUpload, IconFilter, IconMinus } from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CashEntryButton } from '@/features/finance/cash-entry';
import { EmptyState, formatMoney, NativeSelect, nzDate, PageHeading, showError } from '@/features/finance/finance-ui';

import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/transactions')({
  validateSearch: z.object({
    account: z.string().optional().catch(undefined),
    category: z.string().optional().catch(undefined),
    month: z
      .string()
      .regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
  }).parse,
  component: TransactionsRoute,
});

function TransactionsRoute() {
  const { account = '', category = '', month = '' } = Route.useSearch();
  const navigate = Route.useNavigate();
  const categories = useQuery(api.finance.listCategories);
  const accounts = useQuery(api.finance.listAccounts, {});
  const update = useMutation(api.finance.updateTransaction);
  const [rememberCounterparty, setRememberCounterparty] = useState(false);
  const accountId = accounts?.find((item) => item._id === account)?._id;
  const categoryId = categories?.flatMap((group) => group.categories).find((item) => item._id === category)?._id;
  const waitingForFilters = Boolean((account && accounts === undefined) || (category && categories === undefined));
  const invalidFilter = Boolean((account && !accountId) || (category && !categoryId));
  const hasFilters = Boolean(account || category || month);
  const dateFrom = month ? month + '-01' : undefined;
  const dateTo = month
    ? new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10)
    : undefined;
  const { results, status, loadMore } = usePaginatedQuery(
    api.finance.listTransactions,
    invalidFilter ? 'skip' : { accountId, categoryId, dateFrom, dateTo },
    { initialNumItems: 50 },
  );
  const dateGroups = new Map<string, typeof results>();
  for (const transaction of results) {
    const group = dateGroups.get(transaction.postedDate);
    if (group) group.push(transaction);
    else dateGroups.set(transaction.postedDate, [transaction]);
  }
  const categoryGroups = categories?.filter((group) => group.categories.length > 0) ?? [];
  const loading = waitingForFilters || (!invalidFilter && status === 'LoadingFirstPage');

  function setFilters(next: { account: string; category: string; month: string }) {
    void navigate({
      search: {
        account: next.account || undefined,
        category: next.category || undefined,
        month: next.month || undefined,
      },
      replace: true,
      resetScroll: false,
    });
  }

  return (
    <>
      <PageHeading
        title="Transactions"
        description="Record income and expenses, and categorise the activity on your bank statements."
        action={<CashEntryButton />}
      />
      <section aria-label="Transaction filters" className="mb-7 rounded-xl border bg-card px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          <label className="grid min-w-0 flex-[1_1_9rem] gap-1 text-xs font-medium sm:max-w-52">
            Account
            <NativeSelect
              aria-label="Filter by account"
              className="h-9 w-full"
              value={account}
              onChange={(event) => setFilters({ account: event.target.value, category, month })}
            >
              <option value="">All accounts</option>
              {invalidFilter && account && !accountId && <option value={account}>Unavailable account</option>}
              {accounts?.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid min-w-0 flex-[1_1_9rem] gap-1 text-xs font-medium sm:max-w-52">
            Category
            <NativeSelect
              aria-label="Filter by category"
              className="h-9 w-full"
              value={category}
              onChange={(event) => setFilters({ account, category: event.target.value, month })}
            >
              <option value="">All categories</option>
              {invalidFilter && category && !categoryId && <option value={category}>Unavailable category</option>}
              {categoryGroups.map((group) => (
                <optgroup key={group._id} label={group.name}>
                  {group.categories.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </label>
          <label className="grid min-w-0 flex-[1_1_9rem] gap-1 text-xs font-medium sm:max-w-48">
            Month
            <Input
              aria-label="Filter by month"
              className="h-9 min-w-0"
              type="month"
              min="1000-01"
              max="9999-12"
              value={month}
              onChange={(event) => setFilters({ account, category, month: event.target.value })}
            />
          </label>
          {hasFilters && (
            <Button
              variant="ghost"
              className="h-9"
              onClick={() => setFilters({ account: '', category: '', month: '' })}
            >
              Clear filters
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="activity-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="activity-heading" className="font-heading text-2xl font-medium">
              Activity
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {loading
                ? 'Loading transactions…'
                : status === 'CanLoadMore' || status === 'LoadingMore'
                  ? `Showing ${results.length} transactions`
                  : `${results.length} ${results.length === 1 ? 'transaction' : 'transactions'}`}
            </p>
          </div>
          <details className="min-w-0 max-w-sm text-sm">
            <summary className="w-fit cursor-pointer font-medium text-primary">Category preferences</summary>
            <label className="mt-2 flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1 accent-primary"
                checked={rememberCounterparty}
                onChange={(event) => setRememberCounterparty(event.target.checked)}
              />
              Remember category changes for future imports
            </label>
            <p className="mt-1 pl-5 text-xs text-muted-foreground">
              Set a default for the counterparty without changing other past transactions.
            </p>
          </details>
        </div>

        {dateGroups.size > 0 ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            {Array.from(dateGroups, ([date, transactions]) => (
              <section aria-label={nzDate(date)} key={date}>
                <h3 className="border-b bg-muted/65 px-4 py-2.5 text-sm font-semibold sm:px-6">
                  <time dateTime={date}>{nzDate(date)}</time>
                </h3>
                <ul className="divide-y border-b last:border-b-0">
                  {transactions.map((transaction) => {
                    const Direction =
                      transaction.amountMinor > 0n
                        ? IconArrowDownLeft
                        : transaction.amountMinor < 0n
                          ? IconArrowUpRight
                          : IconMinus;
                    const incoming = transaction.amountMinor > 0n;
                    return (
                      <li
                        key={transaction._id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3.5 sm:px-6 xl:grid-cols-[minmax(13rem,1fr)_minmax(0,12rem)_minmax(6rem,auto)_minmax(7.5rem,auto)] xl:gap-x-5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`hidden size-9 shrink-0 place-items-center rounded-full sm:grid ${incoming ? 'bg-[#e5eee2] text-primary' : 'bg-[#f3e9df] text-[#8d4b32]'}`}
                          >
                            <Direction size={17} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="break-words font-medium leading-snug">
                              {transaction.counterparty?.name ?? transaction.rawDescription}
                            </p>
                            {transaction.counterparty &&
                              transaction.counterparty.name !== transaction.rawDescription && (
                                <p className="break-words text-xs text-muted-foreground">
                                  {transaction.rawDescription}
                                </p>
                              )}
                            <p className="mt-0.5 break-words text-xs text-muted-foreground">
                              {transaction.account?.name ?? 'Unknown account'}
                              {transaction.origin === 'assistant' && <span className="ml-2"> / AI update</span>}
                              {transaction.origin === 'manual' && <span className="ml-2"> / Manual entry</span>}
                            </p>
                          </div>
                        </div>
                        <p
                          className={`text-right font-heading text-lg font-medium tabular-nums xl:col-start-3 xl:row-start-1 ${transaction.excluded ? 'text-muted-foreground' : incoming ? 'text-primary' : ''}`}
                        >
                          {formatMoney(transaction.amountMinor, transaction.currency)}
                          {transaction.excluded && <span className="block font-sans text-xs">Excluded</span>}
                        </p>
                        <NativeSelect
                          className="min-w-0 w-full text-xs xl:col-start-2 xl:row-start-1"
                          aria-label={`Category for ${transaction.rawDescription}`}
                          value={transaction.categoryId ?? ''}
                          onChange={(event) =>
                            void update({
                              transactionId: transaction._id,
                              categoryId:
                                categoryGroups
                                  .flatMap((group) => group.categories)
                                  .find((item) => item._id === event.target.value)?._id ?? null,
                              scope: rememberCounterparty && transaction.counterpartyId ? 'future' : 'transaction',
                            }).catch(showError)
                          }
                        >
                          <option value="">Uncategorised</option>
                          {categoryGroups.map((group) => (
                            <optgroup key={group._id} label={group.name}>
                              {group.categories.map((item) => (
                                <option key={item._id} value={item._id}>
                                  {item.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </NativeSelect>
                        <div className="flex flex-wrap justify-end gap-0.5 xl:col-start-4 xl:row-start-1">
                          <Button
                            size="xs"
                            variant="ghost"
                            aria-label={`${transaction.excluded ? 'Include' : 'Exclude'} ${transaction.rawDescription}`}
                            onClick={() =>
                              void update({
                                transactionId: transaction._id,
                                excluded: !transaction.excluded,
                                scope: 'transaction',
                              }).catch(showError)
                            }
                          >
                            {transaction.excluded ? 'Include' : 'Exclude'}
                          </Button>
                          {transaction.origin === 'manual' && <RemoveCashEntryButton transaction={transaction} />}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          !loading && (
            <div className="rounded-xl border bg-card pb-6">
              <EmptyState
                title={hasFilters ? 'No matching transactions' : 'No transactions yet'}
                art={hasFilters ? 'review' : 'wallet'}
                detail={
                  hasFilters
                    ? 'Try a different account, category or month.'
                    : 'Log income or an expense, or bring in transactions from a bank statement.'
                }
              />
              <div className="flex flex-wrap justify-center gap-2 px-4">
                {hasFilters ? (
                  <Button variant="outline" onClick={() => setFilters({ account: '', category: '', month: '' })}>
                    <IconFilter /> Clear filters
                  </Button>
                ) : (
                  <Link to="/imports" className={buttonVariants({ variant: 'outline' })}>
                    <IconFileUpload /> Import a statement
                  </Link>
                )}
              </div>
            </div>
          )
        )}
        {(status === 'CanLoadMore' || status === 'LoadingMore') && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" disabled={status === 'LoadingMore'} onClick={() => loadMore(50)}>
              {status === 'LoadingMore' ? 'Loading more…' : 'Load more transactions'}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function RemoveCashEntryButton({
  transaction,
}: {
  transaction: Pick<Doc<'transactions'>, '_id' | 'amountMinor' | 'currency' | 'postedDate' | 'rawDescription'>;
}) {
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const voidEntry = useMutation(api.finance.voidCashEntry);

  async function remove() {
    if (removing) return;
    setRemoving(true);
    try {
      await voidEntry({ transactionId: transaction._id });
      setOpen(false);
      toast.success('Transaction removed.');
    } catch (error) {
      showError(error);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!removing) setOpen(nextOpen);
      }}
    >
      <AlertDialogTrigger
        render={<Button size="xs" variant="ghost" />}
        aria-label={`Remove ${transaction.rawDescription}`}
      >
        Remove
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove this transaction?</AlertDialogTitle>
          <AlertDialogDescription>
            {transaction.rawDescription}, {formatMoney(transaction.amountMinor, transaction.currency)} on{' '}
            {nzDate(transaction.postedDate)}. This will remove it from your activity and spending reports.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={removing} onClick={() => void remove()}>
            {removing ? 'Removing…' : 'Remove transaction'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
