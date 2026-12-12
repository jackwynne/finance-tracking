import { createFileRoute } from '@tanstack/react-router';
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
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CashEntryButton } from '@/features/finance/cash-entry';
import { EmptyState, formatMoney, NativeSelect, nzDate, PageHeading, showError } from '@/features/finance/finance-ui';

import { api } from '../../../convex/_generated/api';
import type { Doc } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/transactions')({
  validateSearch: z.object({
    account: z.string().optional().catch(undefined),
    category: z.string().optional().catch(undefined),
  }).parse,
  component: TransactionsRoute,
});

function TransactionsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Transactions
      accountId={search.account ?? ''}
      categoryId={search.category ?? ''}
      onFiltersChange={({ accountId, categoryId }) => {
        void navigate({
          search: {
            account: accountId || undefined,
            category: categoryId || undefined,
          },
          replace: true,
        });
      }}
    />
  );
}

function Transactions({
  accountId,
  categoryId,
  onFiltersChange,
}: {
  accountId: string;
  categoryId: string;
  onFiltersChange: (filters: { accountId: string; categoryId: string }) => void;
}) {
  const categories = useQuery(api.finance.listCategories);
  const accounts = useQuery(api.finance.listAccounts, {});
  const update = useMutation(api.finance.updateTransaction);
  const [rememberCounterparty, setRememberCounterparty] = useState(false);
  const selectedAccountId = accounts?.find((account) => account._id === accountId)?._id;
  const selectedCategoryId = categories
    ?.flatMap((group) => group.categories)
    .find((category) => category._id === categoryId)?._id;
  const filters = { accountId: selectedAccountId, categoryId: selectedCategoryId };
  const waitingForFilters = (accountId && accounts === undefined) || (categoryId && categories === undefined);
  const invalidFilter = Boolean((accountId && !selectedAccountId) || (categoryId && !selectedCategoryId));
  const { results, status, loadMore } = usePaginatedQuery(
    api.finance.listTransactions,
    invalidFilter ? 'skip' : filters,
    { initialNumItems: 50 },
  );
  const flatCategories =
    categories?.flatMap((group) => group.categories.map((category) => ({ ...category, groupName: group.name }))) ?? [];
  return (
    <>
      <PageHeading
        title="Transactions"
        description="Record income and expenses, or review activity from your bank accounts."
        action={<CashEntryButton />}
      />
      <Card>
        <CardHeader className="border-b sm:flex sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>All activity</CardTitle>
            <CardDescription>{results.length} loaded transactions</CardDescription>
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rememberCounterparty}
                onChange={(event) => setRememberCounterparty(event.target.checked)}
              />
              Remember category changes for future imports
            </label>
            <p className="mt-1 text-xs text-muted-foreground">
              Checked changes also set the counterparty default. Other existing transactions keep their categories.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
            <NativeSelect
              aria-label="Filter by account"
              value={accountId}
              onChange={(event) => onFiltersChange({ accountId: event.target.value, categoryId })}
            >
              <option value="">All accounts</option>
              {accounts?.map((account) => (
                <option key={account._id} value={account._id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Filter by category"
              value={categoryId}
              onChange={(event) => onFiltersChange({ accountId, categoryId: event.target.value })}
            >
              <option value="">All categories</option>
              {flatCategories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardHeader>
        <CardContent className="px-0">
          {results.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date</TableHead>
                  <TableHead>Counterparty</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((transaction) => (
                  <TableRow key={transaction._id} className={transaction.excluded ? 'opacity-50' : ''}>
                    <TableCell className="pl-4 text-muted-foreground">{nzDate(transaction.postedDate)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{transaction.counterparty?.name ?? transaction.rawDescription}</div>
                      {transaction.counterparty?.name !== transaction.rawDescription && transaction.counterparty && (
                        <div className="max-w-72 truncate text-xs text-muted-foreground">
                          {transaction.rawDescription}
                        </div>
                      )}
                      {transaction.origin === 'assistant' && (
                        <div className="text-xs text-muted-foreground">AI update</div>
                      )}
                      {transaction.origin === 'manual' && (
                        <div className="text-xs text-muted-foreground">Manual entry</div>
                      )}
                    </TableCell>
                    <TableCell>{transaction.account?.name}</TableCell>
                    <TableCell>
                      <NativeSelect
                        aria-label={`Category for ${transaction.rawDescription}`}
                        value={transaction.categoryId ?? ''}
                        onChange={(event) =>
                          void update({
                            transactionId: transaction._id,
                            categoryId:
                              flatCategories.find((category) => category._id === event.target.value)?._id ?? null,
                            scope: rememberCounterparty && transaction.counterpartyId ? 'future' : 'transaction',
                          }).catch(showError)
                        }
                      >
                        <option value="">Uncategorized</option>
                        {flatCategories.map((category) => (
                          <option key={category._id} value={category._id}>
                            {category.groupName} · {category.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </TableCell>
                    <TableCell
                      className={`text-right font-heading font-semibold ${transaction.amountMinor >= 0n ? 'text-primary' : ''}`}
                    >
                      {formatMoney(transaction.amountMinor, transaction.currency)}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button
                        size="xs"
                        variant="ghost"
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
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : waitingForFilters || (!invalidFilter && status === 'LoadingFirstPage') ? (
            <p className="p-6 text-sm text-muted-foreground" role="status">
              Loading transactions…
            </p>
          ) : (
            <EmptyState
              title={accountId || categoryId ? 'No matching transactions' : 'No transactions yet'}
              detail={
                accountId || categoryId
                  ? 'Choose a different account or category.'
                  : 'Add a transaction here or upload a bank statement on the Imports page.'
              }
            />
          )}
          {status === 'CanLoadMore' && (
            <div className="border-t p-4 text-center">
              <Button variant="outline" onClick={() => loadMore(50)}>
                Load more
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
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
