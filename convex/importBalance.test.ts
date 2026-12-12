/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { expect, test, vi } from 'vitest';

import { api, internal } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');

test.each([
  { origin: 'assistant', voided: false },
  { origin: 'manual', voided: false },
  { origin: 'assistant', voided: true },
] as const)(
  'duplicate import and rollback preserve a $origin entry with voided=$voided',
  async ({ origin, voided }) => {
    vi.useFakeTimers();
    try {
      const t = convexTest(schema, modules);
      const owner = t.withIdentity({ tokenIdentifier: 'test|owner', subject: 'owner', issuer: 'test' });
      await owner.mutation(api.profiles.ensureCurrent, {});
      const profile = await owner.query(api.profiles.current, {});
      if (!profile) throw new Error('Missing profile');
      const accountId = await owner.mutation(api.finance.createAccount, {
        name: 'Card',
        type: 'creditCard',
        currency: 'AUD',
        mask: '1369',
      });
      const fixture = await t.run(async (ctx) => {
        const ownerId = profile._id;
        const importId = await ctx.db.insert('imports', {
          ownerId,
          accountId,
          storageId: await ctx.storage.store(new Blob(['statement'])),
          fileName: 'statement.ofx',
          size: 9,
          sha256: 'statement',
          format: 'ofx',
          status: 'ready',
          totalRows: 1,
          readyRows: 0,
          pendingRows: 0,
          duplicateRows: 1,
          possibleDuplicateRows: 0,
          invalidRows: 0,
          committedRows: 0,
          startedAt: 1,
        });
        const fields = {
          ownerId,
          postedDate: '2026-10-01',
          amountMinor: -3850n,
          currency: 'AUD',
          rawDescription: 'Groceries',
          normalizedDescription: 'groceries',
        };
        const originalId = await ctx.db.insert('transactions', {
          ...fields,
          accountId,
          excluded: false,
          reportingKind: 'standard',
          origin,
          voided,
        });
        const rowId = await ctx.db.insert('importRows', {
          ...fields,
          importId,
          rowNumber: 1,
          status: 'duplicate',
          format: 'ofx',
          dedupeKey: 'statement:1',
          sourceJson: '{}',
          transactionId: originalId,
        });
        return { importId, rowId, originalId };
      });
      await owner.mutation(api.imports.commit, { importId: fixture.importId });
      await t.finishAllScheduledFunctions(() => vi.runAllTimers());
      const row = await t.run((ctx) => ctx.db.get('importRows', fixture.rowId));
      expect(row?.status).toBe('committed');
      if (!row?.transactionId) throw new Error('Missing transaction for the committed row.');
      if (voided) expect(row.transactionId).not.toBe(fixture.originalId);
      else expect(row.transactionId).toBe(fixture.originalId);
      const committedId = row.transactionId;
      expect(await t.run((ctx) => ctx.db.get('transactions', committedId))).toMatchObject({ voided: false });
      await owner.mutation(api.imports.rollback, { importId: fixture.importId });
      await t.finishAllScheduledFunctions(() => vi.runAllTimers());
      expect(await t.run((ctx) => ctx.db.get('transactions', committedId))).toMatchObject({ voided });
      expect(await t.run((ctx) => ctx.db.get('transactions', fixture.originalId))).toMatchObject({ origin, voided });
    } finally {
      vi.useRealTimers();
    }
  },
);

test('importing older statements preserves the latest account balance and stores historical evidence', async () => {
  vi.useFakeTimers();
  try {
    const t = convexTest(schema, modules);
    const owner = t.withIdentity({ tokenIdentifier: 'test|balance', subject: 'balance', issuer: 'test' });
    await owner.mutation(api.profiles.ensureCurrent, {});
    const profile = await owner.query(api.profiles.current, {});
    if (!profile) throw new Error('Missing profile');
    const accountId = await t.run((ctx) =>
      ctx.db.insert('accounts', {
        ownerId: profile._id,
        name: 'Card',
        mask: '1369',
        type: 'creditCard',
        currency: 'NZD',
        archived: false,
        currentLedgerMinor: -87438n,
        currentAvailableMinor: 912562n,
        balanceAsOf: '2026-09-23',
      }),
    );
    for (const [date, ledger] of [
      ['2026-06-23', 379449n],
      ['2026-10-01', 12000n],
    ] as const) {
      const importId = await t.run(async (ctx) =>
        ctx.db.insert('imports', {
          ownerId: profile._id,
          accountId,
          storageId: await ctx.storage.store(new Blob(['statement'])),
          fileName: 'statement.ofx',
          size: 9,
          sha256: date,
          format: 'ofx',
          status: 'committing',
          totalRows: 0,
          readyRows: 0,
          pendingRows: 0,
          duplicateRows: 0,
          possibleDuplicateRows: 0,
          invalidRows: 0,
          committedRows: 0,
          startedAt: 1,
          balanceDate: date,
          ledgerMinor: ledger,
          availableMinor: 500n,
        }),
      );
      await t.mutation(internal.imports.commitBatch, { importId });
      expect(await t.run((ctx) => ctx.db.get('accounts', accountId))).toMatchObject(
        date === '2026-06-23'
          ? { currentLedgerMinor: -87438n, currentAvailableMinor: 912562n, balanceAsOf: '2026-09-23' }
          : { currentLedgerMinor: -12000n, currentAvailableMinor: 500n, balanceAsOf: '2026-10-01' },
      );
      expect(
        await t.run((ctx) =>
          ctx.db
            .query('balanceSnapshots')
            .withIndex('by_importId', (q) => q.eq('importId', importId))
            .unique(),
        ),
      ).toMatchObject({ date, ledgerMinor: -ledger, voided: false });
    }
    await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  } finally {
    vi.useRealTimers();
  }
});
