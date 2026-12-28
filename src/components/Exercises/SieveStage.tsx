import { useMemo, type CSSProperties } from 'react';

const INK = '#1d1517', RED = '#cf3a2c', PALE = '#f3ead8';
const TURN = 2.399963;
/** Balls spread evenly over a round mesh, however many there are. */
const spread = (count: number, radius: number) => Array.from({ length: count }, (_, index) => {
  const out = radius * Math.sqrt((index + .5) / count), angle = index * TURN;
  return [out * Math.cos(angle), out * Math.sin(angle)] as const;
});
const common = (a: number, b: number): number => b ? common(b, a % b) : a;
/** Which balls are red: scattered, and always the same ones first, so adding a red never moves the others. */
const redOrder = (count: number) => {
  let step = Math.max(1, Math.round(count * .618));
  while (common(step, count) !== 1) step += 1;
  return Array.from({ length: count }, (_, index) => index * step % count);
};
const CX = 62, CY = 50, MESH = 39;

/**
 * A round sieve seen from above, with a tray in front of it. Red balls are red
 * the whole time. What does not fit drops into the tray, and what is left
 * spreads out so it can be counted.
 */
export function SieveStage({ all, reds, stays, drawn, blank, label }: {
  all: number; reds: number;
  /** Red ones and white ones left after a pour. */
  stays?: readonly [number, number];
  /** The one ball that came out: red when it happened. */
  drawn?: 'red' | 'white';
  /** Nothing said yet, so no ball has a colour. */
  blank?: boolean;
  label: string;
}) {
  const balls = useMemo(() => {
    const order = redOrder(all), rank = new Map(order.map((ball, place) => [ball, place])), places = spread(all, MESH - 2);
    const left = stays ? stays[0] + stays[1] : all, room = left ? spread(left, left < 12 ? MESH * .55 : MESH - 3.5) : [];
    const size = Math.min(4.6, MESH * .8 / Math.sqrt(all)), kept = Math.min(5, MESH * .76 / Math.sqrt(Math.max(left, 1)));
    let seat = 0, heap = 0;
    // Red ones take the middle once it is poured, so the few that matter are easy to find.
    const seats = new Map<number, number>();
    if (stays) {
      const redLeft = order.slice(0, reds).slice(0, stays[0]), whiteLeft = order.slice(reds).slice(0, stays[1]);
      [...redLeft, ...whiteLeft].forEach((ball) => seats.set(ball, seat++));
    }
    return places.map(([x, y], index) => {
      const red = rank.get(index)! < reds, at = seats.get(index);
      if (stays && at === undefined) {
        const drop = heap++, row = Math.floor(drop / 46);
        return { index, red, fell: true, x: CX - 46 + (drop % 46) * 2 + (row % 2), y: 121 - Math.min(row, 7) * 1.7, r: Math.min(1.5, size), wait: drop / Math.max(1, all - left) };
      }
      const [kx, ky] = at === undefined ? [x, y] : room[at];
      return { index, red, fell: false, x: CX + kx, y: CY + ky, r: at === undefined ? size : kept, wait: 1 };
    });
  }, [all, reds, stays]);
  const out = drawn ? balls.findLast((ball) => ball.red === (drawn === 'red'))?.index : undefined;
  return <svg className="noesis-sieve__stage" viewBox="0 0 142 130" role="img" aria-label={label}>
    <ellipse cx={CX} cy="122" rx="56" ry="5" fill="#000" opacity=".22" />
    <path d="M6 106H118L111 125Q110.5 127 108 127H16Q13.5 127 13 125Z" fill="#7a5233" stroke={INK} strokeWidth="1" strokeLinejoin="round" /><path d="M10 110H114L109 123H15Z" fill="#4a3022" />
    <path d={`M${CX + 44} ${CY - 3.6}H134Q138 ${CY - 3.6} 138 ${CY}Q138 ${CY + 3.6} 134 ${CY + 3.6}H${CX + 44}Z`} fill="#b9824c" stroke={INK} strokeWidth="1" /><path d={`M${CX + 48} ${CY - 1.4}H132`} stroke="#fff" strokeWidth=".7" opacity=".4" /><circle cx="133.5" cy={CY} r="1.3" fill={INK} />
    <path d={`M${CX - 43} ${CY - 6}q-9 0-9 6t9 6`} fill="none" stroke="#aeb6c0" strokeWidth="2.4" /><path d={`M${CX - 43} ${CY - 6}q-9 0-9 6t9 6`} fill="none" stroke={INK} strokeWidth=".5" />
    <circle cx={CX} cy={CY} r="44" fill="#d6b07c" stroke={INK} strokeWidth="1.2" /><circle cx={CX} cy={CY} r="42.4" fill="none" stroke="#fff" strokeWidth=".6" opacity=".45" />
    <circle cx={CX} cy={CY} r={MESH + 1} fill="#33464a" stroke={INK} strokeWidth=".9" />
    <g stroke="#9fb1b3" strokeWidth=".32" opacity=".55">{Array.from({ length: 21 }, (_, index) => { const off = (index - 10) * 3.8, half = Math.sqrt(Math.max(0, (MESH + .6) ** 2 - off ** 2)); return <path key={index} d={`M${CX + off} ${CY - half}V${CY + half}M${CX - half} ${CY + off}H${CX + half}`} />; })}</g>
    <g data-poured={stays ? true : undefined}>{balls.map((ball) => ball.index === out ? null : <circle key={ball.index} className="noesis-sieve__ball" data-fell={ball.fell || undefined} r={ball.r} fill={blank ? '#8fa0a2' : ball.red ? RED : PALE} stroke={INK} strokeWidth={ball.r > 2 ? .5 : .22}
      style={{ transform: `translate(${ball.x.toFixed(2)}px, ${ball.y.toFixed(2)}px)`, '--wait': `${(ball.wait * .9).toFixed(2)}s` } as CSSProperties} />)}</g>
    {drawn && <g className="noesis-sieve__drawn"><circle cx={CX} cy="114" r="8.5" fill={drawn === 'red' ? RED : PALE} stroke={INK} strokeWidth="1" /><ellipse cx={CX - 3} cy="110.6" rx="2.4" ry="1.4" fill="#fff" opacity=".55" /></g>}
  </svg>;
}

/** Past results on a line of weeks, with the person's own range laid over them. */
export function WeeksRuler({ marks, low, high, open }: { marks: readonly number[]; low: number | null; high: number | null; open: boolean }) {
  const end = Math.max(8, high ?? 0), at = (week: number) => 8 + week / end * 126, ready = low !== null && high !== null && high >= low;
  return <svg className="noesis-sieve__stage" viewBox="0 0 142 62" role="img" aria-label={`${ready ? `Your range, ${low} to ${high} weeks.` : 'No range yet.'}${open ? ` Your last five came to ${marks.join(', ')} weeks.` : ''}`}>
    {ready && <rect x={at(low)} y="10" width={Math.max(1.5, at(high) - at(low))} height="32" rx="2" fill="#ffd98a" opacity=".45" stroke="#ffd98a" strokeWidth=".8" />}
    <path d={`M${at(0)} 42H${at(end)}`} stroke={PALE} strokeWidth="1" />
    {Array.from({ length: Math.floor(end) + 1 }, (_, week) => end > 14 && week % Math.ceil(end / 10) ? null : <g key={week}><path d={`M${at(week)} 42V46`} stroke={PALE} strokeWidth=".8" /><text x={at(week)} y="53" textAnchor="middle" fill={PALE} fontSize="5.5">{week}</text></g>)}
    {open && marks.map((mark) => { const inside = ready && mark >= low && mark <= high; return <circle key={mark} className="noesis-sieve__mark" cx={at(mark)} cy={inside ? 27 : 37} r="3.6" fill={RED} stroke={INK} strokeWidth=".6" />; })}
  </svg>;
}
