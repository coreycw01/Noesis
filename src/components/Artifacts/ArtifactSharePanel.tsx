'use client';

import { Capacitor } from '@capacitor/core';
import { Download, RotateCcw } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArtifactFigure } from '@/components/Artifacts/ArtifactFigure';
import { ArtifactLinkTab } from '@/components/Artifacts/ArtifactLinkTab';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FIGURE_NAMES } from '@/lib/artifact-figure';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';
import { earnedFigure, litCount, artifactTitle, countOf, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';
import { posterTally } from '@/lib/artifact-poster';
import { posterFileName, posterImage, type ShareableArtifact } from '@/lib/artifact-poster-image';
import { motionResponds } from '@/lib/motion';
import { saveFile } from '@/lib/save-file';

/* What is shown is the very file that is saved. */
function Poster({ artifact, records }: { artifact: ShareableArtifact; records: ReadonlyMap<string, MapRecord> }) {
  const [poster, setPoster] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const title = artifactTitle(artifact);
  const earned = earnedFigure(artifact, records), unlit = JSON.stringify([...earned.unlit ?? []]);
  // The records are read again often; the poster is made again only when what is lit changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shape = useMemo(() => earned, [artifact, unlit]);

  useEffect(() => {
    let left = false, url = '';
    setPoster(null);
    setFailed('');
    setNote('');
    posterImage(artifact, shape).then((blob) => {
      if (left) return;
      url = URL.createObjectURL(blob);
      setPoster({ blob, url });
    }).catch((cause: Error) => { if (!left) setFailed(cause.message); });
    return () => { left = true; URL.revokeObjectURL(url); };
  }, [artifact, shape, attempt]);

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
    <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)] md:gap-6">
      <div className="noesis-artifact-poster">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- a picture made here, not a file to optimise
          <img ref={image} src={poster.url} width={2160} height={2700} alt={`Poster of ${title}. ${FIGURE_NAMES[shape.figure]}, ${posterTally(shape)}.`} />
        ) : <p aria-hidden="true">{failed ? 'No poster yet' : 'Drawing the poster…'}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-3 text-sm md:justify-center">
        <p className="font-headline text-2xl font-semibold italic leading-tight [overflow-wrap:anywhere] max-md:hidden">{title}</p>
        <p className="text-muted-foreground">It shows the name, the figure, how many records of each kind, and which are connected. It never shows what the records or connections say.</p>
        <p className="text-muted-foreground max-md:hidden">To change the figure, ink or frame, edit the Artifact.</p>
        {failed && <p role="alert" className="text-destructive">{failed}</p>}
        {failed ? (
          <Button type="button" className="md:self-start" onClick={() => setAttempt(attempt + 1)}><RotateCcw aria-hidden="true" />Try again</Button>
        ) : (
          <Button type="button" className="md:self-start" aria-disabled={!poster || saving} onClick={() => void save()}><Download aria-hidden="true" />Save poster</Button>
        )}
        <p role="status" className="text-muted-foreground empty:sr-only">{note || (poster || failed ? '' : 'Drawing the poster…')}</p>
      </div>
    </div>
  );
}

/* Sharing an Artifact. Without one, it first asks which. */
export function ArtifactSharePanel({ artifact, records, canPublish, choices, onChoose, onLoadMore, busy, opener, onClose }: {
  artifact?: ShareableArtifact;
  records: ReadonlyMap<string, MapRecord>;
  canPublish: boolean;
  choices: readonly MapArtifact[];
  onChoose: (id: string) => void;
  /** Gives back what went wrong, or nothing. */
  onLoadMore?: () => Promise<string>;
  busy?: boolean;
  /** The button that opened this, which gets the keyboard back. */
  opener: HTMLElement;
  onClose: () => void;
}) {
  const [problem, setProblem] = useState('');
  const [tab, setTab] = useState('poster');
  // Once opened, the link's choices are kept while the poster is looked at.
  const [linked, setLinked] = useState(false);
  async function loadMore() {
    if (!onLoadMore || busy) return;
    setProblem('');
    setProblem(await onLoadMore());
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] max-w-4xl overflow-y-auto"
        onCloseAutoFocus={(event) => { event.preventDefault(); opener.focus({ preventScroll: true }); }}>
        <DialogHeader>
          <DialogTitle className="!text-left">{artifact ? 'Share this Artifact' : 'Share an Artifact'}</DialogTitle>
          <DialogDescription>{artifact ? 'Save it as a poster, or send a link.' : 'Choose which one.'}</DialogDescription>
        </DialogHeader>
        {artifact ? (
          <Tabs key={artifact.id} value={tab} onValueChange={(next) => { setTab(next); if (next === 'link') setLinked(true); }} className="min-w-0">
            <TabsList aria-label="Ways to share" className="mb-2 max-sm:h-12">
              <TabsTrigger value="poster" className="max-sm:min-h-10">Poster</TabsTrigger>
              <TabsTrigger value="link" className="max-sm:min-h-10">Link</TabsTrigger>
            </TabsList>
            <TabsContent value="poster" forceMount className="data-[state=inactive]:hidden"><Poster records={records} artifact={artifact} /></TabsContent>
            <TabsContent value="link" forceMount={linked || undefined} className="data-[state=inactive]:hidden"><ArtifactLinkTab artifact={artifact} records={records} canPublish={canPublish} /></TabsContent>
          </Tabs>
        ) : (
          <>
            <ul aria-label="Your Artifacts" className="grid min-w-0 gap-1 sm:grid-cols-2">
              {choices.map(({ id, title, shape }) => (
                <li key={id} className="min-w-0">
                  <button type="button" onClick={() => onChoose(id)} style={{ ['--ink' as string]: shape.ink }}
                    className="noesis-artifact-ink flex w-full min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                    <svg viewBox={`${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}`} className="size-14 shrink-0" style={{ color: 'var(--figure-ink)' }} aria-hidden="true">
                      <ArtifactFigure shape={{ ...shape, ink: 'currentColor' }} weight={2} />
                    </svg>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-headline text-lg italic leading-snug">{artifactTitle({ title })}</span>
                      <span className="block text-xs text-muted-foreground">{FIGURE_NAMES[shape.figure]} · {litCount(shape) || countOf(shape.stars.length, 'record')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {problem && <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">{problem}</p>}
            {onLoadMore && <Button type="button" variant="outline" className="aria-disabled:opacity-50" aria-disabled={busy} onClick={() => void loadMore()}>Load more Artifacts</Button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
