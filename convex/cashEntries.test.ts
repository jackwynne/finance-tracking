/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import type { FunctionArgs } from 'convex/server';
import { expect, test } from 'vitest';

import { api, internal } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');

const expense = {
  account: { kind: 'new', name: ' Everyday ', currency: 'AUD' },
  kind: 'expense',
  postedDate: '2026-12-12',
  amountMinor: 2350n,
  description: ' Groceries ',
} satisfies FunctionArgs<typeof api.finance.createCashEntry>;

async function setup() {
  const t = convexTest(schema, modules);
  const owner = t.withIdentity({ issuer: 'test', subject: 'owner' });
  const other = t.withIdentity({ issuer: 'test', subject: 'other' });
  const ownerId = await owner.mutation(api.profiles.ensureCurrent, {});
  await other.mutation(api.profiles.ensureCurrent, {});
  return { t, owner, other, ownerId };
}

test('manual income and expenses flow into spending without changing recorded account balances', async () => {
  const { owner } = await setup();
  const expenseId = await owner.mutation(api.finance.createCashEntry, expense);
  const [account] = await owner.query(api.finance.listAccounts, {});
  expect(account).toMatchObject({ name: 'Everyday', currency: 'AUD' });
  expect(account.currentLedgerMinor).toBeUndefined();
  await owner.mutation(api.finance.addBalanceSnapshot, {
    accountId: account._id,
    date: '2026-12-12',
    ledgerMinor: 50_000n,
  });
  const groups = await owner.query(api.finance.listCategories, {});
  const incomeCategory = groups.find((group) => group.kind === 'income')?.categories[0];
  if (!incomeCategory) throw new Error('Missing seeded income category');
  await owner.mutation(api.finance.createCashEntry, {
    ...expense,
    account: { kind: 'existing', accountId: account._id },
    description: 'Salary',
    amountMinor: 105_075n,
    kind: 'income',
    categoryId: incomeCategory._id,
  });

  const period = { from: '2026-12-01', to: '2026-12-12', currency: 'AUD' } satisfies FunctionArgs<
    typeof api.spending.summary
  >;
  const list = { paginationOpts: { cursor: null, numItems: 10 } };
  expect((await owner.query(api.spending.summary, period)).current).toMatchObject({
    spendingMinor: 2350n,
    incomeMinor: 105_075n,
  });
  expect((await owner.query(api.finance.listTransactions, list)).page).toEqual([
    expect.objectContaining({ origin: 'manual', reportingTreatment: 'income', categoryId: incomeCategory._id }),
    expect.objectContaining({ _id: expenseId, origin: 'manual', rawDescription: 'Groceries', amountMinor: -2350n }),
  ]);

  await owner.mutation(api.finance.voidCashEntry, { transactionId: expenseId });
  await owner.mutation(api.finance.voidCashEntry, { transactionId: expenseId });
  expect((await owner.query(api.finance.listTransactions, list)).page).toHaveLength(1);
  expect((await owner.query(api.spending.summary, period)).current).toMatchObject({ spendingMinor: 0n });
  expect((await owner.query(api.finance.listAccounts, {}))[0].currentLedgerMinor).toBe(50_000n);
});

test('invalid details roll back account creation and borrowed IDs are rejected', async () => {
  const { owner, other } = await setup();
  await expect(owner.mutation(api.finance.createCashEntry, { ...expense, postedDate: '2026-02-30' })).rejects.toThrow(
    'Enter a valid transaction date',
  );
  await expect(owner.mutation(api.finance.createCashEntry, { ...expense, amountMinor: -1n })).rejects.toThrow(
    'Enter a positive amount',
  );
  expect(await owner.query(api.finance.listAccounts, {})).toEqual([]);

  const id = await owner.mutation(api.finance.createCashEntry, expense);
  const [account] = await owner.query(api.finance.listAccounts, {});
  await expect(
    other.mutation(api.finance.createCashEntry, { ...expense, account: { kind: 'existing', accountId: account._id } }),
  ).rejects.toThrow('Record not found');
  await expect(other.mutation(api.finance.voidCashEntry, { transactionId: id })).rejects.toThrow('Record not found');

  await owner.mutation(api.finance.updateAccount, { accountId: account._id, archived: true });
  await expect(
    owner.mutation(api.finance.createCashEntry, { ...expense, account: { kind: 'existing', accountId: account._id } }),
  ).rejects.toThrow('Choose an active account');
});

test('bank evidence removal preserves manual entries and a returning record can be imported', async () => {
  const { t, owner, ownerId } = await setup();
  const groups = await owner.query(api.finance.listCategories, {});
  const category = groups.find((group) => group.kind === 'expense')?.categories[0];
  if (!category) throw new Error('Missing seeded expense category');
  const transactionId = await owner.mutation(api.finance.createCashEntry, { ...expense, categoryId: category._id });
  const fixture = await owner.run(async (ctx) => {
    const transaction = await ctx.db.get('transactions', transactionId);
    if (!transaction) throw new Error('Missing test transaction');
    const runId = await ctx.db.insert('akahuSyncRuns', {
      ownerId,
      status: 'running',
      startedAt: 1,
      rowsSeen: 1,
      rowsCreated: 0,
      possibleDuplicates: 0,
    });
    await ctx.db.insert('akahuConnections', {
      ownerId,
      status: 'connected',
      eligibilityConfirmedAt: 1,
      activeRunId: runId,
    });
    const row = {
      providerTransactionId: 'bank-ref',
      postedDate: transaction.postedDate,
      amountMinor: transaction.amountMinor,
      currency: transaction.currency,
      description: transaction.rawDescription,
      normalizedDescription: transaction.normalizedDescription,
      sourceJson: '{}',
    };
    const evidenceId = await ctx.db.insert('akahuEvidence', {
      ...row,
      ownerId,
      accountId: transaction.accountId,
      transactionId,
      state: 'active',
      lastSeenRunId: runId,
    });
    const { _id, _creationTime, ...fields } = transaction;
    const imported = await ctx.db.insert('transactions', {
      ...fields,
      origin: 'akahu',
      rawDescription: 'Other imported record',
      amountMinor: -100n,
    });
    return { evidenceId, accountId: transaction.accountId, imported, runId, row };
  });
  await expect(owner.mutation(api.finance.voidCashEntry, { transactionId })).rejects.toThrow('imported evidence');
  await expect(owner.mutation(api.finance.voidCashEntry, { transactionId: fixture.imported })).rejects.toThrow(
    'Only manual entries',
  );
  await t.mutation(internal.akahu.ingestPage, {
    runId: fixture.runId,
    accountId: fixture.accountId,
    rows: [{ ...fixture.row, amountMinor: 2350n }],
  });
  await owner.mutation(api.akahu.resolveCorrection, { evidenceId: fixture.evidenceId });
  const corrected = await owner.run((ctx) => ctx.db.get('transactions', transactionId));
  expect(corrected).toMatchObject({ amountMinor: 2350n, reportingTreatment: 'income' });
  expect(corrected?.categoryId).toBeUndefined();

  await owner.run((ctx) => ctx.db.patch('akahuEvidence', fixture.evidenceId, { state: 'missing' }));
  await owner.mutation(api.akahu.resolveMissing, { evidenceId: fixture.evidenceId });
  expect(await owner.run((ctx) => ctx.db.get('transactions', transactionId))).toMatchObject({ voided: false });
  expect(await owner.run((ctx) => ctx.db.get('akahuEvidence', fixture.evidenceId))).toMatchObject({ state: 'removed' });

  await owner.mutation(api.finance.voidCashEntry, { transactionId });
  await t.mutation(internal.akahu.ingestPage, {
    runId: fixture.runId,
    accountId: fixture.accountId,
    rows: [fixture.row],
  });
  const renewedEvidence = await owner.run((ctx) => ctx.db.get('akahuEvidence', fixture.evidenceId));
  expect(renewedEvidence?.transactionId).not.toBe(transactionId);
  expect(renewedEvidence?.state).toBe('active');
  if (!renewedEvidence?.transactionId) throw new Error('Missing renewed transaction');
  const renewedId = renewedEvidence.transactionId;
  expect(await owner.run((ctx) => ctx.db.get('transactions', renewedId))).toMatchObject({
    voided: false,
    origin: 'akahu',
  });
});
