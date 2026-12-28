'use client';

import { Capacitor } from '@capacitor/core';
import { Download, RotateCcw } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArtifactFigure } from '@/components/Artifacts/ArtifactFigure';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FIGURE_NAMES } from '@/lib/artifact-figure';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';
import { artifactTitle, countOf, figureOf, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';
import { posterTally } from '@/lib/artifact-poster';
import { posterFileName, posterImage, type ShareableArtifact } from '@/lib/artifact-poster-image';
import { motionResponds } from '@/lib/motion';
import { saveFile } from '@/lib/save-file';

/* What is shown is the very file that is saved. */
function Poster({ artifact }: { artifact: ShareableArtifact }) {
  const [poster, setPoster] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const title = artifactTitle(artifact);
  const shape = figureOf(artifact);

  useEffect(() => {
    let left = false, url = '';
    setPoster(null);
    setFailed('');
    setNote('');
    posterImage(artifact).then((blob) => {
      if (left) return;
      url = URL.createObjectURL(blob);
      setPoster({ blob, url });
    }).catch((cause: Error) => { if (!left) setFailed(cause.message); });
    return () => { left = true; URL.revokeObjectURL(url); };
  }, [artifact, attempt]);

  useLayoutEffect(() => {
    if (!poster || !motionResponds()) return;
    const arriving = image.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
    return () => arriving?.cancel();
  }, [poster]);

  async function save() {
    if (!poster || saving) return;
    setSaving(true);
    setNote('');
    try {
      await saveFile(posterFileName(artifact.title), poster.blob);
      // The Android app opens its own share sheet, where the person may still change their mind.
      if (!Capacitor.isNativePlatform()) setNote('Poster saved.');
    } catch {
      setNote('The poster could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-6">
      <div className="noesis-artifact-poster">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- a picture made here, not a file to optimise
          <img ref={image} src={poster.url} width={2160} height={2700} alt={`Poster of ${title}. ${FIGURE_NAMES[shape.figure]}, ${posterTally(shape)}.`} />
        ) : <p aria-hidden="true">{failed ? 'No poster yet' : 'Drawing the poster…'}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-3 text-sm sm:justify-center">
        <p className="font-headline text-2xl font-semibold italic leading-tight [overflow-wrap:anywhere] max-sm:hidden">{title}</p>
        <p className="text-muted-foreground">It shows the name, the figure and how many records of each kind. It never shows what your records say.</p>
        <p className="text-muted-foreground max-sm:hidden">To change the figure, ink or frame, edit the Artifact.</p>
        {failed && <p role="alert" className="text-destructive">{failed}</p>}
        {failed ? (
          <Button type="button" className="sm:self-start" onClick={() => setAttempt(attempt + 1)}><RotateCcw aria-hidden="true" />Try again</Button>
        ) : (
          <Button type="button" className="sm:self-start" aria-disabled={!poster || saving} onClick={() => void save()}><Download aria-hidden="true" />Save poster</Button>
        )}
        <p role="status" className="text-muted-foreground empty:sr-only">{note || (poster || failed ? '' : 'Drawing the poster…')}</p>
      </div>
    </div>
  );
}

/* Sharing an Artifact. Without one, it first asks which. */
export function ArtifactSharePanel({ artifact, choices, onChoose, onLoadMore, busy, opener, onClose }: {
  artifact?: ShareableArtifact;
  records: ReadonlyMap<string, MapRecord>;
  canPublish: boolean;
  choices: readonly MapArtifact[];
  onChoose: (id: string) => void;
  onLoadMore?: () => void;
  busy?: boolean;
  /** The button that opened this, which gets the keyboard back. */
  opener: HTMLElement;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={`max-h-[calc(100dvh-1.5rem)] overflow-y-auto ${artifact ? 'max-w-3xl' : 'max-w-lg'}`}
        onCloseAutoFocus={(event) => { event.preventDefault(); opener.focus({ preventScroll: true }); }}>
        <DialogHeader>
          <DialogTitle className="!text-left">{artifact ? 'Share this Artifact' : 'Share an Artifact'}</DialogTitle>
          <DialogDescription>{artifact ? 'Save it as a poster.' : 'Choose which one.'}</DialogDescription>
        </DialogHeader>
        {artifact ? <Poster key={artifact.id} artifact={artifact} /> : (
          <>
            <ul aria-label="Your Artifacts" className="grid min-w-0 gap-1">
              {choices.map(({ id, title, shape }) => (
                <li key={id} className="min-w-0">
                  <button type="button" onClick={() => onChoose(id)} style={{ ['--ink' as string]: shape.ink }}
                    className="noesis-artifact-ink flex w-full min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <svg viewBox={`${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}`} className="size-14 shrink-0" style={{ color: 'var(--figure-ink)' }} aria-hidden="true">
                      <ArtifactFigure shape={{ ...shape, ink: 'currentColor' }} weight={2} />
                    </svg>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-headline text-lg italic leading-snug">{artifactTitle({ title })}</span>
                      <span className="block text-xs text-muted-foreground">{FIGURE_NAMES[shape.figure]} · {countOf(shape.stars.length, 'record')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {onLoadMore && <Button type="button" variant="outline" disabled={busy} onClick={onLoadMore}>Load more Artifacts</Button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
