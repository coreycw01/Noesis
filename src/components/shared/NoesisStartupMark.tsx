import { cn } from '@/lib/utils';
import { NOESIS_LOOP_STAGES, NOESIS_NAV_SECTION_TONE } from '@/lib/noesis-page-definitions';

/**
 * The wordmark on startup.
 *
 * NOESIS is not a word the app borrowed for a logo: its six letters are the
 * six stages of the loop, in order — Notice, Outline, Examine, Stand,
 * Implement, Survey. So each letter lights up in its own stage's colour as it
 * arrives, glows for a moment, and then cools to the ordinary ink of the
 * wordmark. The period lands last in the accent. The logo at rest is exactly
 * the logo; the colour is the arrival, not the mark.
 *
 * The tones come from the nav's own mapping, so a letter is always the colour
 * of its tab — change a stage's colour in Settings and the mark follows.
 *
 * The letters are one word to a screen reader; the per-letter spans are
 * presentational, and with reduced motion the whole thing is simply there,
 * in ink, with no colour and no glow.
 */

const LETTERS = ['N', 'o', 'e', 's', 'i', 's'] as const;
const TONES = NOESIS_LOOP_STAGES.map((stage) => NOESIS_NAV_SECTION_TONE[stage]);

export function NoesisStartupMark({ className }: { className?: string }) {
  return (
    <span className={cn('noesis-startup-mark', className)}>
      <span className="sr-only">Noesis.</span>
      <span aria-hidden="true" className="noesis-startup-mark__word">
        {LETTERS.map((letter, index) => (
          <span
            key={index}
            className="noesis-startup-mark__letter"
            data-stage-tone={TONES[index]}
            title={NOESIS_LOOP_STAGES[index]}
            style={{ animationDelay: `${index * 110}ms` }}
          >
            {letter}
          </span>
        ))}
        <span className="noesis-startup-mark__stop" style={{ animationDelay: `${LETTERS.length * 110 + 80}ms` }}>.</span>
      </span>
    </span>
  );
}
