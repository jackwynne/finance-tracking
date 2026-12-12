import { IconChevronRight, IconDownload, IconFileUpload, IconLoader2 } from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, formatMoney, ImportStat, nzDate, showError, StatusBadge } from '@/features/finance/finance-ui';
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
      <div className="mb-5">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Shares</h1>
        <p className="mt-2 text-sm text-muted-foreground">Track holdings and review investment activity.</p>
      </div>
      <nav aria-label="Shares" className="mb-6 flex gap-5 border-b border-border">
        {shareViews.map((item) => (
          <Link
            key={item.view}
            to="/investments"
            search={{ view: item.view }}
            aria-current={view === item.view ? 'page' : undefined}
            className={
              view === item.view
                ? '-mb-px border-b-2 border-primary pb-2.5 text-sm font-medium text-foreground'
                : 'pb-2.5 text-sm font-medium text-muted-foreground hover:text-foreground'
            }
          >
            {item.label}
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
  { view: 'holdings', label: 'Holdings' },
  { view: 'activity', label: 'Activity' },
  { view: 'imports', label: 'Imports' },
] satisfies Array<{ view: 'holdings' | 'activity' | 'imports'; label: string }>;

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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Investment CSVs</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review and commit Smart, Simplicity or Hostplus transaction exports.
          </p>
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
      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Investment imports</CardTitle>
            <CardDescription>
              {imports
                ? `${imports.filter((entry) => entry.status === 'ready').length} files waiting for review.`
                : 'Loading imports…'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {imports === undefined ? null : imports.length > 0 ? (
              imports.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  onClick={() => onSelectedImportChange(item._id)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${selectedId === item._id ? 'border-primary bg-primary/5' : 'hover:bg-muted/60'}`}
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
              title="Choose an investment import"
              detail="Select an earlier import or upload a CSV to review it."
            />
          ) : (
            <>
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle>{selected.fileName}</CardTitle>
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
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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

  return (
    <Card>
      <CardHeader className="border-b sm:flex sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Imported activity</CardTitle>
          <CardDescription>
            Transactions from investment CSVs. Record a dated holding to include its value in Wealth.
          </CardDescription>
        </div>
        <Button nativeButton={false} variant="outline" render={<Link to="/investments" search={{ view: 'imports' }} />}>
          Review imports
        </Button>
      </CardHeader>
      <CardContent className="px-0">
        {transactions === undefined ? (
          <p className="p-4 text-sm text-muted-foreground">Loading activity…</p>
        ) : transactions.length > 0 ? (
          <div className="max-h-[32rem] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Investment</TableHead>
                  <TableHead>Activity</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="pr-4 text-right">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction) => (
                  <TableRow key={transaction._id}>
                    <TableCell className="pl-4 text-muted-foreground">{nzDate(transaction.effectiveDate)}</TableCell>
                    <TableCell>{transaction.account?.name ?? 'Investment account'}</TableCell>
                    <TableCell className="font-medium">{transaction.instrumentCode ?? 'Fund'}</TableCell>
                    <TableCell>
                      <div>{transaction.transactionType}</div>
                      {transaction.description !== transaction.transactionType && (
                        <div className="max-w-72 truncate text-xs text-muted-foreground">{transaction.description}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-heading">{transaction.units}</TableCell>
                    <TableCell className="text-right font-heading">
                      {transaction.unitPrice ? `${transaction.currency} ${transaction.unitPrice}` : '—'}
                    </TableCell>
                    <TableCell className="pr-4 text-right font-heading font-semibold">
                      {formatMoney(transaction.amountMinor, transaction.currency)} {transaction.currency}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title="No investment transactions yet"
            detail="Upload a supported provider CSV in Imports to see the transactions here."
          />
        )}
      </CardContent>
    </Card>
  );
}
