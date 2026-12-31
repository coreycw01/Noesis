'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ConfidenceEmber } from '@/components/Vault/ConfidenceEmber';
import type { VaultEntry } from '@/lib/types';
import { evidenceBalance, flameState } from '@/lib/position-grounds';

type Point = { entry: VaultEntry; confidence: number; ground: number; support: number; challenge: number; flaring: boolean; gap: number; reading: Reading };
type Reading = 'flaring' | 'calibrated' | 'under';

const READINGS: { id: Reading; label: string; purpose: string }[] = [
  { id: 'flaring', label: 'Flaring', purpose: 'Confidence more than 15 points past the grounds' },
  { id: 'calibrated', label: 'Calibrated', purpose: 'Confidence and grounds agree' },
  { id: 'under', label: 'Underclaiming', purpose: 'More support than the confidence admits' },
];

const L = 52, R = 16, T = 16, B = 46;
const short = (text: string, max = 30) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/**
 * Calibration: every position at once, placed by what you say (how confident
 * you are, up the side) against what you have (the share of its recorded
 * grounds that support it, along the bottom). On the diagonal, the two agree.
 * Above the band the air is hot: confidence has run past its grounds, and those
 * positions burn as flaring fires. Below it is cool: better supported than you
 * say. Each position is its own fire, the one on its card. The flaring are named
 * first, because they are the ones worth testing. Positions with nothing recorded for
 * or against cannot be placed, and are listed under the chart instead.
 */
export function PositionCalibrationMap({ entries, grounds, confidenceOf, onOpen }: {
  entries: VaultEntry[];
  grounds: (entry: VaultEntry) => { support: number; challenge: number };
  confidenceOf: (entry: VaultEntry) => number;
  onOpen: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [only, setOnly] = useState<Reading | null>(null);
  const id = useId();
  /* The drawing is laid out at the width it is shown at, so its text stays at
     reading size on a phone instead of shrinking with the whole picture. */
  const plotRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const [roof, setRoof] = useState(560);
  useEffect(() => {
    const node = plotRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([item]) => { setW(Math.max(300, Math.round(item.contentRect.width))); setRoof(Math.max(420, Math.min(720, window.innerHeight - 330))); });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // Wide enough to use the page, and never taller than the screen it is read on.
  const H = Math.round(Math.min(roof, Math.max(320, W * 0.56)));
  const x = (value: number) => L + (value / 100) * (W - L - R);
  const y = (value: number) => H - B - (value / 100) * (H - T - B);
  const slope = -Math.atan2(H - T - B, W - L - R) * 180 / Math.PI;
  const narrow = W < 460;
  const placed: Point[] = [];
  const unplaced: VaultEntry[] = [];
  for (const entry of entries) {
    const { support, challenge } = grounds(entry);
    const ground = evidenceBalance(support, challenge);
    const confidence = confidenceOf(entry);
    if (ground === null) { unplaced.push(entry); continue; }
    const flame = flameState(confidence, support, challenge);
    placed.push({ entry, confidence: flame.value, ground, support, challenge, flaring: flame.flaring, gap: flame.gap, reading: flame.flaring ? 'flaring' : ground - flame.value > 15 ? 'under' : 'calibrated' });
  }
  // Flaring fires are drawn last so they sit on top.
  placed.sort((a, b) => Number(a.flaring) - Number(b.flaring));
  // Names go on the flaring ones first, widest gap first, then on any other dot with clear room beside it.
  const fire = narrow ? 34 : 48, reach = fire / 3 + 6;
  const labelLength = narrow ? 18 : W < 900 ? 34 : 48;
  const taken = placed.map((point) => ({ left: x(point.ground) - fire / 3, right: x(point.ground) + fire / 3, y: y(point.confidence) }));
  const labelled = new Map<string, { toRight: boolean; text: string }>();
  for (const point of [...placed].sort((a, b) => Number(b.flaring) - Number(a.flaring) || b.gap - a.gap)) {
    const cx = x(point.ground), first = point.ground < 62;
    // The whole name if there is room for it on either side, then a shorter one.
    for (const [length, toRight] of [[labelLength, first], [labelLength, !first], [24, first], [24, !first]] as const) {
      const text = short(point.entry.title, length), width = text.length * 7;
      const box = toRight ? { left: cx + reach, right: cx + reach + 2 + width, y: y(point.confidence) } : { left: cx - reach - 2 - width, right: cx - reach, y: y(point.confidence) };
      if (box.left < L || box.right > W || taken.some((other) => Math.abs(other.y - box.y) < 18 && other.left < box.right && other.right > box.left)) continue;
      taken.push(box); labelled.set(point.entry.id, { toRight, text }); break;
    }
  }
  const current = placed.find((point) => point.entry.id === active);
  const dimmed = (point: Point) => only !== null && point.reading !== only;

  return (
    <section className="noesis-calibration-map" aria-label="Positions by confidence and grounds">
      {!placed.length && <p className="noesis-calibration-map__lede">No position has grounds recorded yet.</p>}
      {placed.length > 0 && (
        <div className="noesis-calibration-map__readings" role="group" aria-label="Show one kind">
          {READINGS.map((item) => { const count = placed.filter((point) => point.reading === item.id).length; return (
            <button key={item.id} type="button" data-reading={item.id} aria-pressed={only === item.id} disabled={!count} onClick={() => setOnly(only === item.id ? null : item.id)}>
              <b>{count}</b><span>{item.label}<small>{item.purpose}</small></span>
            </button>
          ); })}
        </div>
      )}
      {placed.length > 0 && (
        <div className="noesis-calibration-map__plot" ref={plotRef}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${placed.length} positions: stated confidence against the share of grounds that support each.`}>
            <defs>
              <linearGradient id={`${id}-hot`} gradientUnits="userSpaceOnUse" x1={x(42)} y1={y(58)} x2={x(0)} y2={y(100)}><stop offset="0" stopColor="#f4a445" stopOpacity=".1" /><stop offset=".55" stopColor="#ef7a34" stopOpacity=".34" /><stop offset="1" stopColor="#d63a2c" stopOpacity=".62" /></linearGradient>
              <linearGradient id={`${id}-cool`} gradientUnits="userSpaceOnUse" x1={x(58)} y1={y(42)} x2={x(100)} y2={y(0)}><stop offset="0" stopColor="#4f9fc4" stopOpacity=".07" /><stop offset="1" stopColor="#3b7fc0" stopOpacity=".42" /></linearGradient>
              <linearGradient id={`${id}-band`} gradientUnits="userSpaceOnUse" x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)}><stop offset="0" stopColor="#e7b75f" stopOpacity=".14" /><stop offset="1" stopColor="#ffd98a" stopOpacity=".42" /></linearGradient>
            </defs>
            {/* Hot above the band, gold where the two agree, cool below. */}
            <polygon fill={`url(#${id}-hot)`} points={`${x(0)},${y(15)} ${x(85)},${y(100)} ${x(0)},${y(100)}`} />
            <polygon fill={`url(#${id}-band)`} points={`${x(0)},${y(0)} ${x(15)},${y(0)} ${x(100)},${y(85)} ${x(100)},${y(100)} ${x(85)},${y(100)} ${x(0)},${y(15)}`} />
            <polygon fill={`url(#${id}-cool)`} points={`${x(15)},${y(0)} ${x(100)},${y(0)} ${x(100)},${y(85)}`} />
            <g className="noesis-calibration-map__sparks" aria-hidden="true">
              {[4, 11, 17, 25, 33, 42, 50].map((at, index) => <circle key={at} cx={x(at)} cy={y(at + 24)} r={1.6 + (index % 3) * .6} style={{ ['--rise' as string]: `${-(y(at + 24) - y(98))}px`, animationDuration: `${5 + (index % 4) * 1.3}s`, animationDelay: `${-index * 1.7}s` }} />)}
            </g>
            {[0, 25, 50, 75, 100].map((tick) => (
              <g key={tick} className="noesis-calibration-map__grid">
                <line x1={x(0)} x2={x(100)} y1={y(tick)} y2={y(tick)} />
                <text x={x(0) - 8} y={y(tick) + 4} textAnchor="end">{tick}</text>
                <text x={x(tick)} y={H - B + 18} textAnchor="middle">{tick}%</text>
              </g>
            ))}
            <line className="noesis-calibration-map__diagonal" x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)} />
            <text className="noesis-calibration-map__note" x={x(3)} y={y(95)}>{narrow ? 'Flaring' : 'Flaring: confidence past its grounds'}</text>
            <text className="noesis-calibration-map__note" x={x(97)} y={y(4)} textAnchor="end">Underclaiming</text>
            <text className="noesis-calibration-map__note" x={x(12)} y={y(12) - 6} transform={`rotate(${slope} ${x(12)} ${y(12) - 6})`}>Calibrated</text>
            <text className="noesis-calibration-map__axis" x={(x(0) + x(100)) / 2} y={H - 6} textAnchor="middle">Share of its grounds that support it</text>
            <text className="noesis-calibration-map__axis" x={14} y={(y(0) + y(100)) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(y(0) + y(100)) / 2})`}>Stated confidence</text>
            {placed.map((point) => {
              const cx = x(point.ground), cy = y(point.confidence);
              const label = labelled.get(point.entry.id), right = label?.toRight;
              return (
                <g key={point.entry.id} className="noesis-calibration-map__dot" data-flaring={point.flaring || undefined} data-active={active === point.entry.id || undefined} data-dimmed={dimmed(point) || undefined}
                  role="button" tabIndex={0} aria-label={`${point.entry.title}: ${point.confidence}% confident, ${point.support} for and ${point.challenge} against${point.flaring ? `, flaring by ${point.gap} points` : ''}. Open.`}
                  onClick={() => onOpen(point.entry.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(point.entry.id); } }}
                  onMouseEnter={() => setActive(point.entry.id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(point.entry.id)} onBlur={() => setActive(null)}>
                  <circle className="noesis-calibration-map__hit" cx={cx} cy={cy} r={20} />
                  {active === point.entry.id && point.reading !== 'calibrated' && <g className="noesis-calibration-map__pull">
                    <line x1={cx} y1={cy} x2={cx} y2={y(point.ground)} /><circle cx={cx} cy={y(point.ground)} r={4.5} />
                  </g>}
                  <g transform={`translate(${cx} ${cy})`}><g className="noesis-calibration-map__fire"><g transform={`translate(${-fire / 2} ${-fire * .62})`}><ConfidenceEmber confidence={point.confidence} size={fire} decorative flare={point.flaring} live={point.flaring || active === point.entry.id} /></g></g></g>
                  {label && (
                    <text className="noesis-calibration-map__label" x={cx + (right ? reach : -reach)} y={cy + 4} textAnchor={right ? 'start' : 'end'}>{label.text}</text>
                  )}
                </g>
              );
            })}
          </svg>
          {current && (
            <div className="noesis-calibration-map__tip" role="status"
              style={{ left: `${(x(current.ground) / W) * 100}%`, top: `${(y(current.confidence) / H) * 100}%` }}
              data-flip={current.ground > 60 || undefined}>
              <b>{current.entry.title}</b>
              <span>{current.confidence}% confident · {current.support} for, {current.challenge} against ({current.ground}% support)</span>
              <span>{current.flaring ? `Flaring by ${current.gap} points: test it or lower your confidence.` : current.reading === 'under' ? `${current.ground - current.confidence} points better supported than you say.` : 'Held by its grounds.'}</span>
            </div>
          )}
        </div>
      )}
      {unplaced.length > 0 && (
        <div className="noesis-calibration-map__unplaced">
          <h2>No grounds recorded yet <span>{unplaced.length}</span></h2>
          <p>Add one reason for or against to place these.</p>
          <ul>
            {unplaced.map((entry) => (
              <li key={entry.id}><button type="button" onClick={() => onOpen(entry.id)}>{entry.title}<span>{confidenceOf(entry)}%</span></button></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
