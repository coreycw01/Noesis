import type { CSSProperties } from 'react';
import { amountWords, balanceSays, have, totalOf, weightCount, type ScalePart, type ScaleRound } from '@/lib/scale-round';

const INK = '#2a1d14', BRASS = '#d9a93f', SHINE = '#f6dc92', DARK = '#8a6420';
/** Paper colours for the parcels. Each has dark words on it, and a name is always written beside it. */
export const PAPERS = ['#e9a15f', '#8fbf9f', '#e8c95a', '#d98c8c', '#9db7dc', '#c3a2d1', '#b9c06a', '#e6b8a0'];
export const paperOf = (round: Pick<ScaleRound, 'uses' | 'out'>, use: string) => {
  // By its number, so taking one thing off the shelf never repaints the others.
  const number = Number(use.slice(1)), at = Number.isInteger(number) && number > 0 ? number - 1 : round.uses.findIndex((entry) => entry.id === use);
  return PAPERS[Math.max(0, at) % PAPERS.length];
};

const CX = 160, TOP = 34, ARM = 92, DROP = 74, TALL = 40;

/**
 * A shop balance. The brass on the left is all you have. The parcels on the
 * right are what this option takes, in the same unit and to the same height, so
 * a level beam means it takes exactly that much. It tips for too much or too
 * little, and for nothing else.
 */
export function ScaleStage({ round, parts, still }: { round: ScaleRound; parts: readonly ScalePart[]; /** No animation on arrival, for a picture that only records. */ still?: boolean }) {
  const all = have(round), total = totalOf(parts), says = balanceSays(round, parts);
  const per = all > 0 ? Math.min(TALL / all, 62 / Math.max(total, all)) : 0;
  const off = all > 0 ? Math.max(-1, Math.min(1, (total - all) / all)) : 0;
  // Any difference at all can be seen, however small it is.
  const angle = off === 0 ? 0 : Math.sign(off) * Math.max(2.4, Math.abs(off) * 11), rise = Math.sin(angle * Math.PI / 180) * ARM, reach = Math.cos(angle * Math.PI / 180) * ARM;
  const count = all > 0 ? weightCount(all) : 0, brass = count ? all * per / count : 0;
  let at = 0;
  const blocks = parts.map((part) => { const tall = Math.max(2.5, part.size * per); at += tall; return { part, tall, y: -at }; });
  const pan = (x: number, y: number, inside: React.ReactNode) => <g className="noesis-balance__hang" style={{ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` }}>
    <path d={`M0 0L-38 ${DROP}M0 0L38 ${DROP}`} fill="none" stroke={INK} strokeWidth="1.1" /><circle r="3" fill={BRASS} stroke={INK} strokeWidth="1" />
    <g transform={`translate(0 ${DROP})`}>{inside}<path d="M-43 0H43Q36 11 0 11T-43 0Z" fill={BRASS} stroke={INK} strokeWidth="1.4" /><path d="M-34 3.4Q-18 7.4 6 7.6" fill="none" stroke={SHINE} strokeWidth="1.5" strokeLinecap="round" /></g>
  </g>;
  return <svg className="noesis-balance__stage" data-way={says.way} data-still={still || undefined} viewBox="0 0 320 182" role="img"
    aria-label={`A balance. On the left, all you have: ${amountWords(all, round)}. On the right, ${parts.length ? `what this takes: ${amountWords(total, round)}` : 'nothing yet'}. ${says.words}`}>
    <ellipse cx={CX} cy="171" rx="66" ry="5" fill="#000" opacity=".16" />
    <path d="M118 168q3-9 16-10h52q13 1 16 10z" fill={BRASS} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" /><path d="M132 161.5h48" stroke={SHINE} strokeWidth="1.6" strokeLinecap="round" />
    <path d={`M156 158L157.4 ${TOP + 10}h5.2L164 158z`} fill={BRASS} stroke={INK} strokeWidth="1.4" /><path d="M156 120q4-5 8 0M155.6 134q4.4-5 8.8 0" stroke={DARK} strokeWidth="1.2" fill="none" />
    {/* The needle moves over an arc with one mark: level. */}
    <path d="M142 72A24 24 0 0 0 178 72" fill="none" stroke={INK} strokeWidth="1.1" /><path d="M160 76V83" stroke={INK} strokeWidth="1.8" />
    <g className="noesis-balance__beam" style={{ transform: `rotate(${angle.toFixed(2)}deg)`, transformOrigin: `${CX}px ${TOP}px` }}>
      <path d={`M${CX} ${TOP + 3}L${CX + 1.6} ${TOP + 42}h-3.200Z`} fill="#b03a2a" stroke={INK} strokeWidth=".7" />
      <path d={`M${CX - ARM - 5} ${TOP - 1.6}Q${CX - 40} ${TOP - 8} ${CX} ${TOP - 9}T${CX + ARM + 5} ${TOP - 1.6}V${TOP + 2.4}Q${CX + 40} ${TOP + 1} ${CX} ${TOP + 7}T${CX - ARM - 5} ${TOP + 2.4}Z`} fill={BRASS} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <path d={`M${CX - 78} ${TOP - 2.6}Q${CX - 36} ${TOP - 6} ${CX - 8} ${TOP - 6}`} fill="none" stroke={SHINE} strokeWidth="1.5" strokeLinecap="round" />
    </g>
    <path d={`M${CX - 5} ${TOP - 8}q5-14 10 0`} fill={BRASS} stroke={INK} strokeWidth="1.3" /><circle cx={CX} cy={TOP} r="5.4" fill={SHINE} stroke={INK} strokeWidth="1.4" />
    {pan(CX - reach, TOP - rise, <g>{Array.from({ length: count }, (_, index) => { const y = -(index + 1) * brass; return <g key={index}><rect x="-25" y={y} width="50" height={brass} rx={Math.min(2.4, brass / 3)} fill={index % 2 ? '#cf9d34' : BRASS} stroke={INK} strokeWidth="1" />{brass > 4 && <path d={`M-20 ${y + brass * .32}H-6`} stroke={SHINE} strokeWidth="1.3" strokeLinecap="round" />}</g>; })}
      {count > 0 && <path d={`M-3.5 ${-count * brass}v-2.500a5 5 0 1 1 7 0v2.500z`} fill={BRASS} stroke={INK} strokeWidth="1" />}</g>)}
    {pan(CX + reach, TOP + rise, <g>{blocks.map(({ part, tall, y }) => <g key={part.use} className="noesis-balance__block"><rect x="-29" y={y} width="58" height={tall} rx={Math.min(2, tall / 3)} fill={paperOf(round, part.use)} stroke={INK} strokeWidth="1.1" style={{ '--drop': '-22px' } as CSSProperties} />{tall > 7 && <path d={`M-7 ${y}V${y + tall}M-29 ${y + tall / 2}H29`} stroke={INK} strokeWidth=".7" opacity=".45" />}</g>)}</g>)}
  </svg>;
}

/** One option as a strip the length of what you have. What it doesn't use is left open. */
export function ScaleStrip({ round, parts }: { round: ScaleRound; parts: readonly ScalePart[] }) {
  const all = have(round), total = totalOf(parts), long = Math.max(all, total) || 1;
  return <div className="noesis-balance__strip" aria-hidden="true"><span style={{ width: `${all / long * 100}%` }} />{parts.map((part) => <i key={part.use} style={{ width: `${part.size / long * 100}%`, background: paperOf(round, part.use) }} />)}</div>;
}
