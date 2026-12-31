"use client";

import { useEffect, useId, useRef } from 'react';
import { zoneLabel } from '@/components/Vault/PositionCalibration';
import { motionIsCalm } from '@/lib/motion';
import { FIRE, fireCoals, fireFlamePath, fireFlames, fireGlow, fireHeat, fireSparks } from '@/lib/fire';

/**
 * Confidence as a fire: a belief held strongly burns high, one barely held is
 * a bed of coals. It is the crucible's own fire drawn small (`src/lib/fire.ts`).
 *
 * Only a fire that is alone on the page is `live` and moves. A list of a dozen
 * flickering fires is a page that will not sit still.
 *
 * `flare` is confidence running well past its grounds (see `flameState`): red
 * flames break out at both sides and sparks come off, so a flaring fire can be
 * told from a merely big one in a list.
 */
export function ConfidenceEmber({ confidence, size = 84, decorative = false, live = false, flare = false }: {
  confidence: number;
  size?: number;
  decorative?: boolean;
  /** Let the tongues sway. Only for a fire that is alone on the page. */
  live?: boolean;
  /** Confidence is past its grounds: the fire spills over its bed. */
  flare?: boolean;
}) {
  const c = Math.max(0, Math.min(100, Math.round(confidence)));
  const heat = fireHeat(c);
  const zone = zoneLabel(c).toLowerCase();
  const id = useId();

  const S = 0.62;
  const cx = 42;
  const base = 70;
  const burning = heat >= .5;
  const glow = fireGlow(heat, 0.16);
  const flames = burning ? fireFlames(heat, S) : [];
  const coals = fireCoals(heat, S);
  const sparks = fireSparks(flare ? Math.max(heat, 2) : heat, S);
  const tall = Math.max(24, (flames[2]?.height ?? 0) * .82);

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
      data-live={live ? '' : undefined}
      data-flare={flare || undefined}
      aria-hidden={decorative || undefined} role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Confidence ${c}%, ${zone}`}>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={flare ? FIRE.flare : FIRE.hot} stopOpacity=".55" />
          <stop offset="1" stopColor={flare ? FIRE.flare : FIRE.hot} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={base - 16} rx={glow.rx * (flare ? 1.35 : 1)} ry={glow.ry * 1.5}
        fill={`url(#${id}-glow)`} opacity={glow.opacity} />
      <g ref={fire} className="noesis-fire__burn">
        {flare && [-1, 1].map((side) => (
          <g key={side} transform={`rotate(${side * 20} ${cx + side * 16} ${base})`}>
            <path className="noesis-fire__tongue" d={fireFlamePath(cx, base, { dx: side * 20, half: 7.5, height: tall })}
              fill={FIRE.flare} style={{ animationDuration: side < 0 ? '1.6s' : '2.2s' }} />
          </g>
        ))}
        {flames.map((flame, i) => (
          <path key={i} className="noesis-fire__tongue" d={fireFlamePath(cx, base, flame)}
            fill={flame.colour} style={{ animationDuration: `${flame.sway}s` }} />
        ))}
        {/* The logs it burns on, crossed. */}
        {[[7, 20], [-7, 64]].map(([tilt, end]) => (
          <g key={tilt} transform={`rotate(${tilt} ${cx} ${base + 3})`}>
            <rect x={cx - 25} y={base - .5} width="50" height="7.5" rx="3.75" fill={FIRE.bark} />
            <circle cx={end} cy={base + 3.25} r="2.7" fill={FIRE.wood} />
          </g>
        ))}
        {coals.map((coal, i) => (
          <circle key={i} cx={cx + coal.dx} cy={base + 9} r={coal.r * .62} fill={coal.colour} />
        ))}
        {sparks.map((spark, i) => (
          <circle key={i} className="noesis-fire__spark" cx={cx + spark.dx} cy={(flare ? Math.max(8, base - 14 - (flames[2]?.height ?? 24)) : base - 30) - (i % 2 ? -9 : 0)} r="1.5"
            fill={FIRE.spark} data-still={flare || undefined}
            style={{ animationDuration: `${spark.period}s`, animationDelay: `${spark.delay}s` }} />
        ))}
      </g>
    </svg>
  );
}
