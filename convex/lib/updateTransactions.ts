import { ConvexError } from 'convex/values';
import type { Infer } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import type { newTransaction, newTransactionsGroup } from '../updateTables';
import { assertOwner } from './auth';
import { validateCashEntry } from './cashEntries';

type Context = QueryCtx | MutationCtx;
type Entry = Infer<typeof newTransaction>;
type Group = Infer<typeof newTransactionsGroup>;

async function transactionFields(ctx: Context, ownerId: Id<'profiles'>, entry: Entry) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/.test(entry.sourceId))
    throw new ConvexError('Use a stable source ID of up to 200 letters, digits or ._:/- characters.');
  if (!/^-?[1-9][0-9]{0,18}$/.test(entry.amountMinor))
    throw new ConvexError('Enter a nonzero integer amount in minor units as a string.');
  const amount = BigInt(entry.amountMinor);
  return await validateCashEntry(ctx, {
    ownerId,
    kind: amount < 0n ? 'expense' : 'income',
    accountId: entry.accountId,
    postedDate: entry.postedDate,
    amountMinor: amount < 0n ? -amount : amount,
    description: entry.description,
    categoryId: entry.categoryId,
    notes: entry.notes,
  });
}

export async function captureTransactionAdditions(
  ctx: Context,
  ownerId: Id<'profiles'>,
  groups: Array<Group>,
  checkRevision: boolean,
) {
  if (groups.some((group) => !group.entries.length))
    throw new ConvexError('Add at least one transaction to each new transactions group.');
  const entries = groups.flatMap((group) => group.entries);
  if (new Set(entries.map((entry) => entry.sourceId)).size !== entries.length)
    throw new ConvexError('A transaction source ID occurs more than once in this proposal.');
  return await Promise.all(
    entries.map(async (entry) => {
      const { sourceId } = entry;
      const source = await ctx.db
        .query('reviewedTransactionSources')
        .withIndex('by_ownerId_and_sourceId', (q) => q.eq('ownerId', ownerId).eq('sourceId', sourceId))
        .unique();
      if (source) {
        if (checkRevision) throw new ConvexError(`Source ID ${sourceId} was already used in job ${source.jobId}.`);
        const transaction = assertOwner(await ctx.db.get('transactions', source.transactionId), ownerId);
        return { source, transaction };
      }
      if (checkRevision) await transactionFields(ctx, ownerId, entry);
      const account = assertOwner(await ctx.db.get('accounts', entry.accountId), ownerId);
      const category = entry.categoryId ? assertOwner(await ctx.db.get('categories', entry.categoryId), ownerId) : null;
      const categoryGroup = category
        ? assertOwner(await ctx.db.get('categoryGroups', category.groupId), ownerId)
        : null;
      return {
        sourceId,
        account: {
          name: account.name,
          currency: account.currency,
          archived: account.archived,
          mergedInto: account.mergedInto,
        },
        category: category && { name: category.name, groupId: category.groupId, archived: category.archived },
        categoryGroup: categoryGroup && { kind: categoryGroup.kind, archived: categoryGroup.archived },
      };
    }),
  );
}

export async function addReviewedTransactions(
  ctx: MutationCtx,
  job: { _id: Id<'updateJobs'>; ownerId: Id<'profiles'> },
  group: Group,
) {
  return await Promise.all(
    group.entries.map(async (entry) => {
      const fields = await transactionFields(ctx, job.ownerId, entry);
      const transactionId = await ctx.db.insert('transactions', {
        ...fields,
        origin: 'assistant',
        categoryProvenance: fields.categoryId ? 'assistant' : undefined,
      });
      const receipt = { transactionId, sourceId: entry.sourceId };
      await ctx.db.insert('reviewedTransactionSources', { ...receipt, ownerId: job.ownerId, jobId: job._id });
      return receipt;
    }),
  );
}
