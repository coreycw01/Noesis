import { cn } from '@/lib/utils';

/**
 * The wordmark on startup: the logo as it is, arriving.
 *
 * NOESIS has six letters and the loop has six stages, so the letters come in
 * one at a time, in that order, and the period lands last. Nothing about the
 * mark changes — same type, same colour, same accent full stop — it is only
 * drawn in sequence instead of all at once.
 *
 * The letters are one word to a screen reader; the per-letter spans are
 * presentational, and with reduced motion the whole thing is simply there.
 */

const LETTERS = ['N', 'o', 'e', 's', 'i', 's'] as const;

export function NoesisStartupMark({ className }: { className?: string }) {
  return (
    <span className={cn('noesis-startup-mark', className)}>
      <span className="sr-only">Noesis.</span>
      <span aria-hidden="true" className="noesis-startup-mark__word">
        {LETTERS.map((letter, index) => (
          <span
            key={index}
            className="noesis-startup-mark__letter"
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
