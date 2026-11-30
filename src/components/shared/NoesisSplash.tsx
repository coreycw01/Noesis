"use client";

import { useEffect, useRef, useState } from 'react';
import { NOESIS_LOOP_STAGES, NOESIS_NAV_SECTION_TONE } from '@/lib/noesis-page-definitions';
import { markSplashShown } from '@/lib/splash-gate';
import { cn } from '@/lib/utils';

/**
 * The opening: a book read through, and the word that comes off it.
 *
 * The mark is an open book under an arc of linked nodes. Here the book is
 * read: leaf after leaf lifts from the right side, stands on edge at the
 * spine and falls to the left, the way you actually go through one. The
 * spine never moves and the book never closes, because a closed book is a
 * different mark.
 *
 * Then the six letters rise out of the gutter and take their places beside
 * it, each lit in its own stage's colour before cooling to ink — the same
 * language as the wordmark elsewhere, so this reads as that animation's
 * long form rather than a second idea.
 *
 * Two endings, because there are two ways into the app:
 *   'fullscreen' — you are already signed in. It plays centre screen and
 *                  fades, leaving you in the workspace.
 *   'to-corner'  — sign-in is next. The lockup shrinks and travels to the
 *                  top left, landing where the sign-in page's own mark sits,
 *                  so the two screens are one movement instead of a cut.
 */

const LETTERS = ['N', 'o', 'e', 's', 'i', 's'] as const;
const TONES = NOESIS_LOOP_STAGES.map((stage) => NOESIS_NAV_SECTION_TONE[stage]);
const LEAVES = [0, 1, 2, 3, 4];

/** Long enough to read, short enough that you are not waiting on it. */
const RUN_MS = 2600;
const EXIT_MS = 620;

export function NoesisSplash({ mode, onFinish }: {
  mode: 'fullscreen' | 'to-corner';
  onFinish: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const finished = useRef(false);

  useEffect(() => {
    const reduced = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    markSplashShown();
    const end = () => {
      if (finished.current) return;
      finished.current = true;
      onFinish();
    };
    // With reduced motion the mark is shown still, briefly, and then gets out
    // of the way: no flipping, no travel.
    const runFor = reduced ? 700 : RUN_MS;
    const start = window.setTimeout(() => setLeaving(true), runFor);
    const done = window.setTimeout(end, runFor + (reduced ? 200 : EXIT_MS));
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(done);
    };
  }, [onFinish]);

  return (
    <div
      className={cn('noesis-splash', leaving && 'noesis-splash--leaving')}
      data-mode={mode}
      role="status"
      aria-label="Noesis"
    >
      <div className="noesis-splash__lockup">
        <svg className="noesis-splash__book" viewBox="0 0 240 190" role="img" aria-hidden="true">
          {/* The arc of linked nodes that stands over the book. */}
          <g className="noesis-splash__arc">
            <path className="noesis-splash__arcline" d="M58 86C62 50 86 28 120 24c34 4 58 26 62 62" />
            <path className="noesis-splash__web" d="M120 24 78 62l42 38 42-38Z M78 62h84 M120 24v76" />
            <circle className="noesis-splash__node" cx="120" cy="24" r="4.4" />
            <circle className="noesis-splash__node" cx="78" cy="62" r="3.6" />
            <circle className="noesis-splash__node" cx="162" cy="62" r="3.6" />
            <circle className="noesis-splash__node noesis-splash__node--sage" cx="58" cy="86" r="4" />
            <circle className="noesis-splash__node noesis-splash__node--sage" cx="182" cy="86" r="4" />
            <path className="noesis-splash__star" d="M120 52c2 20 6 24 26 26-20 2-24 6-26 26-2-20-6-24-26-26 20-2 24-6 26-26Z" />
          </g>

          {/* The two open halves. These never move: the spine is the one fixed
              thing in the mark. */}
          <path className="noesis-splash__page noesis-splash__page--rest" d="M120 118C98 104 68 100 36 104c-3 6-7 10-12 14 34-4 70 0 96 16Z" />
          <path className="noesis-splash__page noesis-splash__page--rest" d="M120 118c22-14 52-18 84-14 3 6 7 10 12 14-34-4-70 0-96 16Z" />

          {/* The leaves being read: each lifts at the spine and falls left. */}
          <g className="noesis-splash__leaves">
            {LEAVES.map((leaf) => (
              <path
                key={leaf}
                className="noesis-splash__leaf"
                style={{ animationDelay: `${160 + leaf * 170}ms` }}
                d="M120 118c22-14 52-18 84-14 3 6 7 10 12 14-34-4-70 0-96 16Z"
              />
            ))}
          </g>

          {/* The spine, drawn last so a turning leaf passes behind it. */}
          <path className="noesis-splash__spine" d="M120 116v18" />
        </svg>

        <span className="noesis-splash__word">
          <span className="sr-only">Noesis.</span>
          <span aria-hidden="true" className="noesis-splash__letters">
            {LETTERS.map((letter, index) => (
              <span
                key={index}
                className="noesis-splash__letter"
                data-stage-tone={TONES[index]}
                style={{ animationDelay: `${1180 + index * 120}ms` }}
              >
                {letter}
              </span>
            ))}
            <span className="noesis-splash__stop" style={{ animationDelay: `${1180 + LETTERS.length * 120 + 90}ms` }}>.</span>
          </span>
        </span>
      </div>
    </div>
  );
}
