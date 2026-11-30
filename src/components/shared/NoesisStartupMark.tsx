import { cn } from '@/lib/utils';
import { NOESIS_LOOP_STAGES } from '@/lib/noesis-page-definitions';

/**
 * The wordmark, drawn as the thing it names.
 *
 * NOESIS is not a word the app borrowed for a logo: its six letters are the
 * six stages of the loop, in order — Notice, Outline, Examine, Stand,
 * Implement, Survey. So each letter arrives in its own stage's colour and
 * then settles into the text, and the period lands last in the accent. By
 * the time the workspace is ready the mark has said what the app does.
 *
 * The letters are one word to a screen reader; the per-letter spans are
 * presentational, and with reduced motion the whole thing is simply there.
 */

const LETTERS = ['N', 'o', 'e', 's', 'i', 's'] as const;
const STAGE_TONE = ['encounter', 'outline', 'examine', 'claim', 'act', 'integrate'] as const;

export function NoesisStartupMark({ className }: { className?: string }) {
  return (
    <span className={cn('noesis-startup-mark', className)}>
      <span className="sr-only">Noesis.</span>
      <span aria-hidden="true" className="noesis-startup-mark__word">
        {LETTERS.map((letter, index) => (
          <span
            key={index}
            className="noesis-startup-mark__letter"
            data-stage-tone={STAGE_TONE[index]}
            title={NOESIS_LOOP_STAGES[index]}
            style={{ animationDelay: `${index * 90}ms` }}
          >
            {letter}
          </span>
        ))}
        <span className="noesis-startup-mark__stop" style={{ animationDelay: `${LETTERS.length * 90 + 60}ms` }}>.</span>
      </span>
    </span>
  );
}
