import { createElement } from 'react';
import type { ArtifactRecordType } from '@/lib/artifacts';
import { NOESIS_GLYPH_PARTS, NOESIS_ICONS } from '@/lib/noesis-icons';

const Concept = NOESIS_ICONS.concept;

/** The mark of a record's kind: the same one the Atlas and the navigation use. */
export function ArtifactRecordIcon({ kind, size = 14 }: { kind: ArtifactRecordType; size?: number }) {
  if (kind === 'concept') return <Concept size={size} aria-hidden="true" />;
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {NOESIS_GLYPH_PARTS[kind === 'practice' ? 'praxis' : kind].map(([tag, attributes], index) => createElement(tag, { key: index, ...attributes }))}
    </svg>
  );
}
