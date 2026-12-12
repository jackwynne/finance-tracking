import { IconArchive, IconCopy, IconDownload, IconFileText, IconFileUpload, IconLoader2 } from '@tabler/icons-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { EmptyState, showError } from './finance-ui';

export function UpdateSources() {
  const registerText = useMutation(api.updates.registerTextSource);
  const uploadSource = useAction(api.updates.uploadSource);
  const sources = useQuery(api.updates.listSources, {});
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<Id<'updateEvidence'> | null>(null);
  const evidence = useQuery(api.updates.getSourceEvidence, selectedId ? { sourceId: selectedId } : 'skip');
  const fileRef = useRef<HTMLInputElement>(null);

  async function saveText() {
    setBusy(true);
    try {
      const id = await registerText({ title, text });
      setSelectedId(id);
      setText('');
      toast.success('Source text saved. Download a fresh review bundle to include its reference.');
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    try {
      if (file.size > 500_000) throw new Error('Choose a source file up to 500 KB, or paste the relevant email text.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 24_000)
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 24_000));
      const id = await uploadSource({
        title: title.trim() || file.name,
        base64: btoa(binary),
        contentType: file.type || 'application/octet-stream',
      });
      setSelectedId(id);
      toast.success('Original source saved. Download a fresh review bundle to include its reference.');
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Card className="min-w-0">
        <CardHeader className="border-b">
          <IconFileText className="mb-2 size-6 text-primary" aria-hidden="true" />
          <CardTitle className="text-2xl">Save a source</CardTitle>
          <CardDescription>
            Keep purchase emails, statements and supporting documents with your records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span>Source title</span>
            <Input
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="September share purchase email"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Copied email or statement text</span>
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="min-h-40 bg-[#f4f5ee]"
              placeholder="Paste the dates, instruments, units and trade references from the email."
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !title.trim() || !text.trim()} onClick={() => void saveText()}>
              {busy && <IconLoader2 className="animate-spin" />} Save source text
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              <IconFileUpload /> Save original file
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            aria-label="Save original source file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <p className="text-xs text-muted-foreground">
            Text up to 100 KB or a file up to 500 KB. To log a purchase, share the original and its saved reference with
            your agent, then review the proposal in Koru.
          </p>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader className="border-b">
          <IconArchive className="mb-2 size-6 text-primary" aria-hidden="true" />
          <CardTitle className="text-2xl">Saved evidence</CardTitle>
          <CardDescription>Open a source to read the original or copy the reference for a proposal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sources === undefined ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading evidence...
            </p>
          ) : sources.length === 0 ? (
            <EmptyState
              art="letter"
              title="No saved evidence"
              detail="Save a file or paste text to give a proposal a source you can verify."
            />
          ) : (
            <div className="max-h-72 divide-y overflow-auto">
              {sources.map((source) => (
                <button
                  key={source._id}
                  type="button"
                  onClick={() => setSelectedId(source._id)}
                  aria-pressed={source._id === selectedId}
                  className="block w-full border-l-[3px] border-l-transparent p-3 text-left text-sm hover:bg-muted/40 aria-pressed:border-l-primary aria-pressed:bg-[#e9efe3]"
                >
                  <span className="block break-words font-medium">{source.title}</span>
                  <span className="mt-1 block break-all font-mono text-xs text-muted-foreground">
                    evidence:{source._id}
                  </span>
                </button>
              ))}
            </div>
          )}
          {selectedId && evidence === undefined ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading source...
            </p>
          ) : (
            evidence && (
              <div className="space-y-3 rounded-xl border border-[#d7e1d2] bg-[#f0f4ea] p-4">
                <p className="break-words font-heading text-lg font-medium">{evidence.title}</p>
                <p className="select-all break-all font-mono text-xs">evidence:{selectedId}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(`evidence:${selectedId}`).then(
                        () => toast.success('Evidence reference copied.'),
                        () => toast.error('Select the reference to copy it manually.'),
                      );
                    }}
                  >
                    <IconCopy /> Copy reference
                  </Button>
                  {evidence.url && (
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={<a href={evidence.url} target="_blank" rel="noreferrer" />}
                    >
                      <IconDownload /> Download original
                    </Button>
                  )}
                </div>
                {evidence.text && (
                  <pre className="max-h-48 overflow-auto rounded-lg border bg-card p-3 whitespace-pre-wrap break-words text-xs">
                    {evidence.text}
                  </pre>
                )}
              </div>
            )
          )}
        </CardContent>
      </Card>
    </div>
  );
}
