"use client";

import { useEffect, useId, useRef } from 'react';
import { zoneLabel } from '@/components/Vault/PositionCalibration';
import { motionIsCalm } from '@/lib/motion';
import { FIRE, fireCoals, fireGlow, fireHeat, fireSparks, fireTonguePath, fireTongues } from '@/lib/fire';

/**
 * Confidence as a fire.
 *
 * It used to be a disc filling by area, which was honest but said nothing
 * about what a Position is. A belief you hold strongly is a fire that is
 * burning; one you barely hold is a bed of coals. So this is the Thinking
 * Room's crucible fire, drawn small: the same five tongues, the same climb
 * of `26 + heat * 10`, the same coals going from dull to live above heat 2,
 * the same sparks and the same glow — see `src/lib/fire.ts`.
 *
 * Two rules it keeps for itself:
 *
 *   - **Tongues only when it is big enough to read them.** Under 56px the
 *     five tongues are four pixels of mush, so the small ember on Today
 *     draws coals and glow alone, which still reads as fire.
 *   - **It burns only where there is one of it.** `live` is off by default,
 *     because Today lists a dozen of these and a dozen flickering fires is a
 *     page that will not sit still. The Position's own calibration bar passes
 *     `live`, and that is the one that moves.
 *
 * A committed change makes the fire leap once — the figure catching — rather
 * than the old ring going out from the centre.
 */
export function ConfidenceEmber({ confidence, size = 84, decorative = false, live = false }: {
  confidence: number;
  size?: number;
  decorative?: boolean;
  /** Let the tongues sway. Only for a fire that is alone on the page. */
  live?: boolean;
}) {
  const c = Math.max(0, Math.min(100, Math.round(confidence)));
  const heat = fireHeat(c);
  const zone = zoneLabel(c).toLowerCase();
  const id = useId();

  /* The box stays 84 so every call site keeps the size it asked for. The
     fire is drawn at .4 of the crucible's scale, which puts the tallest
     tongue at y 24 — inside the ring a full 100 would reach. */
  const S = 0.4;
  const cx = 42;
  const detailed = size >= 56;
  /* The small badge has no tongues, so its coals would sit in the bottom
     quarter of an otherwise empty ring. Lift them to the middle. */
  const base = detailed ? 62 : 50;
  /* The crucible's fire never goes out, because there is always a fire under
     the pot. A Position at nothing has no fire — only what is left of one.
     So the tongues start at heat 1 and the coals are always there. */
  const burning = detailed && heat >= 1;
  const glow = fireGlow(heat, 0.16);
  const tongues = fireTongues(heat, S);
  const coals = fireCoals(heat, S);
  const sparks = fireSparks(heat, S);

  /* A figure that has actually changed makes the fire leap. Not on first
     paint — a fire that flares the moment the page loads is telling you
     about nothing. */
  const fire = useRef<SVGGElement | null>(null);
  const previous = useRef<number | null>(null);
  useEffect(() => {
    const was = previous.current;
    previous.current = c;
    const group = fire.current;
    if (was === null || was === c || !group || motionIsCalm()) return;
    group.removeAttribute('data-leap');
    void group.getBoundingClientRect();   // let the removal take effect first
    group.setAttribute('data-leap', '');
  }, [c]);

  return (
    <svg className="noesis-fire shrink-0" width={size} height={size} viewBox="0 0 84 84"
      data-live={live && detailed ? '' : undefined}
      aria-hidden={decorative || undefined} role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Confidence ${c}%, ${zone}`}>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={FIRE.tongueHot} stopOpacity=".55" />
          <stop offset="1" stopColor={FIRE.tongueHot} stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* The ring a full 100 would reach. Without it the fire is a size with
          nothing to read it against, and a 40 looks much like a 70. */}
      <circle cx={cx} cy="42" r="40" fill="none" stroke="hsl(var(--kind-position))"
        strokeOpacity=".22" strokeWidth="1" strokeDasharray="3 4" />
      <ellipse cx={cx} cy={base - 8} rx={glow.rx} ry={glow.ry}
        fill={`url(#${id}-glow)`} opacity={glow.opacity} />
      <g ref={fire} className="noesis-fire__burn">
        {burning && tongues.map((tongue, i) => (
          <path key={i} className="noesis-fire__tongue" d={fireTonguePath(cx, base, tongue, S)}
            fill={tongue.colour} opacity=".9"
            style={{ animationDuration: `${tongue.sway}s` }} />
        ))}
        {coals.map((coal, i) => (
          <circle key={i} cx={cx + coal.dx} cy={base + 1.5} r={coal.r} fill={coal.colour} opacity=".9" />
        ))}
        {burning && sparks.map((spark, i) => (
          <circle key={i} className="noesis-fire__spark" cx={cx + spark.dx} cy={base - 14} r="1.1"
            fill={FIRE.spark}
            style={{ animationDuration: `${spark.period}s`, animationDelay: `${spark.delay}s` }} />
        ))}
      </g>
    </svg>
  );
}
