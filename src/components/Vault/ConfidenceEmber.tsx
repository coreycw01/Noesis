"use client";

import { useEffect, useId, useRef } from 'react';
import { zoneLabel } from '@/components/Vault/PositionCalibration';
import { motionIsCalm } from '@/lib/motion';

export function ConfidenceEmber({ confidence, size = 84, decorative = false }: { confidence: number; size?: number; decorative?: boolean }) {
  const c = Math.max(0, Math.min(100, Math.round(confidence)));
  const strength = c / 100;
  /* The eye reads a disc by its area, not its radius. The ember used to grow
     its radius in step with the number, so a 50 filled barely a third of the
     ring and looked like a 35; and its opacity fell away faster than the
     number did, which dimmed it further. The area is the percentage now —
     r = R x sqrt(s) — so half the ring filled means half, counted from the
     centre out. A floor keeps a 1 visible. */
  const radius = Math.max(4, 40 * Math.sqrt(strength));
  const opacity = .4 + .6 * strength;
  const zone = zoneLabel(c).toLowerCase();
  const id = useId();
  /* The ember moves to its new size rather than being redrawn at it, and a
     figure that has actually changed sends one flare out from the centre: the
     ember catching. Not on first paint — an ember that flares the moment the
     page loads is telling you about nothing. */
  const flare = useRef<SVGCircleElement | null>(null);
  const previous = useRef<number | null>(null);
  useEffect(() => {
    const was = previous.current;
    previous.current = c;
    const ring = flare.current;
    if (was === null || was === c || !ring || motionIsCalm()) return;
    ring.removeAttribute('data-flare');
    void ring.getBoundingClientRect();   // let the removal take effect first
    ring.style.setProperty('--flare-from', `${Math.max(4, 40 * Math.sqrt(was / 100))}px`);
    ring.setAttribute('data-flare', '');
  }, [c]);
  return (
    <svg className="shrink-0" width={size} height={size} viewBox="0 0 84 84" aria-hidden={decorative || undefined} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : `Confidence ${c}%, ${zone}`}>
      <defs>
        <radialGradient id={`${id}-ember`} cx="50%" cy="50%" r="50%">
          <stop stopColor="hsl(var(--kind-position))" />
          <stop offset=".62" stopColor="hsl(var(--kind-position))" stopOpacity=".72" />
          <stop offset="1" stopColor="hsl(var(--kind-position))" stopOpacity=".12" />
        </radialGradient>
      </defs>
      {/* The ring a full 100 would reach. Without it the ember is a size with
          nothing to read it against, and a 40 looks much like a 70. */}
      <circle cx="42" cy="42" r={40} fill="none" stroke="hsl(var(--kind-position))"
        strokeOpacity=".22" strokeWidth="1" strokeDasharray="3 4" />
      <circle ref={flare} className="noesis-ember__flare" cx="42" cy="42" r={radius}
        fill="none" stroke="hsl(var(--kind-position))" strokeWidth="1.2" />
      <circle className="noesis-ember__fill" cx="42" cy="42" r={radius} fill={`url(#${id}-ember)`} opacity={opacity} />
    </svg>
  );
}
