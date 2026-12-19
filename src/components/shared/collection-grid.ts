"use client";

import { useEffect, useRef } from 'react';
import { motionIsCalm } from '@/lib/motion';

/* Every collection lists its records in the same grid, so a card is the same
   size whichever collection you are in: one column on a phone, two from the
   tablet width, three from a wide screen up. Without this the grids drifted
   apart — annotations stopped at two columns with a tighter gap, inquiries at
   three — and the same record kind came out a different width on each page.

   Three is the ceiling. A fourth column on a very wide screen bought another
   card per row at the cost of making every card too narrow to read a claim in,
   which is the only thing a card is for. */
export const COLLECTION_GRID = 'noesis-settle grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3';

/**
 * A grid settles when the page loads: the cards rise in turn, a few
 * milliseconds apart, so the eye is led down the first row instead of being
 * handed the whole grid at once. It should do the same when you *filter*,
 * because a filter is a new answer to a question you just asked — and a grid
 * that silently swaps its contents makes you check whether anything happened.
 *
 * Replaying a CSS animation needs the class off and on again with a reflow in
 * between. Re-keying the grid would do it too, but that unmounts every card
 * and throws away whatever state they were holding, which is far too much to
 * pay for a stagger.
 */
export function settleSignature(ids: readonly string[]): string {
  // FNV-1a over the ids in order: a different set, or the same set in a
  // different order, gives a different signature; the same list gives the same
  // one, so a re-render that changed nothing does not restart the animation.
  let hash = 0x811c9dc5;
  for (const id of ids) {
    for (let i = 0; i < id.length; i += 1) {
      hash ^= id.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    hash ^= 0x2c; // a separator, so ['ab','c'] and ['a','bc'] differ
    hash = Math.imul(hash, 0x01000193);
  }
  return `${ids.length}:${(hash >>> 0).toString(36)}`;
}

/** Attach the returned ref to the grid; it re-settles whenever the list changes. */
export function useSettleAgain(signature: string) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const grid = ref.current;
    if (!grid || motionIsCalm()) return;
    grid.classList.remove('noesis-settle');
    void grid.offsetWidth;          // force the removal to take effect
    grid.classList.add('noesis-settle');
  }, [signature]);
  return ref;
}
