"use client";

import { useEffect, useRef } from 'react';

/** How high up the loop a page sits: the sky gets denser going up. Artifacts is the Atlas's twin, so it shares the Atlas's. */
const ALTITUDE: Record<string, number> = {
  // A commitment opens inside Practices, so it shares Practices' sky: a different density redrew the stars and read as a new page loading.
  atlas: 0, settings: 20, profile: 20, goals: 105, home: 50, library: 55, 'source-index': 55, annotations: 60,
  concepts: 65, questions: 80, vault: 95, labs: 105, exercises: 105, 'context-desk': 70, writing: 115,
  worlds: 120, evolution: 125, artifacts: 0,
};

const WISPS = [0, 1, 2, 3].map((i) => {
  const duration = 80 + i * 19;
  return {
    top: `${3 + i * 7}vh`, width: 420 + (i % 2) * 220, height: 80 + (i % 3) * 30,
    tone: i % 2 ? '268 22% 62%' : '30 28% 55%', duration, delay: (i * 0.41 % 1) * duration,
  };
});

/* A few stars that breathe on a Noesis night, each on its own clock. Placed
   by a fixed pattern so the sky is the same every visit. */
const TWINKLES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37 + 11) % 97}%`, top: `${((i * 23 + 7) % 50) + 2}vh`,
  size: i % 5 === 0 ? 3 : 2, duration: 5 + (i % 4) * 1.7, delay: (i * 1.3) % 6,
}));

/**
 * The place behind the app: marbled paper in every look, drifting wisps on a Noesis day,
 * stars on a Noesis night. Decorative only; CSS in look.css decides which layer shows.
 */
export function NoesisPlace({ view }: { view: string }) {
  const stars = useRef<HTMLCanvasElement>(null);
  const count = ALTITUDE[view] ?? 70;

  useEffect(() => {
    const canvas = stars.current;
    if (!canvas) return;
    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx || !canvas.clientWidth) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      let seed = 3;
      const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < count; i += 1) {
        const big = rand() < 0.07;
        ctx.fillStyle = `rgba(226,214,255,${0.25 + rand() * 0.5})`;
        ctx.beginPath();
        ctx.arc(rand() * canvas.clientWidth, Math.pow(rand(), 1.8) * canvas.clientHeight, big ? 1.4 : 0.5 + rand() * 0.6, 0, 7);
        ctx.fill();
      }
    };
    draw();
    // The canvas has no size while the look hides it; draw again when the look or theme changes.
    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-look'] });
    window.addEventListener('resize', draw);
    return () => { observer.disconnect(); window.removeEventListener('resize', draw); };
  }, [count]);

  return (
    <div className="noesis-place" aria-hidden="true">
      <svg className="noesis-place__marble" preserveAspectRatio="none">
        <filter id="noesis-place-marble" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".0022 .007" numOctaves={5} seed={9} />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.25" />
        </filter>
        <rect width="100%" height="100%" fill="hsl(var(--vein, 34 22% 60%))" filter="url(#noesis-place-marble)" />
      </svg>
      {/* Study: paper that was crumpled once and smoothed flat. Light from the
          top left across a fractal surface gives the creases; no image. */}
      <svg className="noesis-place__paper" preserveAspectRatio="none">
        <filter id="noesis-place-crumple" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves={4} seed={4} result="noise" />
          <feDiffuseLighting in="noise" lightingColor="#fff" surfaceScale={2.2} diffuseConstant={1}>
            <feDistantLight azimuth={225} elevation={52} />
          </feDiffuseLighting>
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#noesis-place-crumple)" />
      </svg>
      <canvas ref={stars} className="noesis-place__stars" />
      <div className="noesis-place__twinkles">
        {TWINKLES.map((star) => (
          <span key={star.left + star.top} className="noesis-place__twinkle" style={{
            left: star.left, top: star.top, width: star.size, height: star.size,
            animationDuration: `${star.duration}s`, animationDelay: `-${star.delay}s`,
          }} />
        ))}
        <span className="noesis-place__meteor" />
      </div>
      {/* Noesis by day: a window's light falling across the page. */}
      <div className="noesis-place__daylight"><span /><span /></div>
      <div className="noesis-place__wisps">
        {WISPS.map((wisp) => (
          <span key={wisp.top} className="noesis-place__wisp" style={{
            top: wisp.top, width: wisp.width, height: wisp.height, ['--c' as string]: wisp.tone,
            animationDuration: `${wisp.duration}s`, animationDelay: `-${wisp.delay}s`,
          }} />
        ))}
      </div>
    </div>
  );
}
