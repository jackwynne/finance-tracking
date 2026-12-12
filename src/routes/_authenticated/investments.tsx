import {
  IconArrowsExchange,
  IconChartCandle,
  IconChevronDown,
  IconChevronRight,
  IconDownload,
  IconFileSpreadsheet,
  IconFileUpload,
  IconHistory,
  IconLoader2,
  IconSearch,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  EmptyState,
  formatMoney,
  ImportStat,
  nzDate,
  PageHeading,
  showError,
  StatusBadge,
} from '@/features/finance/finance-ui';
import { ImportUploadQueue, useImportUploadQueue } from '@/features/finance/import-upload-queue';
import { ShareHoldings } from '@/features/finance/share-holdings';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/investments')({
  validateSearch: z.object({
    view: z.enum(['holdings', 'activity', 'imports']).optional().catch(undefined),
    importId: z.string().optional().catch(undefined),
  }).parse,
  component: InvestmentsRoute,
});

function InvestmentsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = search.view ?? (search.importId ? 'imports' : 'holdings');
  const queue = useInvestmentUploadQueue();

  return (
    <>
      <PageHeading title="Shares" description="Record holdings, trace changes and review provider files." />
      <nav aria-label="Shares" className="mb-5 flex flex-wrap gap-1 rounded-xl border bg-card p-1.5">
        {shareViews.map((item) => (
          <Link
            key={item.view}
            to="/investments"
            search={{ view: item.view }}
            aria-current={view === item.view ? 'page' : undefined}
            className="flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-[#e3ebdf] aria-[current=page]:text-[#163e34]"
          >
            <item.icon className="size-4" aria-hidden="true" /> {item.label}
          </Link>
        ))}
      </nav>
      {view === 'holdings' && <ShareHoldings />}
      {view === 'activity' && <InvestmentActivity />}
      {view === 'imports' && (
        <InvestmentImports
          queue={queue}
          selectedImportId={search.importId}
          onSelectedImportChange={(importId) => {
            void navigate({ search: { view: 'imports', importId }, replace: true });
          }}
        />
      )}
    </>
  );
}

const shareViews = [
  { view: 'holdings', label: 'Holdings', icon: IconChartCandle },
  { view: 'activity', label: 'Activity', icon: IconHistory },
  { view: 'imports', label: 'Imports', icon: IconFileSpreadsheet },
] as const;

function InvestmentImports({
  queue,
  selectedImportId,
  onSelectedImportChange,
}: {
  queue: ReturnType<typeof useInvestmentUploadQueue>;
  selectedImportId?: string;
  onSelectedImportChange: (importId: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const imports = useQuery(api.investmentImports.list);
  const commit = useMutation(api.investmentImports.commit);
  const rollback = useMutation(api.investmentImports.rollback);

  const selectedId =
    imports?.find((entry) => entry._id === selectedImportId)?._id ??
    imports?.find((entry) => entry.status === 'ready')?._id ??
    imports?.[0]?._id ??
    null;
  const preview = useQuery(api.investmentImports.preview, selectedId ? { importId: selectedId } : 'skip');
  const downloadUrl = useQuery(api.investmentImports.sourceDownloadUrl, selectedId ? { importId: selectedId } : 'skip');
  const selected = preview?.importJob;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#d2ddcd] bg-[#e7eddf] p-4 sm:p-6">
        <div className="flex min-w-0 items-start gap-4">
          <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-[#d2e0cb] text-[#205243] sm:grid">
            <IconFileSpreadsheet aria-hidden="true" className="size-6" />
          </span>
          <div>
            <h2 className="font-heading text-2xl">Investment CSVs</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload a Smart, Simplicity or Hostplus transaction export and review its rows.
            </p>
          </div>
        </div>
        <input
          ref={fileRef}
          className="hidden"
          type="file"
          multiple
          accept=".csv,text/csv"
          onChange={(event) => {
            queue.add(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <Button onClick={() => fileRef.current?.click()} disabled={queue.uploading}>
          {queue.uploading ? <IconLoader2 className="animate-spin" /> : <IconFileUpload />}
          Import investment CSVs
        </Button>
      </div>

      <ImportUploadQueue
        entries={queue.entries}
        uploading={queue.uploading}
        onReview={(importId) => onSelectedImportChange(importId)}
        onRetry={queue.retry}
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Investment imports</CardTitle>
            <CardDescription>
              {imports
                ? `${imports.filter((entry) => entry.status === 'ready').length} files waiting for review.`
                : 'Loading imports…'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {imports === undefined ? null : imports.length > 0 ? (
              imports.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  aria-pressed={selectedId === item._id}
                  onClick={() => onSelectedImportChange(item._id)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${selectedId === item._id ? 'border-[#a0b69e] bg-[#ebf1e7]' : 'hover:bg-muted/60'}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{item.fileName}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {new Date(item.startedAt).toLocaleString('en-NZ')}
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                  <IconChevronRight className="size-4 text-muted-foreground" />
                </button>
              ))
            ) : (
              <EmptyState title="No investment imports" detail="Upload a supported CSV export to begin." />
            )}
          </CardContent>
        </Card>

        <Card>
          {selectedId && !preview ? (
            <p className="p-4 text-sm text-muted-foreground">Loading import preview…</p>
          ) : !selected ? (
            <EmptyState
              art="review"
              title="Choose an investment import"
              detail="Select an earlier import or upload a CSV to review it."
            />
          ) : (
            <>
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle className="wrap-anywhere">{selected.fileName}</CardTitle>
                    <CardDescription>
                      {selected.detectedAccountName ?? 'Detecting investment account'}
                      {selected.dateFrom && selected.dateTo
                        ? ` · ${nzDate(selected.dateFrom)} – ${nzDate(selected.dateTo)}`
                        : ''}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selected.status} />
                    {downloadUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        nativeButton={false}
                        render={<a href={downloadUrl} download={selected.fileName} />}
                      >
                        <IconDownload />
                        Source
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {(selected.status === 'uploaded' ||
                  selected.status === 'parsing' ||
                  selected.status === 'committing') && (
                  <div className="space-y-3 py-6 text-center">
                    <IconLoader2 className="mx-auto size-7 animate-spin text-primary" />
                    <div className="font-heading font-medium">
                      {selected.status === 'committing'
                        ? 'Applying your investment import…'
                        : 'Reading your investment export…'}
                    </div>
                    <Progress value={selected.totalRows ? (selected.committedRows / selected.totalRows) * 100 : 35} />
                  </div>
                )}
                {selected.error && (
                  <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive">
                    {selected.error}
                  </div>
                )}
                {selected.totalRows > 0 && (
                  <div className="grid grid-cols-2 gap-2 border-y py-3 sm:grid-cols-4">
                    <ImportStat label="New" value={selected.readyRows} />
                    <ImportStat label="Duplicates" value={selected.duplicateRows} />
                    <ImportStat label="Invalid" value={selected.invalidRows} />
                    <ImportStat label="Committed" value={selected.committedRows} />
                  </div>
                )}
                {selected.status === 'ready' && (
                  <div className="flex flex-col justify-between gap-4 rounded-xl border bg-muted/45 p-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="font-heading font-medium">Ready to commit</div>
                      <div className="text-sm text-muted-foreground">
                        {selected.readyRows} new transactions will be stored. {selected.duplicateRows} previously
                        imported transactions will only be linked to this audit record.
                      </div>
                    </div>
                    <Button
                      onClick={() =>
                        void commit({ importId: selected._id })
                          .then(() => toast.success('Investment import is being committed.'))
                          .catch(showError)
                      }
                    >
                      Commit investment import
                    </Button>
                  </div>
                )}
                {selected.status === 'committed' && (
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="font-heading font-medium">Investment import complete</div>
                      <div className="text-sm text-muted-foreground">
                        {selected.committedRows} rows saved with links to the original CSV.
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (window.confirm('Roll back this investment import? The audit trail will remain.'))
                          void rollback({ importId: selected._id })
                            .then(() => toast.success('Investment rollback started.'))
                            .catch(showError);
                      }}
                    >
                      Roll back
                    </Button>
                  </div>
                )}
                {preview.rows.length > 0 && (
                  <div>
                    <div className="mb-3 font-heading font-medium">Preview</div>
                    <div className="max-h-80 overflow-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Investment</TableHead>
                            <TableHead>Activity</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Units</TableHead>
                            <TableHead className="text-right">Price</TableHead>
                            <TableHead className="text-right">Value</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {preview.rows.slice(0, 100).map((row) => (
                            <TableRow key={row._id}>
                              <TableCell>{nzDate(row.effectiveDate)}</TableCell>
                              <TableCell>{row.instrumentCode ?? 'Fund'}</TableCell>
                              <TableCell>
                                <div className="max-w-64 truncate">{row.transactionType}</div>
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={row.status} />
                              </TableCell>
                              <TableCell className="text-right font-heading">{row.units}</TableCell>
                              <TableCell className="text-right font-heading">
                                {row.unitPrice ? `${row.currency} ${row.unitPrice}` : '—'}
                              </TableCell>
                              <TableCell className="text-right font-heading font-medium">
                                {formatMoney(row.amountMinor, row.currency)} {row.currency}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </>
  );
}

function useInvestmentUploadQueue() {
  const generateUrl = useMutation(api.investmentImports.generateUploadUrl);
  const createImport = useMutation(api.investmentImports.create);

  async function upload(file: File) {
    if (!/\.csv$/i.test(file.name)) throw new Error('Choose a Smart, Simplicity or Hostplus CSV transaction export.');

    const url = await generateUrl();
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'text/csv' },
      body: file,
    });
    if (!response.ok) throw new Error('The file upload failed.');
    const uploaded = z.object({ storageId: z.string().min(1) }).parse(await response.json());
    // SAFETY: the authenticated Convex upload endpoint returned this ID; createImport validates its storage-table identity.
    const storageId = uploaded.storageId as Id<'_storage'>;
    return await createImport({ storageId, fileName: file.name });
  }

  return useImportUploadQueue(upload);
}

function InvestmentActivity() {
  const transactions = useQuery(api.investmentImports.listTransactions);
  const [search, setSearch] = useState('');
  const visible = transactions?.filter((item) =>
    [item.account?.name ?? '', item.instrumentCode ?? '', item.transactionType, item.description].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="gap-3 border-b pb-4 sm:flex sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Imported activity</CardTitle>
          <CardDescription>
            Transactions from provider CSVs. Record a dated holding to include its value in Wealth.
          </CardDescription>
        </div>
        <Button nativeButton={false} variant="outline" render={<Link to="/investments" search={{ view: 'imports' }} />}>
          <IconFileSpreadsheet /> Review imports
        </Button>
      </CardHeader>
      {transactions && transactions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-4 py-3 sm:px-6">
          <label className="relative min-w-0 sm:w-64">
            <IconSearch
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search investment activity"
              placeholder="Search activity"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
            />
          </label>
          <p className="text-sm text-muted-foreground">
            {visible?.length} of {transactions.length} loaded transactions
          </p>
        </div>
      )}
      <CardContent className="px-0">
        {visible === undefined ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            Loading activity…
          </p>
        ) : visible.length > 0 ? (
          <ul aria-label="Investment transactions" className="divide-y">
            {visible.map((transaction) => (
              <li key={transaction._id}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 px-4 py-3 hover:bg-muted/45 group-open:bg-muted/45 sm:gap-x-4 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0 sm:flex sm:items-center sm:gap-3">
                      <span className="hidden size-8 shrink-0 place-items-center rounded-full bg-[#e8eee4] text-[#246353] sm:grid">
                        <IconArrowsExchange aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold wrap-anywhere">{transaction.transactionType}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
                          {transaction.instrumentCode ?? 'Fund'} / {transaction.account?.name ?? 'Investment account'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        {formatMoney(transaction.amountMinor, transaction.currency)} {transaction.currency}
                      </p>
                      <time className="mt-0.5 block text-xs text-muted-foreground" dateTime={transaction.effectiveDate}>
                        {nzDate(transaction.effectiveDate)}
                      </time>
                    </div>
                    <IconChevronDown
                      className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <dl className="grid gap-3 border-t bg-muted/30 px-4 py-3 text-sm sm:grid-cols-3 sm:px-6">
                    <div>
                      <dt className="text-xs text-muted-foreground">Units</dt>
                      <dd className="font-medium">{transaction.units}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Unit price</dt>
                      <dd className="font-medium">
                        {transaction.unitPrice ? `${transaction.currency} ${transaction.unitPrice}` : 'Unavailable'}
                      </dd>
                    </div>
                    {transaction.description !== transaction.transactionType && (
                      <div>
                        <dt className="text-xs text-muted-foreground">Provider description</dt>
                        <dd className="font-medium wrap-anywhere">{transaction.description}</dd>
                      </div>
                    )}
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        ) : transactions?.length ? (
          <EmptyState
            art="review"
            title="No matching transactions"
            detail="Search for an investment, account or transaction type."
          />
        ) : (
          <EmptyState
            art="market"
            title="No investment transactions yet"
            detail="Upload a supported provider CSV in Imports to see the transactions here."
          />
        )}
      </CardContent>
    </Card>
  );
}
