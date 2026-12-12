import { ConvexError } from 'convex/values';
import { z } from 'zod';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { assertOwner } from './auth';
import { normalizeText } from './finance';

export type CashEntryKind = 'income' | 'expense';

export async function validateCashEntry(
  ctx: QueryCtx | MutationCtx,
  input: {
    ownerId: Id<'profiles'>;
    accountId: Id<'accounts'>;
    kind: CashEntryKind;
    categoryId?: Id<'categories'>;
    postedDate: string;
    amountMinor: bigint;
    description: string;
    notes?: string;
  },
) {
  const description = input.description.trim();
  if (!description || description.length > 200) throw new ConvexError('Enter a description up to 200 characters.');
  const notes = input.notes?.trim();
  if (notes && notes.length > 1000) throw new ConvexError('Use at most 1,000 characters for notes.');
  if (!z.iso.date().safeParse(input.postedDate).success) throw new ConvexError('Enter a valid transaction date.');
  if (input.amountMinor <= 0n || input.amountMinor > 2n ** 63n - 1n)
    throw new ConvexError('Enter a positive amount within the ledger limit.');

  const account = assertOwner(await ctx.db.get('accounts', input.accountId), input.ownerId);
  if (account.archived || account.mergedInto) throw new ConvexError('Choose an active account.');
  if (input.categoryId) {
    const category = assertOwner(await ctx.db.get('categories', input.categoryId), input.ownerId);
    const group = assertOwner(await ctx.db.get('categoryGroups', category.groupId), input.ownerId);
    if (category.archived || group.archived || group.kind !== input.kind)
      throw new ConvexError(`Choose an active ${input.kind} category.`);
  }

  return {
    ownerId: input.ownerId,
    accountId: input.accountId,
    postedDate: input.postedDate,
    amountMinor: input.kind === 'expense' ? -input.amountMinor : input.amountMinor,
    currency: account.currency,
    rawDescription: description,
    normalizedDescription: normalizeText(description),
    categoryId: input.categoryId,
    categoryProvenance: input.categoryId ? 'manual' : undefined,
    notes: notes || undefined,
    reportingTreatment: input.kind,
    reportingKind: 'standard',
    excluded: false,
    voided: false,
  } satisfies Omit<Doc<'transactions'>, '_id' | '_creationTime'>;
}

export async function assertCashEntryCanBeVoided(ctx: QueryCtx | MutationCtx, transactionId: Id<'transactions'>) {
  const [fileSource, bankSource, split, outgoingLink, incomingLink] = await Promise.all([
    ctx.db
      .query('transactionSources')
      .withIndex('by_transactionId', (q) => q.eq('transactionId', transactionId))
      // eslint-disable-next-line @convex-dev/no-filter-in-query -- Check for any active file source in the indexed transaction range.
      .filter((q) => q.eq(q.field('voided'), false))
      .first(),
    ctx.db
      .query('akahuEvidence')
      .withIndex('by_transactionId', (q) => q.eq('transactionId', transactionId))
      // eslint-disable-next-line @convex-dev/no-filter-in-query -- Check for any bank evidence still linked in the indexed transaction range.
      .filter((q) => q.neq(q.field('state'), 'removed'))
      .first(),
    ctx.db
      .query('transactionSplits')
      .withIndex('by_transactionId', (q) => q.eq('transactionId', transactionId))
      .unique(),
    ctx.db
      .query('transactionLinks')
      .withIndex('by_fromTransactionId', (q) => q.eq('fromTransactionId', transactionId))
      // eslint-disable-next-line @convex-dev/no-filter-in-query -- Check for any confirmed link in the indexed transaction range.
      .filter((q) => q.eq(q.field('status'), 'confirmed'))
      .first(),
    ctx.db
      .query('transactionLinks')
      .withIndex('by_toTransactionId', (q) => q.eq('toTransactionId', transactionId))
      // eslint-disable-next-line @convex-dev/no-filter-in-query -- Check for any confirmed link in the indexed transaction range.
      .filter((q) => q.eq(q.field('status'), 'confirmed'))
      .first(),
  ]);
  if (fileSource || bankSource)
    throw new ConvexError('This transaction has active imported evidence. You can exclude it from reports.');
  if (split || outgoingLink || incomingLink)
    throw new ConvexError('This transaction has a split or confirmed link. You can exclude it from reports.');
}
