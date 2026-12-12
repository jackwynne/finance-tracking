/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { expect, test } from 'vitest';

import { api } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');
async function setup() {
  const t = convexTest(schema, modules);
  const owner = t.withIdentity({ issuer: 'test', subject: 'owner' });
  const other = t.withIdentity({ issuer: 'test', subject: 'other' });
  await owner.mutation(api.profiles.ensureCurrent, {});
  await other.mutation(api.profiles.ensureCurrent, {});
  const accountId = await owner.mutation(api.finance.createAccount, {
    type: 'checking',
    name: 'Everyday',
    currency: 'AUD',
    mask: '1234',
  });
  return { owner, other, accountId };
}
test('wealth history values each month independently and matches the detailed report', async () => {
  const { owner, other, accountId } = await setup();
  const loan = await owner.mutation(api.finance.createAccount, {
    type: 'loan',
    name: 'Car loan',
    currency: 'AUD',
    mask: '4567',
  });
  await owner.mutation(api.finance.addBalanceSnapshot, { accountId: loan, date: '2024-02-01', ledgerMinor: 12000n });
  await owner.mutation(api.finance.addBalanceSnapshot, { accountId, date: '2024-03-10', ledgerMinor: 25000n });
  await owner.mutation(api.finance.addBalanceSnapshot, { accountId, date: '2024-02-29', ledgerMinor: 20000n });
  expect((await owner.query(api.finance.listAccounts, {})).find((row) => row._id === accountId)).toMatchObject({
    balanceAsOf: '2024-03-10',
    currentLedgerMinor: 25000n,
  });
  await owner.mutation(api.finance.addBalanceSnapshot, { accountId, date: '2024-03-26', ledgerMinor: 99900n });
  const position = {
    name: 'Fund',
    instrument: 'NZX:F',
    key: 'broker-f',
    account: 'Broker',
    units: '10',
    value: '100',
    retirement: false,
    debt: false,
    currency: 'NZD',
    snapshotDate: '2024-02-10',
    basis: 'trade',
    sameDayCovered: true,
    source: 'Statement',
    evidence: 'Statement 1',
    ownershipShare: '0.5',
  } as const;
  await owner.mutation(api.portfolio.savePosition, position);
  await owner.mutation(api.portfolio.savePosition, {
    ...position,
    key: 'super',
    instrument: 'Super',
    currency: 'AUD',
    retirement: true,
    value: '600',
  });
  await owner.mutation(api.portfolio.saveRate, {
    from: 'NZD',
    to: 'AUD',
    rate: '0.90',
    date: '2024-02-28',
    source: 'Rate',
  });
  await owner.mutation(api.portfolio.savePrice, {
    instrument: 'NZX:F',
    currency: 'NZD',
    price: '20',
    date: '2024-03-05',
    source: 'Quote',
  });
  const args = { through: '2024-03-12', currency: 'AUD' } as const;
  const trend = await owner.query(api.portfolio.wealthTrend, args);
  expect(trend).toHaveLength(12);
  expect(trend[0]).toMatchObject({ to: '2023-04-30', net: null });
  expect(trend.at(-2)).toMatchObject({
    to: '2024-02-29',
    cash: '200',
    investments: '45',
    retirement: '300',
    debt: '120',
    net: '425',
    unknown: 0,
  });
  expect(trend.at(-1)).toMatchObject({ to: '2024-03-12', cash: '250', net: '430', unknown: 1 });
  await owner.mutation(api.portfolio.saveRate, {
    from: 'NZD',
    to: 'AUD',
    rate: '0.95',
    date: '2024-03-12',
    source: 'Rate',
  });
  const updated = await owner.query(api.portfolio.wealthTrend, args);
  expect(updated.at(-1)).toMatchObject({ net: '525', investments: '95', unknown: 0 });
  for (const row of updated.slice(-2)) {
    const report = await owner.query(api.portfolio.getExposure, { asOf: row.to, currency: args.currency });
    expect(report.net).toBe(row.net);
  }
  expect((await other.query(api.portfolio.wealthTrend, args)).every((row) => row.net === null)).toBe(true);
});

test('compact agent proposals affect cash flow once after review and preserve the account balance', async () => {
  const { owner, other, accountId } = await setup();
  const args = { through: '2026-12-12', currency: 'AUD' } as const;
  const proposal = {
    clientKey: 'receipts-2026-12',
    title: 'December receipts',
    reason: 'Recorded amounts',
    entries: [
      { accountId, sourceId: 'receipt:one', postedDate: '2026-12-01', description: 'Food', amountMinor: '-3850' },
      { accountId, sourceId: 'pay:dec', postedDate: '2026-12-10', description: 'Wages', amountMinor: '98075' },
      { accountId, sourceId: 'pay:later', postedDate: '2026-12-14', description: 'Bonus', amountMinor: '20000' },
      { accountId, sourceId: 'receipt:nov', postedDate: '2026-11-30', description: 'Lunch', amountMinor: '-500' },
    ],
  };
  const jobId = await owner.mutation(api.updates.stageJson, { documentJson: JSON.stringify(proposal) });
  expect(await owner.mutation(api.updates.stageCashEntries, proposal)).toBe(jobId);
  expect((await owner.query(api.spending.cashFlowTrend, args)).at(-1)?.hasRecords).toBe(false);
  const { previewHash } = await owner.query(api.updates.preview, { jobId });
  await owner.mutation(api.updates.apply, { jobId, previewHash });
  const trend = await owner.query(api.spending.cashFlowTrend, args);
  expect(trend.at(-1)).toMatchObject({
    hasRecords: true,
    available: true,
    covered: false,
    spendingMinor: 3850n,
    incomeMinor: 98075n,
    categories: [{ name: 'Unclassified', amountMinor: 3850n }],
  });
  expect(trend.at(-2)).toMatchObject({ spendingMinor: 500n, incomeMinor: 0n });
  expect((await owner.query(api.spending.cashFlowTrend, { ...args, currency: 'NZD' })).at(-1)).toMatchObject({
    missingFx: 2,
    available: false,
  });
  expect((await owner.query(api.portfolio.wealthTrend, args)).at(-1)?.net).toBeNull();
  expect((await other.query(api.spending.cashFlowTrend, args)).some((row) => row.hasRecords)).toBe(false);
  const { undoHash } = await owner.query(api.updates.prepareUndo, { jobId });
  await owner.mutation(api.updates.undo, { jobId, previewHash, undoHash });
  expect((await owner.query(api.spending.cashFlowTrend, args)).some((row) => row.hasRecords)).toBe(false);
});
