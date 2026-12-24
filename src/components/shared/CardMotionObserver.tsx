'use client';

import { useEffect } from 'react';

const CARDS = '.noesis-inquiry-card, .noesis-position-card, .noesis-annotation-card, .noesis-concept-card, .noesis-praxis-card';

/**
 * Touch screens have no hover, so each card's hover motion plays once when
 * the card first scrolls into view: the card gets data-play and keeps it.
 * Only where the motion level allows card motion; nothing runs otherwise.
 */
export function CardMotionObserver() {
  useEffect(() => {
    if (!window.matchMedia('(hover: none)').matches || !('IntersectionObserver' in window)) return;
    const root = document.documentElement;
    const allowed = () => ['full', 'hover'].includes(root.dataset.motion || 'full');
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !allowed()) continue;
        (entry.target as HTMLElement).dataset.play = '';
        io.unobserve(entry.target);
      }
    }, { threshold: 0.6 });
    const scan = () => document.querySelectorAll(CARDS).forEach((card) => { if (!seen.has(card)) { seen.add(card); io.observe(card); } });
    scan();
    const watch = new MutationObserver(scan);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); watch.disconnect(); };
  }, []);
  return null;
}
