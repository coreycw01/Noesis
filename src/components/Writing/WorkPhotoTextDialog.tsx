'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PHOTO_TEXT_ACCEPT, readEnglishPhotoText, validatePhotoTextFile } from '@/lib/photo-text';

export function WorkPhotoTextDialog({ pageLabel, onClose, onInsert }: {
  pageLabel: string;
  onClose: () => void;
  onInsert: (text: string) => boolean;
}) {
  const [file, setFile] = useState<File>();
  const [text, setText] = useState('');
  const [hasExtraction, setHasExtraction] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function extract() {
    if (!file || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setText('');
    setHasExtraction(false);
    setError('');
    setMessage('Preparing text reader…');
    try {
      const extracted = await readEnglishPhotoText(file, controller.signal, setMessage);
      if (controller.signal.aborted) return;
      setText(extracted);
      setHasExtraction(Boolean(extracted));
      setMessage(extracted ? 'Review and edit the extracted text before adding it.' : 'No text found. Try a clearer photo.');
    } catch (cause) {
      if (!controller.signal.aborted) {
        setMessage('');
        setError(cause instanceof Error ? cause.message : 'The photo could not be read. Try a sharper photo.');
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Photo to text</DialogTitle>
        <DialogDescription>Read English text from a photo and add it to {pageLabel}. The photo stays on this device.</DialogDescription>
      </DialogHeader>
      <label className="grid gap-1.5 text-sm font-medium">Page photo
        <Input type="file" accept={PHOTO_TEXT_ACCEPT} disabled={busy} onChange={event => {
          const selected = event.target.files?.[0];
          setFile(undefined); setText(''); setHasExtraction(false); setError(''); setMessage('');
          if (!selected) return;
          try { validatePhotoTextFile(selected); setFile(selected); }
          catch (cause) { setError((cause as Error).message); }
        }} />
      </label>
      <Button type="button" variant="outline" className="w-fit" onClick={() => void extract()} disabled={!file || busy}>Extract English text</Button>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {hasExtraction && <label className="grid gap-1.5 text-sm font-medium">Extracted text
        <Textarea rows={7} value={text} onChange={event => setText(event.target.value)} />
      </label>}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="button" disabled={busy || !text.trim()} onClick={() => {
          if (onInsert(text.trim())) onClose();
          else setError('This page is no longer available.');
        }}>Add text to page</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
