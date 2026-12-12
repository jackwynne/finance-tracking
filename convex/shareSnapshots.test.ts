/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { expect, test } from 'vitest';

import { shareHoldings, shareKey, shareSnapshotValue, shareSubtotals } from '../src/features/finance/share-values';
import { api } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');

test('share entry uses decimal arithmetic and accepts a zero-value close', () => {
  expect(shareSnapshotValue('0.3', '0.2', 'unitPrice')).toBe('0.06');
  expect(shareSnapshotValue('0', '0', 'total')).toBe('0');
  expect(() => shareSnapshotValue('0', '12', 'total')).toThrow('zero value');
  expect(() => shareSnapshotValue('-1', '1', 'unitPrice')).toThrow('zero or more shares');
  expect(() => shareSnapshotValue('1', '0', 'unitPrice')).toThrow('price above zero');
  expect(() => shareSnapshotValue('1e-3', '1', 'unitPrice')).toThrow('Use a decimal');
});

test('holding identity is stable across ticker casing and account spacing, with separate accounts and currencies', () => {
  const identity = { account: 'Personal Broker', instrument: 'ASX:VAS', currency: 'AUD' };
  expect(shareKey(identity)).toBe(shareKey({ ...identity, account: ' personal   broker ', instrument: 'asx:vas' }));
  expect(shareKey(identity)).not.toBe(shareKey({ ...identity, account: 'Joint broker' }));
  expect(shareKey(identity)).not.toBe(shareKey({ ...identity, currency: 'NZD' }));
});

test('share subtotals remain in their original currencies and omit missing valuations', () => {
  expect(
    shareSubtotals([
      { currency: 'NZD', nativeValue: '0.1' },
      { currency: 'NZD', nativeValue: '0.2' },
      { currency: 'AUD', nativeValue: '12.34' },
      { currency: 'AUD', nativeValue: null },
    ]),
  ).toEqual([
    { currency: 'AUD', value: '12.34' },
    { currency: 'NZD', value: '0.3' },
  ]);
});

test('new shares and updates appear in wealth while retirement and cash stay outside the shares list', async () => {
  const t = convexTest(schema, modules);
  const owner = t.withIdentity({ tokenIdentifier: 'test|shares', subject: 'shares', issuer: 'test' });
  await owner.mutation(api.profiles.ensureCurrent, {});

  const identity = { account: 'Broker', instrument: 'NZX:USG', currency: 'NZD' };
  const snapshot = {
    ...identity,
    key: shareKey(identity),
    name: 'US 500',
    retirement: false,
    debt: false,
    ownershipShare: '0.5',
    snapshotDate: '2026-09-01',
    basis: 'trade' as const,
    sameDayCovered: true,
    units: '10.5',
    value: shareSnapshotValue('10.5', '20', 'unitPrice'),
    source: 'September statement',
    evidence: '10.5 units at 20 NZD per unit',
  };
  const id = await owner.mutation(api.portfolio.savePosition, snapshot);
  await owner.mutation(api.portfolio.savePosition, {
    ...snapshot,
    key: 'retirement-fund',
    retirement: true,
    ownershipShare: '1',
  });
  await owner.mutation(api.portfolio.savePosition, {
    ...snapshot,
    key: 'property',
    name: 'Property',
    instrument: 'property',
    ownershipShare: '1',
    units: '0',
    value: '500',
  });
  const closed = await owner.mutation(api.portfolio.savePosition, {
    ...snapshot,
    snapshotDate: '2026-09-30',
    units: '0',
    value: shareSnapshotValue('0', '0', 'total'),
    evidence: 'No remaining shares',
  });

  const before = await owner.query(api.portfolio.getExposure, { asOf: '2026-09-01', currency: 'NZD' });
  const after = await owner.query(api.portfolio.getExposure, { asOf: '2026-09-30', currency: 'NZD' });
  expect(closed).toBe(id);
  expect(before.net).toBe('815');
  expect(after.net).toBe('710');
  expect(shareHoldings(before).map(({ row }) => row.nativeValue)).toEqual(['105']);
  expect(shareHoldings(after).map(({ row }) => row.nativeValue)).toEqual(['0']);
});
