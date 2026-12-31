import type { CSSProperties } from 'react';
import { FIRE, fireCoals, fireFlamePath, fireFlames, fireGlow, fireSparks } from '@/lib/fire';

/** The melt, from cold iron to white hot: the room's own crucible colours. */
const MOLTEN = ['#4A3328', '#7A3420', '#B54A1E', '#E06D28', '#F4A445', '#FFD98A'];

/**
 * The crucible over its fire, as the Thinking Room draws it. The fire climbs
 * with each move made, so how far you have come is something you can see. A
 * new `burst` throws sparks once, in answer to a move.
 */
export function CrucibleFire({ heat, burst }: { heat: number; burst: number }) {
  const cx = 130; const rim = 74; const bed = 216;
  const glow = fireGlow(heat, .8);
  const ink = '#1d1517';
  return <svg viewBox="0 0 260 236" className="noesis-forge__fire" aria-hidden="true" focusable="false">
    <defs><radialGradient id="noesis-forge-glow"><stop offset="0" stopColor={FIRE.hot} stopOpacity=".6" /><stop offset="1" stopColor={FIRE.hot} stopOpacity="0" /></radialGradient></defs>
    <ellipse cx={cx} cy={bed - 44} rx={glow.rx} ry={glow.ry} fill="url(#noesis-forge-glow)" opacity={glow.opacity} />
    {fireCoals(heat).map((coal) => <circle key={coal.dx} cx={cx + coal.dx} cy={bed + 4} r={coal.r} fill={coal.colour} />)}
    {fireFlames(heat, 1, 1.75).map((flame, index) => <path key={index} className="noesis-forge__tongue" style={{ animationDuration: `${flame.sway}s` }}
      d={fireFlamePath(cx, bed - 4, flame)} fill={flame.colour} />)}
    <path d={`M${cx - 74} ${bed + 2}l130 -12M${cx - 52} ${bed - 10}l126 12`} stroke={ink} strokeWidth="15" strokeLinecap="round" />
    <path d={`M${cx - 74} ${bed + 2}l130 -12M${cx - 52} ${bed - 10}l126 12`} stroke={FIRE.bark} strokeWidth="10" strokeLinecap="round" />
    <path d={`M${cx - 92} ${rim + 98}h184M${cx - 84} ${rim + 98}l-12 42M${cx + 84} ${rim + 98}l12 42`} stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d={`M${cx - 78} ${rim - 7}L${cx - 62} ${rim + 12}Q${cx - 56} ${rim + 82} ${cx - 34} ${rim + 94}H${cx + 34}Q${cx + 56} ${rim + 82} ${cx + 64} ${rim}Z`} fill="#a58b7c" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
    <path d={`M${cx - 60} ${rim + 50}h120`} stroke={ink} strokeWidth="13" strokeLinecap="round" /><path d={`M${cx - 60} ${rim + 50}h120`} stroke="#756966" strokeWidth="7" strokeLinecap="round" />
    <path d={`M${cx - 60} ${rim + 50}L${cx - 88} ${rim + 98}M${cx + 60} ${rim + 50}L${cx + 88} ${rim + 98}`} stroke={ink} strokeWidth="5" strokeLinecap="round" />
    <path d={`M${cx - 46} ${rim + 18}l3 20`} stroke="#d3bfb2" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx={cx} cy={rim} rx="65" ry="14" fill="#c9b1a2" stroke={ink} strokeWidth="3" />
    <ellipse cx={cx} cy={rim + 1} rx="53" ry="9" fill={MOLTEN[Math.min(5, heat)]} className="noesis-forge__melt" />
    {fireSparks(heat).map((spark) => <circle key={spark.dx} className="noesis-forge__spark" cx={cx + spark.dx} cy={rim - 6} r="2.2" fill={FIRE.spark} style={{ animationDelay: `${spark.delay}s`, animationDuration: `${spark.period}s` }} />)}
    {burst > 0 && <g key={burst}>{[-58, -40, -24, -8, 8, 24, 40, 58].map((dx, index) => <circle key={dx} className="noesis-forge__burst" cx={cx + dx * .5} cy={rim} r={index % 2 ? 3.4 : 2.4} fill={index % 2 ? FIRE.hot : FIRE.spark}
      style={{ '--dx': `${dx}px`, '--dy': `${-44 - (index % 3) * 16}px` } as CSSProperties} />)}</g>}
  </svg>;
}

/** What came through the fire, poured into the plaque. Tips once, then rests. */
export function CruciblePour() {
  const ink = '#1d1517';
  return <svg viewBox="0 0 220 120" className="noesis-forge__pour" aria-hidden="true" focusable="false">
    <path className="noesis-forge__stream" d="M84 58Q74 62 74 78V122" fill="none" stroke={FIRE.hot} strokeWidth="9" strokeLinecap="round" />
    <g className="noesis-forge__tip">
      <path d="M78 31L94 50Q100 112 122 122H176Q198 112 206 38Z" transform="translate(0 -14)" fill="#a58b7c" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="148" cy="26" rx="58" ry="12" fill="#c9b1a2" stroke={ink} strokeWidth="3" />
      <ellipse cx="146" cy="27" rx="47" ry="8" fill={FIRE.spark} />
    </g>
  </svg>;
}
