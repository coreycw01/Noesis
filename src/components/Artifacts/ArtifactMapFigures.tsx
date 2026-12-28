import { memo } from 'react';
import { ArtifactFigure, ArtifactFigureLinks } from '@/components/Artifacts/ArtifactFigure';
import type { ArtifactFigureShape } from '@/lib/artifact-figure';
import type { MapArtifact } from '@/lib/artifact-map-records';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';

export type MapPlace = MapArtifact & {
  x: number; y: number;
  /** For each star, how far its nearest neighbour stands, in map units. */
  gaps: ReadonlyMap<string, number>;
  /** The drawing with its ink left to the page, so day and night can each set it. */
  drawing: ArtifactFigureShape;
  /** The ground its stars and lines cover. */
  reach: { left: number; right: number; top: number; bottom: number };
};

/* Weights move in small steps, so zooming does not redraw every line each frame. */
const step = (value: number, low: number, high: number) => 2 ** (Math.round(Math.log2(Math.max(low, Math.min(high, value))) * 5) / 5);
const starWeight = (zoom: number) => step(0.8 / zoom, 0.8, 4);
export const lineWeight = (zoom: number) => step((1.15 / zoom) ** 0.75, 0.25, 1.5);

const Stars = memo(function Stars({ shape, weight }: { shape: ArtifactFigureShape; weight: number }) {
  return <ArtifactFigure shape={shape} detail="stars" weight={weight} />;
});
const Engraving = memo(function Engraving({ shape, weight }: { shape: ArtifactFigureShape; weight: number }) {
  return <ArtifactFigure shape={shape} weight={weight} />;
});

const BOX = `${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}`;

/* One Artifact on the map. Far away it is only its stars and lines; the
   engraving is added when it is near enough to see, and fades in over them. */
export const ArtifactMapFigure = memo(function ArtifactMapFigure({ place, zoom, detail, quiet, selected }: {
  place: MapPlace;
  zoom: number;
  /** 0 for stars alone, up to 1 for the whole engraving. */
  detail: number;
  /** Another Artifact is the one being looked at. */
  quiet?: boolean;
  selected?: string;
}) {
  const { drawing, links, shape } = place;
  return (
    <svg className="noesis-artifact-map__figure" aria-hidden="true" viewBox={BOX} data-quiet={quiet ? 'true' : undefined}
      style={{
        left: (place.x - FIGURE_REACH) * zoom, top: (place.y - FIGURE_REACH) * zoom,
        width: FIGURE_REACH * 2 * zoom, height: FIGURE_REACH * 2 * zoom, ['--ink' as string]: shape.ink,
      }}>
      {detail < 1 && <g opacity={1 - detail}><Stars shape={drawing} weight={starWeight(zoom)} /></g>}
      {detail > 0 && (
        <g opacity={detail}>
          <Engraving shape={drawing} weight={lineWeight(zoom)} />
          <ArtifactFigureLinks shape={drawing} links={links} selected={selected} />
        </g>
      )}
    </svg>
  );
});
