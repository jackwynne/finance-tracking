import {
  IconCheck,
  IconChevronRight,
  IconDownload,
  IconFileAnalytics,
  IconFileTypeXls,
  IconFileUpload,
  IconLoader2,
  IconShieldCheck,
} from '@tabler/icons-react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  reportingToday,
  EmptyState,
  formatMoney,
  NativeSelect,
  nzDate,
  PageHeading,
  showError,
  StatusBadge,
} from '@/features/finance/finance-ui';
import { ImportUploadQueue, useImportUploadQueue } from '@/features/finance/import-upload-queue';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/imports')({
  validateSearch: z.object({
    importId: z.string().optional().catch(undefined),
    account: z.string().optional().catch(undefined),
  }).parse,
  component: ImportsRoute,
});

function ImportsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Imports
      selectedImportId={search.importId}
      accountId={search.account ?? ''}
      onSelectionChange={({ importId, accountId }) => {
        void navigate({
          search: {
            importId,
            account: accountId || undefined,
          },
          replace: true,
        });
      }}
    />
  );
}

function Imports({
  selectedImportId,
  accountId,
  onSelectionChange,
}: {
  selectedImportId?: string;
  accountId: string;
  onSelectionChange: (selection: { importId?: string; accountId: string }) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rollbackId, setRollbackId] = useState<Id<'imports'> | null>(null);
  const [rollingBack, setRollingBack] = useState(false);
  const imports = useQuery(api.imports.list);
  const accounts = useQuery(api.finance.listAccounts, {});
  const generateUrl = useMutation(api.imports.generateUploadUrl);
  const createImport = useMutation(api.imports.create);
  const confirmAccount = useMutation(api.imports.confirmAccount);
  const commit = useMutation(api.imports.commit);
  const rollback = useMutation(api.imports.rollback);
  const resolveDuplicate = useMutation(api.imports.resolvePossibleDuplicate);

  const selectedId = imports?.find((entry) => entry._id === selectedImportId)?._id ?? null;
  const preview = useQuery(api.imports.preview, selectedId ? { importId: selectedId } : 'skip');
  const downloadUrl = useQuery(api.imports.sourceDownloadUrl, selectedId ? { importId: selectedId } : 'skip');
  const selected = preview?.importJob;
  const selectedAccountId = accounts?.find((account) => account._id === accountId)?._id;

  useEffect(() => {
    if (!selectedImportId && imports?.length) {
      const next = imports.find((entry) => entry.status === 'ready') ?? imports[0];
      onSelectionChange({ importId: next._id, accountId: '' });
    }
  }, [imports, selectedImportId, onSelectionChange]);

  async function upload(file: File) {
    if (!/\.(ofx|xlsx)$/i.test(file.name))
      throw new Error('Choose an OFX or XLSX bank export. Investment CSVs belong on Shares under Imports.');

    const url = await generateUrl();
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!response.ok) throw new Error('The file upload failed.');
    const uploaded = z.object({ storageId: z.string().min(1) }).parse(await response.json());
    // SAFETY: the authenticated Convex upload endpoint returned this ID; createImport validates its storage-table identity.
    const storageId = uploaded.storageId as Id<'_storage'>;
    const importId = await createImport({ storageId, fileName: file.name });
    return importId;
  }

  const queue = useImportUploadQueue(upload);
  const readyCount = imports?.filter((item) => item.status === 'ready').length ?? 0;

  function reviewImport(importId: string) {
    setRollbackId(null);
    onSelectionChange({ importId, accountId: '' });
    if (window.matchMedia('(max-width: 1279px)').matches) {
      reviewRef.current?.focus({ preventScroll: true });
      reviewRef.current?.scrollIntoView({ block: 'start' });
    }
  }

  return (
    <>
      <PageHeading
        title="Imports"
        description="Bring in bank statements and review each file before it changes your ledger."
      />
      <section
        aria-label="Upload bank statements"
        className="mb-7 grid min-w-0 overflow-hidden rounded-2xl border bg-[#f2f0e4] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
      >
        <div
          className="p-4 sm:p-6"
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(!queue.uploading);
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
              setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            queue.add(Array.from(event.dataTransfer.files));
          }}
        >
          <div className="relative">
            <input
              ref={fileRef}
              className="hidden"
              type="file"
              multiple
              accept=".ofx,.xlsx"
              aria-label="Bank statement files"
              onChange={(event) => {
                queue.add(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={queue.uploading}
              className={`group flex min-h-48 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition disabled:cursor-wait ${dragging ? 'border-primary bg-[#dce9d7]' : 'border-[#93ab92] bg-[#fcfaf3] hover:border-primary hover:bg-[#e9eee0]'}`}
            >
              <span className="grid size-11 place-items-center rounded-full bg-[#e0ebdc] text-primary">
                {queue.uploading ? (
                  <IconLoader2 className="size-6 animate-spin motion-reduce:animate-none" />
                ) : (
                  <IconFileUpload className="size-6" />
                )}
              </span>
              <span className="font-heading text-2xl font-medium">
                {queue.uploading ? 'Uploading statements' : 'Upload files'}
              </span>
              <span className="text-sm text-muted-foreground">Drop files here or browse. OFX and supported XLSX.</span>
            </button>
          </div>
        </div>
        <div className="flex flex-col justify-center border-t border-[#d9ddcd] bg-[#e7ecde] px-5 py-5 sm:px-7 lg:border-t-0 lg:border-l">
          <h2 className="font-heading text-xl font-medium">Before you import</h2>
          <ol className="mt-3 space-y-3 text-sm">
            <li className="flex items-start gap-2">
              <IconFileTypeXls className="mt-0.5 size-4 shrink-0 text-primary" />
              Choose a bank export for each account.
            </li>
            <li className="flex items-start gap-2">
              <IconFileAnalytics className="mt-0.5 size-4 shrink-0 text-primary" />
              Match the account and check possible duplicates.
            </li>
            <li className="flex items-start gap-2">
              <IconShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              Commit the import. Koru keeps the original for rollback.
            </li>
          </ol>
          <Link
            to="/investments"
            search={{ view: 'imports' }}
            className="mt-4 w-fit text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Import investment CSVs on Shares <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
      <ImportUploadQueue
        entries={queue.entries}
        uploading={queue.uploading}
        onReview={reviewImport}
        onRetry={queue.retry}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,1.8fr)]">
        <Card className="min-w-0 xl:sticky xl:top-5">
          <CardHeader className="border-b">
            <CardTitle className="text-xl">Import history</CardTitle>
            <CardDescription>
              {imports === undefined
                ? 'Loading statements…'
                : `${imports.length} saved · ${readyCount} ready to review`}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[26rem] divide-y overflow-y-auto xl:max-h-[68vh]">
            {imports === undefined ? (
              <p role="status" className="py-4 text-sm text-muted-foreground">
                Loading import history…
              </p>
            ) : imports.length ? (
              imports.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  onClick={() => reviewImport(item._id)}
                  aria-pressed={selectedId === item._id}
                  className="flex w-full items-center gap-3 border-l-[3px] border-l-transparent px-3 py-4 text-left transition hover:bg-muted/60 aria-pressed:border-l-primary aria-pressed:bg-[#e9efe3]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold" title={item.fileName}>
                      {item.fileName}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {new Date(item.startedAt).toLocaleString('en-NZ')}
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                  <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))
            ) : (
              <EmptyState title="No imports yet" detail="Uploaded statements and their review status appear here." />
            )}
          </CardContent>
        </Card>
        <Card
          ref={reviewRef}
          tabIndex={-1}
          className="min-w-0 scroll-mt-20 outline-none"
          aria-label="Selected statement"
        >
          {!selected ? (
            selectedId ? (
              <p role="status" className="px-6 py-8">
                Loading statement…
              </p>
            ) : (
              <EmptyState
                art="review"
                title="Statement preview"
                detail="Select a statement to check balances, transactions and possible duplicates."
              />
            )
          ) : (
            <>
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <IconFileAnalytics className="size-4 text-primary" />
                      {selected.format.toUpperCase()} bank statement
                    </p>
                    <CardTitle className="text-2xl [overflow-wrap:anywhere]">{selected.fileName}</CardTitle>
                    <CardDescription>
                      {selected.dateFrom && selected.dateTo
                        ? `${nzDate(selected.dateFrom)} – ${nzDate(selected.dateTo)}`
                        : 'Waiting for transaction dates'}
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
                        Download original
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
                      {selected.status === 'committing' ? 'Applying your import…' : 'Reading your bank export…'}
                    </div>
                    <Progress value={selected.totalRows ? (selected.committedRows / selected.totalRows) * 100 : 35} />
                  </div>
                )}
                {selected.error && (
                  <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive">
                    {selected.error}
                  </div>
                )}
                {(preview.account || selected.balanceDate) && (
                  <div className="rounded-lg border border-[#d7e1d2] bg-[#f0f4ea] p-4 text-sm">
                    {preview.account && (
                      <div>
                        Account:{' '}
                        <span className="font-medium">
                          {preview.account.name} · {preview.account.mask} · {preview.account.currency}
                        </span>
                      </div>
                    )}
                    {selected.balanceDate && selected.ledgerMinor !== undefined && (
                      <div className="mt-1">
                        Statement balance:{' '}
                        {new Intl.NumberFormat('en-NZ', { style: 'currency', currency: selected.currency }).format(
                          Number(selected.ledgerMinor) / 100,
                        )}{' '}
                        as of {nzDate(selected.balanceDate)}.
                      </div>
                    )}
                    {selected.balanceDate &&
                      preview.account?.balanceAsOf &&
                      selected.balanceDate < preview.account.balanceAsOf && (
                        <p className="mt-2 text-muted-foreground">
                          This statement is older than the latest account balance. Its transactions and historical
                          balance will be added without replacing the newer balance.
                        </p>
                      )}
                    {selected.balanceDate && selected.balanceDate > reportingToday() && (
                      <p className="mt-2 text-muted-foreground">
                        The file gives a future balance date. Reports before that date will use the previous balance.
                      </p>
                    )}
                  </div>
                )}
                {selected.totalRows > 0 && (
                  <dl
                    aria-label="Statement row totals"
                    className="grid grid-cols-2 gap-x-4 gap-y-3 border-y py-4 sm:grid-cols-5"
                  >
                    {[
                      { label: 'Ready', value: selected.readyRows, color: 'text-primary' },
                      { label: 'Pending skipped', value: selected.pendingRows, color: 'text-foreground' },
                      { label: 'Exact duplicates', value: selected.duplicateRows, color: 'text-foreground' },
                      { label: 'Need review', value: selected.possibleDuplicateRows, color: 'text-[#a24d2a]' },
                      { label: 'Invalid', value: selected.invalidRows, color: 'text-destructive' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="flex min-w-0 flex-col-reverse gap-0.5">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className={`font-heading text-2xl font-medium ${color}`}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {selected.status === 'ready' && !selected.accountId && (
                  <div className="rounded-xl border border-[#e2ccb1] bg-[#f9f0df] p-4 sm:p-5">
                    <h3 className="mb-1 font-heading text-lg font-medium">Confirm the account</h3>
                    <p className="mb-4 text-sm text-muted-foreground">
                      Detected {selected.detectedAccountName} ({selected.detectedMask}) in {selected.currency}. Choose
                      the existing account when this is another statement for the same account. Compare the mask and
                      currency to avoid creating a second copy.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <NativeSelect
                        aria-label="Existing account"
                        value={accountId}
                        onChange={(event) =>
                          onSelectionChange({ importId: selected._id, accountId: event.target.value })
                        }
                      >
                        <option value="">Create “{selected.detectedAccountName}”</option>
                        {accounts?.map((account) => (
                          <option key={account._id} value={account._id}>
                            {account.name} · {account.mask} · {account._id.slice(-6)}
                          </option>
                        ))}
                      </NativeSelect>
                      <Button
                        onClick={() =>
                          void confirmAccount(
                            selectedAccountId
                              ? { importId: selected._id, accountId: selectedAccountId }
                              : {
                                  importId: selected._id,
                                  createAccount: {
                                    name: selected.detectedAccountName ?? 'Imported account',
                                    type: selected.detectedAccountType ?? 'other',
                                  },
                                },
                          )
                            .then(() => toast.success('Account confirmed. Checking for duplicates…'))
                            .catch(showError)
                        }
                      >
                        Confirm account
                      </Button>
                    </div>
                  </div>
                )}
                {selected.possibleDuplicateRows > 0 && (
                  <div>
                    <h3 className="mb-1 font-heading text-xl font-medium">Possible duplicates</h3>
                    <p className="mb-3 text-sm text-muted-foreground">
                      Merge matches with existing entries, or keep both if they are separate transactions.
                    </p>
                    <div className="space-y-2">
                      {preview.rows
                        .filter((row) => row.status === 'possibleDuplicate')
                        .map((row) => (
                          <div
                            key={row._id}
                            className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium">{row.rawDescription}</div>
                              <div className="text-xs text-muted-foreground">
                                {nzDate(row.postedDate)} · {formatMoney(row.amountMinor, row.currency)}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  void resolveDuplicate({ importRowId: row._id, resolution: 'merge' }).catch(showError)
                                }
                              >
                                Merge
                              </Button>
                              <Button
                                size="sm"
                                onClick={() =>
                                  void resolveDuplicate({ importRowId: row._id, resolution: 'keep' }).catch(showError)
                                }
                              >
                                Keep both
                              </Button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
                {selected.status === 'ready' && selected.accountId && selected.possibleDuplicateRows === 0 && (
                  <div className="flex flex-col justify-between gap-4 rounded-xl border bg-[#eef5e9] p-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="font-heading font-medium">Ready to commit</div>
                      <div className="text-sm text-muted-foreground">
                        {selected.readyRows} new and {selected.duplicateRows} previously seen rows will be linked to the
                        audit record.
                      </div>
                    </div>
                    <Button
                      onClick={() =>
                        void commit({ importId: selected._id })
                          .then(() => toast.success('Import is being committed.'))
                          .catch(showError)
                      }
                    >
                      Commit import
                    </Button>
                  </div>
                )}
                {selected.status === 'committed' && (
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex items-center gap-2 font-heading text-lg font-medium">
                        <IconCheck className="size-5 text-primary" /> Import complete
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {selected.committedRows} rows recorded. The source file is available to download.
                      </div>
                    </div>
                    {rollbackId === selected._id ? (
                      <div className="max-w-sm space-y-2 border-l-2 border-[#b65d35] pl-3">
                        <p className="text-sm">
                          Roll back these changes? The source file and review history will remain.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="destructive"
                            disabled={rollingBack}
                            onClick={() => {
                              setRollingBack(true);
                              void rollback({ importId: selected._id })
                                .then(() => {
                                  setRollbackId(null);
                                  toast.success('Rollback started.');
                                })
                                .catch(showError)
                                .finally(() => setRollingBack(false));
                            }}
                          >
                            Confirm rollback
                          </Button>
                          <Button variant="outline" disabled={rollingBack} onClick={() => setRollbackId(null)}>
                            Keep import
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button variant="outline" onClick={() => setRollbackId(selected._id)}>
                        Roll back
                      </Button>
                    )}
                  </div>
                )}
                {preview.rows.length > 0 && (
                  <div>
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-heading text-xl font-medium">Transaction preview</h3>
                      <p className="text-xs text-muted-foreground">
                        Showing {Math.min(preview.rows.length, 50)} of {selected.totalRows} rows
                      </p>
                    </div>
                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="Transaction preview, scroll for more"
                      className="max-h-80 overflow-auto rounded-lg border [&>[data-slot=table-container]]:overflow-visible"
                    >
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {preview.rows.slice(0, 50).map((row) => (
                            <TableRow key={row._id}>
                              <TableCell>{nzDate(row.postedDate)}</TableCell>
                              <TableCell>
                                <div className="max-w-md truncate">{row.rawDescription}</div>
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={row.status} />
                              </TableCell>
                              <TableCell className="text-right font-heading font-medium">
                                {formatMoney(row.amountMinor, row.currency)}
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
