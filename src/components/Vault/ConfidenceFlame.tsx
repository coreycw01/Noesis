import { evidenceBalance } from '@/lib/position-grounds';

/* Confidence as a flame, from the positions prototype. Size and light rise
   with confidence: a faint glow at the low end, one tall steady flame when
   grounded. Confidence that runs more than 15 points past its grounds (the
   share of recorded grounds that support it) FLARES: wide, ragged, side
   tongues, more fire than its fuel can hold. Segments: 1 below 25, 2 from
   25, 3 from 70; a white-hot core from 95. */
const tongue = (cx: number, base: number, h: number, w: number) =>
  `M${cx} ${base - h} C ${cx + w} ${base - h * .5}, ${cx + w * .9} ${base}, ${cx} ${base} C ${cx - w * .9} ${base}, ${cx - w} ${base - h * .5}, ${cx} ${base - h}Z`;

export function flameState(confidence: number, supports: number, challenges: number) {
  const value = Math.max(0, Math.min(99, Math.round(confidence)));
  const ground = evidenceBalance(supports, challenges);
  const gap = ground === null ? 0 : Math.max(0, value - ground);
  const flaring = gap > 15;
  const name = flaring ? 'flaring' : value < 25 ? 'a faint glow' : value < 70 ? 'a candle' : 'a steady blaze';
  const line = flaring ? `${value}% · flaring, ${gap} points past its grounds` : ground === null ? `${value}% · no grounds recorded yet` : `${value}% · ${name}, held by its grounds`;
  return { value, gap, flaring, name, line };
}

export function ConfidenceFlame({ confidence, supports, challenges, size = 40 }: { confidence: number; supports: number; challenges: number; size?: number }) {
  const { value, flaring } = flameState(confidence, supports, challenges);
  const c = value / 100, base = 66, h = 18 + c * 42, w = 5 + c * 6;
  const segs = value < 25 ? 1 : value < 70 ? 2 : 3;
  const layers = ([['seg1', 1, 1], ['seg2', .66, .62], ['seg3', .38, .34]] as const).slice(0, segs);
  return (
    <svg className="noesis-flame shrink-0" data-flare={flaring || undefined} width={size} height={size * 70 / 60} viewBox="0 0 60 70" aria-hidden="true"
      style={{ ['--glow' as string]: (value < 70 ? c * .45 : c * .85).toFixed(2) }}>
      <ellipse className="noesis-flame__halo" cx="30" cy={base - h * .45} rx={(flaring ? 14 : 6) + c * 20} ry={6 + c * 24} />
      <g className="noesis-flame__body" style={{ opacity: .7 + c * .3 }}>
        {flaring && <path className="noesis-flame__side" d={[tongue(17, base, h * .55, w * 1.1), tongue(43, base, h * .6, w * 1.1), tongue(10, base, h * .3, w * .8), tongue(50, base, h * .34, w * .8)].join(' ')} />}
        {layers.map(([k, sh, sw]) => <path key={k} className={`noesis-flame__${k}`} d={flaring ? tongue(30, base, h * .85 * sh, w * 1.7 * sw) : tongue(30, base, h * sh, w * sw)} />)}
        {value >= 95 && <path className="noesis-flame__hot" d={tongue(30, base, h * .2, w * .18)} />}
      </g>
      {[[-6, .5], [5, .3], [0, .7]].map(([dx, at], i) => <circle key={i} className="noesis-flame__spark" cx={30 + dx} cy={base - h * at} r="1.4" style={{ ['--s' as string]: i }} />)}
    </svg>
  );
}
