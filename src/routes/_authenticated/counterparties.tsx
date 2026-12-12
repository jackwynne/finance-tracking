import {
  IconArrowsSort,
  IconArrowUpRight,
  IconChevronDown,
  IconChevronUp,
  IconDownload,
  IconLoader2,
  IconSearch,
  IconUpload,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  flexRender,
  functionalUpdate,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import { useMutation, useQuery } from 'convex/react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  counterpartyClassificationFormat,
  downloadJson,
  parseCounterpartyClassifications,
} from '@/features/finance/counterparty-classifications';
import {
  reportingToday,
  nzDate,
  EmptyState,
  formatMoney,
  NativeSelect,
  PageHeading,
  showError,
} from '@/features/finance/finance-ui';

import { api } from '../../../convex/_generated/api';

type CounterpartySort = 'name' | 'aliases' | 'defaultCategory' | 'transactionCount' | 'moneyOutMinor';

const counterpartySortSchema = z.enum(['name', 'aliases', 'defaultCategory', 'transactionCount', 'moneyOutMinor']);
const counterpartyTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

export const Route = createFileRoute('/_authenticated/counterparties')({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    sort: counterpartySortSchema.optional().catch(undefined),
    direction: z.enum(['asc', 'desc']).optional().catch(undefined),
  }).parse,
  component: CounterpartiesRoute,
});

function CounterpartiesRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Counterparties
      query={search.q ?? ''}
      sort={search.sort ?? 'moneyOutMinor'}
      direction={search.direction ?? 'desc'}
      onTableStateChange={({ query, sort, direction }) => {
        void navigate({
          search: {
            q: query || undefined,
            sort: sort === 'moneyOutMinor' ? undefined : sort,
            direction: direction === 'desc' ? undefined : direction,
          },
          replace: true,
        });
      }}
    />
  );
}

function Counterparties({
  query,
  sort,
  direction,
  onTableStateChange,
}: {
  query: string;
  sort: CounterpartySort;
  direction: 'asc' | 'desc';
  onTableStateChange: (state: { query: string; sort: CounterpartySort; direction: 'asc' | 'desc' }) => void;
}) {
  const counterparties = useQuery(api.finance.listCounterparties);
  type Counterparty = NonNullable<typeof counterparties>[number];
  const categories = useQuery(api.finance.listCategories);
  const update = useMutation(api.finance.updateCounterparty);
  const importClassifications = useMutation(api.finance.importCounterpartyClassifications);
  const classificationInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [limit, setLimit] = useState(50);
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const unassigned = useMemo(() => counterparties?.filter((row) => !row.defaultCategoryId) ?? [], [counterparties]);
  const sorting: SortingState = [{ id: sort, desc: direction === 'desc' }];
  const flatCategories = useMemo(
    () =>
      categories?.flatMap((group) => group.categories.map((category) => ({ ...category, groupName: group.name }))) ??
      [],
    [categories],
  );
  const categoryLabels = useMemo(
    () => new Map(flatCategories.map((category) => [category._id, `${category.groupName} · ${category.name}`])),
    [flatCategories],
  );
  const columns = useMemo<Array<ColumnDef<typeof counterpartyTableFeatures, Counterparty>>>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        size: 260,
        minSize: 180,
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-3 whitespace-normal">
            <span
              aria-hidden="true"
              className={`grid size-9 shrink-0 place-items-center rounded-full font-heading text-base ${row.original.defaultCategoryId ? 'bg-[#e0ebde] text-primary' : 'bg-[#faedd6] text-[#86511e]'}`}
            >
              {row.original.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="font-semibold [overflow-wrap:anywhere]">{row.original.name}</p>
              {row.original.lastSeen && (
                <p className="mt-0.5 text-xs text-muted-foreground">Last seen {nzDate(row.original.lastSeen)}</p>
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'aliases',
        accessorFn: (counterparty) => counterparty.aliases.length,
        header: 'Aliases',
        size: 90,
        minSize: 80,
        cell: ({ row }) =>
          row.original.aliases.length ? (
            <details className="text-xs whitespace-normal">
              <summary className="font-medium text-primary">
                {row.original.aliases.length}
                <span className="sr-only"> aliases for {row.original.name}</span>
              </summary>
              <ul className="mt-1 space-y-1 text-muted-foreground [overflow-wrap:anywhere]">
                {row.original.aliases.map((alias) => (
                  <li key={alias._id}>{alias.alias}</li>
                ))}
              </ul>
            </details>
          ) : (
            <span className="text-muted-foreground">0</span>
          ),
      },
      {
        id: 'defaultCategory',
        accessorFn: (counterparty) =>
          counterparty.defaultCategoryId
            ? (categoryLabels.get(counterparty.defaultCategoryId) ?? 'Unknown category')
            : 'No default',
        header: 'Default category',
        size: 300,
        minSize: 240,
        cell: ({ row }) => (
          <NativeSelect
            className={row.original.defaultCategoryId ? 'w-full' : 'w-full text-muted-foreground'}
            aria-label={`Default category for ${row.original.name}`}
            value={row.original.defaultCategoryId ?? ''}
            onChange={(event) =>
              void update({
                counterpartyId: row.original._id,
                defaultCategoryId: flatCategories.find((category) => category._id === event.target.value)?._id ?? null,
              }).catch(showError)
            }
          >
            <option value="">No default</option>
            {flatCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.groupName} · {category.name}
              </option>
            ))}
          </NativeSelect>
        ),
      },
      {
        accessorKey: 'transactionCount',
        header: 'Transactions',
        size: 130,
        minSize: 110,
        cell: ({ row }) => row.original.transactionCount,
      },
      {
        accessorKey: 'moneyOutMinor',
        header: 'Money out',
        size: 150,
        minSize: 130,
        sortFn: (rowA, rowB) => {
          const firstCurrency = rowA.original.totalsByCurrency.map((total) => total.currency).join(',');
          const secondCurrency = rowB.original.totalsByCurrency.map((total) => total.currency).join(',');
          if (firstCurrency !== secondCurrency) return firstCurrency.localeCompare(secondCurrency);
          if (rowA.original.totalsByCurrency.length > 1) return rowA.original.name.localeCompare(rowB.original.name);
          const first = rowA.original.moneyOutMinor;
          const second = rowB.original.moneyOutMinor;
          return first === second ? 0 : first > second ? 1 : -1;
        },
        cell: ({ row }) => (
          <span className="font-semibold">
            {!row.original.totalsByCurrency.length && '—'}
            {row.original.totalsByCurrency.map((total) => (
              <span key={total.currency} className="block">
                <span className="mr-1.5 text-[11px] font-medium text-muted-foreground">{total.currency}</span>
                {formatMoney(total.moneyOutMinor, total.currency)}
              </span>
            ))}
          </span>
        ),
      },
    ],
    [categoryLabels, flatCategories, update],
  );
  const table = useTable({
    features: counterpartyTableFeatures,
    data: onlyUnassigned ? unassigned : (counterparties ?? []),
    columns,
    state: { globalFilter: query, sorting },
    onGlobalFilterChange: (updater) => {
      const nextQuery = z.string().parse(functionalUpdate(updater, query));
      onTableStateChange({ query: nextQuery, sort, direction });
    },
    onSortingChange: (updater) => {
      const nextSorting = functionalUpdate(updater, sorting);
      const first = nextSorting.at(0);
      onTableStateChange({
        query,
        sort: counterpartySortSchema.catch('moneyOutMinor').parse(first?.id),
        direction: first?.desc === false ? 'asc' : 'desc',
      });
    },
    globalFilterFn: (row, _columnId, filterValue) => {
      const counterparty = row.original;
      const category = counterparty.defaultCategoryId
        ? categoryLabels.get(counterparty.defaultCategoryId)
        : 'No default';
      const searchable = [
        counterparty.name,
        ...counterparty.aliases.map((alias) => alias.alias),
        category,
        counterparty.transactionCount.toString(),
        ...counterparty.totalsByCurrency.map((total) => formatMoney(total.moneyOutMinor, total.currency)),
      ]
        .join(' ')
        .toLocaleLowerCase();
      return searchable.includes(String(filterValue).trim().toLocaleLowerCase());
    },
  });

  const matches = table.getRowModel().rows;
  const visibleRows = matches.slice(0, limit);
  const exportClassifications = () => {
    if (!counterparties || !categories) return;
    downloadJson(`counterparty-classifications-${reportingToday()}.json`, {
      format: counterpartyClassificationFormat,
      version: 1,
      instructions: [
        'Classify every counterparty using the category catalogue in this file.',
        'Only change categoryId inside classifications. Use an exact category id from categories, or null when no category fits.',
        'Do not add, remove, or reorder classifications, and do not change counterpartyId.',
        'Return the complete document as valid JSON with no Markdown fences or commentary.',
      ],
      categories: categories.flatMap((group) =>
        group.categories.map((category) => ({
          id: category._id,
          name: category.name,
          group: group.name,
          kind: group.kind,
        })),
      ),
      classifications: counterparties.map((counterparty) => ({
        counterpartyId: counterparty._id,
        name: counterparty.name,
        aliases: counterparty.aliases.map((alias) => alias.alias),
        transactionCount: counterparty.transactionCount,
        totalsByCurrency: counterparty.totalsByCurrency.map((total) => ({
          currency: total.currency,
          moneyInMinor: total.moneyInMinor.toString(),
          moneyOutMinor: total.moneyOutMinor.toString(),
        })),
        lastSeen: counterparty.lastSeen,
        categoryId: counterparty.defaultCategoryId ?? null,
      })),
    });
    toast.success(`Exported ${counterparties.length} counterparties.`);
  };

  const onClassificationFile = async (file: File) => {
    setIsImporting(true);
    try {
      const classifications = parseCounterpartyClassifications(await file.text());
      const seenCounterparties = new Set<string>();
      const importedClassifications = classifications.map((classification) => {
        if (seenCounterparties.has(classification.counterpartyId))
          throw new Error(`Counterparty ${classification.counterpartyId} appears more than once.`);
        seenCounterparties.add(classification.counterpartyId);
        const counterparty = counterparties?.find((entry) => entry._id === classification.counterpartyId);
        if (!counterparty) throw new Error(`Counterparty ${classification.counterpartyId} is not in this workspace.`);
        const category = flatCategories.find((entry) => entry._id === classification.categoryId);
        if (classification.categoryId !== null && !category)
          throw new Error(`Category ${classification.categoryId} is not in this workspace.`);
        return { counterpartyId: counterparty._id, categoryId: category?._id ?? null };
      });

      let updated = 0;
      let unchanged = 0;
      for (let start = 0; start < classifications.length; start += 250) {
        const result = await importClassifications({
          classifications: importedClassifications.slice(start, start + 250),
        });
        updated += result.updated;
        unchanged += result.unchanged;
      }
      toast.success(`Imported ${classifications.length} classifications: ${updated} updated, ${unchanged} unchanged.`);
    } catch (error) {
      showError(error instanceof SyntaxError ? new Error('The selected file is not valid JSON.') : error);
    } finally {
      setIsImporting(false);
      if (classificationInputRef.current) classificationInputRef.current.value = '';
    }
  };

  return (
    <>
      <PageHeading
        title="Counterparties"
        description="Choose a category for each merchant or payer to use on future imports."
        action={
          <div className="flex flex-wrap gap-2">
            <input
              ref={classificationInputRef}
              className="hidden"
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onClassificationFile(file);
              }}
            />
            <Button
              variant="outline"
              disabled={!counterparties?.length || !categories?.length}
              onClick={exportClassifications}
            >
              <IconDownload />
              Export for AI
            </Button>
            <Button
              disabled={isImporting || !counterparties?.length || !categories?.length}
              onClick={() => classificationInputRef.current?.click()}
            >
              {isImporting ? <IconLoader2 className="animate-spin" /> : <IconUpload />}
              {isImporting ? 'Importing…' : 'Import defaults'}
            </Button>
          </div>
        }
      />
      {counterparties === undefined || !categories ? (
        <p role="status">Loading counterparties…</p>
      ) : counterparties.length ? (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d6e0d0] bg-[#e8efdf] px-5 py-4">
            <div className="min-w-0 flex-1 basis-56">
              <h2 className="font-heading text-xl font-medium tracking-tight">
                {counterparties.length - unassigned.length} of {counterparties.length} have a default
              </h2>
              <div className="mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-[#cbdac3]">
                <div
                  className="h-full bg-primary"
                  style={{ width: (1 - unassigned.length / counterparties.length) * 100 + '%' }}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={onlyUnassigned}
                onChange={(event) => setOnlyUnassigned(event.target.checked)}
              />
              Only without a default ({unassigned.length})
            </label>
          </div>
          <Card className="py-0">
            <CardContent className="px-0">
              <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-sm">
                  <IconSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    className="pl-8"
                    type="search"
                    value={query}
                    onChange={(event) => onTableStateChange({ query: event.target.value, sort, direction })}
                    placeholder="Search names, aliases or categories…"
                    aria-label="Search counterparties"
                  />
                </div>
                <div className="text-sm text-muted-foreground" aria-live="polite">
                  {table.getFilteredRowModel().rows.length === counterparties.length
                    ? `${counterparties.length} counterparties`
                    : `${table.getFilteredRowModel().rows.length} of ${counterparties.length} counterparties`}
                </div>
              </div>
              <div className="lg:hidden">
                <div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2">
                  <NativeSelect
                    aria-label="Sort counterparties by"
                    value={sort}
                    onChange={(event) =>
                      onTableStateChange({ query, sort: counterpartySortSchema.parse(event.target.value), direction })
                    }
                  >
                    <option value="name">Name</option>
                    <option value="aliases">Aliases</option>
                    <option value="defaultCategory">Default category</option>
                    <option value="transactionCount">Transactions</option>
                    <option value="moneyOutMinor">Money out</option>
                  </NativeSelect>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onTableStateChange({ query, sort, direction: direction === 'asc' ? 'desc' : 'asc' })}
                  >
                    <IconArrowsSort />
                    {direction === 'asc' ? 'Ascending' : 'Descending'}
                  </Button>
                </div>
                {table.getRowModel().rows.length === 0 && (
                  <p className="p-6 text-sm text-muted-foreground">No matches. Try changing the search or filter.</p>
                )}
                <ul className="divide-y">
                  {visibleRows.map((row) => (
                    <li key={row.id} className="grid gap-3 p-4">
                      {row.getVisibleCells().map((cell) => {
                        const id = cell.column.id;
                        const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                        return id === 'name' || id === 'defaultCategory' ? (
                          <div className="min-w-0" key={id}>
                            {content}
                          </div>
                        ) : (
                          <div key={id} className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-muted-foreground">
                              {id === 'moneyOutMinor'
                                ? 'Money out'
                                : id === 'transactionCount'
                                  ? 'Transactions'
                                  : 'Aliases'}
                            </span>
                            <div className="min-w-0 text-right">{content}</div>
                          </div>
                        );
                      })}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="hidden lg:block">
                <Table className="table-fixed" style={{ minWidth: table.getTotalSize() }}>
                  <TableHeader>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => {
                          const sorted = header.column.getIsSorted();
                          const numeric =
                            header.column.id === 'transactionCount' || header.column.id === 'moneyOutMinor';
                          return (
                            <TableHead
                              key={header.id}
                              className={`${header.column.id === 'name' ? 'pl-4' : ''} ${
                                header.column.id === 'moneyOutMinor' ? 'pr-4' : ''
                              } ${numeric ? 'text-right' : ''}`}
                              style={{ width: header.getSize() }}
                              aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                            >
                              {header.isPlaceholder ? null : (
                                <button
                                  type="button"
                                  className={`group flex w-full items-center gap-1.5 rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 ${
                                    numeric ? 'justify-end' : ''
                                  }`}
                                  onClick={header.column.getToggleSortingHandler()}
                                >
                                  {flexRender(header.column.columnDef.header, header.getContext())}
                                  {sorted === 'asc' ? (
                                    <IconChevronUp aria-hidden="true" className="size-4" />
                                  ) : sorted === 'desc' ? (
                                    <IconChevronDown aria-hidden="true" className="size-4" />
                                  ) : (
                                    <IconArrowsSort
                                      aria-hidden="true"
                                      className="size-3.5 text-muted-foreground/60 group-hover:text-primary"
                                    />
                                  )}
                                </button>
                              )}
                            </TableHead>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {table.getRowModel().rows.length ? (
                      visibleRows.map((row) => (
                        <TableRow key={row.id}>
                          {row.getVisibleCells().map((cell) => {
                            const numeric = cell.column.id === 'transactionCount' || cell.column.id === 'moneyOutMinor';
                            return (
                              <TableCell
                                key={cell.id}
                                className={`${cell.column.id === 'name' ? 'pl-4' : ''} ${
                                  cell.column.id === 'moneyOutMinor' ? 'pr-4' : ''
                                } ${numeric ? 'text-right' : ''}`}
                                style={{ width: cell.column.getSize() }}
                              >
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                          No matches. Try changing the search or filter.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {matches.length > limit && (
                <div className="flex justify-center border-t py-4">
                  <Button variant="outline" onClick={() => setLimit(limit + 50)}>
                    Show more ({matches.length - limit} remaining)
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
          <p className="mt-4 max-w-3xl text-xs leading-5 text-muted-foreground">
            Totals cover up to 5,000 recent transactions. Variations of Myki, Uber, DiDi and Les Mills can share a
            default when their categories agree.
          </p>
        </>
      ) : (
        <Card className="items-center py-10">
          <EmptyState
            art="market"
            title="No counterparties yet"
            detail="Import a bank statement to start organising your merchants and payers."
          />
          <Link to="/imports" className="flex items-center gap-1 font-semibold text-primary hover:underline">
            Import a statement <IconArrowUpRight className="size-4" />
          </Link>
        </Card>
      )}
    </>
  );
}
