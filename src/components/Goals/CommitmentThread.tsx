"use client";

import { threadIsTaut, threadPath } from '@/lib/commitment-thread';

/**
 * A commitment is not a quantity, it is a thing you are holding. So it is
 * drawn as a thread between two posts: slack when nothing has been done,
 * straight and taut when the commitment is met. It replaces the progress
 * bar rather than sitting beside one, because two readings of the same
 * number is one too many.
 *
 * The bar it replaced carried the accessible reading, so this keeps it: the
 * figure is a progressbar to assistive technology and says the same words.
 */
export function CommitmentThread({ percent, title, current, target, compact = false, className }: {
  percent: number;
  title: string;
  current: number;
  target: number;
  /** On a card in a list, where several threads are read side by side. */
  compact?: boolean;
  className?: string;
}) {
  const width = 300;
  const y = 10;
  const height = compact ? 44 : 72;
  const taut = threadIsTaut(percent);
  return (
    <div className={['noesis-thread', className].filter(Boolean).join(' ')}
      style={{ height }} data-taut={taut || undefined}
      role="progressbar" aria-label={`Progress for ${title}`}
      aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}
      aria-valuetext={`${current} of ${target}`}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="noesis-thread__line"
          d={threadPath(percent, width, y, compact ? 22 : 30)} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="noesis-thread__post" data-side="start" aria-hidden="true" />
      <span className="noesis-thread__post" data-side="end" aria-hidden="true" />
    </div>
  );
}
