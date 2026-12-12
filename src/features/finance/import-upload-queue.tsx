import { IconAlertTriangle, IconFileCheck, IconFileDescription, IconLoader2 } from '@tabler/icons-react';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

import { uploadSequentially } from './import-upload';
import type { UploadEntry } from './import-upload';

export function useImportUploadQueue(upload: (file: File) => Promise<string>) {
  const [entries, setEntries] = useState<Array<UploadEntry>>([]);
  const [uploading, setUploading] = useState(false);
  const nextKey = useRef(0);
  const running = useRef(false);

  async function run(items: Array<{ key: number; file: File }>) {
    if (running.current) return;
    running.current = true;
    setUploading(true);
    try {
      await uploadSequentially(items, upload, (updated) => {
        setEntries((current) => current.map((entry) => (entry.key === updated.key ? updated : entry)));
      });
    } finally {
      running.current = false;
      setUploading(false);
    }
  }

  function add(files: Array<File>) {
    if (running.current || files.length === 0) return;
    const items = files.map((file) => ({ key: nextKey.current++, file, status: 'waiting' as const }));
    setEntries((current) => [...current, ...items]);
    void run(items);
  }

  function retry(entry: UploadEntry) {
    if (entry.status === 'failed') void run([entry]);
  }

  return { entries, uploading, add, retry };
}

export function ImportUploadQueue({
  entries,
  uploading,
  onReview,
  onRetry,
}: {
  entries: Array<UploadEntry>;
  uploading: boolean;
  onReview: (importId: string) => void;
  onRetry: (entry: UploadEntry) => void;
}) {
  if (entries.length === 0) return null;
  return (
    <section className="mb-7 rounded-xl border bg-card p-4 sm:p-5" aria-label="Upload queue" aria-live="polite">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-xl font-medium">Upload queue</h2>
        <p className="text-xs text-muted-foreground">
          {entries.filter((item) => item.status === 'uploaded').length} of {entries.length} uploaded
        </p>
      </div>
      <ul className="divide-y border-t">
        {entries.map((entry) => (
          <li key={entry.key} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-md bg-[#e6eddf] text-primary"
            >
              {entry.status === 'uploaded' ? (
                <IconFileCheck className="size-4" />
              ) : entry.status === 'uploading' ? (
                <IconLoader2 className="size-4 animate-spin motion-reduce:animate-none" />
              ) : entry.status === 'failed' ? (
                <IconAlertTriangle className="size-4 text-destructive" />
              ) : (
                <IconFileDescription className="size-4" />
              )}
            </span>
            <div className="min-w-24 flex-1">
              <div className="truncate font-medium">{entry.file.name}</div>
              <div className={entry.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}>
                {entry.status === 'failed'
                  ? entry.error
                  : entry.status === 'uploaded'
                    ? 'Uploaded. Review in import history.'
                    : entry.status === 'uploading'
                      ? 'Uploading…'
                      : 'Waiting to upload'}
              </div>
            </div>
            {entry.status === 'uploaded' && (
              <Button size="sm" variant="outline" onClick={() => onReview(entry.importId)}>
                Review file
              </Button>
            )}
            {entry.status === 'failed' && (
              <Button size="sm" variant="outline" disabled={uploading} onClick={() => onRetry(entry)}>
                Retry upload
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
